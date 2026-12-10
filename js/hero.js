// hero.js: the live landscape behind the hero.
// One fullscreen triangle, a raymarched heightfield, dynamic resolution,
// engine-style debug views, a fly camera and sky lanterns you can release.
// Exposes window.hero so the console can drive it (r_view, r_scale, lantern...).

(() => {
  const section = document.getElementById("hero");
  const canvas = document.getElementById("heroCanvas");
  const hudEl = document.getElementById("hudStats");
  const viewButtons = Array.from(document.querySelectorAll("[data-view]"));
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COARSE = window.matchMedia("(pointer: coarse)").matches;

  const gl =
    canvas &&
    (canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }) ||
      canvas.getContext("experimental-webgl"));

  if (!gl) {
    section?.classList.add("no-webgl");
    window.hero = null;
    return;
  }

  // ---------------------------------------------------------------- shaders
  const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const LANTERNS = 12;

  const FRAG = `
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform vec3  uCamPos;
uniform vec2  uCamRot;      // yaw, pitch
uniform float uMode;        // 0 lit, 1 normals, 2 depth, 3 steps
uniform float uExposure;
uniform float uDetail;      // octaves used for shading
uniform float uMarchOct;    // octaves used for marching
uniform float uMaxSteps;
uniform float uShadowSteps;
uniform vec3  uLamp;
uniform vec4  uLan[${LANTERNS}];

#define MAX_STEPS 180
#define FAR 70.0

const vec3 SUN = vec3(0.2588, 0.0872, 0.9620);   // low sun, just right of the valley

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// value noise with its analytic derivative
vec3 noised(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 du = 6.0 * f * (1.0 - f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y,
              du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}

float pathX(float z) { return 2.4 * sin(z * 0.11) + 1.2 * sin(z * 0.23 + 1.7); }

const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);

// derivative-damped fbm: slopes flatten the octaves above them, which reads as erosion
float ridges(vec2 p, float oct) {
  vec2 q = p * 0.2;
  float a = 1.0, h = 0.0;
  vec2 d = vec2(0.0);
  for (int i = 0; i < 10; i++) {
    if (float(i) >= oct) break;
    vec3 n = noised(q);
    d += n.yz;
    h += a * n.x / (1.0 + dot(d, d));
    a *= 0.5;
    q = ROT * q * 2.02;
  }
  return h;
}

float height(vec2 p, float oct) {
  float h = ridges(p, oct) * 3.6 - 0.5;
  float v = abs(p.x - pathX(p.y));
  float valley = smoothstep(0.5, 5.5, v);
  return mix(-0.22, h + 0.8 * valley, valley);
}

vec3 sky(vec3 rd, bool withStars) {
  float y = max(rd.y, 0.0);
  float s = max(dot(rd, SUN), 0.0);
  vec3 zen = vec3(0.018, 0.022, 0.075);
  vec3 hor = vec3(0.26, 0.19, 0.38);
  vec3 col = mix(hor, zen, pow(y, 0.55));
  col = mix(col, vec3(1.0, 0.5, 0.32), exp(-y * 14.0) * (0.15 + 0.85 * pow(s, 4.0)) * 0.8);
  col += vec3(1.0, 0.45, 0.2) * pow(s, 14.0) * 0.5;
  col += vec3(1.0, 0.75, 0.45) * pow(s, 90.0) * 0.9;
  col += vec3(1.6, 1.2, 0.85) * smoothstep(0.99945, 0.9997, s) * 4.0;

  // a thin layer of evening cloud, lit from below on the sun side
  vec2 cuv = rd.xz / (rd.y + 0.12) * 0.55 + vec2(uTime * 0.006, 0.0);
  float c = noised(cuv).x * 0.6 + noised(cuv * 2.3 + 4.1).x * 0.3 + noised(cuv * 5.1).x * 0.1;
  float cov = smoothstep(0.56, 0.86, c) * smoothstep(0.0, 0.1, rd.y) * (1.0 - smoothstep(0.3, 0.7, y));
  vec3 ccol = mix(vec3(0.1, 0.08, 0.18), vec3(0.95, 0.45, 0.3), pow(s, 6.0) * 0.9 + 0.05);
  col = mix(col, ccol, cov * 0.7);

  if (withStars) {
    vec2 sp = rd.xz / (rd.y + 0.35) * 70.0;
    vec2 cell = floor(sp);
    float h = hash12(cell);
    float st = step(0.985, h) * smoothstep(0.16, 0.55, y);
    st *= smoothstep(0.22, 0.0, length(fract(sp) - 0.5));
    st *= 0.55 + 0.45 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
    col += vec3(0.85, 0.85, 1.0) * st * (1.0 - cov);
  }
  return col;
}

// march a heightfield; returns t, steps used in .y
vec2 march(vec3 ro, vec3 rd, float maxSteps, float oct, float far) {
  float t = 0.02;
  float steps = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    if (float(i) >= maxSteps) break;
    vec3 p = ro + rd * t;
    float h = max(height(p.xz, oct), 0.0);
    float d = p.y - h;
    steps += 1.0;
    if (d < 0.0012 * t || t > far) break;
    t += d * 0.42;
  }
  return vec2(t, steps);
}

float softShadow(vec3 ro, vec3 rd) {
  float res = 1.0;
  float t = 0.04;
  for (int i = 0; i < 40; i++) {
    if (float(i) >= uShadowSteps) break;
    vec3 p = ro + rd * t;
    float h = p.y - height(p.xz, uMarchOct - 1.0);
    res = min(res, 10.0 * h / t);
    if (res < 0.01 || p.y > 4.5) break;
    t += clamp(h * 0.6, 0.06, 0.7);
  }
  return clamp(res, 0.0, 1.0);
}

vec3 calcNormal(vec3 p, float t) {
  float e = 0.0015 + 0.0009 * t;
  float h = height(p.xz, uDetail);
  return normalize(vec3(h - height(p.xz + vec2(e, 0.0), uDetail), e,
                        h - height(p.xz + vec2(0.0, e), uDetail)));
}

vec3 fog(vec3 col, vec3 ro, vec3 rd, float t) {
  float s = max(dot(rd, SUN), 0.0);
  vec3 fcol = mix(vec3(0.21, 0.18, 0.36), vec3(0.95, 0.52, 0.34), pow(s, 6.0));
  // height fog: thick in the valleys, thin on the ridges
  float b = 0.55;
  float a = 0.032;
  float rdy = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
  float k = (a / b) * exp(-ro.y * b) * (1.0 - exp(-t * rdy * b)) / rdy;
  k = 1.0 - exp(-max(k, 0.0));
  k = max(k, 1.0 - exp(-t * 0.016));
  return mix(col, fcol, k);
}

vec3 lanterns(vec3 ro, vec3 rd, float tmax, float gain) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < ${LANTERNS}; i++) {
    vec4 L = uLan[i];
    if (L.w <= 0.0) continue;
    vec3 v = L.xyz - ro;
    float t = dot(v, rd);
    if (t < 0.08 || t > tmax) continue;
    float d = length(v - rd * t);
    float r = max(0.03, t * 0.0042);
    float core = smoothstep(r, r * 0.35, d);
    float halo = (r * r * 2.0) / (d * d + r * r * 0.5);
    float att = exp(-t * 0.035);
    acc += (vec3(1.6, 1.35, 1.0) * core * 2.2 + uLamp * halo * 0.55) * L.w * att * gain;
  }
  return acc;
}

vec3 heat(float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 a = vec3(0.06, 0.06, 0.22);
  vec3 b = vec3(0.45, 0.18, 0.62);
  vec3 c = vec3(1.0, 0.45, 0.25);
  vec3 d = vec3(1.0, 0.92, 0.6);
  if (x < 0.33) return mix(a, b, x / 0.33);
  if (x < 0.66) return mix(b, c, (x - 0.33) / 0.33);
  return mix(c, d, (x - 0.66) / 0.34);
}

vec3 shadeTerrain(vec3 p, vec3 n, vec3 rd, float t) {
  float hgt = p.y;
  float slope = n.y;
  vec3 rock = vec3(0.20, 0.17, 0.19);
  vec3 moss = vec3(0.12, 0.16, 0.12);
  float g = noised(p.xz * 3.0).x;
  vec3 alb = mix(rock, moss, smoothstep(0.72, 0.9, slope + g * 0.08));
  alb = mix(vec3(0.26, 0.22, 0.2), alb, smoothstep(0.03, 0.16, hgt + g * 0.05));
  float snow = smoothstep(2.7, 3.3, hgt + g * 0.4) * smoothstep(0.5, 0.8, slope);
  alb = mix(alb, vec3(0.82, 0.8, 0.92), snow);

  float dif = clamp(dot(n, SUN), 0.0, 1.0);
  float sh = dif > 0.001 ? softShadow(p + n * 0.01, SUN) : 0.0;
  float amb = 0.55 + 0.45 * n.y;
  vec3 back = normalize(vec3(-SUN.x, 0.0, -SUN.z));
  float bac = clamp(dot(n, back), 0.0, 1.0);

  vec3 lin = vec3(1.0, 0.58, 0.32) * 2.6 * dif * sh;
  lin += vec3(0.26, 0.24, 0.48) * amb * 0.6;
  lin += vec3(0.30, 0.18, 0.26) * bac * 0.35;
  vec3 col = alb * lin;
  // purple in the shadows
  col += alb * vec3(0.10, 0.04, 0.16) * (1.0 - dif * sh);
  // warm sheen on snow facing the sun
  col += snow * vec3(1.0, 0.6, 0.4) * pow(clamp(dot(reflect(rd, n), SUN), 0.0, 1.0), 8.0) * sh * 0.6;
  return col;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = (2.0 * frag - uRes) / uRes.y;

  float cy = cos(uCamRot.x), sy = sin(uCamRot.x);
  float cp = cos(uCamRot.y), sp = sin(uCamRot.y);
  vec3 fw = normalize(vec3(sy * cp, sp, cy * cp));
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 ro = uCamPos;
  vec3 rd = normalize(uv.x * rt + uv.y * up + 1.55 * fw);

  vec2 hit = march(ro, rd, uMaxSteps, uMarchOct, FAR);
  float t = hit.x;
  vec3 col;
  vec3 n = vec3(0.0, 1.0, 0.0);
  bool isSky = t > FAR;
  bool isWater = false;
  vec3 p = ro + rd * t;

  if (!isSky) {
    isWater = height(p.xz, uMarchOct) <= 0.0;
    if (!isWater) n = calcNormal(p, t);
  }

  if (uMode > 0.5) {
    if (uMode < 1.5) {
      col = isSky ? vec3(0.05, 0.05, 0.12) : (isWater ? vec3(0.5, 1.0, 0.5) : n * 0.5 + 0.5);
      col = pow(col, vec3(2.2));
    } else if (uMode < 2.5) {
      float z = isSky ? 0.0 : 1.0 - clamp(t / 40.0, 0.0, 1.0);
      col = vec3(pow(z, 2.2));
    } else {
      col = pow(heat(hit.y / uMaxSteps), vec3(2.2));
    }
    gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
    return;
  }

  if (isSky) {
    col = sky(rd, true);
    col += lanterns(ro, rd, FAR, 1.0);
  } else if (isWater) {
    vec2 w = p.xz * 6.0 + vec2(0.0, uTime * 0.35);
    vec3 nw = noised(w).yzx * 0.5 + noised(w * 2.7 + 3.0).yzx * 0.25;
    vec3 wn = normalize(vec3(nw.x * 0.06, 1.0, nw.y * 0.06));
    vec3 rr = reflect(rd, wn);
    float fre = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, wn), 0.0), 5.0);
    vec3 refl = sky(rr, false);
    vec2 rh = march(p + vec3(0.0, 0.01, 0.0), rr, uMaxSteps * 0.35, uMarchOct - 2.0, 30.0);
    if (rh.x < 30.0) {
      vec3 q = p + rr * rh.x;
      refl = shadeTerrain(q, calcNormal(q, rh.x), rr, rh.x) * 0.9;
      refl = fog(refl, p, rr, rh.x);
    }
    refl += lanterns(p, rr, 30.0, 0.6);
    col = mix(vec3(0.03, 0.04, 0.08), refl, clamp(fre * 1.6, 0.0, 1.0));
    col += lanterns(ro, rd, t, 1.0);
    col = fog(col, ro, rd, t);
  } else {
    col = shadeTerrain(p, n, rd, t);
    col = fog(col, ro, rd, t);
    col += lanterns(ro, rd, t, 1.0);
  }

  // sun bloom that ignores occluders a little, like a lens would
  float s = max(dot(rd, SUN), 0.0);
  col += vec3(1.0, 0.5, 0.28) * pow(s, 40.0) * 0.12;

  col *= uExposure;
  // ACES-ish filmic curve
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.35);
  // vignette + grain
  vec2 q = frag / uRes;
  col *= 0.55 + 0.45 * pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.18);
  col += (hash12(frag + fract(uTime) * 91.7) - 0.5) * 0.028;
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (vs && fs) {
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);
  }
  if (!vs || !fs || !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    section.classList.add("no-webgl");
    window.hero = null;
    return;
  }
  gl.useProgram(prog);

  // one triangle that covers the screen
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  ["uRes", "uTime", "uCamPos", "uCamRot", "uMode", "uExposure", "uDetail", "uMarchOct", "uMaxSteps",
    "uShadowSteps", "uLamp", "uLan"].forEach((n) => {
    U[n] = gl.getUniformLocation(prog, n);
  });

  // ------------------------------------------------- terrain on the CPU (camera collision)
  function fract(x) {
    return x - Math.floor(x);
  }
  function hash12(x, y) {
    // same arithmetic as hash12 in the shader, so the camera collides with what you see
    let a = fract(x * 0.1031);
    let b = fract(y * 0.1031);
    let c = fract(x * 0.1031);
    const dp = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    a += dp;
    b += dp;
    c += dp;
    return fract((a + b) * c);
  }
  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash12(ix, iy);
    const b = hash12(ix + 1, iy);
    const c = hash12(ix, iy + 1);
    const d = hash12(ix + 1, iy + 1);
    const dux = 6 * fx * (1 - fx);
    const duy = 6 * fy * (1 - fy);
    const k1 = b - a;
    const k2 = c - a;
    const k4 = a - b - c + d;
    return [a + k1 * ux + k2 * uy + k4 * ux * uy, dux * (k1 + k4 * uy), duy * (k2 + k4 * ux)];
  }
  function pathX(z) {
    return 2.4 * Math.sin(z * 0.11) + 1.2 * Math.sin(z * 0.23 + 1.7);
  }
  function terrainHeight(x, z) {
    let qx = x * 0.2;
    let qy = z * 0.2;
    let a = 1;
    let h = 0;
    let dx = 0;
    let dy = 0;
    for (let i = 0; i < 5; i++) {
      const n = noise(qx, qy);
      dx += n[1];
      dy += n[2];
      h += (a * n[0]) / (1 + dx * dx + dy * dy);
      a *= 0.5;
      const nx = (0.8 * qx + 0.6 * qy) * 2.02;
      const ny = (-0.6 * qx + 0.8 * qy) * 2.02;
      qx = nx;
      qy = ny;
    }
    h = h * 3.6 - 0.5;
    const v = Math.abs(x - pathX(z));
    const t = Math.min(1, Math.max(0, (v - 0.5) / (5.5 - 0.5)));
    const valley = t * t * (3 - 2 * t);
    return Math.max(0, -0.22 + (h + 0.8 * valley + 0.22) * valley);
  }

  // ------------------------------------------------------------------ state
  const cam = { x: pathX(0), y: 1.1, z: 0, yaw: 0, pitch: 0.03, speed: 0.5 };
  const look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0 }; // pointer parallax / drag look
  const keys = new Set();
  let piloting = 0; // seconds of recent manual input
  let pilotTotal = 0;
  let view = 0;
  let scale = COARSE ? 0.45 : 0.6;
  let maxScale = Math.min(window.devicePixelRatio || 1, COARSE ? 1.0 : 1.25);
  let scaleLocked = false;
  let quality = COARSE ? 0 : 1;
  let exposure = REDUCED ? 1 : 0;
  let running = false;
  let visible = true;
  let last = 0;
  let time = 0;
  let frameEma = 16.7;
  let fpsEma = 60;
  let adjustTimer = 0;
  let hudTimer = 0;
  let released = 0;
  let lampColor = [1.0, 0.71, 0.28];

  const lanterns = [];
  const lanData = new Float32Array(LANTERNS * 4);

  function q() {
    return quality
      ? { detail: 9, march: 6, steps: 150, shadow: 28 }
      : { detail: 7, march: 5, steps: 90, shadow: 14 };
  }

  function readLamp() {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--lamp").trim();
    const m = /^#?([0-9a-f]{6})$/i.exec(v);
    if (m) {
      const n = parseInt(m[1], 16);
      lampColor = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
  }
  readLamp();
  new MutationObserver(readLamp).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  function camBasis() {
    const yaw = cam.yaw + look.yaw;
    const pitch = cam.pitch + look.pitch;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const fw = [sy * cp, sp, cy * cp];
    let rt = [fw[2], 0, -fw[0]];
    const rl = Math.hypot(rt[0], rt[2]) || 1;
    rt = [rt[0] / rl, 0, rt[2] / rl];
    const up = [fw[1] * rt[2] - fw[2] * rt[1], fw[2] * rt[0] - fw[0] * rt[2], fw[0] * rt[1] - fw[1] * rt[0]];
    return { fw, rt, up, yaw, pitch };
  }

  function spawnLantern(dir, dist, manual) {
    const b = camBasis();
    const d = dir || b.fw;
    const r = dist || 3 + Math.random() * 4;
    const x = cam.x + d[0] * r;
    const z = cam.z + d[2] * r;
    const ground = terrainHeight(x, z);
    const l = {
      x,
      y: Math.max(cam.y + d[1] * r, ground + 0.25),
      z,
      vy: 0.1 + Math.random() * 0.08,
      phase: Math.random() * 6.28,
      age: 0,
      life: 38 + Math.random() * 20,
    };
    if (lanterns.length >= LANTERNS) {
      lanterns.shift();
    }
    lanterns.push(l);
    if (manual) {
      released += 1;
      if (released === 1) {
        window.achieve?.("lantern");
      }
      if (released >= 10) {
        window.achieve?.("lamplighter");
      }
    }
    if (REDUCED) {
      draw();
    }
    return l;
  }

  function seedLanterns() {
    const pts = [
      [0.42, 0.05, 6],
      [0.62, 0.16, 9],
      [0.28, 0.22, 13],
      [0.8, 0.1, 16],
      [-0.2, 0.18, 11],
      [0.5, 0.3, 20],
    ];
    pts.forEach(([ax, ay, r]) => {
      const b = camBasis();
      const dir = [
        b.fw[0] + b.rt[0] * ax + b.up[0] * ay,
        b.fw[1] + b.rt[1] * ax + b.up[1] * ay,
        b.fw[2] + b.rt[2] * ax + b.up[2] * ay,
      ];
      const l = Math.hypot(...dir);
      const lan = spawnLantern(dir.map((v) => v / l), r, false);
      lan.age = 2 + Math.random() * 4;
    });
  }

  function updateLanterns(dt) {
    for (let i = lanterns.length - 1; i >= 0; i--) {
      const l = lanterns[i];
      l.age += dt;
      l.y += l.vy * dt;
      l.x += Math.sin(time * 0.4 + l.phase) * 0.04 * dt;
      l.z += 0.03 * dt;
      const behind = (l.x - cam.x) * Math.sin(cam.yaw) + (l.z - cam.z) * Math.cos(cam.yaw) < -3;
      if (l.age > l.life || l.y > 9 || behind) {
        lanterns.splice(i, 1);
      }
    }
    lanData.fill(0);
    lanterns.forEach((l, i) => {
      const fadeIn = Math.min(1, l.age / 0.6);
      const fadeOut = Math.min(1, (l.life - l.age) / 4);
      const flicker = 0.88 + 0.12 * Math.sin(time * 9 + l.phase * 5) * Math.sin(time * 4.3 + l.phase);
      lanData[i * 4] = l.x;
      lanData[i * 4 + 1] = l.y;
      lanData[i * 4 + 2] = l.z;
      lanData[i * 4 + 3] = Math.max(0, fadeIn * fadeOut * flicker);
    });
  }

  function updateCamera(dt) {
    const manual = keys.size > 0;
    if (manual) {
      piloting = 4;
      pilotTotal += dt;
      if (pilotTotal > 1.2) {
        window.achieve?.("pilot");
      }
    } else {
      piloting = Math.max(0, piloting - dt);
    }

    let targetSpeed = 0.5;
    if (keys.has("w")) targetSpeed = 2.4;
    if (keys.has("s")) targetSpeed = -0.6;
    cam.speed += (targetSpeed - cam.speed) * Math.min(1, dt * 2.5);

    if (keys.has("a")) cam.yaw -= dt * 0.9;
    if (keys.has("d")) cam.yaw += dt * 0.9;

    if (piloting <= 0) {
      // autopilot: steer back toward the river
      const ahead = 3.2;
      const tx = pathX(cam.z + ahead);
      const want = Math.atan2(tx - cam.x, ahead);
      let dy = want - cam.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      cam.yaw += dy * Math.min(1, dt * 0.7);
    }

    cam.x += Math.sin(cam.yaw) * cam.speed * dt;
    cam.z += Math.cos(cam.yaw) * cam.speed * dt;

    let targetY = cam.targetY ?? 1.1;
    if (keys.has("e") || keys.has(" ")) targetY += dt * 1.2;
    if (keys.has("q") || keys.has("shift")) targetY -= dt * 1.2;
    targetY = Math.min(4.5, Math.max(0.35, targetY));
    if (piloting <= 0) {
      targetY += (1.1 - targetY) * Math.min(1, dt * 0.4);
    }
    cam.targetY = targetY;

    // stay above the ground just ahead and under the camera
    const g = Math.max(
      terrainHeight(cam.x, cam.z),
      terrainHeight(cam.x + Math.sin(cam.yaw) * 0.6, cam.z + Math.cos(cam.yaw) * 0.6)
    );
    const want = Math.max(targetY, g + 0.32) + Math.sin(time * 0.6) * 0.03;
    cam.y += (want - cam.y) * Math.min(1, dt * 3);

    look.yaw += (look.tyaw - look.yaw) * Math.min(1, dt * 4);
    look.pitch += (look.tpitch - look.pitch) * Math.min(1, dt * 4);
  }

  // ------------------------------------------------------------- rendering
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * scale));
    const h = Math.max(1, Math.round(r.height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  // on a tall screen, tip the camera down so the mountains share the frame with the sky
  function portraitTilt() {
    const aspect = canvas.width / Math.max(1, canvas.height);
    return aspect < 1 ? -0.16 * Math.min(1, (1 - aspect) * 2) : 0;
  }

  function draw() {
    resize();
    const Q = q();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform3f(U.uCamPos, cam.x, cam.y, cam.z);
    gl.uniform2f(U.uCamRot, cam.yaw + look.yaw, cam.pitch + look.pitch + portraitTilt());
    gl.uniform1f(U.uMode, view);
    gl.uniform1f(U.uExposure, exposure * 1.15);
    gl.uniform1f(U.uDetail, Q.detail);
    gl.uniform1f(U.uMarchOct, Q.march);
    gl.uniform1f(U.uMaxSteps, Q.steps);
    gl.uniform1f(U.uShadowSteps, Q.shadow);
    gl.uniform3f(U.uLamp, lampColor[0], lampColor[1], lampColor[2]);
    gl.uniform4fv(U.uLan, lanData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const VIEW_NAMES = ["lit", "normals", "depth", "steps"];

  function renderHud() {
    if (!hudEl) {
      return;
    }
    const Q = q();
    hudEl.textContent =
      `FPS ${fpsEma.toFixed(1)} | Frame ${frameEma.toFixed(2)} ms\n` +
      `Draw 1 | Tris 1 | Res ${scale.toFixed(2)}x\n` +
      `Steps ${Q.steps} | Lanterns ${lanterns.length}`;
  }

  function frame(now) {
    if (!running) {
      return;
    }
    requestAnimationFrame(frame);
    const dtMs = last ? Math.min(100, now - last) : 16.7;
    last = now;
    const dt = dtMs / 1000;
    time += dt;

    frameEma += (dtMs - frameEma) * 0.08;
    fpsEma = 1000 / frameEma;

    if (exposure < 1) {
      exposure = Math.min(1, exposure + dt / 2.2);
    }

    updateCamera(dt);
    updateLanterns(dt);

    // dynamic resolution: trade pixels for frame time, like a console game would
    adjustTimer += dt;
    if (!scaleLocked && adjustTimer > 0.6) {
      adjustTimer = 0;
      if (frameEma > 24 && scale > 0.32) {
        scale = Math.max(0.3, scale - 0.08);
        if (scale <= 0.36 && quality) {
          quality = 0;
        }
      } else if (frameEma < 17.5 && scale < maxScale) {
        scale = Math.min(maxScale, scale + 0.04);
      }
    }

    draw();

    hudTimer += dt;
    if (hudTimer > 0.25) {
      hudTimer = 0;
      renderHud();
    }
  }

  function start() {
    if (running || REDUCED) {
      return;
    }
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
  }

  function sync() {
    if (visible && !document.hidden) {
      start();
    } else {
      stop();
    }
  }

  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      sync();
    },
    { threshold: 0.01 }
  ).observe(section);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("resize", () => {
    if (!running) {
      draw();
    }
  });

  // --------------------------------------------------------------- controls
  function setView(mode) {
    const i = typeof mode === "number" ? mode : VIEW_NAMES.indexOf(String(mode).toLowerCase());
    if (i < 0 || i > 3) {
      return false;
    }
    view = i;
    viewButtons.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.view) === i)));
    if (i !== 0) {
      window.achieve?.("xray");
    }
    if (!running) {
      draw();
    }
    return true;
  }

  viewButtons.forEach((b) => {
    b.addEventListener("click", () => setView(Number(b.dataset.view)));
  });

  const FLY_KEYS = { w: "w", a: "a", s: "s", d: "d", q: "q", e: "e" };

  function typing(e) {
    const t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  }

  function heroInView() {
    const r = section.getBoundingClientRect();
    return r.bottom > window.innerHeight * 0.35 && r.top < window.innerHeight * 0.5;
  }

  document.addEventListener("keydown", (e) => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains("console-open")) {
      return;
    }
    const k = FLY_KEYS[e.key.toLowerCase()];
    if (k && heroInView()) {
      keys.add(k);
      e.preventDefault();
    } else if (/^[1-4]$/.test(e.key) && heroInView()) {
      setView(Number(e.key) - 1);
    }
  });
  document.addEventListener("keyup", (e) => {
    const k = FLY_KEYS[e.key.toLowerCase()];
    if (k) {
      keys.delete(k);
    }
  });
  window.addEventListener("blur", () => keys.clear());

  // drag to look, click to release a lantern
  let drag = null;
  const surface = section;

  surface.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, input, .hud, .hero-content, .title-panel")) {
      return;
    }
    drag = { x: e.clientX, y: e.clientY, yaw: look.tyaw, pitch: look.tpitch, moved: 0, id: e.pointerId };
  });

  surface.addEventListener("pointermove", (e) => {
    if (drag && drag.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.moved > 6) {
        look.tyaw = drag.yaw + dx * 0.004;
        look.tpitch = Math.max(-0.5, Math.min(0.55, drag.pitch - dy * 0.003));
        piloting = 4;
        pilotTotal += 0.016;
        if (pilotTotal > 1.2) {
          window.achieve?.("pilot");
        }
      }
    } else if (!COARSE && !drag) {
      // gentle parallax with the mouse
      const r = section.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      look.tyaw = nx * 0.12;
      look.tpitch = -ny * 0.06;
    }
  });

  function endDrag(e) {
    if (!drag || drag.id !== e.pointerId) {
      return;
    }
    if (drag.moved <= 6) {
      // a click: send a lantern off from where the pointer is
      const r = canvas.getBoundingClientRect();
      const ux = ((e.clientX - r.left) / r.width) * 2 - 1;
      const uy = -(((e.clientY - r.top) / r.height) * 2 - 1);
      const aspect = r.width / r.height;
      const b = camBasis();
      const px = ux * aspect;
      const py = uy;
      const dir = [
        px * b.rt[0] + py * b.up[0] + 1.55 * b.fw[0],
        px * b.rt[1] + py * b.up[1] + 1.55 * b.fw[1],
        px * b.rt[2] + py * b.up[2] + 1.55 * b.fw[2],
      ];
      const l = Math.hypot(...dir);
      spawnLantern(dir.map((v) => v / l), 2.2 + Math.random() * 2.5, true);
    }
    drag = null;
  }
  surface.addEventListener("pointerup", endDrag);
  surface.addEventListener("pointercancel", () => {
    drag = null;
  });

  // ------------------------------------------------------------------ boot
  seedLanterns();
  updateLanterns(0);
  if (REDUCED) {
    exposure = 1;
    scale = Math.min(1, maxScale);
    draw();
    renderHud();
  } else {
    sync();
  }

  window.hero = {
    setView,
    views: VIEW_NAMES,
    get view() {
      return VIEW_NAMES[view];
    },
    setScale(s) {
      if (s === "auto") {
        scaleLocked = false;
        return true;
      }
      const v = Number(s);
      if (!(v >= 0.2 && v <= 2)) {
        return false;
      }
      scale = v;
      scaleLocked = true;
      if (!running) {
        draw();
      }
      return true;
    },
    get scale() {
      return scale;
    },
    release(n = 1) {
      const count = Math.max(1, Math.min(LANTERNS, n | 0));
      for (let i = 0; i < count; i++) {
        const b = camBasis();
        const ax = (Math.random() - 0.5) * 1.6;
        const ay = Math.random() * 0.25;
        const dir = [b.fw[0] + b.rt[0] * ax, b.fw[1] + ay, b.fw[2] + b.rt[2] * ax];
        const l = Math.hypot(...dir);
        spawnLantern(dir.map((v) => v / l), 2.5 + Math.random() * 5, true);
      }
      return count;
    },
    stats() {
      return { fps: fpsEma, frame: frameEma, scale, lanterns: lanterns.length, released };
    },
  };
})();
