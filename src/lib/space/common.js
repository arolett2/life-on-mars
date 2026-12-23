// Shared helpers: textures that fill in when loaded, vectors, GLSL noise, soft particles.
import * as THREE from 'three';
import { G } from '../../core/shading.js';

export const v3 = (v, d = [0, 1, 0]) => (v && v.isVector3 ? v.clone() : new THREE.Vector3(...(v || d)));
export const col = (c, d = [1, 1, 1]) => (c && c.isColor ? c.clone() : typeof c === 'number' || typeof c === 'string' ? new THREE.Color(c) : new THREE.Color().setRGB(...(c || d)));
export const U = (value) => ({ value });
const url = (f) => new URL('../../../assets/space/' + f, import.meta.url).href;

const cache = new Map();
// load('x.webp', {srgb, wrap}) -> {tex, ready}. The texture object exists at once and is shared; never dispose it.
export function load(file, { srgb = false } = {}) {
  let e = cache.get(file); if (e) return e;
  if (file === 'noise3.bin') {
    const tex = new THREE.Data3DTexture(new Uint8Array(4).fill(128), 1, 1, 1);
    tex.format = THREE.RGBAFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.needsUpdate = true;
    e = { tex, ready: bin(file).then((b) => { const n = Math.round(Math.cbrt(b.byteLength / 4)); tex.dispose(); tex.image = { data: new Uint8Array(b), width: n, height: n, depth: n }; tex.needsUpdate = true; return tex; }) };
  } else if (file.endsWith('.bin')) e = { tex: null, ready: bin(file) };
  else {
    const tex = new THREE.Texture(); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = /noise|puff/.test(file) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    e = { tex, ready: new THREE.ImageLoader().loadAsync(url(file)).then((img) => { tex.image = img; tex.needsUpdate = true; return tex; }).catch((err) => { console.warn('space texture missing: ' + file, err); return tex; }) };
  }
  cache.set(file, e); return e;
}
async function bin(f) { const r = await fetch(url(f)); if (!r.ok) throw new Error('space data missing: ' + f); return r.arrayBuffer(); }

export const NOISE = `
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float hg(float c, float g){ float g2 = g*g; return .0795775 * (1. - g2) / pow(max(1. + g2 - 2.*g*c, 1e-4), 1.5); }
`;
// engine fog for additive or premultiplied effects: FOG_K(worldPos) = how much of the effect survives; FOG_C its colour
export const FOG_PARS = THREE.ShaderChunk.fog_pars_fragment;
// Custom shaders skip the lit-material patches, but one that takes part in fog still needs the shared fog settings: without them they read 0, and pow(0, 0) is not a number on Apple graphics chips (a black sea).
export const noopCompile = function (s) { if (this.fog) for (const k in G) if (k.startsWith('uFog')) s.uniforms[k] = G[k]; };
