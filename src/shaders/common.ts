/** GLSL snippets reused by several materials. */

export const COMMON_UNIFORMS_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec2 uFade;
uniform vec3 uSunDir;
uniform float uNeonGain;
uniform float uPower;
uniform vec3 uHaze;

/* Last line of defence before bloom: a single NaN / Inf pixel gets spread by
   the bloom mip chain into a huge black block (half the screen). min/max
   return the non-NaN operand on GPUs (D3D / ANGLE included), so this both
   scrubs NaN and caps runaway HDR values. */
vec3 safeColor(vec3 c) {
  return min(max(c, vec3(0.0)), vec3(48.0));
}
`;

export const HASH_GLSL = /* glsl */ `
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
`;

/** Anti-aliased line: 1 when distance `d` < `w`, smooth falloff of ~1.5px. */
export const LINE_GLSL = /* glsl */ `
float lineAA(float d, float w) {
  float fw = max(fwidth(d), 1e-4);
  return 1.0 - smoothstep(w, w + fw * 1.5, d);
}
/* Energy-conserving line: once thinner than a pixel it dims instead of
   growing, so distant buildings do not turn into solid blobs of neon. */
float lineE(float d, float w) {
  float fw = max(fwidth(d), 1e-4);
  float ww = max(w, fw * 0.75);
  float cov = 1.0 - smoothstep(ww, ww + fw, d);
  return cov * clamp(w / ww, 0.07, 1.0);
}
`;

/** Exponential-squared distance fog combined with a radial fade of the city edge. */
export const FOG_GLSL = /* glsl */ `
float fogFactor(vec3 worldPos) {
  float dist = distance(worldPos, cameraPosition);
  float fd = uFogDensity * dist;
  float f = 1.0 - exp(-fd * fd);
  float radial = smoothstep(uFade.x, uFade.y, length(worldPos.xz));
  return clamp(max(f, radial), 0.0, 1.0);
}

/* Fog colour seen along the view ray: warmer (pink) when looking towards the
   synthwave sun, so distant silhouettes melt into the same haze as the sky. */
vec3 fogColorAt(vec3 worldPos) {
  vec2 dir = normalize(worldPos.xz - cameraPosition.xz + 1e-4);
  float towardSun = max(dot(dir, normalize(uSunDir.xz)), 0.0);
  return uFogColor + uHaze * pow(towardSun, 5.0) * 0.28;
}
`;

/**
 * Power-on wave: when the city boots, the neon switches on in a ring that
 * expands from downtown (uPower = ring radius in metres, huge once done).
 * Returns the light multiplier, with a brief overshoot right on the wavefront.
 */
export const POWER_GLSL = /* glsl */ `
float powerOn(vec3 worldPos) {
  float r = length(worldPos.xz);
  float on = 1.0 - smoothstep(uPower - 36.0, uPower, r);
  float k = (r - uPower + 10.0) / 9.0;
  float front = exp(-k * k);
  return on + front * 1.6;
}
`;
