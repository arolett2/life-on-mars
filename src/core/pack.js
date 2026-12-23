// The published build joins small files that are loaded together (tools/pack.mjs). This serves them back to fetch() and to three's image loader by their normal path.
// In development window.LOM_PACKS is not set and every file is read directly.
import * as THREE from 'three';
export async function initPacks() {
  if (!window.LOM_PACKS) return;
  const base = new URL('../../', import.meta.url).href, realFetch = window.fetch.bind(window), index = await realFetch(base + 'packs/index.json').then((r) => r.json()).catch(() => ({})), open = new Map();
  const key = (u) => { const full = new URL(u, location.href).href; return full.startsWith(base) ? full.slice(base.length).split('?')[0] : null; };
  const read = async (k) => { const [pack, off, len, type] = index[k]; if (!open.has(pack)) open.set(pack, realFetch(base + 'packs/' + pack).then((r) => { if (!r.ok) throw new Error(pack + ' ' + r.status); return r.blob(); })); return (await open.get(pack)).slice(off, off + len, type); };
  window.fetch = async (input, init) => { const k = key(input instanceof Request ? input.url : String(input)); return k && index[k] ? new Response(await read(k), { status: 200, headers: { 'content-type': index[k][3] } }) : realFetch(input, init); };
  const load = THREE.ImageLoader.prototype.load;
  THREE.ImageLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    const k = key((this.path || '') + url); if (!k || !index[k]) return load.call(this, url, onLoad, onProgress, onError);
    read(k).then((b) => { const u = URL.createObjectURL(b), p = this.path; this.path = ''; load.call(this, u, (img) => { onLoad?.(img); setTimeout(() => URL.revokeObjectURL(u), 5000); }, undefined, onError); this.path = p; }, (e) => onError?.(e));
  };
}
