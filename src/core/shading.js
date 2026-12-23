// Shared shading patches. Every lit material in the game must run through basePatch.
//  - height fog with sun in-scatter (scene.fog = new THREE.FogExp2() switches it on; values come from engine.look.fog)
//  - lightmaps replace image-based diffuse, so baked light is never double counted
//  - LM_FULL: baked materials take only SPECULAR from real-time point/spot lights (their diffuse is in the bake)
//  - box-projected local reflection probes (material.userData.probeBox = {min,max,pos})
// Custom materials: mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); ...your edits... } and set customProgramCacheKey.
import * as THREE from 'three';

export const G = {
  uFogDensity: { value: 0 }, uFogHeight: { value: 1000 }, uFogBase: { value: 0 },
  uFogColor: { value: new THREE.Color(0.5, 0.35, 0.25) }, uFogSun: { value: new THREE.Color(1, 0.8, 0.6) },
  uFogSunDir: { value: new THREE.Vector3(0, 1, 0) }, uFogG: { value: 8 }, uFogMax: { value: 1 },
  uTime: { value: 0 },
};

const C = THREE.ShaderChunk;
// The light map is many small islands in one picture. At the rim of a triangle a smoothed (MSAA) pixel may sample outside the triangle, which lands in the neighbour: thin dark and bright lines on every edge. Centroid sampling stays inside.
for (const k of ['uv_pars_vertex', 'uv_pars_fragment']) C[k] = C[k].replace('varying vec2 vLightMapUv;', 'centroid varying vec2 vLightMapUv;');
C.fog_pars_vertex = `#ifdef USE_FOG
  varying vec3 vFogWorld;
#endif`;
C.fog_vertex = `#ifdef USE_FOG
  vFogWorld = (inverse(viewMatrix) * mvPosition).xyz;
#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
  varying vec3 vFogWorld;
  uniform vec3 fogColor; uniform float fogDensity;
  uniform float uFogDensity, uFogHeight, uFogBase, uFogG, uFogMax;
  uniform vec3 uFogColor, uFogSun, uFogSunDir;
  vec4 heightFog(vec3 wp) {
    vec3 d = wp - cameraPosition; float L = length(d); vec3 v = d / max(L, 1e-4);
    float H = max(uFogHeight, 1e-3), y0 = (cameraPosition.y - uFogBase) / H, k = d.y / H;
    float integ = abs(k) > 1e-3 ? (1.0 - exp(-clamp(k, -40.0, 40.0))) / k : 1.0;
    float od = uFogDensity * L * exp(-clamp(y0, -20.0, 40.0)) * integ;
    float a = min(1.0 - exp(-od), uFogMax);
    float s = pow(max(dot(v, uFogSunDir), 1e-4), max(uFogG, 1e-3));
    return vec4(uFogColor + uFogSun * s, a);
  }
#endif`;
C.fog_fragment = `#ifdef USE_FOG
  { vec4 hf = heightFog(vFogWorld); gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb, hf.a); }
#endif`;

C.lights_fragment_maps = C.lights_fragment_maps
  .replace('#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )',
    '#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV ) && !defined( USE_LIGHTMAP )')
  + `
#if defined( USE_LIGHTMAP ) && defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && defined( LM_SPEC_OCC )
  { // reflections fade where the bake says no light arrives
    float lmL = dot(lightMapIrradiance, vec3(0.3333));
    vec3 e0 = getIBLIrradiance(geometryNormal); float eL = dot(e0, vec3(0.3333)) + 1e-4;
    radiance *= mix(clamp(lmL / eL, 0.12, 1.6), 1.0, 0.25);
  }
#endif`;

C.lights_physical_pars_fragment = C.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `#ifdef LM_FULL
	if (gBakedLight < 0.5) reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	#else
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	#endif`).replace('void RE_Direct_Physical(', 'float gBakedLight = 0.0;\nvoid RE_Direct_Physical(');
// point and spot loops are "baked", directional is real time
C.lights_fragment_begin = C.lights_fragment_begin
  .replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#ifdef LM_FULL\n gBakedLight = 1.0;\n#endif\n#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )')
  .replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#ifdef LM_FULL\n gBakedLight = 0.0;\n#endif\n#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )')
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );
		#ifdef LM_FULL
			gLampSize = .5 * LAMP_R / max(length(pointLight.position - geometryPosition), LAMP_R);
		#endif`);
