import { COMMON_UNIFORMS_GLSL, FOG_GLSL, HASH_GLSL, LINE_GLSL, POWER_GLSL } from './common';

/* ========================================================================== */
/* Flying cars: camera-facing light trails moved entirely on the GPU          */
/* ========================================================================== */

export const skyCarVertexShader = /* glsl */ `
uniform float uTime;
attribute vec4 aLane;   // axis (0 = along X), coord, height, halfLength
attribute vec4 aMotion; // signed speed, offset, trail length, seed
attribute vec3 aAccent;
varying float vAlong;
varying float vAcross;
varying float vEndFade;
varying vec3 vAccent;
varying vec3 vWorld;
varying float vSeed;
void main() {
  float halfLen = aLane.w;
  float dir = aMotion.x < 0.0 ? -1.0 : 1.0;
  float s = (mod(aMotion.y + uTime * abs(aMotion.x), halfLen * 2.0) - halfLen) * dir;
  vec3 along = aLane.x < 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 lateral = aLane.x < 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 centre = along * s + lateral * aLane.y + vec3(0.0, aLane.z, 0.0);
  centre.y += sin(uTime * 0.7 + aMotion.w * 6.0) * 0.35; // gentle hover
  // ribbon that always shows its broad side to the camera
  vec3 toCam = normalize(cameraPosition - centre);
  vec3 c = cross(along, toCam);
  float cl = length(c);
  vec3 side = cl > 1e-3 ? c / cl : vec3(0.0, 1.0, 0.0);
  vec3 world = centre + along * dir * (position.x * aMotion.z) + side * (position.y * 0.75);
  vAlong = position.x + 0.5; // 1 = nose
  vAcross = position.y * 2.0;
  vEndFade = 1.0 - smoothstep(halfLen - 30.0, halfLen, abs(s));
  vAccent = aAccent;
  vSeed = aMotion.w;
  vWorld = world;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const skyCarFragmentShader = /* glsl */ `
