/** Floor, crowd, horizon and beam, all in one full-screen pass. */
export const SCENE_VERT = `#version 300 es
in vec2 p;
void main(){ gl_Position = vec4(p, 0., 1.); }`

export const SCENE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime, uScroll, uHorizon, uVx, uEnergy, uBeam, uDim, uRing;
uniform vec3 uLine, uHot, uRingColor;
out vec4 o;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float x = (uv.x - uVx) * uRes.x / uRes.y;
  float y = uv.y - uHorizon;

  float r = length(vec2(x * .55, y * (y > 0. ? 1.15 : 1.9)));
  vec3 glow = uLine * (.46 * exp(-r * 5.2) + .13 * exp(-r * 1.7)) * (.7 + .6 * uEnergy);
  vec3 c = vec3(.007, .018, .052) + glow;

  if (y < 0.) {
    c = c * .5;
    float z = .3255 / max(-y, .0005);
    vec2 world = vec2(x * z / .807, z);
    vec2 g = vec2(world.x, world.y + uScroll * .5) * 2.;
    vec2 fw = max(fwidth(g), 1e-5);
    vec2 d = abs(fract(g - .5) - .5);
    float core = 1. - min(min(d.x / fw.x, d.y / fw.y) * .72, 1.);
    float haze = exp(-min(d.x, d.y) * 13.) * .22;
    /* Lines closer together than a pixel melt into an even glow instead of shimmering. */
    float merge = smoothstep(.12, .8, max(fw.x * .5, fw.y));
    float fade = exp(-z * .13);
    c += uLine * (mix(core, .34, merge) * .95 + haze * (1. - merge)) * fade * (.85 + .4 * uEnergy);

    vec2 cell = floor(g);
    float n = hash(cell);
    float pulse = step(.84, n) * smoothstep(.55, 1., sin(uTime * (.25 + n * .5) + n * 60.));
    c += uLine * pulse * .42 * fade * (1. - merge);

    float reach = length(vec2(world.x, world.y - 1.9));
    float ring = exp(-pow((reach - uRing * 11.) * 1.7, 2.)) * exp(-uRing * 2.6);
    c += uRingColor * ring * (core * 1.6 + .22) * step(.0001, uRing);
  } else {
    float t = y / .092;
    if (t < 1.) {
      vec2 q = floor(gl_FragCoord.xy / max(uRes.y / 330., 1.));
      float n = hash(q);
      float on = step(.80 + .185 * t, n);
      float twinkle = .35 + .65 * pow(.5 + .5 * sin(uTime * (1. + n * 6.) + n * 90.), 2.);
      float kind = hash(q + 7.);
      vec3 light = kind > .985 ? vec3(1., .17, .29) : mix(uLine, uHot, step(.78, kind));
      c += light * on * twinkle * (1. - t * .8) * (.7 + .8 * uEnergy);
    }
  }

  c += uHot * (exp(-abs(y) * uRes.y * .75) * .95 + exp(-abs(y) * 75.) * .2);

  float column = exp(-abs(x) * (34. - 20. * uBeam)) + exp(-abs(x) * 5.5) * .38;
  c += mix(uLine, uHot, .6) * uBeam * column * smoothstep(-.36, .02, y) * 1.25;

  c *= uDim;
  /* A sliver of noise keeps the long dark gradients from banding. */
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 200.;
  o = vec4(c, 1.);
}`

/** Dome struts, widened into quads because WebGL lines are always one pixel. */
export const DOME_VERT = `#version 300 es
in vec3 a; in vec3 b; in vec3 info;
uniform vec2 uRes; uniform vec2 uCenter;
uniform float uRadius, uAngle, uWidth, uShatter;
out float vSide, vAlong, vFront, vSeed;

vec3 place(vec3 v){
  float seed = info.z;
  v += normalize(a + b) * uShatter * uShatter * (.4 + seed * 2.6);
  v.y -= uShatter * uShatter * seed * .5;
  float ca = cos(uAngle), sa = sin(uAngle);
  v = vec3(v.x * ca + v.z * sa, v.y, -v.x * sa + v.z * ca);
  const float cx = .9872, sx = -.1593;
  float y = v.y * cx - v.z * sx, z = v.y * sx + v.z * cx;
  float s = 3.4 / (3.4 - z);
  return vec3(uCenter.x + v.x * uRadius * s * .86, uCenter.y + y * uRadius * s * .62, z);
}

void main(){
  vec3 A = place(a), B = place(b);
  vec2 dir = normalize(B.xy - A.xy + 1e-4);
  vec3 P = mix(A, B, info.x);
  vec2 px = P.xy + vec2(-dir.y, dir.x) * info.y * uWidth;
  vSide = info.y; vAlong = info.x; vFront = (A.z + B.z) * .5; vSeed = info.z;
  gl_Position = vec4(px / uRes * 2. - 1., 0., 1.);
}`

export const DOME_FRAG = `#version 300 es
precision highp float;
uniform vec3 uLine, uHot; uniform float uTime, uEnergy, uDim, uShatter;
in float vSide, vAlong, vFront, vSeed;
out vec4 o;
void main(){
  float d = abs(vSide);
  float core = smoothstep(.34, .12, d), halo = exp(-d * 4.5) * .35;
  float front = vFront > 0. ? .34 + vFront * .6 : .12;
  float travel = fract(vSeed * 9. + uTime * (.12 + uEnergy * .3));
  float spark = step(.8, vSeed) * smoothstep(.16, 0., abs(vAlong - travel));
  float nodes = smoothstep(.05, .0, min(vAlong, 1. - vAlong)) * step(0., vFront) * .8;
  float k = (core + halo) * front * (.75 + .5 * uEnergy) + (core + halo) * (spark * 1.3 + nodes);
  vec3 c = mix(uLine, uHot, clamp(spark + nodes, 0., 1.)) * k * uDim * (1. - uShatter);
  o = vec4(c, 1.);
}`

/** Light trails and particles, already projected to pixels on the CPU. */
export const SPRITE_VERT = `#version 300 es
in vec2 pos; in vec2 uv; in vec4 tint;
uniform vec2 uRes;
out vec2 vUv; out vec4 vTint;
void main(){ vUv = uv; vTint = tint; gl_Position = vec4(pos / uRes * 2. - 1., 0., 1.); }`

export const SPRITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vTint;
out vec4 o;
void main(){
  float d = length(vUv);
  float hot = smoothstep(.36, .1, d), halo = exp(-d * 4.2) * .75 * smoothstep(1., .7, d);
  o = vec4((vTint.rgb * (halo + hot) + vec3(hot * .75)) * vTint.a, 1.);
}`
