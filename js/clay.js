// clay.js: a small live sketch of Ember Watch's lighting rules, not game footage.
// A clay cottage on a quilt patch, seen through the game's camera (orthographic,
// pitch 35°, yaw 45°), shaded in three tones with purple shadows. The pointer
// carries the lamp; a click turns the cottage lights off and on.

(() => {
  const canvas = document.getElementById("clayCanvas");
  if (!canvas) {
    return;
  }
  const wrap = canvas.parentElement;
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) {
    wrap.classList.add("no-webgl");
    return;
  }

  const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uLampPos;
uniform float uLights;
uniform vec3 uLamp;

const float PITCH = 0.6109; // 35 degrees
const float YAW = 0.7854;   // 45 degrees
const float VIEW = 1.85;    // half the view height, in world units

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdCyl(vec3 p, float h, float r) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// x: distance, y: material
// 1 quilt, 2 walls, 3 roof, 4 canopy, 5 wood, 6 cap, 7 lamp, 8 window, 9 door
vec2 map(vec3 p, bool withLamp) {
  vec2 res = vec2(sdRoundBox(p - vec3(0.0, -0.13, 0.0), vec3(1.55, 0.13, 1.55), 0.1), 1.0);

  vec3 hp = p - vec3(-0.38, 0.36, -0.34);
  float walls = sdRoundBox(hp, vec3(0.44, 0.36, 0.36), 0.07);
  float win = sdBox(hp - vec3(0.44, 0.06, 0.0), vec3(0.05, 0.11, 0.12));
  float door = sdBox(hp - vec3(-0.12, -0.13, 0.36), vec3(0.1, 0.2, 0.04));
  walls = max(walls, -win);
  walls = max(walls, -door);
  if (walls < res.x) res = vec2(walls, 2.0);
  float winGlass = sdBox(hp - vec3(0.4, 0.06, 0.0), vec3(0.012, 0.1, 0.11));
  if (winGlass < res.x) res = vec2(winGlass, 8.0);
  float doorPanel = sdBox(hp - vec3(-0.12, -0.13, 0.33), vec3(0.09, 0.19, 0.012)) - 0.006;
  if (doorPanel < res.x) res = vec2(doorPanel, 9.0);

  // gable roof: two slopes meeting at a ridge that runs along x
  vec3 rp = p - vec3(-0.38, 0.68, -0.34);
  vec2 slope = normalize(vec2(0.5, 0.42));
  float roof = max(max(dot(rp.yz, vec2(slope.x, slope.y)), dot(rp.yz, vec2(slope.x, -slope.y))) - 0.42 * slope.x,
                   max(-rp.y, abs(rp.x) - 0.5)) - 0.035;
  float chimney = sdRoundBox(p - vec3(-0.62, 0.98, -0.5), vec3(0.065, 0.17, 0.065), 0.025);
  roof = min(roof, chimney);
  if (roof < res.x) res = vec2(roof, 3.0);

  vec3 tp = p - vec3(0.78, 0.0, -0.62);
  float canopy = smin(length(tp - vec3(0.0, 0.78, 0.0)) - 0.36, length(tp - vec3(-0.12, 1.08, -0.04)) - 0.23, 0.12);
  if (canopy < res.x) res = vec2(canopy, 4.0);
  float trunk = sdCyl(tp - vec3(0.0, 0.25, 0.0), 0.25, 0.065) - 0.01;
  if (trunk < res.x) res = vec2(trunk, 5.0);

  vec3 m1 = p - vec3(0.62, 0.0, 0.58);
  vec3 m2 = p - vec3(0.95, 0.0, 0.3);
  float stems = min(sdCyl(m1 - vec3(0.0, 0.07, 0.0), 0.07, 0.035), sdCyl(m2 - vec3(0.0, 0.05, 0.0), 0.05, 0.028));
  if (stems < res.x) res = vec2(stems, 2.0);
  float caps = min(max(length(m1 - vec3(0.0, 0.12, 0.0)) - 0.11, -(m1.y - 0.13)),
                   max(length(m2 - vec3(0.0, 0.09, 0.0)) - 0.08, -(m2.y - 0.1)));
  if (caps < res.x) res = vec2(caps, 6.0);

  vec3 sp = p - vec3(0.15, 0.0, 0.45);
  float stones = min(sdCyl(sp, 0.025, 0.09), sdCyl(sp - vec3(0.22, 0.0, 0.2), 0.025, 0.08));
  stones = min(stones, sdCyl(sp - vec3(0.36, 0.0, 0.48), 0.025, 0.085));
  if (stones < res.x) res = vec2(stones - 0.01, 5.0);

  if (withLamp) {
    float lamp = length(p - uLampPos) - 0.065;
    if (lamp < res.x) res = vec2(lamp, 7.0);
  }
  return res;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    map(p + e.xyy, true).x - map(p - e.xyy, true).x,
    map(p + e.yxy, true).x - map(p - e.yxy, true).x,
    map(p + e.yyx, true).x - map(p - e.yyx, true).x));
}