${COMMON_UNIFORMS_GLSL}
varying float vAlong;
varying float vAcross;
varying float vEndFade;
varying vec3 vAccent;
varying vec3 vWorld;
varying float vSeed;
${FOG_GLSL}
${POWER_GLSL}
void main() {
  float w = 1.0 - smoothstep(0.15, 1.0, abs(vAcross));
  float tail = pow(clamp(vAlong, 0.0, 1.0), 2.6);
  float nose = smoothstep(0.86, 0.99, vAlong);
  // navigation blink on some cars
  float blink = step(0.7, fract(uTime * 1.3 + vSeed)) * step(0.5, fract(vSeed * 7.3));
  vec3 c = vAccent * tail * 1.5 + vec3(1.0, 0.96, 1.0) * nose * (2.0 + blink * 1.8);
  c *= w * vEndFade * uNeonGain * (1.0 - fogFactor(vWorld)) * powerOn(vWorld);
  gl_FragColor = vec4(safeColor(c), 1.0);
  #include <colorspace_fragment>
}
`;

/* ========================================================================== */
/* Maglev: glowing rails + train cars positioned from time on the GPU         */
/* ========================================================================== */

export const maglevVertexShader = /* glsl */ `
uniform float uTime;
attribute vec4 aTrack; // axis, coord, base height, halfLength
attribute vec4 aCar;   // signed speed, offset, kind (0 rail, 1 car, 2 lead car), seed
attribute vec3 aSize;  // length, height, width
attribute vec3 aAccent;
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vNormalObj;
varying vec3 vWorld;
varying vec3 vAccent;
varying vec4 vCar;
void main() {
  float halfLen = aTrack.w;
  float dir = aCar.x < 0.0 ? -1.0 : 1.0;
  float s = aCar.z > 0.5 ? (mod(aCar.y + uTime * abs(aCar.x), halfLen * 2.0) - halfLen) * dir : 0.0;
  vec3 along = aTrack.x < 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 lateral = aTrack.x < 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 lp = position * aSize; // x = forward, y = up, z = across
  // a soft sway, like riding on a magnetic cushion
  float sway = aCar.z > 0.5 ? sin(uTime * 2.1 + aCar.y * 0.13) * 0.05 : 0.0;
  vec3 world = along * (s + lp.x * dir) + lateral * (aTrack.y + lp.z) + vec3(0.0, aTrack.z + lp.y + sway, 0.0);
  vLocal = lp;
  vSize = aSize;
  vNormalObj = normal;
  vWorld = world;
  vAccent = aAccent;
  vCar = aCar;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

export const maglevFragmentShader = /* glsl */ `
${COMMON_UNIFORMS_GLSL}
varying vec3 vLocal;
varying vec3 vSize;
varying vec3 vNormalObj;
varying vec3 vWorld;
varying vec3 vAccent;
varying vec4 vCar;
${HASH_GLSL}
${LINE_GLSL}
${FOG_GLSL}
${POWER_GLSL}
void main() {
  vec3 n = vNormalObj;
  vec3 L = vLocal;
  vec3 S = vSize;
  float kind = vCar.z;
  vec3 col = vec3(0.012, 0.008, 0.035);
  vec3 glow = vec3(0.0);

  if (kind < 0.5) {
    // rail: energy pulses travelling along the beam
    float pulse = pow(0.5 + 0.5 * sin(L.x * 0.07 - uTime * 3.2 + vCar.w), 14.0);
    glow = vAccent * (0.45 + 2.6 * pulse) * (n.y < -0.5 ? 0.6 : 1.0);
  } else {
    float u = L.x;            // forward
    float y = L.y;            // up, 0 .. height
    float halfL = S.x * 0.5;
    if (abs(n.z) > 0.5) {
      // side: a continuous window band split into panes + accent stripe
      float band = smoothstep(1.05, 1.15, y) * (1.0 - smoothstep(2.05, 2.15, y));
      float fu = fract((u + halfL) / 1.5);
      float pane = smoothstep(0.08, 0.14, fu) * (1.0 - smoothstep(0.86, 0.92, fu));
      float ends = step(0.7, halfL - abs(u));
      float flick = 0.85 + 0.15 * hash12(vec2(floor((u + halfL) / 1.5), vCar.w));
      glow += vec3(0.78, 0.95, 1.0) * band * pane * ends * 1.25 * flick;
      glow += vAccent * lineE(abs(y - 0.55), 0.08) * 2.2;
      float edge = max(lineE(halfL - abs(u), 0.07), lineE(S.y - y, 0.08));
      glow += vAccent * edge * 1.8;
    } else if (abs(n.x) > 0.5) {
      // nose / tail
      float across = S.z * 0.5 - abs(L.z);
      float edge = max(lineE(across, 0.07), lineE(S.y - y, 0.08));
      glow += vAccent * edge * 1.8;
      if (kind > 1.5 && n.x > 0.5) {
        // lead car: bright headlights
        vec2 q = vec2(abs(L.z) - 0.7, y - 1.0);
        glow += vec3(1.0, 0.97, 0.92) * exp(-dot(q, q) * 9.0) * 6.0;
      } else if (n.x < -0.5) {
        vec2 q = vec2(abs(L.z) - 0.8, y - 0.9);
        glow += vec3(1.0, 0.15, 0.55) * exp(-dot(q, q) * 12.0) * 2.5;
      }
    } else if (n.y > 0.5) {
      vec2 q = vec2(halfL - abs(u), S.z * 0.5 - abs(L.z));
      glow += vAccent * lineE(min(q.x, q.y), 0.09) * 1.6;
      col = vec3(0.03, 0.02, 0.07);
    } else {
      glow += vAccent * 1.4; // magnetic under-glow
    }
  }

  vec3 outColor = col + glow * uNeonGain * powerOn(vWorld);
  outColor = mix(outColor, fogColorAt(vWorld), fogFactor(vWorld));
  gl_FragColor = vec4(safeColor(outColor), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ========================================================================== */
/* Holographic screens on facades                                             */
/* ========================================================================== */

export const billboardVertexShader = /* glsl */ `
attribute vec4 aScreen; // kind, seed, width, height
attribute vec3 aColA;
attribute vec3 aColB;
varying vec2 vUv;
varying vec4 vScreen;
varying vec3 vColA;
varying vec3 vColB;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vScreen = aScreen;
  vColA = aColA;
  vColB = aColB;
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const billboardFragmentShader = /* glsl */ `
${COMMON_UNIFORMS_GLSL}
varying vec2 vUv;
varying vec4 vScreen;
varying vec3 vColA;
varying vec3 vColB;
varying vec3 vWorld;
${HASH_GLSL}
${LINE_GLSL}
${FOG_GLSL}
${POWER_GLSL}

/* 3x5 pseudo glyphs, changing now and then, on a grid of cells in metres. */
float glyphs(vec2 p, vec2 cellSize, float seed, float t) {
  vec2 cell = floor(p / cellSize);
  vec2 f = fract(p / cellSize);
  vec2 inner = (f - vec2(0.18, 0.12)) / vec2(0.64, 0.76);
  if (inner.x < 0.0 || inner.y < 0.0 || inner.x > 1.0 || inner.y > 1.0) return 0.0;
  vec2 px = floor(inner * vec2(3.0, 5.0));
  float version = floor(t * 0.7 + hash12(cell + seed) * 9.0);
  float on = step(0.48, hash12(px + cell * 7.13 + version * 3.1 + seed));
  vec2 pf = fract(inner * vec2(3.0, 5.0));
  float dot_ = step(0.12, pf.x) * step(pf.x, 0.88) * step(0.1, pf.y) * step(pf.y, 0.9);
  return on * dot_ * step(0.12, hash12(cell + seed * 1.7)); // a few blank cells = spaces
}

void main() {
  float kind = vScreen.x;
  float seed = vScreen.y;
  vec2 size = vScreen.zw;
  float t = uTime + seed * 10.0;
  vec2 uv = vUv;

  // rare glitch: rows slide sideways for a split second
  float gslot = floor(t * 3.0);
  float glitch = step(hash11(gslot + seed * 13.0), 0.06);
  uv.x += glitch * (hash12(vec2(floor(uv.y * 18.0), gslot)) - 0.5) * 0.12;

  vec2 p = uv * size; // metres on the panel
  float v = 0.0;      // pattern intensity
  float mixAB = uv.y; // colour gradient

  if (kind < 0.5) {
    // equaliser
    float n = max(6.0, floor(size.x / 0.55));
    float i = floor(uv.x * n);
    float fx = fract(uv.x * n);
    float level = 0.15 + 0.8 * abs(sin(t * (1.3 + hash11(i + seed) * 2.6) + hash11(i * 3.7) * 6.0))
                        * (0.6 + 0.4 * sin(t * 0.7 + i * 0.4));
    float seg = step(0.3, fract(uv.y * size.y / 0.35));
    v = step(uv.y, level) * step(0.14, fx) * step(fx, 0.86) * seg;
  } else if (kind < 1.5) {
    // chevrons rushing upwards
    float f = fract(p.y / 1.6 - t * 0.9 - abs(uv.x - 0.5) * size.x / 1.6 * 0.7);
    v = smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.28, 0.33, f));
    mixAB = fract(p.y / 9.0 - t * 0.2);
  } else if (kind < 2.5) {
    // pulsing rings around a bright core
    vec2 q = (uv - 0.5) * size;
    float d = length(q);
    float rings = lineE(abs(fract(d / 1.3 - t * 0.55) - 0.5) * 1.3, 0.12);
    v = rings * (1.0 - smoothstep(min(size.x, size.y) * 0.25, min(size.x, size.y) * 0.5, d));
    v += exp(-d * d * 0.8) * (0.8 + 0.4 * sin(t * 3.0));
    mixAB = d / max(size.x, size.y) * 2.0;
  } else if (kind < 3.5) {
    // scrolling glyphs: columns on banners, a ticker on wide screens
    bool tall = size.y > size.x;
    vec2 scroll = tall ? vec2(0.0, t * 1.4) : vec2(t * 2.2, 0.0);
    v = glyphs(p + scroll, vec2(0.9, 1.15), seed, t);
    mixAB = tall ? fract(uv.y + t * 0.1) : uv.x;
  } else if (kind < 4.5) {
    // oscilloscope wave over a faint grid
    float y = 0.5 + 0.32 * sin(uv.x * 11.0 + t * 2.6) * sin(uv.x * 3.3 - t * 1.1);
    v = lineE(abs(uv.y - y) * size.y, 0.09) * 1.4;
    v += exp(-abs(uv.y - y) * size.y * 2.0) * 0.35;
    vec2 g = abs(fract(p / 1.2) - 0.5);
    v += max(lineE(g.x, 0.02), lineE(g.y, 0.02)) * 0.18;
    mixAB = uv.x;
  } else {
    // mini synthwave sun with sliding cuts
    vec2 q = (uv - vec2(0.5, 0.42)) * size;
    float r = min(size.x, size.y) * 0.36;
    float disc = 1.0 - smoothstep(r - 0.06, r + 0.06, length(q));
    float cut = step(q.y, r * 0.15) * step(fract(q.y / 0.5 + t * 0.5), 0.3);
    v = disc * (1.0 - cut);
    v += lineE(abs(q.y + r * 0.95), 0.05) * 0.8; // horizon
    mixAB = clamp(0.5 + q.y / (2.0 * r), 0.0, 1.0);
  }

  // frame, scan lines, occasional flicker
  vec2 e = min(p, size - p);
  float frame = lineE(min(e.x, e.y) - 0.12, 0.05);
  float scan = 0.78 + 0.22 * sin(p.y * 24.0 - t * 4.0);
  float flicker = 0.75 + 0.25 * step(0.08, hash11(floor(t * 14.0) + seed));
  vec3 colour = mix(vColA, vColB, clamp(mixAB, 0.0, 1.0));
  vec3 c = colour * v * 1.9 * scan + vColA * frame * 1.6 + colour * 0.06; // faint screen glow
  c *= flicker * uNeonGain * (1.0 - fogFactor(vWorld)) * powerOn(vWorld);
  gl_FragColor = vec4(safeColor(c), 1.0);
  #include <colorspace_fragment>
}
`;

/* ========================================================================== */
/* Searchlights: tilted light cones sweeping the sky                          */
/* ========================================================================== */

export const searchlightVertexShader = /* glsl */ `
attribute vec3 aAccent;
varying float vY;
varying float vFacing;
varying vec3 vWorld;
varying vec3 vAccent;
void main() {
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
  vY = position.y;
  vWorld = world.xyz;
  vAccent = aAccent;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const searchlightFragmentShader = /* glsl */ `
${COMMON_UNIFORMS_GLSL}
varying float vY;
varying float vFacing;
varying vec3 vWorld;
varying vec3 vAccent;
${FOG_GLSL}
${POWER_GLSL}
void main() {
  float core = pow(clamp(vFacing, 0.0, 1.0), 2.2);
  float fade = pow(clamp(1.0 - vY, 0.0, 1.0), 1.4);
  float a = core * fade * (0.35 + 0.65 * exp(-vY * 6.0));
  a *= smoothstep(20.0, 80.0, distance(vWorld, cameraPosition));
  vec3 c = vAccent * a * 1.25 * uNeonGain * (1.0 - 0.6 * fogFactor(vWorld)) * min(powerOn(vWorld), 1.0);
  gl_FragColor = vec4(safeColor(c), 1.0);
  #include <colorspace_fragment>
}
`;
