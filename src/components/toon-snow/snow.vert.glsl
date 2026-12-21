uniform sampler2D uSnow;
uniform float uSize;
uniform float uDepth;
uniform float uFallen;
varying vec2 vUv;
varying float vHeight;
varying float vWall;

#include <common>
#include <shadowmap_pars_vertex>

// The map stores each cell as it was when last pressed. Snow that has fallen
// since then moves it toward the fresh depth.
float snowAt(vec2 uv) {
  float stored = texture2D(uSnow, uv).r;
  return stored + clamp(uDepth - stored, -uFallen, uFallen);
}

void main() {
  vec3 p = position;
  // The snow map covers the whole field, so a vertex finds its texel from where it sits.
  vUv = p.xz / uSize + 0.5;
  // Rim vertices fold down to the ground and form the side walls.
  vWall = step(p.y, -0.5);
  // How thick the snow is here is the height of the surface.
  p.y = snowAt(vUv) * (1.0 - vWall);
  vHeight = p.y;

  // Three.js shadow plumbing: its shadow chunk reads these three names.
  vec4 worldPosition = modelMatrix * vec4(p, 1.0);
  vec4 mvPosition = viewMatrix * worldPosition;
  vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
  #include <shadowmap_vertex>

  gl_Position = projectionMatrix * mvPosition;
}