// On baked surfaces a point light only draws the shine of a lamp. A lamp is not a point: shades and globes are LAMP_R metres wide, so its mirror image is as wide and as much paler
// (without this, waxed floors and stair undersides showed a small white disc). Half strength: the reflection probe has already photographed the lamp itself.
C.lights_physical_pars_fragment = C.lights_physical_pars_fragment.replace('float gBakedLight = 0.0;', '#ifndef LAMP_R\n#define LAMP_R .22\n#endif\nfloat gBakedLight = 0.0, gLampSize = 0.0;')
  .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', `#ifdef LM_FULL
	if (gBakedLight > 0.5) { PhysicalMaterial wide = material; float a0 = max(material.roughness * material.roughness, .002), a1 = min(a0 + gLampSize, 1.0); wide.roughness = sqrt(a1); reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, wide ) * (a0 / a1) * (a0 / a1) * .5 * smoothstep(-.7, -.2, dot(geometryNormal, viewMatrix[1].xyz)); /* lamps have a lid: no mirror image on ceilings */ }
	else
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );`);
// light maps written in two pictures (see core/set.js, tools/bl/lmpack.py): colour in rgb (square root), brightness in alpha (sRGB curve)
C.lights_fragment_maps = C.lights_fragment_maps.replace('vec3 lightMapIrradiance', `#ifdef LM_SPLIT
			{ float q = lightMapTexel.a; lightMapTexel.rgb *= lightMapTexel.rgb * (q <= .04045 ? q / 12.92 : pow((q + .055) / 1.055, 2.4)); }
		#endif
		vec3 lightMapIrradiance`);

C.envmap_physical_pars_fragment = C.envmap_physical_pars_fragment
  .replace('vec3 getIBLIrradiance(', `#ifdef BOX_PROJ
	uniform vec3 uPbMin, uPbMax, uPbPos;
	vec3 boxProj(vec3 R) {
		vec3 wp = cameraPosition + inverseTransformDirection(-vViewPosition, viewMatrix) * length(vViewPosition);
		vec3 a = (uPbMax - wp) / R, b = (uPbMin - wp) / R, m = max(a, b);
		float t = max(min(min(m.x, m.y), m.z), 0.0);
		return normalize(wp + R * t - uPbPos);
	}
	#endif
	vec3 getIBLIrradiance(`)
  .replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
    `#ifdef BOX_PROJ
				reflectVec = normalize(mix(boxProj(reflectVec), reflectVec, roughness * roughness));
			#endif
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );`);

export function basePatch(shader) {
  for (const k in G) shader.uniforms[k] = G[k];
  const pb = this && this.userData && this.userData.probeBox;
  if (pb) {
    shader.uniforms.uPbMin = { value: pb.min }; shader.uniforms.uPbMax = { value: pb.max }; shader.uniforms.uPbPos = { value: pb.pos };
  }
}
// default for every material that does not override it
THREE.Material.prototype.onBeforeCompile = basePatch;

// Assign a reflection probe (see engine.captureProbe) to everything under root. Materials are cloned per probe.
const probeClones = new Map();
export function applyProbe(root, probe, intensity = 1) {
  const swap = (m) => {
    if (!m || !m.isMeshStandardMaterial) return m;
    const key = m.uuid + probe.id;
    let c = probeClones.get(key);
    if (!c) {
      c = cloneMaterial(m);
      c.envMap = probe.texture; c.envMapIntensity = intensity;
      if (probe.box) { c.defines = { ...c.defines, BOX_PROJ: '' }; c.userData.probeBox = probe.box; }
      probeClones.set(key, c);
    }
    return c;
  };
  root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
}
export function clearProbes() { probeClones.forEach((m) => m.dispose()); probeClones.clear(); }

// Material.clone() that keeps shader hooks
export function cloneMaterial(m) {
  const ud = m.userData; m.userData = {};
  const c = m.clone(); m.userData = ud; c.userData = { ...ud };
  if (Object.hasOwn(m, 'onBeforeCompile')) c.onBeforeCompile = m.onBeforeCompile;
  if (Object.hasOwn(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey;
  c.defines = { ...(m.defines || {}) };
  return c;
}
export function setFogLook(f, fogSunDir) {
  if (!f) { G.uFogDensity.value = 0; return; }
  G.uFogDensity.value = f.density ?? 0; G.uFogHeight.value = f.height ?? 1000; G.uFogBase.value = f.base ?? 0;
  G.uFogColor.value.setRGB(...(f.color ?? [0.5, 0.5, 0.5])); G.uFogSun.value.setRGB(...(f.sun ?? [0, 0, 0]));
  G.uFogG.value = f.g ?? 8; G.uFogMax.value = f.max ?? 1;
  if (fogSunDir) G.uFogSunDir.value.copy(fogSunDir).normalize(); else if (f.sunDir) G.uFogSunDir.value.set(...f.sunDir).normalize();
}
