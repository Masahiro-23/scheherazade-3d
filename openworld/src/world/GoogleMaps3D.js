// La vraie ville en 3D : Google Maps Photorealistic 3D Tiles, centrées sur les coordonnées GPS choisies,
// + les vrais commerces autour du joueur (Places API New) pour placer les PNJ.
//
// Repère local : x = est, y = haut, z = sud, en mètres, origine = le point GPS de la ville
// (ReorientationPlugin aligne le repère ECEF de Google sur ce plan horizontal).
//
// Règles Google respectées : les tuiles sont seulement diffusées (jamais enregistrées ni extraites), le logo
// Google et les attributions des tuiles visibles restent à l'écran, nos personnages sont posés par-dessus.
// Il faut une clé Google Maps avec « Map Tiles API » (et « Places API (New) » pour les commerces), et
// Google exige un compte de facturation sur le projet Cloud, même dans la partie gratuite.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin, ReorientationPlugin, TileCompressionPlugin, UnloadTilesPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const DEG = Math.PI / 180;
const M_PER_DEG = 111319.49;
export const GOOGLE_LOGO = 'https://www.gstatic.com/images/branding/googlelogo/svg/googlelogo_light_clr_74x24px.svg';

export class GoogleMaps3D {
  constructor({ key, city, renderer, camera, mobile }) {
    this.kind = 'google';
    this.key = key; this.city = city; this.camera = camera; this.renderer = renderer;
    this.lat0 = city.lat; this.lon0 = city.lon;
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.places = [];
    const tiles = (this.tiles = new TilesRenderer());
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true, logoUrl: GOOGLE_LOGO, useRecommendedSettings: true }));
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: new DRACOLoader().setDecoderPath('draco/') }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.registerPlugin(new UnloadTilesPlugin());
    tiles.registerPlugin(new ReorientationPlugin({ lat: city.lat * DEG, lon: city.lon * DEG, height: 0, recenter: true }));
    // budget mémoire mobile (Galaxy S24 Ultra) : détail fin près du joueur, cache limité
    tiles.errorTarget = 8;
    tiles.lruCache.minSize = mobile ? 300 : 900;
    tiles.lruCache.maxSize = mobile ? 400 : 1200;
    tiles.lruCache.minBytesSize = (mobile ? 200 : 500) * 2 ** 20;
    tiles.lruCache.maxBytesSize = (mobile ? 280 : 700) * 2 ** 20;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);
    tiles.addEventListener('load-model', ({ scene }) => {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        // photo des façades gardée telle quelle : c'est la passe AnimePipeline qui la transforme en dessin animé
        const old = o.material;
        o.material = new THREE.MeshBasicMaterial({ map: old.map || null, color: old.map ? 0xffffff : (old.color || 0xcccccc) });
        old.dispose();
        o.geometry.computeBoundsTree(); // raycasts rapides (sol sous les pieds, caméra contre les murs)
      });
    });
    tiles.addEventListener('dispose-model', ({ scene }) => {
      scene.traverse((o) => { if (o.isMesh && o.geometry.boundsTree) o.geometry.disposeBoundsTree(); });
    });
    this.group = tiles.group;
    this.collision = [tiles.group];
    this.ready = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('Google 3D : pas de réponse (clé, API Map Tiles ou facturation ?)')), 12000);
      tiles.addEventListener('load-root-tileset', () => { clearTimeout(t); this.rootOk = true; res(); });
      tiles.addEventListener('load-error', (e) => {
        if (!this.rootOk) { clearTimeout(t); rej(new Error('Google 3D refusé (' + ((e.error && e.error.message) || 'clé, API ou facturation ?') + ')')); }
      });
    });
  }

  toLocal(lat, lon) {
    return { x: (lon - this.lon0) * M_PER_DEG * Math.cos(this.lat0 * DEG), z: (this.lat0 - lat) * M_PER_DEG };
  }
  toLatLon(x, z) {
    return { lat: this.lat0 - z / M_PER_DEG, lon: this.lon0 + x / (M_PER_DEG * Math.cos(this.lat0 * DEG)) };
  }

  async start(onProgress) {
    // la boucle du jeu n'appelle update() qu'une fois le monde prêt : ici on fait tourner le chargement
    // nous-mêmes, sinon la racine des tuiles n'est jamais demandée
    let settled = false;
    const wait = this.ready.finally(() => { settled = true; });
    while (!settled) { this.update(); await new Promise((r) => setTimeout(r, 100)); }
    await wait;
    // attend que la rue sous le point de départ soit chargée, puis la met à y = 0
    const t0 = performance.now();
    while (performance.now() - t0 < 25000) {
      this.update();
      const h = this._cast(0, 0, 600);
      if (h !== null) { this.group.position.y -= h; this.group.updateMatrixWorld(true); break; }
      onProgress && onProgress(Math.min(0.95, (performance.now() - t0) / 15000));
      await new Promise((r) => setTimeout(r, 120));
    }
    this.spawn = this.findSpawn();
    // Google n'a pas de relief (bâtiments) partout : dans certaines médinas il n'y a que le sol satellite.
    // Pas de façades autour du joueur => on prend la carte libre du quartier à la place.
    if (!this.hasBuildings()) throw new Error('Google 3D n\'a pas encore ce quartier en relief');
    try { this.places = await this.fetchPlaces(); } catch (e) { console.warn('Places', e); this.places = []; }
  }

  // un point de départ au niveau de la rue (pas sur un toit) près du point GPS
  findSpawn() {
    for (let r = 0; r <= 24; r += 2) {
      for (let a = 0; a < 8; a++) {
        const x = Math.cos(a / 8 * Math.PI * 2) * r, z = Math.sin(a / 8 * Math.PI * 2) * r;
        const y = this.groundAt(x, z, 3);
        if (y !== null && Math.abs(y) < 2.5) return new THREE.Vector3(x, y, z);
        if (r === 0) break;
      }
    }
    return new THREE.Vector3(0, 0, 0);
  }

  hasBuildings() {
    const y0 = this.spawn.y;
    let tall = 0;
    for (const r of [12, 25, 40]) for (let a = 0; a < 12; a++) {
      const x = this.spawn.x + Math.cos(a / 12 * Math.PI * 2) * r, z = this.spawn.z + Math.sin(a / 12 * Math.PI * 2) * r;
      const h = this._cast(x, z, y0 + 300);
      if (h !== null && h - y0 > 4) tall++;
    }
    return tall >= 3;
  }

  _cast(x, z, from) {
    this.ray.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
    this.ray.far = from + 200;
    const hit = this.ray.intersectObject(this.group, true)[0];
    return hit ? hit.point.y : null;
  }

  // hauteur du sol sous (x, z), en cherchant à partir de « juste au-dessus de la tête » pour ne pas
  // prendre un balcon ou un toit ; null si la tuile n'est pas encore là
  groundAt(x, z, yHint = 0) { return this._cast(x, z, yHint + 1.6); }

  // un mur entre deux points ? (le sol monte de plus de 0,6 m = façade ; tuile absente = on n'avance pas)
  blocked(x0, z0, x1, z1, y) {
    const g = this.groundAt(x1, z1, y);
    if (g === null) return true;
    if (g - y > 0.6) return true;
    // rayon horizontal à hauteur de genou pour les murs fins (grilles, poteaux)
    const dx = x1 - x0, dz = z1 - z0, d = Math.hypot(dx, dz);
    if (d < 1e-4) return false;
    this.ray.set(new THREE.Vector3(x0, y + 0.7, z0), new THREE.Vector3(dx / d, 0, dz / d));
    this.ray.far = d + 0.3;
    return this.ray.intersectObject(this.group, true).length > 0;
  }

  // Places API (New) — Nearby Search : vrais cafés, restaurants, boulangeries, marchés dans 100 m.
  async fetchPlaces(radius = 100, types = ['cafe', 'restaurant', 'bakery', 'market', 'store', 'coffee_shop', 'tea_house']) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': this.key,
        'X-Goog-FieldMask': 'places.displayName,places.location,places.primaryType,places.primaryTypeDisplayName',
      },
      body: JSON.stringify({
        includedTypes: types,
        maxResultCount: 20,
        languageCode: 'fr',
        locationRestriction: { circle: { center: { latitude: this.lat0, longitude: this.lon0 }, radius } },
      }),
    });
    // un type inconnu de cette version de l'API => on réessaie avec les types de base
    if (res.status === 400 && types.length > 4) return this.fetchPlaces(radius, ['cafe', 'restaurant', 'bakery', 'store']);
    if (!res.ok) throw new Error('Places ' + res.status);
    const data = await res.json();
    return (data.places || []).map((p) => {
      const { x, z } = this.toLocal(p.location.latitude, p.location.longitude);
      return { x, z, name: (p.displayName && p.displayName.text) || '', type: (p.primaryTypeDisplayName && p.primaryTypeDisplayName.text) || p.primaryType || '' };
    });
  }

  update() {
    this.tiles.setCamera(this.camera);
    this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
    this.camera.updateMatrixWorld();
    this.tiles.update();
  }

  attribution() {
    let text = '', logo = GOOGLE_LOGO;
    try {
      for (const a of this.tiles.getAttributions([])) {
        if (a.type === 'string' && a.value) text = a.value;
        if (a.type === 'image' && a.value) logo = a.value;
      }
    } catch (_) {}
    return { logo, text: text || 'Google' };
  }

  dispose() { try { this.tiles.dispose(); } catch (_) {} this.group.removeFromParent(); }
}
