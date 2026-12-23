// A tiling 3D "cauliflower" noise, drawn once on the graphics chip at load: heaps of round bumps with sharp creases between them, at three sizes.
// r: big bumps, 5 to a tile. g: 12 to a tile. b: 27 to a tile, each value 0 (crease) to 1 (top). a: soft drift noise for warping.
import * as THREE from 'three';
export const N3 = 128;
export function makeBillow(engine) {
  const rt = new THREE.WebGL3DRenderTarget(N3, N3, N3, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false }), t = rt.texture;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const m = engine.passMaterial(`uniform float uZ;
    vec3 h3(vec3 p){ uvec3 q = uvec3(ivec3(p) + 64); q = q * 1664525u + 1013904223u; q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y; q ^= q >> 16u; q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y; return vec3(q & 0xffffu) / 65535.; }
    float bumps(vec3 p, float n, float sd){ p *= n; vec3 i = floor(p), f = p - i; float b = 0.;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(x, y, z), c = mod(i + o, n) + sd * 7.; vec3 r = h3(c); float R = .72 + .42 * fract(r.x * 7.13 + r.y * 3.7); vec3 d = o + .5 + (r - .5) * .86 - f; float q = 1. - dot(d, d) / (R * R); if (q > 0.) b = max(b, sqrt(q) * (R / 1.14)); }
      return b; }
    float g3(vec3 p, float n){ p *= n; vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); float s = 0.;
      for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2); vec3 g = h3(mod(i + o, n) + 31.) * 2. - 1.; vec3 w = mix(1. - u, u, o); s += dot(g, f - o) * w.x * w.y * w.z; } return s; }
    void main(){ vec3 p = vec3(vUv, uZ); vec3 w = vec3(g3(p, 6.), g3(p + .37, 6.), g3(p + .71, 6.)) * .05;
      gl_FragColor = vec4(bumps(p + w, 5., 1.), bumps(p + w * .6, 12., 2.), bumps(p + w * .3, 27., 3.), clamp(.5 + .6 * g3(p, 4.) + .35 * g3(p + .5, 9.) + .2 * g3(p + .25, 19.), 0., 1.)); }`, { uZ: { value: 0 } });
  const r = engine.renderer; engine.fsMesh.material = m; m.uniforms.uRes.value.set(N3, N3);
  for (let i = 0; i < N3; i++) { m.uniforms.uZ.value = (i + 0.5) / N3; r.setRenderTarget(rt, i); r.render(engine.fsScene, engine.fsCam); }
  r.setRenderTarget(null); const gl = r.getContext(), h = r.properties.get(t).__webglTexture; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_3D, h); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); r.state.unbindTexture();
  m.dispose(); return rt;
}
