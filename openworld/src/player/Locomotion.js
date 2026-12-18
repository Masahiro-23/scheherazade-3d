// Contrôleur 3e personne : déplacement relatif à la caméra, inertie, blend tree sans patinage,
// saut, pieds collés au sol (Raycaster vertical sur les tuiles Google ou sol de la carte libre),
// caméra orbitale tactile qui se rapproche quand un mur passe entre elle et le héros.
import * as THREE from 'three';

const damp = THREE.MathUtils.damp;

export class Locomotion {
  constructor({ character, camera, input, world }) {
    this.char = character; this.camera = camera; this.input = input; this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();     // vitesse horizontale réelle (m/s)
    this.vy = 0; this.airborne = false;
    this.facing = 0;                    // angle du héros (0 = regarde +Z)
    this.walkSpeed = 1.6; this.runSpeed = 4.8;
    this.accel = 9; this.decel = 12;
    this.frozen = false;
    // caméra
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 4.6; this.camDist = 4.6;
    this.camTarget = new THREE.Vector3();
    this.override = null;               // plan rapproché pendant un dialogue
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this.groundTimer = 0; this.groundY = 0;
  }

  place(p) {
    this.pos.copy(p); this.vel.set(0, 0, 0); this.vy = 0;
    const g = this.world.groundAt(p.x, p.z, p.y + 2);
    this.pos.y = this.groundY = g ?? p.y;
    this.char.root.position.copy(this.pos);
    this.camTarget.copy(this.pos).y += 1.5;
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }

  update(dt) {
    const inp = this.frozen ? { x: 0, y: 0, mag: 0, run: false } : this.input.read();
    const look = this.input.consumeLook();
    const fixed = this.world.fixedCamera;
    if (fixed) this.yaw = fixed.yaw;
    else if (!this.override) {
      this.yaw -= look.dx * 0.0062;
      this.pitch = THREE.MathUtils.clamp(this.pitch + look.dy * 0.0045, -0.15, 1.1);
      this.dist = THREE.MathUtils.clamp(this.dist + look.zoom * 0.4, 2.2, 9);
    }
    // direction voulue, dans le repère de la caméra
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const want = new THREE.Vector3().addScaledVector(fwd, inp.y).addScaledVector(right, inp.x);
    if (want.lengthSq() > 1e-6) want.normalize();
    // vitesse cible proportionnelle au joystick : petite poussée = marche lente
    const top = inp.run ? this.runSpeed : this.walkSpeed;
    const target = want.multiplyScalar(top * inp.mag);
    // inertie : accélère et freine progressivement (pas de démarrage sec)
    const k = target.lengthSq() > this.vel.lengthSq() ? this.accel : this.decel;
    const ctl = this.airborne ? 0.35 : 1;
    this.vel.x = damp(this.vel.x, target.x, k * ctl, dt);
    this.vel.z = damp(this.vel.z, target.z, k * ctl, dt);

    // déplacement avec collisions (glisse le long des murs : on essaie x puis z séparément)
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    const W = this.world;
    if (this.vel.lengthSq() > 1e-6) {
      if (!W.blocked(this.pos.x, this.pos.z, nx, nz, this.pos.y)) { this.pos.x = nx; this.pos.z = nz; }
      else if (!W.blocked(this.pos.x, this.pos.z, nx, this.pos.z, this.pos.y)) { this.pos.x = nx; this.vel.z *= 0.5; }
      else if (!W.blocked(this.pos.x, this.pos.z, this.pos.x, nz, this.pos.y)) { this.pos.z = nz; this.vel.x *= 0.5; }
      else { this.vel.multiplyScalar(0.2); }
    }

    // sol : raycast vertical (toutes les 2 images sur les tuiles Google, c'est le plus coûteux)
    this.groundTimer -= dt;
    if (this.groundTimer <= 0) {
      const g = W.groundAt(this.pos.x, this.pos.z, this.pos.y);
      if (g !== null && g - this.pos.y < 0.65) this.groundY = g;
      this.groundTimer = W.kind === 'google' ? 1 / 30 : 0;
    }
    // saut
    if (this.input.consume('jumpPressed') && !this.airborne && !this.frozen) {
      this.vy = 6.0; this.airborne = true; this.char.jump();
    }
    if (this.airborne || this.pos.y > this.groundY + 0.02) {
      this.vy -= 18 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= this.groundY) { this.pos.y = this.groundY; this.vy = 0; this.airborne = false; }
      else this.airborne = true;
    } else {
      // marches et trottoirs : les pieds suivent le sol en douceur
      this.pos.y = damp(this.pos.y, this.groundY, 20, dt);
    }

    // orientation du héros vers sa direction de marche (rotation amortie)
    const sp = this.speed;
    if (sp > 0.15) {
      const a = Math.atan2(this.vel.x, this.vel.z);
      let d = a - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.facing += d * (1 - Math.exp(-12 * dt));
    }
    const root = this.char.root;
    root.position.copy(this.pos);
    root.rotation.y = this.facing;
    this.char.update(dt, { speed: sp, walkSpeed: this.walkSpeed, runSpeed: this.runSpeed, airborne: this.airborne });
    this.updateCamera(dt, sp);
  }

  updateCamera(dt, sp) {
    const cam = this.camera;
    if (this.world.fixedCamera) { cam.position.copy(this.world.fixedCamera.pos); cam.rotation.set(0, this.world.fixedCamera.yaw, 0); return; } // décor peint : caméra de la peinture
    if (this.override) {
      // plan rapproché JRPG : la caméra glisse vers la position donnée par le dialogue
      const o = this.override;
      cam.position.lerp(o.pos, 1 - Math.exp(-4 * dt));
      this.camTarget.lerp(o.look, 1 - Math.exp(-5 * dt));
      cam.lookAt(this.camTarget);
      cam.fov = damp(cam.fov, 38, 4, dt); cam.updateProjectionMatrix();
      return;
    }
    const tgt = this.pos.clone(); tgt.y += 1.5;
    this.camTarget.x = damp(this.camTarget.x, tgt.x, 14, dt);
    this.camTarget.z = damp(this.camTarget.z, tgt.z, 14, dt);
    this.camTarget.y = damp(this.camTarget.y, tgt.y, 8, dt);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    // évitement des murs : rayon du héros vers la caméra, on se place juste devant l'obstacle
    let want = this.dist;
    this.ray.set(this.camTarget, dir); this.ray.far = this.dist + 0.3; this.ray.near = 0.2;
    const hit = this.ray.intersectObjects(this.world.collision, true)[0];
    if (hit) want = Math.max(0.8, hit.distance - 0.3);
    // se rapproche vite (mur), s'éloigne doucement
    this.camDist = damp(this.camDist, want, want < this.camDist ? 20 : 3, dt);
    cam.position.copy(this.camTarget).addScaledVector(dir, this.camDist);
    cam.lookAt(this.camTarget);
    // champ de vision un peu plus large en courant
    const fov = 55 + Math.min(1, Math.max(0, (sp - this.walkSpeed) / (this.runSpeed - this.walkSpeed))) * 9;
    cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix();
  }
}
