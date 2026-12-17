// Interface tactile : joystick analogique (gauche), glisser pour tourner la caméra, 3 boutons
// (Parler / Sauter / Courir), mini-carte ronde. Clavier sur PC : ZQSD/WASD/flèches, Maj = courir,
// Espace = sauter, E = parler, souris (clic-glisser) = caméra.
export class Input {
  constructor(hud) {
    this.move = { x: 0, y: 0 };     // -1..1, y = avant
    this.look = { dx: 0, dy: 0 };   // pixels glissés depuis la dernière image
    this.run = false; this.runLock = false;
    this.jumpPressed = false; this.talkPressed = false;
    this.keys = new Set();
    this.enabled = true;
    const stick = hud.querySelector('#stick'), knob = hud.querySelector('#knob');
    this.stick = stick; this.knob = knob;
    let stickId = null, cx = 0, cy = 0;
    const R = 56;
    const setKnob = (x, y) => { knob.style.transform = `translate(${x}px, ${y}px)`; };
    stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      onStick(e);
    });
    const onStick = (e) => {
      if (e.pointerId !== stickId) return;
      let x = e.clientX - cx, y = e.clientY - cy;
      const d = Math.hypot(x, y);
      if (d > R) { x *= R / d; y *= R / d; }
      setKnob(x, y);
      // zone morte 12 %, puis réponse progressive (marche lente possible)
      const m = Math.min(1, d / R), k = m < 0.12 ? 0 : (m - 0.12) / 0.88;
      this.move.x = d ? (x / Math.max(d, 1e-3)) * k : 0;
      this.move.y = d ? (-y / Math.max(d, 1e-3)) * k : 0;
      this.stickMag = k;
    };
    stick.addEventListener('pointermove', onStick);
    const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; this.move.x = this.move.y = 0; this.stickMag = 0; setKnob(0, 0); };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);

    // caméra : glisser n'importe où ailleurs sur l'écran 3D
    const view = document.querySelector('#view');
    const drags = new Map();
    view.addEventListener('pointerdown', (e) => { drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', (e) => {
      const p = drags.get(e.pointerId); if (!p) return;
      this.look.dx += e.clientX - p.x; this.look.dy += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    });
    const endDrag = (e) => drags.delete(e.pointerId);
    view.addEventListener('pointerup', endDrag); view.addEventListener('pointercancel', endDrag);
    view.addEventListener('wheel', (e) => { this.zoom = (this.zoom || 0) + Math.sign(e.deltaY); }, { passive: true });

    const btn = (id, fn) => { const b = hud.querySelector(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(b); }); return b; };
    btn('#jumpBtn', () => { this.jumpPressed = true; });
    this.runBtn = btn('#runBtn', (b) => { this.runLock = !this.runLock; b.classList.toggle('on', this.runLock); });
    this.talkBtn = btn('#talkBtn', () => { this.talkPressed = true; });

    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      this.keys.add(e.code);
      if (e.code === 'Space') { this.jumpPressed = true; e.preventDefault(); }
      if (e.code === 'KeyE') this.talkPressed = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  // direction voulue (clavier ou joystick) : { x: droite, y: avant, mag 0..1 }
  read() {
    const K = this.keys;
    let x = this.move.x, y = this.move.y;
    const kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('KeyQ') || K.has('ArrowLeft') ? 1 : 0);
    const ky = (K.has('KeyW') || K.has('KeyZ') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; }
    const mag = Math.min(1, Math.hypot(x, y));
    const run = this.runLock || K.has('ShiftLeft') || K.has('ShiftRight');
    return { x, y, mag, run };
  }
  consumeLook() { const l = { dx: this.look.dx, dy: this.look.dy, zoom: this.zoom || 0 }; this.look.dx = this.look.dy = 0; this.zoom = 0; return l; }
  consume(name) { const v = this[name]; this[name] = false; return v; }
}

// mini-carte ronde : tourne avec la caméra, flèche du joueur au centre, PNJ en points
export class Minimap {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.scale = 1.6; // pixels par mètre
    this.base = null;
  }
  // fond pré-dessiné (rues + bâtiments de la carte libre) ; vide en mode Google
  setWorld(world, city) {
    this.world = world; this.city = city;
    this.base = null;
    if (world.kind !== 'open') return;
    const R = world.R, s = 2, c = document.createElement('canvas');
    c.width = c.height = R * 2 * s;
    const g = c.getContext('2d');
    g.fillStyle = hex(city.palette.ground); g.fillRect(0, 0, c.width, c.height);
    const tx = (x) => (x - world.ox + R) * s, tz = (z) => (z - world.oz + R) * s;
    g.strokeStyle = hex(city.palette.road); g.lineCap = 'round';
    for (const r of world.roads) {
      g.lineWidth = Math.max(2, r.w * s); g.beginPath();
      r.pts.forEach(([x, z], i) => (i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z)))); g.stroke();
    }
    g.fillStyle = hex(city.palette.wall[0]); g.strokeStyle = 'rgba(60,30,20,.6)'; g.lineWidth = 1;
    for (const p of world.footprints) {
      g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo((x + R) * s, (z + R) * s) : g.moveTo((x + R) * s, (z + R) * s))); g.closePath(); g.fill(); g.stroke();
    }
    this.base = c; this.baseScale = s;
  }
  draw(player, yaw, npcs, near) {
    const { ctx, cv } = this, W = cv.width, H = cv.height, S = this.scale * (W / 140);
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = this.base ? hex(this.city.palette.ground) : 'rgba(30,40,60,.75)';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2);
    ctx.rotate(yaw); // le haut de la carte = la direction de la caméra
    if (this.base) {
      const w = this.world, k = S / this.baseScale;
      ctx.drawImage(this.base, (-(player.x - w.ox) - w.R) * S, (-(player.z - w.oz) - w.R) * S, this.base.width * k, this.base.height * k);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 1;
      for (let i = -10; i <= 10; i++) {
        const o = i * 20 * S;
        ctx.beginPath(); ctx.moveTo(o - (player.x % 20) * S, -W); ctx.lineTo(o - (player.x % 20) * S, W); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-W, o - (player.z % 20) * S); ctx.lineTo(W, o - (player.z % 20) * S); ctx.stroke();
      }
    }
    for (const n of npcs) {
      const x = (n.pos.x - player.x) * S, z = (n.pos.z - player.z) * S;
      ctx.fillStyle = n === near ? '#ffd34d' : '#ff6b8b';
      ctx.beginPath(); ctx.arc(x, z, n === near ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // nord
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -(W / 2 - 14));
    ctx.restore();
    // joueur : flèche fixe vers le haut
    ctx.save(); ctx.translate(W / 2, H / 2);
    ctx.fillStyle = '#3fd0ff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
function hex(c) { return '#' + c.toString(16).padStart(6, '0'); }
