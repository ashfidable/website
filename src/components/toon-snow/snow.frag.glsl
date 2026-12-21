uniform sampler2D uSnow;
uniform float uSize;
uniform float uDepth;
uniform float uFallen;
uniform float uTime;
uniform vec3 uSun;
varying vec2 vUv;
varying float vHeight;
varying float vWall;

// Three.js shadow plumbing, so trees and the walker cast shadows on the snow.
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

const vec3 SUNLIT = vec3(0.89, 0.94, 1.0);
const vec3 SHADED = vec3(0.63, 0.75, 0.94);
const vec3 TRODDEN = vec3(0.77, 0.87, 1.0);
const vec3 GLINT = vec3(1.0);

// The map stores each cell as it was when last pressed. Snow that has fallen
// since then moves it toward the fresh depth.
float snowAt(vec2 uv) {
  float stored = texture2D(uSnow, uv).r;
  return stored + clamp(uDepth - stored, -uFallen, uFallen);
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  if (vWall > 0.0) {
    // Side walls: the cut edge of the snow, with a bright lip at the top.
    vec3 wall = mix(vec3(0.66, 0.78, 0.95), vec3(0.8, 0.88, 0.99), step(uDepth * 0.45, vHeight));
    wall = mix(wall, SUNLIT, step(vWall, 0.12));
    gl_FragColor = vec4(wall, 1.0);
    return;
  }

  float texel = 1.0 / float(textureSize(uSnow, 0).x);
  float cell = uSize * texel;
  float height = snowAt(vUv);

  // The slope between nearby texels tells us which way the surface faces.
  // Reaching a little past the nearest neighbour keeps the tone edges smooth.
  float span = 1.5;
  vec3 normal = normalize(vec3(
    snowAt(vUv - vec2(texel * span, 0.0)) - snowAt(vUv + vec2(texel * span, 0.0)),
    2.0 * cell * span,
    snowAt(vUv - vec2(0.0, texel * span)) - snowAt(vUv + vec2(0.0, texel * span))
  ));
  // Flat snow scores zero. A slope tilted toward the sun scores higher, and
  // one tilted away scores lower.
  float tilt = dot(normal, uSun) - uSun.y;

  // Two flat tones: in the sun or out of it. No blending between them.
  float lit = step(-0.23, tilt) * step(0.5, getShadowMask());
  // Packed snow is a touch bluer, so a track reads even where it lies flat.
  vec3 sunlit = mix(TRODDEN, SUNLIT, step(uDepth * 0.7, height));
  vec3 color = mix(SHADED, sunlit, lit);

  // Slopes tilted toward the sun catch a highlight, which outlines every track.
  color = mix(color, GLINT, lit * step(0.1, tilt));

  // A few grains twinkle.
  vec2 grain = floor(vUv * uSize * 46.0);
  float twinkle = step(0.6, sin(uTime * 2.2 + hash(grain + 7.0) * 6.2831));
  color = mix(color, GLINT, lit * twinkle * step(0.993, hash(grain)));

  gl_FragColor = vec4(color, 1.0);
}