float shadow(vec3 ro, vec3 rd, float maxt) {
  float res = 1.0;
  float t = 0.02;
  for (int i = 0; i < 32; i++) {
    float h = map(ro + rd * t, false).x;
    res = min(res, 12.0 * h / t);
    t += clamp(h, 0.015, 0.2);
    if (res < 0.005 || t > maxt) break;
  }
  return clamp(res, 0.0, 1.0);
}

vec3 quilt(vec3 p, vec3 n) {
  vec3 fabrics[5];
  fabrics[0] = vec3(0.78, 0.6, 0.32);
  fabrics[1] = vec3(0.3, 0.5, 0.54);
  fabrics[2] = vec3(0.74, 0.44, 0.46);
  fabrics[3] = vec3(0.5, 0.6, 0.44);
  fabrics[4] = vec3(0.56, 0.5, 0.72);
  if (n.y < 0.5) {
    // the batting shows on the sides
    return mix(vec3(0.88, 0.84, 0.76), vec3(0.5, 0.42, 0.6), smoothstep(-0.06, -0.2, p.y));
  }
  vec2 g = (p.xz + 1.6) * 1.35;
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float h = hash12(cell + 7.0);
  vec3 c = h < 0.2 ? fabrics[0] : h < 0.4 ? fabrics[1] : h < 0.6 ? fabrics[2] : h < 0.8 ? fabrics[3] : fabrics[4];
  // a faint weave
  c *= 0.94 + 0.06 * step(0.5, fract((f.x + f.y) * 18.0));
  // running stitches around each patch
  vec2 edge = min(f, 1.0 - f);
  float along = edge.x < edge.y ? f.y : f.x;
  float stitch = step(min(edge.x, edge.y), 0.05) * step(0.03, min(edge.x, edge.y)) * step(0.5, fract(along * 9.0));
  c = mix(c, vec3(0.95, 0.9, 0.8), stitch * 0.85);
  c *= 1.0 - 0.25 * smoothstep(0.03, 0.0, min(edge.x, edge.y));
  return c;
}

vec3 albedo(float m, vec3 p, vec3 n) {
  if (m < 1.5) return quilt(p, n);
  if (m < 2.5) return vec3(0.88, 0.8, 0.68);
  if (m < 3.5) return vec3(0.33, 0.45, 0.56);
  if (m < 4.5) return vec3(0.4, 0.55, 0.38);
  if (m < 5.5) return vec3(0.5, 0.36, 0.28);
  if (m < 6.5) return vec3(0.84, 0.38, 0.4);
  if (m < 8.5) return vec3(1.0);
  return vec3(0.42, 0.3, 0.26);
}

