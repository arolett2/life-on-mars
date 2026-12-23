// Test scene for people.js: line-up, portraits, talking pair, walkers, seated and floating people, suits in hard sun.  views: see bottom.
import * as THREE from 'three';
export default { id: '_people', async load(ctx) {
  const s = new THREE.Scene(), M = (n, o) => ctx.mats.getMat(n, o), P = ctx.people, only = new URLSearchParams(location.search).get('only'); await ctx.mats.preload(['plaster', 'concrete_floor', 'mars_sand']);
  // --- a plain studio room, 14 x 4 x 9 m, one big window-like softbox left, a warm lamp right
  const room = new THREE.Group(); s.add(room); const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); const uv = b.geometry.attributes.uv; const dim = Math.max(w, d); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * dim, uv.getY(i) * (h > 1 ? h : Math.min(w, d))); b.position.set(x, y, z); b.receiveShadow = true; room.add(b); return b; };
  const wall = M('plaster@8f8a80'); box(14, 0.2, 9, M('concrete_floor'), 0, -0.1, 0); box(14, 0.2, 9, wall, 0, 4.1, 0); box(14, 4, 0.2, wall, 0, 2, -4.6); box(14, 4, 0.2, wall, 0, 2, 4.6); box(0.2, 4, 9, wall, -7.1, 2, 0); box(0.2, 4, 9, wall, 7.1, 2, 0);
  const em = (w, h, c, k, x, y, z, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); room.add(m); };
  em(3.2, 2.2, '#dfe9ff', 7, -4.2, 2.6, 4.4, Math.PI); em(1.2, 1.2, '#ffc58a', 6, 5.5, 2.4, 4.4, Math.PI); em(3, 0.5, '#fff0dc', 7, 0, 3.98, 0.5, 0, Math.PI / 2);
  const hemi = new THREE.HemisphereLight('#aab4c8', '#5a5048', 1.0); s.add(hemi); // stands in for bounce light while the probe is taken
  const L = new THREE.SpotLight('#dfe9ff', 130, 0, 0.9, 0.8, 2); L.position.set(-4.2, 2.8, 4.2); L.target.position.set(0, 1.2, -1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.radius = 6; L.shadow.bias = -0.0006; L.shadow.normalBias = 0.01; s.add(L, L.target);
  const R = new THREE.PointLight('#ffc58a', 9, 0, 2); R.position.set(5.3, 2.4, 4.0); s.add(R);
  const probe = await ctx.engine.captureProbe(s, { pos: [0, 1.6, 0.5], min: [-7, 0, -4.5], max: [7, 4, 4.5] }); hemi.intensity = 0;
  (await import('../core/shading.js')).applyProbe(room, probe);
  // --- Mars yard at z = -60
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), M('mars_sand', { triplanar: true })); yard.position.set(0, 0, -60); yard.receiveShadow = true; s.add(yard);
  const sun = new THREE.DirectionalLight('#fff1df', 0); sun.position.set(18, 16, -40); sun.target.position.set(0, 0, -60); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; s.add(sun, sun.target);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(55, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ float h = normalize(d).y; gl_FragColor = vec4(mix(vec3(.75,.52,.36), vec3(.30,.20,.15), smoothstep(0.,.7,h)) * (h < 0. ? .45 : 1.), 1.); }' })); sky.material.onBeforeCompile = () => {}; sky.position.set(0, 0, -60); s.add(sky);
  room.visible = false; sun.intensity = 6; const mp = await ctx.engine.captureProbe(s, { pos: [0, 1.5, -60] }); sun.intensity = 0; room.visible = true; yard.material.envMap = mp.texture;

  const main = ['teo', 'marguerite', 'pavlenko', 'lida', 'whitlock', 'anton', 'vera'], folk = [...Array(8)].map((_, i) => 'citizen_0' + (i + 1)).concat([...Array(4)].map((_, i) => 'crew_0' + (i + 1)));
  const want = (id) => !only || only.split(',').includes(id), sp = (id, o) => (want(id) ? P.spawnPerson(ctx, id, { parent: s, probe, ...o }).catch((e) => { console.error(id, e); return null; }) : null), views = {}, ppl = {};
  await P.preloadPeople([...main, ...folk].filter(want)).catch((e) => console.error(e));
  const F = Math.PI; // facing +Z, towards the cameras
  for (let i = 0; i < main.length; i++) { const x = (i - 3) * 1.0; ppl[main[i]] = await sp(main[i], { pos: [x, 0, -1.2], yaw: F, anim: 'idle' }); views[main[i]] = { pos: [x - 0.12, main[i] === 'vera' ? 1.56 : ['marguerite', 'lida'].includes(main[i]) ? 1.60 : 1.68, -0.42], yaw: -0.12, pitch: 0, fov: 34 }; }
  for (let i = 0; i < folk.length; i++) await sp(folk[i], { pos: [(i - 5.5) * 1.05, 0, -3.4], yaw: F, anim: 'wait' });
  views.lineup = { pos: [0, 1.5, 2.3], yaw: 0, pitch: -0.12, fov: 72 }; views.folk = { pos: [-3, 1.5, -0.2], yaw: 0, pitch: -0.13, fov: 62 }; views.folk2 = { pos: [3, 1.5, -0.2], yaw: 0, pitch: -0.13, fov: 62 };
  const a = await sp('lida', { pos: [-1.6, 0, 2.2], yaw: -F / 2 }), b = await sp('whitlock', { pos: [-0.5, 0, 2.2], yaw: F / 2 }); if (a && b) { a.talk(true); b.play('listen'); a.lookAt(b.headPos()); b.lookAt(a.headPos()); } views.talk = { pos: [-1.05, 1.55, 3.9], yaw: 0, pitch: -0.12, fov: 50 };
  const w = await sp('citizen_02', { pos: [-5, 0, 1.4], yaw: 0 }); w?.walkTo([[5, 0, 1.4], [5, 0, 0.4], [-5, 0, 0.4], [-5, 0, 1.4]], { loop: true }); const w2 = await sp('citizen_03', { pos: [2, 0, 0.6], yaw: 0 }); w2?.walkTo([[-5, 0, 0.5], [4, 0, 1.2]], { loop: true }); views.walk = { pos: [0, 1.5, 4.3], yaw: 0, pitch: -0.12, fov: 62 };
  await sp('citizen_06', { pos: [-5.4, 0, 2.4], yaw: -F / 2, seat: 0.45 }); await sp('vera', { pos: [-5.4, 0, 3.4], yaw: -F / 2, anim: 'sit_table' }); await sp('anton', { pos: [-3.2, 0, 3.6], yaw: F / 2, anim: 'work' }); views.sit = { pos: [-3.4, 1.4, 1.2], yaw: 2.3, pitch: -0.2, fov: 60 };
  await sp('marguerite', { pos: [2.2, 0.35, 3.4], yaw: F * 0.9, anim: 'float' }); views.float = { pos: [2.0, 1.45, 4.45], yaw: 0, pitch: -0.05, fov: 88 };
  const row = [['citizen_04', 'lean'], ['citizen_01', 'drink'], ['crew_03', 'work_table'], ['citizen_07', 'think'], ['crew_01', 'crouch'], ['pavlenko', 'clipboard']]; for (let i = 0; i < row.length; i++) await sp(row[i][0], { pos: [1.2 + i * 0.95, 0, 0.4], yaw: F, anim: row[i][1] });
  views.poses = { pos: [3.6, 1.45, 3.3], yaw: 0, pitch: -0.2, fov: 62 }; views.lean = { pos: [0.4, 1.3, 1.6], yaw: -0.75, pitch: -0.15, fov: 62 };
  for (let i = 0; i < 3; i++) { const p = await sp('suited_0' + (i + 1), { pos: [(i - 1) * 1.25, 0, -60 - (i % 2) * 0.5], yaw: F + (i - 1) * 0.5, anim: 'idle', probe: mp }); if (i === 2) p?.walkTo([[3, 0, -57], [3, 0, -63]], { loop: true }); }
  views.suitlow = { pos: [0.55, 0.75, -58.5], yaw: 0.35, pitch: -0.18, fov: 45, setup: null }; views.suitback = { pos: [-2.9, 1.5, -62.2], yaw: -2.35, pitch: -0.18, fov: 48, setup: null };
  const outside = () => { sun.intensity = 6; L.intensity = 0; R.intensity = 0; }, inside = () => { sun.intensity = 0; L.intensity = 130; R.intensity = 5; }; for (const k in views) views[k].setup = inside; views.suitlow.setup = views.suitback.setup = outside;
  views.suit = { pos: [0.3, 1.55, -56.6], yaw: 0.08, pitch: -0.17, fov: 48, setup: outside }; views.suitclose = { pos: [-0.75, 1.65, -58.75], yaw: 0.4, pitch: -0.06, fov: 45, setup: outside };
  for (const k in views) { const f = views[k].setup || inside; views[k].setup = () => { f(); for (let i = 0; i < 45; i++) P.update(1 / 30); }; }
  return { scene: s, look: { exposure: 1, auto: [-3, 3], bloom: 0.06, vignette: 0.15 }, views, spawns: { default: { pos: [0, 0, 3], yaw: 0 } }, sun, update() {}, dispose() {} };
} };
