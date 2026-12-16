// Optional: Google Maps Photorealistic 3D Tiles under the walk, restyled as an anime picture by the
// world's post pass (flat colour bands + ink lines). Loaded only when the user gave a Google Maps key
// with the Map Tiles API enabled. Google's rules followed here: tiles are streamed, never stored by
// the app; the Google Maps logo and the data attributions of the visible tiles stay on screen; our own
// objects (characters, stalls, cars) are added on top, nothing is extracted from the tiles.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, GLTFExtensionsPlugin, ReorientationPlugin, TileCompressionPlugin, UnloadTilesPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const DEG = Math.PI / 180;
export const GOOGLE_LOGO = 'https://www.gstatic.com/images/branding/googlelogo/svg/googlelogo_light_clr_74x24px.svg';

export class GoogleTiles {
  constructor({ key, lat, lon, renderer, camera, assetBase = '', mobile = false }) {
    this.camera = camera; this.renderer = renderer;
    this.ray = new THREE.Raycaster();
    this.ray.firstHitOnly = true;
    this.down = new THREE.Vector3(0, -1, 0);
    this.offset = 0; // the street level found under the start, moved to y = 0
    const tiles = (this.tiles = new TilesRenderer());
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true, logoUrl: GOOGLE_LOGO, useRecommendedSettings: true }));
    const draco = new DRACOLoader().setDecoderPath(assetBase + 'draco/');
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.registerPlugin(new UnloadTilesPlugin());
    tiles.registerPlugin(new ReorientationPlugin({ lat: lat * DEG, lon: lon * DEG, height: 0, recenter: true }));
    tiles.errorTarget = mobile ? 24 : 12;
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);
    // photo textures shown as they are; the post pass turns them into flat anime colours
    tiles.addEventListener('load-model', ({ scene }) => {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        const old = o.material;
        o.material = new THREE.MeshBasicMaterial({ map: old.map || null, color: old.map ? 0xffffff : (old.color || 0xcccccc) });
        old.dispose();
      });
    });
    this.ready = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('Google 3D : pas de réponse')), 20000);
      tiles.addEventListener('load-root-tileset', () => { clearTimeout(t); res(); });
      tiles.addEventListener('load-error', (e) => {
        // the very first file failing = wrong key, API not enabled or no billing account
        if (!this.rootOk) { clearTimeout(t); rej(new Error('Google 3D refusé (' + ((e.error && e.error.message) || 'clé ?') + ')')); }
      });
    }).then(() => { this.rootOk = true; });
    this.group = tiles.group;
  }

  // wait until the street under the start is there, then put it at y = 0
  async settle(timeout = 15000) {
    const t0 = performance.now();
    while (performance.now() - t0 < timeout) {
      this.update();
      const h = this.raw(0, 0);
      if (h !== null) { this.offset = h; this.group.position.y -= h; this.group.updateMatrixWorld(true); return true; }
      await new Promise((r) => setTimeout(r, 120));
    }
    return false;
  }

  raw(x, z) {
    this.ray.set(new THREE.Vector3(x, 400, z), this.down);
    this.ray.far = 900;
    const hit = this.ray.intersectObject(this.group, true)[0];
    return hit ? hit.point.y : null;
  }

  // ground height under a point (for the feet), null when the tile is not loaded yet
  groundAt(x, z) { return this.raw(x, z); }

  update() {
    this.tiles.setCamera(this.camera);
    this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
    this.camera.updateMatrixWorld();
    this.tiles.update();
  }

  // Google logo + "Données cartographiques ©…" of the tiles on screen
  attributions() {
    const out = { logo: GOOGLE_LOGO, text: '' };
    try {
      for (const a of this.tiles.getAttributions([])) {
        if (a.type === 'string' && a.value) out.text = a.value;
        if (a.type === 'image' && a.value) out.logo = a.value;
      }
    } catch (_) {}
    return out;
  }

  dispose() { try { this.tiles.dispose(); } catch (_) {} }
}