vec3 motes(vec3 ro, vec3 rd, float tmax) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float a = uTime * (0.6 + 0.15 * fi) + fi * 2.1;
    float r = 0.16 + 0.05 * sin(fi * 3.7 + uTime);
    vec3 mp = uLampPos + vec3(cos(a) * r, 0.05 * sin(a * 1.7 + fi) + fract(uTime * 0.18 + fi * 0.37) * 0.45 - 0.1, sin(a) * r);
    vec3 v = mp - ro;
    float t = dot(v, rd);
    if (t > tmax) continue;
    float d = length(v - rd * t);
    float life = sin(fract(uTime * 0.18 + fi * 0.37) * 3.1416);
    acc += uLamp * smoothstep(0.018, 0.0, d) * 1.6 * life;
  }
  return acc;
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / uRes.y;
  vec3 fw = normalize(vec3(-sin(YAW) * cos(PITCH), -sin(PITCH), -cos(YAW) * cos(PITCH)));
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 target = vec3(0.0, 0.32, 0.0);
  vec3 ro = target - fw * 8.0 + (rt * uv.x + up * uv.y) * VIEW;
  vec3 rd = fw;

  float t = 0.0;
  vec2 h = vec2(1e9, 0.0);
  bool hit = false;
  for (int i = 0; i < 110; i++) {
    h = map(ro + rd * t, true);
    if (h.x < 0.0008) { hit = true; break; }
    t += h.x;
    if (t > 16.0) break;
  }

  // the lamp's glow reaches past the edge of the quilt
  vec3 lv = uLampPos - ro;
  float lt = dot(lv, rd);
  float ld = length(lv - rd * lt);
  vec3 glow = uLamp * (0.02 / (ld * ld + 0.02)) * 0.22;

  if (!hit) {
    vec3 c = glow + motes(ro, rd, 1e9);
    float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0);
    gl_FragColor = vec4(c, a);
    return;
  }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);
  float m = h.y;
  vec3 alb = albedo(m, p, n);
  vec3 col;

  if (m > 6.5 && m < 7.5) {
    col = vec3(1.6, 1.4, 1.05) * mix(uLamp, vec3(1.0), 0.4);
  } else if (m > 7.5 && m < 8.5) {
    col = mix(vec3(0.12, 0.13, 0.25), vec3(1.5, 1.05, 0.5), uLights);
  } else {
    // warm light from the carried lamp
    vec3 L = uLampPos - p;
    float dist = length(L);
    L /= dist;
    float ndl = max(dot(n, L), 0.0);
    float att = 1.0 / (1.0 + 2.2 * dist * dist);
    float sh = ndl > 0.0 ? shadow(p + n * 0.01, L, dist - 0.07) : 0.0;
    float warm = ndl * att * sh * 2.6;

    // the cottage window spills light onto the ground
    vec3 wpos = vec3(0.16, 0.42, -0.34);
    vec3 W = wpos - p;
    float wd = length(W);
    float wl = max(dot(n, W / wd), 0.0) / (1.0 + 9.0 * wd * wd) * 1.4 * uLights;
    if (m > 1.5 && m < 2.5 && p.x > 0.05) wl *= 0.15; // the wall it sits in
    warm += wl;

    // three tones, with purple in the shadows
    float b1 = smoothstep(0.1, 0.14, warm);
    float b2 = smoothstep(0.62, 0.68, warm);
    vec3 shadowTone = alb * vec3(0.3, 0.26, 0.5) + vec3(0.03, 0.02, 0.07);
    vec3 midTone = alb * vec3(0.92, 0.82, 0.72);
    vec3 hiTone = alb * 1.08 + uLamp * 0.16;
    col = mix(mix(shadowTone, midTone, b1), hiTone, b2);

    // a cool moon fill and rim keep the night readable
    vec3 moon = normalize(vec3(-0.5, 0.75, 0.45));
    col += alb * vec3(0.06, 0.08, 0.18) * max(dot(n, moon), 0.0) * (1.0 - b1);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    col += vec3(0.3, 0.32, 0.6) * rim * 0.22;
    // soft contact darkening near the ground
    col *= 0.78 + 0.22 * smoothstep(0.0, 0.12, p.y + 0.01 * step(1.5, m));
  }

  col += glow * 0.6;
  col += motes(ro, rd, t);
  col = col / (1.0 + col * 0.25);
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 1.25));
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
    wrap.classList.add("no-webgl");
    return;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uRes", "uTime", "uLampPos", "uLights", "uLamp"].forEach((n) => {
    U[n] = gl.getUniformLocation(prog, n);
  });

  // camera basis, mirrored from the shader so the pointer lands where you expect
  const PITCH = 0.6109;
  const YAW = 0.7854;
  const VIEW = 1.85;
  const fw = [-Math.sin(YAW) * Math.cos(PITCH), -Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH)];
  const rt = (() => {
    const v = [-fw[2], 0, fw[0]];
    const l = Math.hypot(v[0], v[2]);
    return [v[0] / l, 0, v[2] / l];
  })();
  const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
  const LAMP_Y = 0.62;

  const lamp = { x: 0.7, y: LAMP_Y, z: 0.45 };
  const target = { x: 0.7, z: 0.45 };
  let pointerInside = false;
  let lights = 1;
  let lightsOn = true;
  let time = 0;
  let last = 0;
  let running = false;
  let visible = false;
  let lampColor = [1.0, 0.71, 0.28];

  function readLamp() {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--lamp").trim();
    const m = /^#?([0-9a-f]{6})$/i.exec(v);
    if (m) {
      const n = parseInt(m[1], 16);
      lampColor = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    if (!running) {
      draw();
    }
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function draw() {
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform3f(U.uLampPos, lamp.x, lamp.y, lamp.z);
    gl.uniform1f(U.uLights, lights);
    gl.uniform3f(U.uLamp, lampColor[0], lampColor[1], lampColor[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function step(now) {
    if (!running) {
      return;
    }
    requestAnimationFrame(step);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    if (!pointerInside) {
      target.x = Math.cos(time * 0.35) * 0.95 + 0.1;
      target.z = Math.sin(time * 0.35) * 0.95 + 0.15;
    }
    lamp.x += (target.x - lamp.x) * Math.min(1, dt * 4);
    lamp.z += (target.z - lamp.z) * Math.min(1, dt * 4);
    lamp.y = LAMP_Y + Math.sin(time * 1.8) * 0.03;
    lights += ((lightsOn ? 1 : 0) - lights) * Math.min(1, dt * 6);
    draw();
  }

  function sync() {
    const should = visible && !document.hidden && !REDUCED;
    if (should && !running) {
      running = true;
      last = 0;
      requestAnimationFrame(step);
    } else if (!should) {
      running = false;
    }
  }

  new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      sync();
    },
    { threshold: 0.05 }
  ).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  new MutationObserver(readLamp).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  function pointerToGround(e) {
    const r = canvas.getBoundingClientRect();
    const ux = (((e.clientX - r.left) / r.width) * 2 - 1) * (r.width / r.height);
    const uy = -(((e.clientY - r.top) / r.height) * 2 - 1);
    // ray origin on the ortho plane, shot along fw onto the lamp's height
    const t0 = [0, 0.32, 0];
    const ro = [0, 1, 2].map((i) => t0[i] - fw[i] * 8 + (rt[i] * ux + up[i] * uy) * VIEW);
    const k = (LAMP_Y - ro[1]) / fw[1];
    return { x: ro[0] + fw[0] * k, z: ro[2] + fw[2] * k };
  }

  canvas.addEventListener("pointermove", (e) => {
    pointerInside = true;
    const g = pointerToGround(e);
    target.x = Math.max(-1.45, Math.min(1.45, g.x));
    target.z = Math.max(-1.45, Math.min(1.45, g.z));
    if (REDUCED) {
      lamp.x = target.x;
      lamp.z = target.z;
      draw();
    }
  });
  canvas.addEventListener("pointerleave", () => {
    pointerInside = false;
  });

  const lightsBtn = document.getElementById("clayLights");
  function toggleLights() {
    lightsOn = !lightsOn;
    if (lightsBtn) {
      lightsBtn.setAttribute("aria-pressed", String(!lightsOn));
      lightsBtn.textContent = lightsOn ? "Turn the lights off" : "Turn the lights on";
    }
    if (!lightsOn) {
      window.achieve?.("bedtime");
    }
    if (REDUCED) {
      lights = lightsOn ? 1 : 0;
      draw();
    }
  }
  canvas.addEventListener("click", toggleLights);
  lightsBtn?.addEventListener("click", toggleLights);

  readLamp();
  draw();
})();
