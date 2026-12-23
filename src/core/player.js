// First-person body: walk (capsule vs BVH), float (zero g), seat (look only), none, or a full custom controller (rover).
import * as THREE from 'three';
import { MeshBVH } from '../../vendor/three-mesh-bvh.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const EYE = 1.68, R = 0.28;

export class Player {
  constructor(engine, input) {
    this.engine = engine; this.input = input; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.roll = 0;
    this.mode = 'none'; this.gravity = 9.81; this.inSuit = false; this.surface = 'concrete'; this.grounded = false; this.eye = EYE; this.bob = 0; this.stepAcc = 0; this.heightAt = null;
    this.controller = null; this.seat = null; this.bvh = null; this.dynamic = []; this.audio = null; this.landDip = 0; this.speedScale = 1; this.quat = new THREE.Quaternion();
    this.lookLocked = false;
  }
  place(p, yaw = 0, pitch = 0) { this.pos.set(...p); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = pitch; this.roll = 0; this.quat.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); this.landDip = 0; this.sync(0); }
  setController(c) { if (this.controller && this.controller.onExit) this.controller.onExit(); this.controller = c; if (c && c.onEnter) c.onEnter(); }

  setColliders(objs) {
    const geos = []; this.dynamic = [];
    objs.forEach((root) => { root.updateWorldMatrix(true, true); root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const add = (mat) => { const src = o.geometry, g = new THREE.BufferGeometry(); let pa = src.attributes.position;
        const arr = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { v1.fromBufferAttribute(pa, i).applyMatrix4(mat); arr[i * 3] = v1.x; arr[i * 3 + 1] = v1.y; arr[i * 3 + 2] = v1.z; }
        g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        const idx = src.index ? src.index.array : null, n = idx ? idx.length : pa.count, ia = new Uint32Array(n); for (let i = 0; i < n; i++) ia[i] = idx ? idx[i] : i;
        g.setIndex(new THREE.BufferAttribute(ia, 1)); geos.push(g); };
      if (o.isInstancedMesh) { const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); add(m.premultiply(o.matrixWorld)); } } else add(o.matrixWorld);
    }); });
    this.bvh = geos.length ? new MeshBVH(geos.length > 1 ? mergeGeometries(geos) : geos[0]) : null;
  }
  // moving colliders (doors, lifts): mesh with box-like shape, tested as an oriented box
  addDynamic(mesh) { if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox(); this.dynamic.push(mesh); return () => { this.dynamic = this.dynamic.filter((m) => m !== mesh); }; }

  raycast(origin, dir, far = 100) { if (!this.bvh) return null; const h = this.bvh.raycastFirst(new THREE.Ray(origin, dir), THREE.DoubleSide); return h && h.distance <= far ? h : null; }

  _collide(p, hBottom, hTop) { // capsule from p.y+hBottom+R to p.y+hTop-R; pushes p out, returns best ground normal y
    let ny = -1;
    const seg = new THREE.Line3(new THREE.Vector3(p.x, p.y + hBottom + R, p.z), new THREE.Vector3(p.x, p.y + hTop - R, p.z)), s0 = seg.start.clone(), box = new THREE.Box3();
    if (this.bvh) for (let it = 0; it < 3; it++) {
      let moved = false; box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.expandByScalar(R);
      this.bvh.shapecast({ intersectsBounds: (b) => b.intersectsBox(box), intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(seg, v1, v2);
        if (d < R) { const dep = R - d; v3.subVectors(v2, v1); if (d > 1e-6) v3.divideScalar(d); else tri.getNormal(v3); seg.start.addScaledVector(v3, dep); seg.end.addScaledVector(v3, dep); moved = true; ny = Math.max(ny, v3.y); }
      } });
      if (!moved) break;
    }
    for (const m of this.dynamic) {
      if (!m.visible) continue; m.updateWorldMatrix(true, false); const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), bb = m.geometry.boundingBox;
      for (let k = 0; k <= 4; k++) { v1.lerpVectors(seg.start, seg.end, k / 4); v2.copy(v1).applyMatrix4(inv); bb.clampPoint(v2, v3); v3.applyMatrix4(m.matrixWorld); v2.subVectors(v1, v3); const d = v2.length();
        if (d < R && d > 1e-6) { v2.multiplyScalar((R - d) / d); seg.start.add(v2); seg.end.add(v2); ny = Math.max(ny, v2.y / (R - d)); } }
    }
    p.add(s0.subVectors(seg.start, s0)); return ny;
  }

  update(dt, t) {
    const I = this.input;
    if (this.controller) { this.controller.update(dt, I, t); return; }
    if (this.mode === 'none') return;
    const mx = this.lookLocked || !I.enabled ? 0 : I.mouse.dx * I.sens, my = this.lookLocked || !I.enabled ? 0 : I.mouse.dy * I.sens;
    if (this.mode === 'float') return this._float(dt, mx, my);
    this.yaw -= mx; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - my));
    if (this.mode === 'seat') { const s = this.seat; if (s) { this.yaw = s.yaw + Math.max(-(s.limitYaw ?? 1.7), Math.min(s.limitYaw ?? 1.7, this.yaw - s.yaw)); this.pitch = Math.max(-(s.limitPitch ?? 1), Math.min(s.limitPitch ?? 1, this.pitch)); this.pos.set(...s.pos); this.pos.y -= EYE; this.eye = EYE; } this.sync(dt); return; }
    // walk
    const f = (I.down('KeyW') || I.down('ArrowUp') ? 1 : 0) - (I.down('KeyS') || I.down('ArrowDown') ? 1 : 0), s = (I.down('KeyD') || I.down('ArrowRight') ? 1 : 0) - (I.down('KeyA') || I.down('ArrowLeft') ? 1 : 0);
    const crouch = I.down('KeyC') || I.down('ControlLeft'), low = this.gravity < 6;
    // Shift runs, and so does tapping W twice until W is let go. Whoever keeps running straight on gets faster: a sprint on Earth, long low leaps on Mars
    this.clock = (this.clock || 0) + dt; if (I.pressed('KeyW')) { this.dash = this.clock - (this.tapW ?? -9) < 0.32; this.tapW = this.clock; } if (!I.down('KeyW')) this.dash = false;
    const run = I.down('ShiftLeft') || I.down('ShiftRight') || this.dash, going = run && f > 0 && !crouch && Math.hypot(this.vel.x, this.vel.z) > 3; this.haste = Math.max(0, Math.min(1, (this.haste || 0) + (going ? dt / 2.2 : -dt * 3)));
    const sp = (crouch ? 1.1 : run ? (low ? 5 + 4 * this.haste : 5 + 2.6 * this.haste) : 2.4) * this.speedScale * (f < 0 ? 0.75 : 1);
    const n = Math.hypot(f, s) || 1, sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = ((-sy * f + cy * s) / n) * sp, wz = ((-cy * f - sy * s) / n) * sp;
    const acc = this.grounded ? (low ? 5 : 11) : 1.4, k = 1 - Math.exp(-acc * dt);
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    if (I.pressed('Space') && this.grounded) { this.vel.y = low ? 2.7 : 3.1; this.grounded = false; this.jumped = 0.2; }
    this.jumped = Math.max(0, (this.jumped || 0) - dt);
    const steps = Math.min(8, Math.ceil(dt / 0.012)), h = dt / steps, wasG = this.grounded, vy0 = this.vel.y;
    for (let i = 0; i < steps; i++) {
      if (!this.grounded || this.jumped) this.vel.y -= this.gravity * h; else this.vel.y = -0.5;
      this.pos.addScaledVector(this.vel, h);
      // body capsule floats 0.32 above the feet, so steps and kerbs are climbed by the ground probe
      for (const f of this.crowd?.() || []) { const r = f.root; if (!r?.visible) continue; const dx = this.pos.x - r.position.x, dz = this.pos.z - r.position.z, d = Math.hypot(dx, dz); if (d < 0.45 && d > 1e-4 && Math.abs(this.pos.y - r.position.y) < 1.6) { const k = Math.min(0.45 - d, 2.5 * h) / d; this.pos.x += dx * k; this.pos.z += dz * k; } }
      this._collide(this.pos, 0.34, 1.78); let ground = -1e9;
      if (this.bvh && !this.jumped) { for (const [ox, oz] of [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) { v1.set(this.pos.x + ox, this.pos.y + 0.6, this.pos.z + oz); const hit = this.bvh.raycastFirst(new THREE.Ray(v1.clone(), v2.set(0, -1, 0).clone()), THREE.DoubleSide); if (hit && hit.distance < 1.2 && Math.abs(hit.face ? hit.face.normal.y : 1) > 0.55) ground = Math.max(ground, hit.point.y); } }
      for (const m of this.dynamic) if (m.userData.floor && !this.jumped) { v1.copy(this.pos); v2.copy(v1).applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).invert()); const bb = m.geometry.boundingBox; if (v2.x > bb.min.x && v2.x < bb.max.x && v2.z > bb.min.z && v2.z < bb.max.z) { const y = v3.set(v2.x, bb.max.y, v2.z).applyMatrix4(m.matrixWorld).y; if (y < this.pos.y + 0.5) ground = Math.max(ground, y); } }
      if (this.heightAt && !this.jumped) ground = Math.max(ground, this.heightAt(this.pos.x, this.pos.z));
      const snap = this.grounded ? 0.32 : 0.02;
      if (ground > -1e8 && this.pos.y <= ground + snap) { this.stepSmooth = (this.stepSmooth || 0) + (this.pos.y - ground); this.pos.y = ground; this.grounded = true; if (this.vel.y < 0) this.vel.y = 0; } else this.grounded = false;
    }
    if (!wasG && this.grounded && vy0 < -1) { this.landDip = Math.min(0.22, -vy0 * 0.045); if (this.audio) this._step(1.3); }
    if (this.pos.y < -400) { this.vel.set(0, 0, 0); this.pos.y = 5; }
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded) { this.stepAcc += hs * dt; const stride = run ? (low ? 2.1 : 1.45) * Math.max(1, hs / 4.6) ** 0.7 : low ? 1.1 : 0.84; if (this.stepAcc > stride) { this.stepAcc = 0; this._step(run ? 1 : 0.7); } this.bob += (hs / stride) * Math.PI * dt; }
    this.bobAmt = (this.bobAmt || 0) + ((this.grounded ? Math.min(1, hs / 2) : 0) - (this.bobAmt || 0)) * (1 - Math.exp(-8 * dt));
    this.landDip *= Math.exp(-7 * dt); this.stepSmooth = (this.stepSmooth || 0) * Math.exp(-14 * dt); this.stepSmooth = Math.max(-0.4, Math.min(0.4, this.stepSmooth));
    this.eye += ((crouch ? 1.05 : EYE) - this.eye) * (1 - Math.exp(-9 * dt));
    this.sync(dt);
  }
  _step(v) { if (this.audio && this.audio.footstep) this.audio.footstep(typeof this.surface === 'function' ? this.surface(this.pos) : this.surface, this.inSuit, v); }

  _float(dt, mx, my) {
    const I = this.input, q = this.quat; q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-my, -mx, 0, 'YXZ')));
    // drift back upright, slowly, so nobody gets lost
    const right = v1.set(1, 0, 0).applyQuaternion(q), rollErr = Math.asin(Math.max(-1, Math.min(1, right.y))), up = v2.set(0, 1, 0).applyQuaternion(q); if (up.y > -0.2) q.multiply(new THREE.Quaternion().setFromAxisAngle(v3.set(0, 0, 1), -rollErr * (1 - Math.exp(-1.2 * dt))));
    const a = 1.9, d = new THREE.Vector3((I.down('KeyD') ? 1 : 0) - (I.down('KeyA') ? 1 : 0), 0, (I.down('KeyS') ? 1 : 0) - (I.down('KeyW') ? 1 : 0)).applyQuaternion(q); d.y += (I.down('Space') ? 1 : 0) - (I.down('KeyC') || I.down('ControlLeft') ? 1 : 0);
    this.vel.addScaledVector(d, a * dt); this.vel.multiplyScalar(Math.exp(-0.9 * dt)); if (this.vel.length() > 1.7) this.vel.setLength(1.7);
    this.pos.addScaledVector(this.vel, dt); const b = this.pos.clone(); this._collide(this.pos, 1.28, 1.95); const push = b.subVectors(this.pos, b); if (push.lengthSq() > 1e-8) { push.normalize(); const vn = this.vel.dot(push); if (vn < 0) this.vel.addScaledVector(push, -vn * 1.25); }
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); this.yaw = e.y; this.pitch = e.x; this.eye = EYE;
    const c = this.engine.camera; c.position.set(this.pos.x, this.pos.y + EYE, this.pos.z); c.quaternion.copy(q);
  }

  sync() {
    const c = this.engine.camera, b = this.bobAmt || 0, amp = this.gravity < 6 ? 1.5 : 1;
    c.position.set(this.pos.x, this.pos.y + this.eye - this.landDip + (this.stepSmooth || 0) + Math.abs(Math.sin(this.bob)) * 0.026 * b * amp, this.pos.z);
    c.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, Math.sin(this.bob) * 0.0032 * b * amp + this.roll, 'YXZ'));
    c.position.addScaledVector(v1.set(1, 0, 0).applyQuaternion(c.quaternion), Math.sin(this.bob) * 0.012 * b * amp);
  }
}
void UP;
