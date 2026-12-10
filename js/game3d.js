// game3d.js: the portfolio, as a game, in Three.js.
// A top-down roguelike in the spirit of Ember Watch: you carry a lantern through
// rooms, each room is a project, the enemies are bugs, the boons are the tech stack,
// and the boss is Scope Creep. Game logic in tile units; a Three.js scene on top.

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    return;
  }

  const RW = 17;
  const RH = 11;
  const FONT = '"Bricolage", system-ui, sans-serif';
  const MONO = '"JetBrains Mono", ui-monospace, monospace';
  const TOUCH = window.matchMedia("(pointer: coarse)").matches;
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const sfx = (n) => window.sfx?.play(n);
  const achieve = (id) => window.achieve?.(id);


  // ================================================================== rooms
  const ROOMS = {
    hub: {
      gx: 0, gy: 0, name: "Spawn", sub: "Hi, I'm John. I build game engines.", theme: "hub",
      doors: { n: "research", e: "engine", s: "ember", w: "tactics" },
      plaques: [{ x: 8.5, y: 2.7, codex: "about", label: "README" }],
      props: [
        { t: "brazier", x: 2.1, y: 2.0, w: 0.8, h: 0.6 }, { t: "brazier", x: 14.1, y: 2.0, w: 0.8, h: 0.6 },
        { t: "brazier", x: 2.1, y: 8.4, w: 0.8, h: 0.6 }, { t: "brazier", x: 14.1, y: 8.4, w: 0.8, h: 0.6 },
      ],
      tutorial: true,
    },
    research: {
      gx: 0, gy: -1, name: "Agent study", sub: "Do AI agent teams pay for themselves?", theme: "research",
      doors: { s: "hub" },
      plaques: [{ x: 8.5, y: 2.5, codex: "research", label: "Agent study" }],
      props: [{ t: "bench", x: 2.3, y: 1.8, w: 3.4, h: 1 }, { t: "bench", x: 11.3, y: 1.8, w: 3.4, h: 1 }],
      waves: [[["agent", 3]], [["agent", 3], ["race", 1]]],
      boon: true,
    },
    engine: {
      gx: 1, gy: 0, name: "Engine", sub: "A C++23 game engine with its own editor", theme: "engine",
      doors: { w: "hub", n: "cheat", s: "vim", e: "boss" },
      plaques: [{ x: 8.5, y: 4.9, codex: "engine", label: "Engine" }],
      props: [
        { t: "monitor", x: 1.8, y: 2.5, w: 4.6, h: 0.5 },
        { t: "rack", x: 11.0, y: 2.2, w: 1.3, h: 0.8 }, { t: "rack", x: 13.4, y: 2.2, w: 1.3, h: 0.8 },
        { t: "pillar", x: 4, y: 7.3, w: 1, h: 1 }, { t: "pillar", x: 12, y: 7.3, w: 1, h: 1 },
      ],
      waves: [[["bug", 3], ["leak", 1]], [["race", 2], ["bug", 2], ["nullptr", 1]]],
      boon: true,
    },
    ember: {
      gx: 0, gy: 1, name: "Ember Watch", sub: "An action roguelike set inside bedtime stories", theme: "ember",
      doors: { n: "hub" },
      plaques: [{ x: 8.5, y: 3.4, codex: "ember", label: "Ember Watch" }],
      props: [
        { t: "house", x: 2.0, y: 2.2, w: 3.6, h: 1.6 },
        { t: "tree", x: 12.9, y: 2.9, w: 0.6, h: 0.5 }, { t: "tree", x: 14.3, y: 7.7, w: 0.6, h: 0.5 },
        { t: "mushroom", x: 4.2, y: 8.2, w: 0, h: 0 }, { t: "mushroom", x: 11.6, y: 6.3, w: 0, h: 0 },
      ],
      waves: [[["wisp", 4]], [["wisp", 4], ["leak", 1]]],
      boon: true, dark: true,
    },
    tactics: {
      gx: -1, gy: 0, name: "TacticsRPG", sub: "Height-aware grids and charge-time turns", theme: "tactics",
      doors: { e: "hub" },
      plaques: [{ x: 8.5, y: 2.5, codex: "tactics", label: "TacticsRPG" }],
      props: [
        { t: "block", x: 4, y: 3, w: 1, h: 1, z: 0.5 }, { t: "block", x: 12, y: 3, w: 1, h: 1, z: 0.5 },
        { t: "block", x: 4, y: 7, w: 1, h: 1, z: 0.8 }, { t: "block", x: 12, y: 7, w: 1, h: 1, z: 0.8 },
        { t: "block", x: 7, y: 6, w: 3, h: 1, z: 0.35 },
      ],
      waves: [[["unit", 4]], [["unit", 5]]],
      boon: true,
    },
    cheat: {
      gx: 1, gy: -1, name: "AC_CHEAT", sub: "Reverse engineering, from the outside in", theme: "cheat",
      doors: { s: "engine" },
      plaques: [{ x: 8.5, y: 8.4, codex: "cheat", label: "AC_CHEAT" }],
      props: [{ t: "lane", x: 2, y: 4.3, w: 5, h: 0.6, low: true }, { t: "lane", x: 10, y: 4.3, w: 5, h: 0.6, low: true }],
      waves: [[["target", 6]], [["target", 3], ["bot", 2]]],
      boon: true, esp: true,
    },
    vim: {
      gx: 1, gy: 1, name: "microvi", sub: "A modal text editor. Getting out is the hard part.", theme: "vim",
      doors: { n: "engine" },
      plaques: [{ x: 8.5, y: 8.0, codex: "microvi", label: "microvi" }],
      props: [],
      waves: [[["esc", 4]], [["esc", 5]]],
      boon: true, vim: true,
    },
    boss: {
      gx: 2, gy: 0, name: "Scope Creep", sub: "Estimated: two weeks", theme: "boss",
      doors: { w: "engine", e: "credits" },
      plaques: [],
      props: [
        { t: "pillar", x: 3.5, y: 2.6, w: 1, h: 1 }, { t: "pillar", x: 12.5, y: 2.6, w: 1, h: 1 },
        { t: "pillar", x: 3.5, y: 7.6, w: 1, h: 1 }, { t: "pillar", x: 12.5, y: 7.6, w: 1, h: 1 },
      ],
      boss: true,
    },
    credits: {
      gx: 3, gy: 0, name: "Say hello", sub: "Thanks for playing", theme: "credits",
      doors: { w: "boss" },
      plaques: [
        { x: 8.5, y: 5.0, codex: "contact", label: "Say hello" },
        { x: 3.4, y: 3.2, codex: "rules", label: "Rules I build by" },
        { x: 13.6, y: 3.2, codex: "more", label: "More work" },
      ],
      props: [
        { t: "shelf", x: 1.6, y: 1.5, w: 3.6, h: 0.7 }, { t: "shelf", x: 11.8, y: 1.5, w: 3.6, h: 0.7 },
        { t: "trophy", x: 6.9, y: 1.5, w: 3.2, h: 0.8 },
      ],
    },
    secret: {
      gx: -1, gy: -1, name: "The attic", sub: "You weren't supposed to find this", theme: "secret",
      doors: { s: "hub" },
      plaques: [{ x: 8.5, y: 3.4, codex: "attic", label: "The attic" }],
      props: [{ t: "crate", x: 2.5, y: 2, w: 1.2, h: 1 }, { t: "crate", x: 13.2, y: 6.5, w: 1.2, h: 1 }, { t: "crt", x: 12.4, y: 1.8, w: 2.2, h: 0.9 }],
      hidden: true,
    },
  };
  Object.keys(ROOMS).forEach((id) => {
    ROOMS[id].id = id;
  });
  const PROJECT_ROOMS = ["engine", "ember", "tactics", "research", "cheat", "vim"];
  const BOSS_NEEDS = 4;

  const THEMES = {
    hub: { floor: "#35304f", alt: "#3a3456", top: "#6a62a0", face: "#3a3360", accent: "#ffb547", sky: "#9a94e0", ground: "#43295f", hemi: 1.5, moon: 1.1 },
    research: { floor: "#26324a", alt: "#2a3650", top: "#56709a", face: "#26324a", accent: "#7fd6ff", sky: "#8fb2ec", ground: "#26385a", hemi: 1.45, moon: 1.0 },
    engine: { floor: "#252c45", alt: "#29314c", top: "#56649e", face: "#2a3152", accent: "#7fb0ff", sky: "#93a4ec", ground: "#272f55", hemi: 1.45, moon: 1.0 },
    ember: { floor: "#2b2a3e", alt: "#2b2a3e", top: "#594c7a", face: "#2e2746", accent: "#ffb547", sky: "#6e68b0", ground: "#2a1d45", hemi: 0.55, moon: 0.35 },
    tactics: { floor: "#343a5a", alt: "#2e3352", top: "#6a72a8", face: "#333860", accent: "#a493e6", sky: "#aa9af0", ground: "#352d60", hemi: 1.45, moon: 1.05 },
    cheat: { floor: "#34343c", alt: "#303038", top: "#686876", face: "#33333c", accent: "#ff4d5e", sky: "#a8aec8", ground: "#33333e", hemi: 1.35, moon: 1.0 },
    vim: { floor: "#0c0d17", alt: "#0c0d17", top: "#323866", face: "#161a36", accent: "#7be495", sky: "#4d8a6a", ground: "#0b1a12", hemi: 0.7, moon: 0.4 },
    boss: { floor: "#36233b", alt: "#3b2640", top: "#7a4f82", face: "#3a2442", accent: "#ff7a45", sky: "#c08ae0", ground: "#45204a", hemi: 1.3, moon: 0.9 },
    credits: { floor: "#3a2b2a", alt: "#3f2f2d", top: "#6e554c", face: "#3a2924", accent: "#ffb547", sky: "#ffcf9a", ground: "#4a2a2a", hemi: 1.35, moon: 0.8 },
    secret: { floor: "#33291f", alt: "#382d21", top: "#6c573c", face: "#352a1d", accent: "#ffd27a", sky: "#e8c890", ground: "#3a2a18", hemi: 1.1, moon: 0.7 },
  };

  // ================================================================ enemies
  const ENEMY = {
    ladybug: { name: "Hello, World", hp: 20, r: 0.3, speed: 1.1, ai: "wander", touch: 0, color: "#e0505a" },
    bug: { name: "Segfault", hp: 30, r: 0.34, speed: 2.3, ai: "charger", touch: 1, color: "#e05a4f" },
    leak: { name: "Memory leak", hp: 46, r: 0.44, speed: 1.15, ai: "leak", touch: 1, color: "#a493e6", split: ["leaklet", 2] },
    leaklet: { name: "Leaklet", hp: 14, r: 0.26, speed: 1.9, ai: "chase", touch: 1, color: "#b9a8f2" },
    race: { name: "Race condition", hp: 16, r: 0.27, speed: 3.9, ai: "zig", touch: 1, color: "#ffb547", pair: true },
    nullptr: { name: "nullptr", hp: 26, r: 0.32, speed: 0, ai: "blink", touch: 1, color: "#d8dcef" },
    agent: { name: "Agent", hp: 26, r: 0.34, speed: 1.9, ai: "chase", touch: 1, color: "#7fd6ff", split: ["subagent", 2] },
    subagent: { name: "Sub-agent", hp: 12, r: 0.25, speed: 2.5, ai: "chase", touch: 1, color: "#9fe2ff", split: ["worker", 2] },
    worker: { name: "Worker", hp: 6, r: 0.18, speed: 3.1, ai: "chase", touch: 1, color: "#c4efff" },
    unit: { name: "Unit", hp: 34, r: 0.36, speed: 0, ai: "hop", touch: 1, color: "#a493e6" },
    wisp: { name: "Fog wisp", hp: 24, r: 0.36, speed: 1.4, ai: "float", touch: 1, color: "#b8b4d8", dark: true },
    target: { name: "Target", hp: 18, r: 0.36, speed: 1.6, ai: "slide", touch: 0, color: "#ff4d5e" },
    bot: { name: "Bot", hp: 32, r: 0.34, speed: 2.0, ai: "strafe", touch: 1, color: "#7be495" },
    esc: { name: "Esc", hp: 22, r: 0.38, speed: 3.1, ai: "bounce", touch: 1, color: "#d8dcef" },
    todo: { name: "TODO", hp: 14, r: 0.28, speed: 2.3, ai: "chase", touch: 1, color: "#ffd75e" },
    boss: { name: "Scope Creep", hp: 1100, r: 1.2, speed: 0.7, ai: "boss", touch: 1, color: "#a46bd1" },
  };

  // ================================================================== boons
  const BOONS = {
    cpp: { name: "C++23", text: "Embers deal 40% more damage.", flavor: "Zero-cost abstractions, mostly.", apply: (p) => (p.dmg *= 1.4) },
    vulkan: { name: "Vulkan", text: "Fire 45% faster.", flavor: "You set up the whole pipeline yourself.", apply: (p) => (p.rate *= 1.45) },
    lua: { name: "Lua 5.4", text: "Embers bounce off walls once more.", flavor: "Scriptable, and a little unpredictable.", apply: (p) => (p.bounce += 1) },
    bgfx: { name: "bgfx", text: "Fire three embers in a fan.", flavor: "One API, many backends.", apply: (p) => (p.count = Math.max(p.count, 1) + 2) },
    sdl: { name: "SDL3", text: "Move 20% faster.", flavor: "Window, input, go.", apply: (p) => (p.speed *= 1.2) },
    imgui: { name: "Dear ImGui", text: "See every enemy's health, and hit 10% harder.", flavor: "Immediate mode, immediate feedback.", apply: (p) => { p.showHp = true; p.dmg *= 1.1; } },
    blender: { name: "Blender", text: "Two more hearts.", flavor: "Clay armour.", apply: (p) => { p.maxHp += 2; p.hp += 2; } },
    git: { name: "git revert", text: "Come back once from a death, right where you fell.", flavor: "HEAD~1 was fine.", apply: (p) => (p.revives += 1) },
    ghidra: { name: "Ghidra", text: "20% chance to crit for double damage.", flavor: "You know where to hit.", apply: (p) => (p.crit += 0.2) },
    miniaudio: { name: "miniaudio", text: "Dashing knocks enemies back.", flavor: "A wall of sound.", apply: (p) => (p.dashPush = true) },
    det: { name: "Determinism", text: "Dash comes back twice as fast.", flavor: "Same input, same result.", apply: (p) => (p.dashCd *= 0.5) },
    claude: { name: "Claude Code", text: "A small drone orbits you and fires at enemies.", flavor: "Pair programming.", apply: (p) => (p.drones += 1) },
    cmake: { name: "CMake", text: "Something gets better. Nobody knows what.", flavor: "It worked on CI.", apply: (p) => { const keys = Object.keys(BOONS).filter((k) => !["cmake", "git", "claude", "imgui", "blender"].includes(k)); BOONS[keys[Math.floor(Math.random() * keys.length)]].apply(p); } },
  };

  // ================================================================== state
  const S = {
    mode: "off", // off | play
    room: null,
    roomId: "hub",
    phase: "idle", // idle | intro | fight | clear
    waveIdx: 0,
    waveTimer: 0,
    paused: false,
    time: 0,
    slow: 1,
    hitstop: 0,
    shake: 0,
    tookHit: false,
    enemies: [],
    bullets: [],
    ebullets: [],
    particles: [],
    puddles: [],
    pickups: [],
    spawns: [],
    drones: [],
    beat: 0,
    vimLocked: false,
    vimBuf: "",
    crack: 6,
    god: false,
    noclip: false,
    fade: 0,
    fadeTo: null,
    bossPhase2: false,
    showFps: false,
  };

  const save = {
    cleared: [],
    visited: [],
    boons: [],
    bossDown: false,
    crackBroken: false,
    ladybug: false,
  };

  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem("jy-save") || "null");
      if (s && Array.isArray(s.cleared)) {
        Object.assign(save, s);
        return true;
      }
    } catch (e) {
      // ignore
    }
    return false;
  }
  function writeSave() {
    try {
      localStorage.setItem("jy-save", JSON.stringify(save));
    } catch (e) {
      // ignore
    }
  }
  const hasSave = () => {
    try {
      const s = JSON.parse(localStorage.getItem("jy-save") || "null");
      return !!(s && s.visited && s.visited.length > 1);
    } catch (e) {
      return false;
    }
  };

  const P = {
    x: 8.5, y: 6.5, vx: 0, vy: 0, r: 0.3,
    hp: 5, maxHp: 5, speed: 5.1,
    dmg: 10, rate: 5.2, count: 1, bounce: 0, crit: 0.05,
    dashCd: 0.65, dashT: 0, dashCool: 0, dashPush: false,
    revives: 0, drones: 0, showHp: false,
    inv: 0, fireCool: 0, aim: 0, face: 1, walk: 0, flash: 0,
  };

  function resetPlayerStats() {
    Object.assign(P, {
      hp: 5, maxHp: 5, speed: 5.1, dmg: 10, rate: 5.2, count: 1, bounce: 0, crit: 0.05,
      dashCd: 0.65, dashPush: false, revives: 0, drones: 0, showHp: false, inv: 0,
    });
    save.boons.forEach((b) => BOONS[b]?.apply(P));
    P.hp = P.maxHp;
  }

  // =============================================================== geometry
  const GAP = { n: [7.5, 9.5], s: [7.5, 9.5], e: [4.5, 6.5], w: [4.5, 6.5] };
  const SECRET_GAP = [3, 5];

  function doorLocked(room, side) {
    const to = room.doors[side];
    if (!to) {
      return true;
    }
    if (room.waves && (S.phase === "intro" || S.phase === "fight")) {
      return true;
    }
    if (room.boss && S.phase === "fight") {
      return true;
    }
    if (room.vim && S.vimLocked) {
      return true;
    }
    if (to === "boss" && countCleared() < BOSS_NEEDS) {
      return true;
    }
    if (room.id === "boss" && to === "credits" && !save.bossDown) {
      return true;
    }
    return false;
  }

  function countCleared() {
    return PROJECT_ROOMS.filter((r) => save.cleared.includes(r)).length;
  }

  // solid rectangles: walls (with open door gaps cut out), locked doors, props
  function solids(room, forBullets) {
    const out = [];
    const sideRects = {
      n: (a, b) => [a, 0, b - a, 1],
      s: (a, b) => [a, RH - 1, b - a, 1],
      w: (a, b) => [0, a, 1, b - a],
      e: (a, b) => [RW - 1, a, 1, b - a],
    };
    ["n", "s", "e", "w"].forEach((side) => {
      const len = side === "n" || side === "s" ? RW : RH;
      const gaps = [];
      if (room.doors[side] && !doorLocked(room, side)) {
        gaps.push(GAP[side]);
      }
      if (room.id === "hub" && side === "n" && save.crackBroken) {
        gaps.push(SECRET_GAP);
      }
      gaps.sort((a, b) => a[0] - b[0]);
      let at = 0;
      gaps.forEach(([a, b]) => {
        if (a > at) {
          out.push(sideRects[side](at, a));
        }
        at = b;
      });
      if (at < len) {
        out.push(sideRects[side](at, len));
      }
    });
    room.props.forEach((p) => {
      if (p.w > 0 && p.h > 0 && !(forBullets && p.low)) {
        out.push([p.x, p.y, p.w, p.h]);
      }
    });
    return out;
  }

  let solidCache = null;
  let solidCacheBullets = null;
  function invalidateSolids() {
    solidCache = null;
    solidCacheBullets = null;
  }
  const getSolids = () => (solidCache ||= solids(S.room, false));
  const getBulletSolids = () => (solidCacheBullets ||= solids(S.room, true));

  function pushOut(e, rects) {
    for (const [x, y, w, h] of rects) {
      const nx = clamp(e.x, x, x + w);
      const ny = clamp(e.y, y, y + h);
      let dx = e.x - nx;
      let dy = e.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 < e.r * e.r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          e.x += (dx / d) * (e.r - d);
          e.y += (dy / d) * (e.r - d);
        } else {
          // centre inside the rect: leave by the nearest side
          const l = e.x - x;
          const r = x + w - e.x;
          const t = e.y - y;
          const b = y + h - e.y;
          const m = Math.min(l, r, t, b);
          if (m === l) e.x = x - e.r;
          else if (m === r) e.x = x + w + e.r;
          else if (m === t) e.y = y - e.r;
          else e.y = y + h + e.r;
        }
      }
    }
  }

  function inRect(x, y, [rx, ry, rw, rh]) {
    return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
  }

  function freeSpot(minDist) {
    const rects = getSolids();
    for (let i = 0; i < 60; i++) {
      const x = rand(2, RW - 2);
      const y = rand(2, RH - 2);
      if (Math.hypot(x - P.x, y - P.y) < minDist) continue;
      if (rects.some((r) => inRect(x, y, [r[0] - 0.6, r[1] - 0.6, r[2] + 1.2, r[3] + 1.2]))) continue;
      return { x, y };
    }
    return { x: P.x > 8.5 ? 3 : 14, y: 5.5 };
  }

  // =============================================================== spawning
  function makeEnemy(type, x, y) {
    const d = ENEMY[type];
    return {
      type, x, y, vx: 0, vy: 0, kx: 0, ky: 0,
      hp: d.hp, max: d.hp, r: d.r, speed: d.speed, ai: d.ai, touch: d.touch,
      t: rand(0, 6), st: "walk", stT: 0, cd: rand(0.5, 1.5), flash: 0, alpha: 1,
      dir: rand(0, Math.PI * 2), hops: 0, hopFrom: null, hopTo: null, hopT: 0,
      lane: null, grow: 0, atk: 2, pattern: 0,
    };
  }

  function queueSpawn(type, x, y, delay) {
    S.spawns.push({ type, x, y, t: delay || 0.75, max: delay || 0.75 });
  }

  function spawnWave(list) {
    let delay = 0.65;
    list.forEach(([type, n]) => {
      for (let i = 0; i < n; i++) {
        if (type === "target") {
          const lanes = S.room.props.filter((p) => p.t === "lane");
          const lane = lanes[i % lanes.length];
          const x = rand(lane.x + 0.5, lane.x + lane.w - 0.5);
          queueSpawn(type, x, lane.y - 0.55, delay);
        } else if (type === "unit") {
          const s = freeSpot(4);
          queueSpawn(type, Math.floor(s.x) + 0.5, Math.floor(s.y) + 0.5, delay);
        } else if (ENEMY[type].pair) {
          const s = freeSpot(4);
          queueSpawn(type, s.x, s.y, delay);
          queueSpawn(type, s.x + 0.7, s.y + 0.4, delay);
        } else {
          const s = freeSpot(3.6);
          queueSpawn(type, s.x, s.y, delay);
        }
        delay += 0.12;
      }
    });
    sfx("spawn");
  }

  // ================================================================ dom hooks
  const $ = (id) => document.getElementById(id);
  const ui = {
    hearts: $("hearts"),
    boons: $("boonList"),
    banner: $("banner"),
    bannerTitle: $("bannerTitle"),
    bannerSub: $("bannerSub"),
    prompt: $("prompt"),
    promptText: $("promptText"),
    bossbar: $("bossbar"),
    bossHp: $("bossHp"),
    minimap: $("minimap"),
    card: $("card"),
    cardBody: $("cardBody"),
    boonPick: $("boonPick"),
    boonOptions: $("boonOptions"),
    pause: $("pauseMenu"),
    dead: $("deadScreen"),
    vimKeys: $("vimKeys"),
    tUse: $("tUse"),
    fps: $("fpsMeter"),
  };

  const HEART =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 4.3 2.4.7-1.2 2.1-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';

  let lastHp = -1;
  let lastMax = -1;
  function renderHearts() {
    if (P.hp === lastHp && P.maxHp === lastMax) {
      return;
    }
    lastHp = P.hp;
    lastMax = P.maxHp;
    ui.hearts.innerHTML = "";
    for (let i = 0; i < P.maxHp; i++) {
      const s = document.createElement("span");
      s.className = "heart" + (i < P.hp ? "" : " empty");
      s.innerHTML = HEART;
      ui.hearts.appendChild(s);
    }
    ui.hearts.setAttribute("aria-label", `${P.hp} of ${P.maxHp} hearts`);
  }

  function renderBoons() {
    ui.boons.innerHTML = "";
    save.boons.forEach((b) => {
      const s = document.createElement("span");
      s.className = "boon-pill";
      s.textContent = BOONS[b].name;
      s.title = BOONS[b].text;
      ui.boons.appendChild(s);
    });
  }

  let bannerTimer = null;
  function banner(title, sub, ms = 2600) {
    ui.bannerTitle.textContent = title;
    ui.bannerSub.textContent = sub || "";
    ui.banner.classList.remove("show");
    void ui.banner.offsetWidth;
    ui.banner.classList.add("show");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => ui.banner.classList.remove("show"), ms);
  }

  function renderMinimap() {
    const m = ui.minimap;
    m.innerHTML = "";
    const CW = 26;
    const CH = 18;
    Object.values(ROOMS).forEach((r) => {
      if (r.hidden && !save.crackBroken) {
        return;
      }
      const visited = save.visited.includes(r.id);
      const adjacent = Object.values(ROOMS).some((o) => save.visited.includes(o.id) && Object.values(o.doors).includes(r.id));
      if (!visited && !adjacent) {
        return;
      }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mm-cell";
      if (visited) b.classList.add("visited");
      if (save.cleared.includes(r.id) || (r.id === "boss" && save.bossDown)) b.classList.add("cleared");
      if (r.id === S.roomId) b.classList.add("here");
      if (r.id === "boss" && countCleared() < BOSS_NEEDS) b.classList.add("locked");
      b.style.left = `${(r.gx + 1) * CW}px`;
      b.style.top = `${(r.gy + 1) * CH}px`;
      b.title = visited ? `${r.name}: travel here` : r.name;
      b.setAttribute("aria-label", visited ? `Travel to ${r.name}` : `${r.name}, not visited yet`);
      b.disabled = !visited || r.id === S.roomId;
      b.addEventListener("click", () => fastTravel(r.id));
      m.appendChild(b);
    });
  }

  // ============================================================ room enter
  function enterRoom(id, from) {
    const room = ROOMS[id];
    S.room = room;
    S.roomId = id;
    S.enemies = [];
    S.bullets = [];
    S.ebullets = [];
    S.puddles = [];
    S.pickups = [];
    S.spawns = [];
    S.particles = [];
    S.tookHit = false;
    S.vimLocked = false;
    S.vimBuf = "";
    S.bossPhase2 = false;
    invalidateSolids();
    roomDirty = true;

    const first = !save.visited.includes(id);
    if (first) {
      save.visited.push(id);
    }
    if (id === "secret") {
      achieve("secret");
    }

    // where the player appears
    const spots = { w: [1.5, 5.5], e: [RW - 1.5, 5.5], n: [8.5, 1.6], s: [8.5, RH - 1.6] };
    if (from === "secret-gap") {
      P.x = 4;
      P.y = 1.7;
    } else if (from && spots[from]) {
      [P.x, P.y] = spots[from];
    } else {
      P.x = 8.5;
      P.y = room.id === "hub" ? 7.2 : 7;
    }
    P.vx = P.vy = 0;

    const cleared = save.cleared.includes(id) || (room.boss && save.bossDown);
    if ((room.waves || room.boss) && !cleared) {
      S.phase = "intro";
      S.waveIdx = 0;
      S.waveTimer = room.boss ? 1.6 : 0.9;
    } else {
      S.phase = "idle";
    }

    if (room.tutorial && !save.ladybug) {
      S.enemies.push(makeEnemy("ladybug", 11.5, 6.5));
    }

    sfxMusic();
    renderMinimap();
    ui.bossbar.hidden = true;
    banner(room.name, room.sub, first ? 3000 : 1800);
    writeSave();
    window.dispatchEvent(new CustomEvent("game:room", { detail: { id } }));
  }

  function sfxMusic() {
    if (!window.sfx) return;
    if (S.room.boss && !save.bossDown) window.sfx.music("boss");
    else if (S.room.id === "credits") window.sfx.music("end");
    else window.sfx.music("calm");
  }

  function startTransition(toId, from, force) {
    if (S.fadeTo && !force) {
      return;
    }
    S.fadeTo = { id: toId, from };
    S.fadeDir = 1;
  }

  function fastTravel(id) {
    if (S.phase === "fight" || S.phase === "intro" || !save.visited.includes(id) || id === S.roomId) {
      if (S.phase === "fight" || S.phase === "intro") banner("Not now", "Finish the fight first.", 1400);
      return;
    }
    startTransition(id, null);
  }

  function lockDoors() {
    P.x = clamp(P.x, 1.55, RW - 1.55);
    P.y = clamp(P.y, 1.55, RH - 1.55);
    invalidateSolids();
    sfx("lock");
    shake(0.15);
  }

  function roomCleared() {
    const room = S.room;
    S.phase = "clear";
    if (room.boss) {
      save.bossDown = true;
      achieve("boss");
      sfx("shipped");
      banner("Shipped.", "Scope Creep is down. The door east is open.", 3400);
      window.sfx?.music("end");
    } else {
      if (!save.cleared.includes(room.id)) {
        save.cleared.push(room.id);
      }
      if (!S.tookHit) {
        achieve("nohit");
      }
      if (countCleared() >= PROJECT_ROOMS.length) {
        achieve("allrooms");
      }
      if (room.vim) {
        S.vimLocked = true;
        banner("E37: No write since last change", "The doors won't open. You know how to leave vim, right?", 4200);
        ui.vimKeys.hidden = !TOUCH;
      } else {
        banner("Room cleared", room.boon ? "A pull request was merged. Grab it." : "", 2200);
        sfx("open");
      }
      if (room.boon) {
        S.pickups.push({ kind: "boon", x: room.id === "engine" ? 8.5 : 8.5, y: room.id === "engine" ? 7.4 : room.id === "cheat" ? 6.6 : 6.2, t: 0 });
      }
    }
    invalidateSolids();
    renderMinimap();
    writeSave();
  }

  // ================================================================ input
  const keys = new Set();
  const aimKeys = new Set();
  const mouse = { x: 0, y: 0, down: false, moved: -10 };
  const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let wantDash = false;
  let wantUse = false;

  function typingTarget(e) {
    const t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  }

  document.addEventListener("keydown", (e) => {
    if (S.mode !== "play" || typingTarget(e) || document.body.classList.contains("console-open") || document.body.classList.contains("codex-open")) {
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "escape") {
      if (closeTopDialog()) {
        e.preventDefault();
        return;
      }
      if (S.room?.vim && S.vimLocked) {
        banner("Esc does nothing here", "It never did. Try :q!", 1600);
        return;
      }
      openPause();
      e.preventDefault();
      return;
    }
    if (S.paused) {
      if (ui.boonPick.classList.contains("open") && /^[1-3]$/.test(e.key)) {
        ui.boonOptions.children[Number(e.key) - 1]?.click();
      }
      if (ui.card.classList.contains("open") && (k === "e" || k === "enter") && !e.repeat) {
        closeCard();
        e.preventDefault();
      }
      return;
    }
    if (S.room?.vim && S.vimLocked && e.key.length === 1) {
      vimType(e.key);
    }
    if (["w", "a", "s", "d"].includes(k)) {
      keys.add(k);
      e.preventDefault();
    } else if (k.startsWith("arrow")) {
      aimKeys.add(k);
      e.preventDefault();
    } else if (k === " " || k === "shift" || k === "k") {
      wantDash = true;
      e.preventDefault();
    } else if ((k === "e" || k === "enter") && !e.repeat) {
      wantUse = true;
      e.preventDefault();
    } else if (k === "m") {
      toggleSound();
    }
  });
  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    aimKeys.delete(k);
  });
  window.addEventListener("blur", () => {
    keys.clear();
    aimKeys.clear();
    mouse.down = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.moved = S.time;
  });
  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0) {
      mouse.down = true;
      mouse.moved = S.time;
    }
  });
  window.addEventListener("mouseup", () => {
    mouse.down = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // touch: a floating stick on the left, buttons on the right, embers aim themselves
  const stickEl = $("stick");
  const knobEl = stickEl?.querySelector(".stick-knob");
  canvas.addEventListener(
    "touchstart",
    (e) => {
      for (const t of e.changedTouches) {
        if (!stick.active && t.clientX < window.innerWidth * 0.6) {
          stick.active = true;
          stick.id = t.identifier;
          stick.ox = t.clientX;
          stick.oy = t.clientY;
          stick.x = stick.y = 0;
          if (stickEl) {
            stickEl.style.left = `${t.clientX}px`;
            stickEl.style.top = `${t.clientY}px`;
            stickEl.classList.add("on");
          }
        }
      }
      e.preventDefault();
    },
    { passive: false }
  );
  canvas.addEventListener(
    "touchmove",
    (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stick.id) {
          const dx = t.clientX - stick.ox;
          const dy = t.clientY - stick.oy;
          const d = Math.hypot(dx, dy);
          const max = 46;
          const k = d > max ? max / d : 1;
          stick.x = (dx * k) / max;
          stick.y = (dy * k) / max;
          if (knobEl) knobEl.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
        }
      }
      e.preventDefault();
    },
    { passive: false }
  );
  const endTouch = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) {
        stick.active = false;
        stick.id = null;
        stick.x = stick.y = 0;
        stickEl?.classList.remove("on");
        if (knobEl) knobEl.style.transform = "";
      }
    }
  };
  canvas.addEventListener("touchend", endTouch);
  canvas.addEventListener("touchcancel", endTouch);
  $("tDash")?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    wantDash = true;
  });
  ui.tUse?.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    wantUse = true;
  });
  ui.vimKeys?.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.key;
      if (k === "Esc") {
        banner("Esc does nothing here", "It never did. Try :q!", 1600);
      } else {
        vimType(k);
      }
    })
  );

  function vimType(ch) {
    S.vimBuf = (S.vimBuf + ch).slice(-4);
    const b = S.vimBuf;
    if (b.endsWith(":q!") || b.endsWith(":wq") || b.endsWith(":x")) {
      S.vimLocked = false;
      S.vimBuf = "";
      ui.vimKeys.hidden = true;
      invalidateSolids();
      sfx("open");
      achieve("vim");
      banner("vim exited", "You're free. That's more than most can say.", 2600);
    } else if (b.endsWith(":q")) {
      // plain :q gets vim's real complaint first
      banner("E37: No write since last change (add ! to override)", "So close.", 1800);
    }
  }

  // ============================================================== dialogs
  let cardArticle = null;
  let cardHome = null;
  let cardNext = null;
  let dialogReturn = null;

  function openCard(codexId) {
    const art = document.getElementById(`codex-${codexId}`);
    if (!art) {
      return;
    }
    S.paused = true;
    cardArticle = art;
    cardHome = art.parentNode;
    cardNext = art.nextSibling;
    ui.cardBody.appendChild(art);
    ui.cardBody.scrollTop = 0;
    ui.card.classList.add("open");
    ui.card.setAttribute("aria-hidden", "false");
    dialogReturn = document.activeElement;
    setTimeout(() => ui.card.querySelector(".card-close")?.focus({ preventScroll: true }), 30);
    window.dispatchEvent(new CustomEvent("game:read", { detail: { id: codexId } }));
  }

  function closeCard() {
    if (!ui.card.classList.contains("open")) {
      return false;
    }
    ui.card.classList.remove("open");
    ui.card.setAttribute("aria-hidden", "true");
    if (cardArticle && cardHome) {
      cardHome.insertBefore(cardArticle, cardNext);
    }
    cardArticle = null;
    S.paused = false;
    canvas.focus({ preventScroll: true });
    return true;
  }

  function openBoonPick() {
    const pool = Object.keys(BOONS).filter((b) => !save.boons.includes(b));
    if (!pool.length) {
      P.hp = P.maxHp;
      banner("Nothing left to merge", "Every boon is yours. Have a full heal instead.", 2200);
      return;
    }
    const picks = [];
    while (picks.length < Math.min(3, pool.length)) {
      const b = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      picks.push(b);
    }
    S.paused = true;
    ui.boonOptions.innerHTML = "";
    picks.forEach((b, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "boon-card";
      btn.innerHTML = `<span class="boon-key">${i + 1}</span><span class="boon-name"></span><span class="boon-text"></span><span class="boon-flavor"></span>`;
      btn.querySelector(".boon-name").textContent = BOONS[b].name;
      btn.querySelector(".boon-text").textContent = BOONS[b].text;
      btn.querySelector(".boon-flavor").textContent = BOONS[b].flavor;
      btn.addEventListener("click", () => takeBoon(b));
      ui.boonOptions.appendChild(btn);
    });
    ui.boonPick.classList.add("open");
    ui.boonPick.setAttribute("aria-hidden", "false");
    sfx("boon");
    setTimeout(() => ui.boonOptions.firstChild?.focus({ preventScroll: true }), 40);
  }

  function takeBoon(b) {
    save.boons.push(b);
    BOONS[b].apply(P);
    syncDrones();
    writeSave();
    renderBoons();
    ui.boonPick.classList.remove("open");
    ui.boonPick.setAttribute("aria-hidden", "true");
    S.paused = false;
    sfx("pickup");
    banner(BOONS[b].name, BOONS[b].text, 2000);
    canvas.focus({ preventScroll: true });
  }

  function openPause() {
    S.paused = true;
    ui.pause.classList.add("open");
    ui.pause.setAttribute("aria-hidden", "false");
    const snd = $("pauseSound");
    if (snd) snd.textContent = window.sfx?.muted ? "Sound: off" : "Sound: on";
    setTimeout(() => ui.pause.querySelector("button")?.focus({ preventScroll: true }), 30);
  }
  function closePause() {
    ui.pause.classList.remove("open");
    ui.pause.setAttribute("aria-hidden", "true");
    S.paused = false;
    canvas.focus({ preventScroll: true });
  }

  function closeTopDialog() {
    if (ui.card.classList.contains("open")) {
      closeCard();
      return true;
    }
    if (ui.pause.classList.contains("open")) {
      closePause();
      return true;
    }
    return false;
  }

  function toggleSound() {
    window.sfx?.setMuted(!window.sfx.muted);
    const btn = $("btnSound");
    if (btn) {
      btn.setAttribute("aria-pressed", String(!window.sfx.muted));
      btn.title = window.sfx.muted ? "Sound is off (M)" : "Sound is on (M)";
    }
    const snd = $("pauseSound");
    if (snd) snd.textContent = window.sfx?.muted ? "Sound: off" : "Sound: on";
  }

  ui.card?.querySelector(".card-close")?.addEventListener("click", closeCard);
  $("pauseResume")?.addEventListener("click", closePause);
  $("pauseSound")?.addEventListener("click", toggleSound);
  $("pauseCodex")?.addEventListener("click", () => {
    closePause();
    window.openCodex?.();
  });
  $("pauseTitle")?.addEventListener("click", () => {
    closePause();
    window.showTitle?.();
  });
  $("btnPause")?.addEventListener("click", openPause);
  $("btnSound")?.addEventListener("click", toggleSound);
  $("deadRespawn")?.addEventListener("click", respawn);

  // ================================================================ combat
  function shake(a) {
    if (!REDUCED) S.shake = Math.max(S.shake, a);
  }

  function addText(x, y, str, color, size = 0.42) {
    S.particles.push({ kind: "text", x, y, h: 1.2, vh: 1.6, vx: rand(-0.3, 0.3), vy: 0, life: 0.8, max: 0.8, str, color, size });
  }

  function burst(x, y, color, n = 10, speed = 4) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(speed * 0.3, speed);
      S.particles.push({ kind: "spark", x, y, h: 0.5, vh: rand(1, 4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.65), max: 0.65, color, size: rand(0.05, 0.11) });
    }
  }

  function smoke(x, y, n = 5) {
    for (let i = 0; i < n; i++) {
      S.particles.push({ kind: "smoke", x: x + rand(-0.2, 0.2), y: y + rand(-0.2, 0.2), h: 0.4, vh: rand(0.5, 1.3), vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), life: rand(0.5, 0.9), max: 0.9, color: "rgba(180,170,210,", size: rand(0.15, 0.3) });
    }
  }

  function fire() {
    const n = P.count;
    const spread = n > 1 ? 0.2 : 0;
    for (let i = 0; i < n; i++) {
      const a = P.aim + (i - (n - 1) / 2) * spread + rand(-0.025, 0.025);
      S.bullets.push({ x: P.x + Math.cos(a) * 0.35, y: P.y - 0.1 + Math.sin(a) * 0.35, vx: Math.cos(a) * 13, vy: Math.sin(a) * 13, life: 0.75, bounce: P.bounce, r: 0.11, dmg: P.dmg });
    }
    sfx("shoot");
  }

  function enemyShot(x, y, a, speed = 5, label = null) {
    S.ebullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 4, r: label ? 0.2 : 0.14, label });
  }

  function hurtPlayer(from) {
    if (S.god || P.inv > 0 || P.dashT > 0 || S.phase === "dead") {
      return;
    }
    P.hp -= 1;
    P.inv = 1.1;
    P.flash = 0.2;
    S.tookHit = true;
    shake(0.35);
    sfx("hurt");
    burst(P.x, P.y, "#ff7f8c", 12, 5);
    if (from) {
      const a = Math.atan2(P.y - from.y, P.x - from.x);
      P.vx += Math.cos(a) * 7;
      P.vy += Math.sin(a) * 7;
    }
    if (P.hp <= 0) {
      if (P.revives > 0) {
        P.revives -= 1;
        P.hp = Math.min(3, P.maxHp);
        P.inv = 2;
        addText(P.x, P.y - 0.8, "git revert HEAD", "#7be495", 0.36);
        banner("git revert HEAD", "Back to the last good commit.", 1800);
        sfx("boon");
        const i = save.boons.indexOf("git");
        if (i >= 0 && P.revives === 0) {
          save.boons.splice(i, 1);
          renderBoons();
          writeSave();
        }
      } else {
        die();
      }
    }
    renderHearts();
  }

  function die() {
    S.phase = "dead";
    S.slow = 0.25;
    achieve("dead");
    sfx("hurt");
    setTimeout(() => {
      S.paused = true;
      ui.dead.classList.add("open");
      ui.dead.setAttribute("aria-hidden", "false");
      setTimeout(() => $("deadRespawn")?.focus({ preventScroll: true }), 40);
    }, 700);
  }

  function respawn() {
    ui.dead.classList.remove("open");
    ui.dead.setAttribute("aria-hidden", "true");
    S.paused = false;
    S.slow = 1;
    P.hp = P.maxHp;
    P.inv = 1.5;
    renderHearts();
    enterRoom("hub", null);
  }

  function hitEnemy(e, dmg, ax, ay) {
    let crit = Math.random() < P.crit;
    const d = crit ? dmg * 2 : dmg;
    e.hp -= d;
    e.flash = 0.09;
    if (e.type !== "boss") {
      e.kx += ax * 3.2;
      e.ky += ay * 3.2;
    } else {
      e.grow = Math.max(0, e.grow - 0.012);
    }
    addText(e.x + rand(-0.45, 0.45), e.y - e.r - rand(0.1, 0.5), String(Math.round(d)), crit ? "#ffb547" : "#ffffff", crit ? 0.44 : 0.3);
    sfx("hit");
    if (e.hp <= 0) {
      killEnemy(e);
    }
  }

  function killEnemy(e) {
    if (e.dead) {
      return;
    }
    e.dead = true;
    const d = ENEMY[e.type];
    if (e.type === "boss") {
      S.enemies.forEach((x) => x.type === "todo" && !x.dead && killEnemy(x));
      S.ebullets = [];
    }
    burst(e.x, e.y, d.color, e.type === "boss" ? 60 : 12, e.type === "boss" ? 9 : 4.5);
    smoke(e.x, e.y, e.type === "boss" ? 20 : 4);
    sfx("kill");
    S.hitstop = e.type === "boss" ? 0.25 : 0.03;
    shake(e.type === "boss" ? 0.8 : 0.08);
    if (d.split) {
      const [kind, n] = d.split;
      for (let i = 0; i < n; i++) {
        const c = makeEnemy(kind, e.x + rand(-0.3, 0.3), e.y + rand(-0.3, 0.3));
        const a = rand(0, Math.PI * 2);
        c.kx = Math.cos(a) * 4;
        c.ky = Math.sin(a) * 4;
        S.enemies.push(c);
      }
      if (e.type === "agent" && Math.random() < 0.5) {
        addText(e.x, e.y - 0.6, "×2.8 overhead", "#9fe2ff", 0.3);
      }
    }
    if (e.type === "ladybug") {
      save.ladybug = true;
      writeSave();
      achieve("firstblood");
      banner("Bug fixed", "That's the idea. Every door leads to a project.", 2600);
    }
    if (e.type !== "target" && e.type !== "ladybug" && Math.random() < 0.07 && P.hp < P.maxHp) {
      S.pickups.push({ kind: "coffee", x: e.x, y: e.y, t: 0 });
    }
  }

  // ================================================================ update
  function update(dt) {
    S.time += dt;
    S.beat += dt;

    // --- player movement
    let mx = 0;
    let my = 0;
    if (keys.has("w")) my -= 1;
    if (keys.has("s")) my += 1;
    if (keys.has("a")) mx -= 1;
    if (keys.has("d")) mx += 1;
    if (stick.active) {
      mx = stick.x;
      my = stick.y;
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) {
      mx /= ml;
      my /= ml;
    }

    let speed = P.speed;
    if (S.puddles.some((p) => Math.hypot(p.x - P.x, p.y - P.y) < p.r)) speed *= 0.55;

    P.dashCool -= dt;
    if (wantDash && P.dashCool <= 0 && S.phase !== "dead") {
      const dl = Math.hypot(mx, my);
      const dx = dl > 0.1 ? mx / dl : Math.cos(P.aim);
      const dy = dl > 0.1 ? my / dl : Math.sin(P.aim);
      P.vx = dx * 17;
      P.vy = dy * 17;
      P.dashT = 0.17;
      P.dashCool = P.dashCd;
      sfx("dash");
      if (P.dashPush) {
        S.enemies.forEach((e) => {
          const d = Math.hypot(e.x - P.x, e.y - P.y);
          if (d < 2.6 && e.type !== "boss") {
            e.kx += ((e.x - P.x) / d) * 9;
            e.ky += ((e.y - P.y) / d) * 9;
          }
        });
        S.particles.push({ kind: "ring", x: P.x, y: P.y, life: 0.35, max: 0.35, size: 2.6, color: "#ffb547" });
      }
    }
    wantDash = false;

    if (P.dashT > 0) {
      P.dashT -= dt;
      if (Math.random() < 0.8) S.particles.push({ kind: "ghost", x: P.x, y: P.y, life: 0.22, max: 0.22, face: P.face });
    } else {
      const k = Math.min(1, dt * 14);
      P.vx = lerp(P.vx, mx * speed, k);
      P.vy = lerp(P.vy, my * speed, k);
    }
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    if (!S.noclip) {
      pushOut(P, getSolids());
    } else {
      P.x = clamp(P.x, -0.5, RW + 0.5);
      P.y = clamp(P.y, -0.5, RH + 0.5);
    }
    P.walk += Math.hypot(P.vx, P.vy) * dt;
    P.inv -= dt;
    P.flash -= dt;

    // --- leaving the room
    checkExits();

    // --- aim and fire
    const living = S.enemies.filter((e) => !e.dead);
    let aiming = false;
    if (aimKeys.size) {
      let ax = 0;
      let ay = 0;
      if (aimKeys.has("arrowleft")) ax -= 1;
      if (aimKeys.has("arrowright")) ax += 1;
      if (aimKeys.has("arrowup")) ay -= 1;
      if (aimKeys.has("arrowdown")) ay += 1;
      if (ax || ay) {
        P.aim = Math.atan2(ay, ax);
        aiming = true;
      }
    } else if (!TOUCH && S.time - mouse.moved < 3) {
      const w = toWorld(mouse.x, mouse.y);
      P.aim = Math.atan2(w.y - P.y, w.x - P.x);
      aiming = mouse.down;
    }
    if (TOUCH || (!aiming && !mouse.down && autoAim)) {
      let best = null;
      let bd = 8.5;
      living.forEach((e) => {
        if (e.alpha < 0.5) return;
        const d = Math.hypot(e.x - P.x, e.y - P.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      });
      if (best) {
        P.aim = Math.atan2(best.y - P.y, best.x - P.x);
        aiming = true;
      } else if (ml > 0.1 && TOUCH) {
        P.aim = Math.atan2(my, mx);
      }
    }
    if (Math.cos(P.aim) < -0.1) P.face = -1;
    else if (Math.cos(P.aim) > 0.1) P.face = 1;
    P.fireCool -= dt;
    if (aiming && P.fireCool <= 0 && S.phase !== "dead") {
      fire();
      P.fireCool = 1 / P.rate;
    }

    // --- drones (Claude Code boon)
    S.drones.forEach((d, i) => {
      d.a += dt * 2.2;
      const ang = d.a + (i * Math.PI * 2) / S.drones.length;
      d.x = P.x + Math.cos(ang) * 0.95;
      d.y = P.y - 0.2 + Math.sin(ang) * 0.7;
      d.cd -= dt;
      if (d.cd <= 0) {
        let best = null;
        let bd = 7;
        S.enemies.forEach((e) => {
          if (e.dead || e.alpha < 0.5) return;
          const dd = Math.hypot(e.x - d.x, e.y - d.y);
          if (dd < bd) {
            bd = dd;
            best = e;
          }
        });
        if (best) {
          const a = Math.atan2(best.y - d.y, best.x - d.x);
          S.bullets.push({ x: d.x, y: d.y, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, life: 0.8, bounce: 0, r: 0.08, dmg: 6, drone: true });
          d.cd = 0.75;
        }
      }
    });

    // --- use / interact
    const near = nearestInteractable();
    if (near) {
      ui.prompt.hidden = false;
      ui.promptText.textContent = near.label;
      if (ui.tUse) {
        ui.tUse.hidden = false;
        ui.tUse.textContent = near.short;
      }
    } else {
      ui.prompt.hidden = true;
      if (ui.tUse) ui.tUse.hidden = true;
    }
    if (wantUse && near) {
      near.act();
    }
    wantUse = false;

    // --- room phases
    if (S.phase === "intro") {
      S.waveTimer -= dt;
      if (S.waveTimer <= 0) {
        S.phase = "fight";
        lockDoors();
        if (S.room.boss) {
          spawnBoss();
        } else {
          spawnWave(S.room.waves[0]);
        }
      }
    } else if (S.phase === "fight") {
      const alive = S.enemies.some((e) => !e.dead && e.type !== "ladybug") || S.spawns.length;
      if (!alive) {
        if (S.room.boss) {
          roomCleared();
        } else if (!S.room.waves) {
          S.phase = "idle";
          invalidateSolids();
        } else if (S.waveIdx + 1 < S.room.waves.length) {
          S.waveTimer -= dt;
          if (S.waveTimer <= -0.6) {
            S.waveIdx += 1;
            S.waveTimer = 0;
            spawnWave(S.room.waves[S.waveIdx]);
          }
        } else {
          roomCleared();
        }
      }
    }

    // --- spawns
    for (let i = S.spawns.length - 1; i >= 0; i--) {
      const s = S.spawns[i];
      s.t -= dt;
      if (s.t <= 0) {
        S.spawns.splice(i, 1);
        S.enemies.push(makeEnemy(s.type, s.x, s.y));
        burst(s.x, s.y, ENEMY[s.type].color, 8, 3);
      }
    }

    // --- enemies
    const rects = getSolids();
    S.enemies.forEach((e) => {
      if (e.dead) return;
      updateEnemy(e, dt);
      e.x += (e.vx + e.kx) * dt;
      e.y += (e.vy + e.ky) * dt;
      e.kx *= Math.pow(0.0015, dt);
      e.ky *= Math.pow(0.0015, dt);
      if (e.ai !== "bounce") pushOut(e, rects);
      e.flash -= dt;
      // contact damage
      if (e.touch && e.alpha > 0.5) {
        const d = Math.hypot(e.x - P.x, e.y - P.y);
        if (d < e.r + P.r * 0.85) hurtPlayer(e);
      }
    });
    // keep enemies from stacking
    for (let i = 0; i < S.enemies.length; i++) {
      const a = S.enemies[i];
      if (a.dead || a.ai === "hop" || a.ai === "slide") continue;
      for (let j = i + 1; j < S.enemies.length; j++) {
        const b = S.enemies[j];
        if (b.dead || b.ai === "hop" || b.ai === "slide") continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = a.r + b.r;
        if (d < min) {
          const push = (min - d) / 2;
          const wa = a.type === "boss" ? 0 : 1;
          const wb = b.type === "boss" ? 0 : 1;
          a.x -= (dx / d) * push * wa;
          a.y -= (dy / d) * push * wa;
          b.x += (dx / d) * push * wb;
          b.y += (dy / d) * push * wb;
        }
      }
    }
    S.enemies = S.enemies.filter((e) => !e.dead);

    // --- player embers
    const brects = getBulletSolids();
    for (let i = S.bullets.length - 1; i >= 0; i--) {
      const b = S.bullets[i];
      const px = b.x;
      const py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let gone = b.life <= 0;
      if (!gone && S.room.id === "hub" && !save.crackBroken && b.y < 1.05 && b.x > SECRET_GAP[0] && b.x < SECRET_GAP[1]) {
        S.crack -= 1;
        burst(b.x, 1, "#c9b48a", 6, 3);
        sfx("crack");
        shake(0.06);
        if (S.crack <= 0) {
          save.crackBroken = true;
          writeSave();
          invalidateSolids();
          roomDirty = true;
          smoke(4, 0.6, 14);
          sfx("open");
          banner("Something gave way", "There's a draught coming from the north wall.", 2600);
          renderMinimap();
        }
        gone = true;
      }
      if (!gone) {
        for (const r of brects) {
          if (inRect(b.x, b.y, r)) {
            if (b.bounce > 0) {
              b.bounce -= 1;
              if (px < r[0] || px > r[0] + r[2]) b.vx *= -1;
              else b.vy *= -1;
              b.x = px;
              b.y = py;
            } else {
              gone = true;
              burst(b.x, b.y, "#ffcf7a", 4, 2.5);
            }
            break;
          }
        }
      }
      if (!gone) {
        for (const e of S.enemies) {
          if (e.dead || e.alpha < 0.4) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
            const l = Math.hypot(b.vx, b.vy) || 1;
            hitEnemy(e, b.dmg, b.vx / l, b.vy / l);
            burst(b.x, b.y, "#ffcf7a", 5, 3);
            gone = true;
            break;
          }
        }
      }
      if (gone) S.bullets.splice(i, 1);
    }

    // --- enemy shots
    for (let i = S.ebullets.length - 1; i >= 0; i--) {
      const b = S.ebullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let gone = b.life <= 0 || brects.some((r) => inRect(b.x, b.y, r));
      if (!gone && Math.hypot(b.x - P.x, b.y - (P.y - 0.1)) < b.r + P.r * 0.8) {
        hurtPlayer(b);
        gone = true;
      }
      if (gone) S.ebullets.splice(i, 1);
    }

    // --- puddles, pickups, particles
    S.puddles.forEach((p) => (p.life -= dt));
    S.puddles = S.puddles.filter((p) => p.life > 0);
    for (let i = S.pickups.length - 1; i >= 0; i--) {
      const k = S.pickups[i];
      k.t += dt;
      const d = Math.hypot(k.x - P.x, k.y - P.y);
      if (k.kind === "coffee" && d < 0.6 && P.hp < P.maxHp) {
        P.hp += 1;
        renderHearts();
        addText(k.x, k.y - 0.5, "+1 coffee", "#ffb547", 0.34);
        sfx("pickup");
        S.pickups.splice(i, 1);
      } else if (k.kind === "boon" && d < 0.75 && k.t > 0.6) {
        S.pickups.splice(i, 1);
        openBoonPick();
      } else if (k.kind === "gift" && d < 0.75) {
        S.pickups.splice(i, 1);
        if (!save.boons.includes("ghidra")) {
          takeBoon("ghidra");
        }
      }
    }
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        S.particles.splice(i, 1);
        continue;
      }
      if (p.vx !== undefined) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "spark") {
          p.vx *= Math.pow(0.02, dt);
          p.vy *= Math.pow(0.02, dt);
        }
      }
      if (p.vh !== undefined) {
        p.h += p.vh * dt;
        if (p.kind === "spark" && !p.float) p.vh -= 9 * dt;
        if (p.h < 0.03) {
          p.h = 0.03;
          p.vh *= -0.3;
        }
      }
    }

    // ambient: braziers spit embers, the end room releases lanterns
    if (Math.random() < dt * 6) {
      S.room.props.forEach((pr) => {
        if (pr.t === "brazier" && Math.random() < 0.5) {
          S.particles.push({ kind: "spark", x: pr.x + pr.w / 2 + rand(-0.15, 0.15), y: pr.y + pr.h / 2 + rand(-0.15, 0.15), h: 1.1, vh: rand(0.8, 1.8), float: true, vx: rand(-0.2, 0.2), vy: rand(-0.2, 0.2), life: rand(0.6, 1.1), max: 1.1, color: "#ffb547", size: rand(0.04, 0.07) });
        }
      });
    }
    if (S.room.id === "credits" && Math.random() < dt * 1.2) {
      S.particles.push({ kind: "lantern", x: rand(2, 15), y: rand(3, RH - 1.5), h: 0.2, vh: rand(0.35, 0.6), vx: rand(-0.1, 0.1), vy: rand(-0.15, 0.05), life: 14, max: 14, size: rand(0.1, 0.16) });
    }

    renderHearts();
    if (S.room.boss) {
      const boss = S.enemies.find((e) => e.type === "boss");
      ui.bossbar.hidden = !boss;
      if (boss) ui.bossHp.style.width = `${Math.max(0, (boss.hp / boss.max) * 100)}%`;
    }
  }

  let autoAim = false;

  function spawnBoss() {
    const b = makeEnemy("boss", 8.5, 3.6);
    b.atk = 2.4;
    S.enemies.push(b);
    sfx("roar");
    shake(0.5);
    banner("Scope Creep", "It grows when you're not looking. Keep shipping.", 2600);
  }

  function updateEnemy(e, dt) {
    const dx = P.x - e.x;
    const dy = P.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const ux = dx / d;
    const uy = dy / d;
    e.t += dt;
    e.cd -= dt;

    switch (e.ai) {
      case "wander": {
        if (e.cd <= 0) {
          e.dir = rand(0, Math.PI * 2);
          e.cd = rand(1, 2.4);
        }
        e.vx = Math.cos(e.dir) * e.speed;
        e.vy = Math.sin(e.dir) * e.speed;
        break;
      }
      case "chase": {
        e.vx = lerp(e.vx, ux * e.speed, Math.min(1, dt * 6));
        e.vy = lerp(e.vy, uy * e.speed, Math.min(1, dt * 6));
        break;
      }
      case "charger": {
        if (e.st === "walk") {
          e.vx = ux * e.speed;
          e.vy = uy * e.speed;
          if (d < 3.4 && e.cd <= 0) {
            e.st = "wind";
            e.stT = 0.45;
            e.cx = ux;
            e.cy = uy;
          }
        } else if (e.st === "wind") {
          e.vx = e.vy = 0;
          e.stT -= dt;
          if (e.stT <= 0) {
            e.st = "charge";
            e.stT = 0.32;
          }
        } else if (e.st === "charge") {
          e.vx = e.cx * 9.5;
          e.vy = e.cy * 9.5;
          e.stT -= dt;
          if (e.stT <= 0) {
            e.st = "rest";
            e.stT = 0.5;
          }
        } else {
          e.vx *= 0.8;
          e.vy *= 0.8;
          e.stT -= dt;
          if (e.stT <= 0) {
            e.st = "walk";
            e.cd = 1.4;
          }
        }
        break;
      }
      case "leak": {
        e.vx = ux * e.speed;
        e.vy = uy * e.speed;
        if (e.cd <= 0) {
          S.puddles.push({ x: e.x, y: e.y + 0.1, r: 0.55, life: 5, max: 5 });
          e.cd = 0.7;
        }
        break;
      }
      case "zig": {
        const s = Math.sin(e.t * 9 + e.dir) * 0.9;
        e.vx = (ux - uy * s) * e.speed;
        e.vy = (uy + ux * s) * e.speed;
        break;
      }
      case "blink": {
        e.vx = e.vy = 0;
        if (e.st === "walk") {
          e.alpha = Math.min(1, e.alpha + dt * 4);
          if (e.cd <= 0) {
            e.st = "out";
            e.stT = 0.3;
          }
        } else if (e.st === "out") {
          e.alpha = Math.max(0, e.alpha - dt * 4);
          e.stT -= dt;
          if (e.stT <= 0) {
            const a = rand(0, Math.PI * 2);
            const r = rand(2.6, 4);
            e.x = clamp(P.x + Math.cos(a) * r, 1.6, RW - 1.6);
            e.y = clamp(P.y + Math.sin(a) * r, 1.6, RH - 1.6);
            e.st = "in";
            e.stT = 0.35;
          }
        } else {
          e.alpha = Math.min(1, e.alpha + dt * 3);
          e.stT -= dt;
          if (e.stT <= 0) {
            e.st = "walk";
            e.cd = 2.6;
            enemyShot(e.x, e.y, Math.atan2(P.y - e.y, P.x - e.x), 4.6);
            sfx("enemyShot");
          }
        }
        break;
      }
      case "hop": {
        e.vx = e.vy = 0;
        if (e.hopTo) {
          e.hopT += dt / 0.28;
          const t = Math.min(1, e.hopT);
          e.x = lerp(e.hopFrom.x, e.hopTo.x, t);
          e.y = lerp(e.hopFrom.y, e.hopTo.y, t);
          e.lift = Math.sin(t * Math.PI) * 0.35;
          if (t >= 1) {
            e.hopTo = null;
            e.lift = 0;
            e.hops += 1;
            if (e.hops % 3 === 0) {
              [0, 1, 2, 3].forEach((k) => enemyShot(e.x, e.y, (k * Math.PI) / 2 + (e.hops % 6 === 0 ? Math.PI / 4 : 0), 4));
              sfx("enemyShot");
            }
          }
        } else if (e.cd <= 0) {
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([ox, oy]) => ({ x: e.x + ox, y: e.y + oy }))
            .filter((o) => o.x > 1.4 && o.x < RW - 1.4 && o.y > 1.4 && o.y < RH - 1.4 && !getSolids().some((r) => inRect(o.x, o.y, r)));
          if (opts.length) {
            opts.sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
            const pick = Math.random() < 0.75 ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
            e.hopFrom = { x: e.x, y: e.y };
            e.hopTo = pick;
            e.hopT = 0;
          }
          e.cd = 0.62;
        }
        break;
      }
      case "float": {
        e.vx = lerp(e.vx, ux * e.speed + Math.sin(e.t * 2 + e.dir) * 0.8, Math.min(1, dt * 3));
        e.vy = lerp(e.vy, uy * e.speed + Math.cos(e.t * 1.7 + e.dir) * 0.8, Math.min(1, dt * 3));
        break;
      }
      case "slide": {
        if (!e.lane) {
          e.lane = S.room.props.find((p) => p.t === "lane" && e.x >= p.x && e.x <= p.x + p.w) || { x: e.x - 2, w: 4 };
          e.sdir = Math.random() < 0.5 ? -1 : 1;
        }
        e.vx = e.sdir * e.speed;
        e.vy = 0;
        if (e.x < e.lane.x + 0.4) e.sdir = 1;
        if (e.x > e.lane.x + e.lane.w - 0.4) e.sdir = -1;
        break;
      }
      case "strafe": {
        const want = d > 5.5 ? 1 : d < 3.5 ? -1 : 0;
        const side = Math.sin(e.t * 0.8 + e.dir) > 0 ? 1 : -1;
        e.vx = (ux * want - uy * side * 0.8) * e.speed;
        e.vy = (uy * want + ux * side * 0.8) * e.speed;
        if (e.cd <= 0) {
          enemyShot(e.x, e.y, Math.atan2(P.y - e.y, P.x - e.x) + rand(-0.08, 0.08), 5.6);
          sfx("enemyShot");
          e.cd = 1.5;
        }
        break;
      }
      case "bounce": {
        if (!e.vx && !e.vy) {
          const a = rand(0, Math.PI * 2);
          e.vx = Math.cos(a) * e.speed;
          e.vy = Math.sin(a) * e.speed;
        }
        const nx = e.x + e.vx * dt;
        const ny = e.y + e.vy * dt;
        if (nx < 1 + e.r || nx > RW - 1 - e.r) e.vx *= -1;
        if (ny < 1 + e.r || ny > RH - 1 - e.r) e.vy *= -1;
        e.kx *= 0.5;
        e.ky *= 0.5;
        break;
      }
      case "boss": {
        e.grow = Math.min(1, e.grow + dt * 0.03);
        e.r = 1.1 + e.grow * 0.95;
        const sp = S.bossPhase2 ? 1.05 : 0.7;
        e.vx = lerp(e.vx, ux * sp, Math.min(1, dt * 2));
        e.vy = lerp(e.vy, uy * sp, Math.min(1, dt * 2));
        e.atk -= dt;
        if (!S.bossPhase2 && e.hp < e.max * 0.5) {
          S.bossPhase2 = true;
          banner("The deadline moved up", "Scope Creep is getting desperate.", 2000);
          sfx("roar");
          shake(0.4);
        }
        if (e.atk <= 0) {
          const pat = e.pattern % 3;
          if (pat === 0) {
            const n = S.bossPhase2 ? 18 : 13;
            const off = rand(0, 1);
            for (let i = 0; i < n; i++) enemyShot(e.x, e.y, ((i + off) / n) * Math.PI * 2, 3.4, "+1");
          } else if (pat === 1) {
            const a = Math.atan2(P.y - e.y, P.x - e.x);
            for (let i = -2; i <= 2; i++) enemyShot(e.x, e.y, a + i * 0.2, 5.2, "+1");
          } else if (S.enemies.filter((x) => x.type === "todo" && !x.dead).length < 5) {
            for (let i = 0; i < 2; i++) S.enemies.push(makeEnemy("todo", e.x + rand(-1, 1), e.y + e.r * 0.8));
            addText(e.x, e.y - e.r - 0.3, "new feature request", "#ffd75e", 0.34);
          }
          sfx("enemyShot");
          e.pattern += 1;
          e.atk = S.bossPhase2 ? 1.45 : 2.2;
        }
        break;
      }
    }
  }

  function nearestInteractable() {
    if (S.phase === "dead") return null;
    let best = null;
    let bd = 1.25;
    (S.room.plaques || []).forEach((p) => {
      const d = Math.hypot(p.x - P.x, p.y + 0.3 - P.y);
      if (d < bd) {
        bd = d;
        best = { label: `Read: ${p.label}`, short: "Read", act: () => openCard(p.codex) };
      }
    });
    return best;
  }

  function checkExits() {
    if (S.fadeTo) return;
    const room = S.room;
    const out = (side, to) => startTransition(to, { n: "s", s: "n", e: "w", w: "e" }[side]);
    if (P.y < 0.25) {
      if (room.id === "hub" && save.crackBroken && P.x > SECRET_GAP[0] && P.x < SECRET_GAP[1]) {
        startTransition("secret", "s");
      } else if (room.doors.n && !doorLocked(room, "n")) out("n", room.doors.n);
      else P.y = 0.3;
    } else if (P.y > RH - 0.25) {
      if (room.id === "secret") startTransition("hub", "secret-gap");
      else if (room.doors.s && !doorLocked(room, "s")) out("s", room.doors.s);
      else P.y = RH - 0.3;
    } else if (P.x < 0.25) {
      if (room.doors.w && !doorLocked(room, "w")) out("w", room.doors.w);
      else P.x = 0.3;
    } else if (P.x > RW - 0.25) {
      if (room.doors.e && !doorLocked(room, "e")) out("e", room.doors.e);
      else P.x = RW - 0.3;
    }
  }

  function syncDrones() {
    while (S.drones.length < P.drones) S.drones.push({ a: 0, x: P.x, y: P.y, cd: 1 });
  }

  // ================================================================ 3D world
  // Everything below turns the game state into a Three.js scene: clay-toon
  // materials (three tones, purple shadows), a lantern that casts real shadows,
  // bloom on everything that glows, and a camera that follows at Ember Watch's angle.

  const overlay = document.getElementById("gameOverlay");
  const octx = overlay.getContext("2d");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !TOUCH, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const BG = new THREE.Color(0x07061a);
  scene.background = BG;
  scene.fog = new THREE.Fog(0x07061a, 26, 48);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.7, 0.45, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // --- lights: a cool world, warm lamps
  const hemi = new THREE.HemisphereLight(0x8a84d0, 0x3b2456, 1.4);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xb9c2ff, 1.1);
  moon.position.set(4, 18, -5);
  moon.target.position.set(8.5, 0, 5.5);
  moon.castShadow = true;
  moon.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);

  const lantern = new THREE.PointLight(0xffa04a, 4.5, 11, 1.15);
  lantern.castShadow = !TOUCH;
  lantern.shadow.mapSize.set(512, 512);
  lantern.shadow.bias = -0.005;
  lantern.shadow.camera.near = 0.15;
  lantern.shadow.camera.far = 10;
  scene.add(lantern);
  // a fixed pool, so the number of lights never changes and shaders never recompile
  const roomLights = [0, 1, 2, 3].map(() => {
    const l = new THREE.PointLight(0xffa04a, 0, 6, 1.7);
    scene.add(l);
    return l;
  });
  const pickupLight = new THREE.PointLight(0xffc070, 0, 5, 1.8);
  scene.add(pickupLight);

  // --- materials
  const grad = new THREE.DataTexture(new Uint8Array([120, 192, 255]), 3, 1, THREE.RedFormat);
  grad.minFilter = THREE.NearestFilter;
  grad.magFilter = THREE.NearestFilter;
  grad.generateMipmaps = false;
  grad.needsUpdate = true;

  const shared = new Map();
  function toon(color, extra) {
    const key = `t|${color}|${extra ? JSON.stringify(extra) : ""}`;
    if (shared.has(key)) return shared.get(key);
    const m = new THREE.MeshToonMaterial({ color, gradientMap: grad, ...(extra || {}) });
    m.userData.shared = true;
    shared.set(key, m);
    return m;
  }
  function ownToon(color, extra) {
    return new THREE.MeshToonMaterial({ color, gradientMap: grad, ...(extra || {}) });
  }
  function glow(color, k = 2.5, extra) {
    const key = `g|${color}|${k}|${extra ? JSON.stringify(extra) : ""}`;
    if (shared.has(key)) return shared.get(key);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...(extra || {}) });
    m.userData.shared = true;
    shared.set(key, m);
    return m;
  }

  // --- geometry helpers
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 20, 14),
    lowSphere: new THREE.IcosahedronGeometry(1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
    cone: new THREE.ConeGeometry(1, 1, 16),
    cup: new THREE.CylinderGeometry(1, 0.4, 1, 14),
    circle: new THREE.CircleGeometry(1, 28),
    ring: new THREE.RingGeometry(0.82, 1, 40),
    plane: new THREE.PlaneGeometry(1, 1),
  };
  Object.values(G).forEach((g) => (g.userData.shared = true));
  const RB = new Map();
  function rbox(w, h, d, r = 0.06) {
    const key = `${w}|${h}|${d}|${r}`;
    if (!RB.has(key)) {
      const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
      g.userData.shared = true;
      RB.set(key, g);
    }
    return RB.get(key);
  }

  function mesh(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  function textTexture(str, { w = 256, h = 128, bg = null, fg = "#1a1220", font = `700 64px ${MONO}`, lines = null } = {}) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    if (bg) {
      x.fillStyle = bg;
      x.fillRect(0, 0, w, h);
    }
    x.fillStyle = fg;
    x.font = font;
    x.textAlign = "center";
    x.textBaseline = "middle";
    (lines || [str]).forEach((l, i, a) => x.fillText(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * parseInt(font.match(/(\d+)px/)[1], 10) * 1.15));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const texLoader = new THREE.TextureLoader();
  const TEX = {
    engine: texLoader.load("assets/engine.webp", (t) => (t.colorSpace = THREE.SRGBColorSpace)),
    esc: textTexture("Esc", { bg: "#e4e6f4", fg: "#1a1d36", font: `800 72px ${MONO}` }),
    todo: textTexture("", { w: 128, h: 128, bg: "#ffd75e", fg: "#5a4520", font: `800 34px ${MONO}`, lines: ["TODO", "", "- [ ]"] }),
    bull: (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d");
      ["#ff4d5e", "#f4efe6", "#ff4d5e", "#f4efe6", "#ff4d5e"].forEach((col, i) => {
        x.fillStyle = col;
        x.beginPath();
        x.arc(64, 64, 62 - i * 13, 0, Math.PI * 2);
        x.fill();
      });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })(),
    notes: ["#ffd75e", "#ff9fb2", "#9fe2ff"].map((col) => textTexture("", { w: 64, h: 64, bg: col, fg: "rgba(0,0,0,0.25)", font: `700 14px ${MONO}`, lines: ["+1", "~~~"] })),
    crt: textTexture("", { w: 256, h: 192, bg: "#08140c", fg: "#7be495", font: `600 20px ${MONO}`, lines: ["john@shimakaze:~$ help", "> the old site", "> lives on in ~", "_"] }),
  };
  Object.values(TEX).flat().forEach((t) => (t.userData = { shared: true }));

  // ------------------------------------------------------------ floor texture
  const FLOOR_PX = 64;
  function wtextTex(c, str, x, y, size, color, opts = {}) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.font = `${opts.weight || 600} ${size * FLOOR_PX}px ${opts.mono ? MONO : FONT}`;
    c.textAlign = opts.align || "center";
    c.textBaseline = "middle";
    if (opts.stretch) c.fontStretch = opts.stretch;
    c.fillStyle = color;
    c.fillText(str, x * FLOOR_PX, y * FLOOR_PX);
    c.restore();
  }

  function floorTexture(room) {
    const cv = document.createElement("canvas");
    cv.width = RW * FLOOR_PX;
    cv.height = RH * FLOOR_PX;
    const c = cv.getContext("2d");
    c.setTransform(FLOOR_PX, 0, 0, FLOOR_PX, 0, 0);
    paintFloorPattern(c, room);
    paintFloorWords(c, room);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }

  function paintFloorPattern(c, room) {
    const th = THEMES[room.theme];
    c.fillStyle = th.floor;
    c.fillRect(0, 0, RW, RH);
    const pattern = room.theme;
    if (pattern === "hub" || pattern === "secret") {
      for (let y = 1; y < RH - 1; y++) {
        for (let x = 1; x < RW - 1; x++) {
          const h = hash(x, y);
          c.fillStyle = h > 0.5 ? th.alt : th.floor;
          c.fillRect(x + 0.03, y + 0.03, 0.94, 0.94);
          if (h > 0.86) {
            c.fillStyle = "rgba(255,255,255,0.025)";
            c.fillRect(x + 0.2, y + 0.2, 0.3, 0.2);
          }
        }
      }
    } else if (pattern === "engine") {
      for (let y = 1; y < RH - 1; y += 2) {
        for (let x = 1; x < RW - 1; x += 2) {
          c.fillStyle = hash(x, y) > 0.5 ? th.alt : th.floor;
          c.fillRect(x + 0.04, y + 0.04, 1.92, 1.92);
          c.fillStyle = "rgba(160,190,255,0.08)";
          [[0.2, 0.2], [1.8, 0.2], [0.2, 1.8], [1.8, 1.8]].forEach(([a, b]) => c.fillRect(x + a - 0.04, y + b - 0.04, 0.08, 0.08));
        }
      }
      c.strokeStyle = "rgba(127,176,255,0.06)";
      c.lineWidth = 0.02;
      for (let x = 1; x <= RW - 1; x += 0.5) {
        c.beginPath();
        c.moveTo(x, 1);
        c.lineTo(x, RH - 1);
        c.stroke();
      }
    } else if (pattern === "ember") {
      const fabrics = ["#7d6340", "#3f5f63", "#76505a", "#55613f", "#5a5278"];
      for (let y = 1; y < RH - 1; y += 1.5) {
        for (let x = 1; x < RW - 1; x += 1.5) {
          c.fillStyle = fabrics[Math.floor(hash(x * 3, y * 7) * fabrics.length)];
          c.fillRect(x, y, 1.5, 1.5);
          c.strokeStyle = "rgba(240,230,210,0.35)";
          c.lineWidth = 0.025;
          c.setLineDash([0.09, 0.07]);
          c.strokeRect(x + 0.08, y + 0.08, 1.34, 1.34);
          c.setLineDash([]);
        }
      }
    } else if (pattern === "tactics") {
      for (let y = 1; y < RH - 1; y++) {
        for (let x = 1; x < RW - 1; x++) {
          c.fillStyle = (x + y) % 2 ? th.floor : th.alt;
          c.fillRect(x, y, 1, 1);
          c.strokeStyle = "rgba(164,147,230,0.12)";
          c.lineWidth = 0.02;
          c.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92);
        }
      }
    } else if (pattern === "research") {
      for (let y = 1; y < RH - 1; y++) {
        for (let x = 1; x < RW - 1; x++) {
          c.fillStyle = hash(x, y) > 0.5 ? th.alt : th.floor;
          c.fillRect(x + 0.02, y + 0.02, 0.96, 0.96);
        }
      }
      // the study's result, painted on the floor
      const rows = [["Output", 3.39], ["Wall time", 3.27], ["Cost", 2.84], ["Input", 1.84], ["Solved", 1.0]];
      rows.forEach(([label, v], i) => {
        const y = 5.0 + i * 0.85;
        c.fillStyle = "rgba(255,181,71,0.22)";
        c.fillRect(5.2, y, v * 2.1, 0.42);
      });
      c.strokeStyle = "rgba(236,232,244,0.35)";
      c.lineWidth = 0.03;
      c.setLineDash([0.12, 0.1]);
      c.beginPath();
      c.moveTo(5.2 + 2.1, 4.7);
      c.lineTo(5.2 + 2.1, 9.4);
      c.stroke();
      c.setLineDash([]);
    } else if (pattern === "cheat") {
      for (let y = 1; y < RH - 1; y++) {
        for (let x = 1; x < RW - 1; x++) {
          c.fillStyle = hash(x, y) > 0.5 ? th.alt : th.floor;
          c.fillRect(x, y, 1, 1);
        }
      }
      c.fillStyle = "rgba(255,215,94,0.16)";
      for (let x = 1.2; x < RW - 1; x += 0.6) c.fillRect(x, 5.4, 0.3, 0.08);
    } else if (pattern === "vim") {
      c.fillStyle = "#0b0c17";
      c.fillRect(1, 1, RW - 2, RH - 2);
    } else if (pattern === "boss") {
      for (let y = 1; y < RH - 1; y++) {
        for (let x = 1; x < RW - 1; x++) {
          c.fillStyle = hash(x, y) > 0.5 ? th.alt : th.floor;
          c.fillRect(x + 0.02, y + 0.02, 0.96, 0.96);
        }
      }
      c.strokeStyle = "rgba(255,122,69,0.18)";
      c.lineWidth = 0.04;
      for (let i = 0; i < 9; i++) {
        let x = 2 + hash(i, 3) * 13;
        let y = 2 + hash(i, 9) * 7;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += rand(-0.8, 0.8);
          y += rand(-0.8, 0.8);
          c.lineTo(x, y);
        }
        c.stroke();
      }
    } else if (pattern === "credits") {
      for (let y = 1; y < RH - 1; y += 0.5) {
        c.fillStyle = Math.floor(y * 2) % 2 ? th.floor : th.alt;
        c.fillRect(1, y, RW - 2, 0.5);
        c.fillStyle = "rgba(0,0,0,0.15)";
        for (let x = 1 + hash(y, 1) * 3; x < RW - 1; x += 3.2) c.fillRect(x, y, 0.03, 0.5);
      }
    }
  }


  function paintFloorWords(c, room) {
    const R = room;
    if (R.id === "hub") {
      wtextTex(c, "John Yang", 8.5, 5.0, 1.55, "rgba(236,232,244,0.16)", { weight: 750, stretch: "condensed" });
      wtextTex(c, "I build game engines.", 8.5, 6.15, 0.55, "rgba(255,181,71,0.22)", { weight: 600 });
    } else if (R.id === "research") {
      [["Output 3.39×", 0], ["Wall time 3.27×", 1], ["Cost 2.84×", 2], ["Input 1.84×", 3], ["Tasks solved 1.00×", 4]].forEach(([t, i]) =>
        wtextTex(c, t, 5.0, 5.2 + i * 0.85, 0.3, "rgba(236,232,244,0.4)", { align: "right", weight: 500 })
      );
      wtextTex(c, "single agent", 7.4, 4.55, 0.24, "rgba(236,232,244,0.45)", { align: "left", weight: 500 });
    } else if (R.id === "vim") {
      for (let y = 1.4; y < RH - 1.6; y += 0.55) wtextTex(c, "~", 1.5, y, 0.4, "#3a4785", { mono: true, weight: 500 });
      c.fillStyle = "#2a2f55";
      c.fillRect(1, RH - 1.55, RW - 2, 0.42);
      wtextTex(c, '"portfolio.txt" [readonly]', 1.3, RH - 1.34, 0.26, "#aab1d6", { align: "left", mono: true, weight: 700 });
      wtextTex(c, "0,0-1 All", RW - 1.3, RH - 1.34, 0.26, "#aab1d6", { align: "right", mono: true, weight: 700 });
      wtextTex(c, "you opened vim.", 2.2, 1.95, 0.3, "rgba(236,232,244,0.55)", { align: "left", mono: true, weight: 500 });
      wtextTex(c, "everyone makes this mistake once.", 2.2, 2.5, 0.3, "rgba(236,232,244,0.55)", { align: "left", mono: true, weight: 500 });
    } else if (R.id === "boss") {
      [["TODO", 3, 5.5], ["+1", 6, 8.8], ["v2?", 11, 5.2], ["just one more thing", 8.5, 9.4], ["+1", 14, 4.4], ["TBD", 10.5, 2.2]].forEach(([t, x, y]) =>
        wtextTex(c, t, x, y, 0.36, "rgba(255,215,94,0.2)", { weight: 600 })
      );
    } else if (R.id === "credits") {
      wtextTex(c, "Thanks for playing", 8.5, 7.6, 0.95, "rgba(255,181,71,0.16)", { weight: 750, stretch: "condensed" });
    } else if (R.id === "secret") {
      wtextTex(c, "the cake is a lie", 8.5, 8.2, 0.32, "rgba(255,210,122,0.2)", { weight: 500, mono: true });
    } else if (R.id === "cheat") {
      ["10m", "20m", "30m"].forEach((t, i) => wtextTex(c, t, 1.6, 6.5 - i * 1.6, 0.24, "rgba(255,215,94,0.3)", { mono: true, weight: 500 }));
    }
  }

  // ---------------------------------------------------------------- the room
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);
  let roomDirty = true;
  let builtFor = null;
  let bars = {};
  let rings = [];
  let leds = [];
  let flames = [];
  let crackMesh = null;
  let screenMat = null;

  function disposeTree(g) {
    g.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (m.userData.shared) return;
        if (m.map && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
        m.dispose();
      });
    });
  }

  const WALL_H = { n: 2.1, s: 0.42, e: 1.15, w: 1.15 };

  function wallSegments(room, side) {
    const len = side === "n" || side === "s" ? RW : RH;
    const gaps = [];
    if (room.doors[side]) gaps.push(GAP[side]);
    if (room.id === "hub" && side === "n") gaps.push(SECRET_GAP);
    gaps.sort((a, b) => a[0] - b[0]);
    const out = [];
    let at = 0;
    gaps.forEach(([a, b]) => {
      if (a > at) out.push([at, a]);
      at = b;
    });
    if (at < len) out.push([at, len]);
    return out;
  }

  function brickTexture(face, top) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = face;
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = "rgba(0,0,0,0.22)";
    for (let r = 0; r < 4; r++) {
      x.fillRect(0, r * 32, 128, 3);
      for (let k = 0; k < 3; k++) x.fillRect(((r % 2) * 32 + k * 64) % 128, r * 32, 3, 32);
    }
    x.fillStyle = "rgba(255,255,255,0.05)";
    for (let r = 0; r < 4; r++) x.fillRect(0, r * 32 + 3, 128, 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function buildRoom() {
    disposeTree(roomGroup);
    roomGroup.clear();
    bars = {};
    rings = [];
    leds = [];
    flames = [];
    crackMesh = null;
    screenMat = null;
    const room = S.room;
    const th = THEMES[room.theme];

    // lighting mood
    hemi.color.set(th.sky);
    hemi.groundColor.set(th.ground);
    hemi.intensity = th.hemi;
    moon.intensity = th.moon;
    scene.fog.color.set(0x07061a);

    // floor (with a skirt that fades into the dark)
    const ftex = floorTexture(room);
    const floor = mesh(G.plane, ownToon(0xffffff, { map: ftex }), RW / 2, 0, RH / 2, RW, RH, 1, false);
    floor.rotation.x = -Math.PI / 2;
    floor.scale.set(RW, RH, 1);
    roomGroup.add(floor);
    const skirt = mesh(G.plane, toon(th.face), RW / 2, -0.02, RH / 2, RW + 8, RH + 8, 1, false);
    skirt.rotation.x = -Math.PI / 2;
    skirt.scale.set(RW + 3, RH + 3, 1);
    roomGroup.add(skirt);

    // walls
    const brick = brickTexture(th.face, th.top);
    const capMat = toon(th.top);
    ["n", "s", "e", "w"].forEach((side) => {
      const h = WALL_H[side];
      wallSegments(room, side).forEach(([a, b]) => {
        const len = b - a;
        let x;
        let z;
        let w;
        let d;
        if (side === "n" || side === "s") {
          x = (a + b) / 2;
          z = side === "n" ? 0.5 : RH - 0.5;
          w = len;
          d = 1;
        } else {
          z = (a + b) / 2;
          x = side === "w" ? 0.5 : RW - 0.5;
          w = 1;
          d = len;
        }
        const tex = brick.clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(w, d) / 1.5, h / 1.5);
        const body = mesh(rbox(w, h, d, 0.05), ownToon(0xffffff, { map: tex }), x, h / 2, z);
        roomGroup.add(body);
        const cap = mesh(rbox(w + 0.08, 0.14, d + 0.08, 0.04), capMat, x, h + 0.05, z);
        roomGroup.add(cap);
      });
      // the hub's cracked bit of north wall
      if (room.id === "hub" && side === "n" && !save.crackBroken) {
        const cm = mesh(rbox(2, h, 1, 0.05), ownToon(th.face), (SECRET_GAP[0] + SECRET_GAP[1]) / 2, h / 2, 0.5);
        roomGroup.add(cm);
        const crackMat = glow("#1a1020", 1);
        [[-0.3, 1.2, 0.6, 0.06, 0.5], [0.2, 0.9, 0.5, 0.05, -0.7], [0.05, 1.45, 0.4, 0.05, 1.1], [-0.1, 0.6, 0.45, 0.05, 0.3]].forEach(([ox, oy, l, t, r]) => {
          const s = mesh(G.box, crackMat, 4 + ox, oy, 1.005, l, t, 0.02, false);
          s.rotation.z = r;
          cm.add(s);
          s.position.set(ox, oy - h / 2, 0.505);
        });
        crackMesh = cm;
      }
      // door frames and bars
      const to = room.doors[side];
      if (to) {
        const [g0, g1] = GAP[side];
        const postH = Math.max(h, 1.15) + 0.35;
        const posts = side === "n" || side === "s" ? [[g0, side === "n" ? 0.5 : RH - 0.5], [g1, side === "n" ? 0.5 : RH - 0.5]] : [[side === "w" ? 0.5 : RW - 0.5, g0], [side === "w" ? 0.5 : RW - 0.5, g1]];
        posts.forEach(([px, pz]) => {
          roomGroup.add(mesh(rbox(0.34, postH, 0.34, 0.06), capMat, px, postH / 2, pz));
          const lamp = mesh(G.sphere, glow(th.accent, 2.2), px, postH + 0.12, pz, 0.09, 0.09, 0.09, false);
          roomGroup.add(lamp);
        });
        const bg = new THREE.Group();
        const barMat = glow(room.vim ? "#7be495" : "#b9a8ff", 1.8);
        for (let i = 0; i < 5; i++) {
          const f = g0 + 0.2 + i * ((g1 - g0 - 0.4) / 4);
          const bm = mesh(G.cyl, barMat, 0, 0.75, 0, 0.045, 1.5, 0.045, true);
          if (side === "n" || side === "s") bm.position.x = f;
          else bm.position.z = f;
          if (side === "n" || side === "s") bm.position.z = side === "n" ? 0.5 : RH - 0.5;
          else bm.position.x = side === "w" ? 0.5 : RW - 0.5;
          bg.add(bm);
        }
        bg.position.y = doorLocked(room, side) ? 0 : -1.6;
        bg.userData.side = side;
        bars[side] = bg;
        roomGroup.add(bg);
      }
    });

    // props
    let li = 0;
    roomLights.forEach((l) => (l.intensity = 0));
    const useLight = (x, y, z, color, intensity, dist) => {
      if (li >= roomLights.length) return null;
      const l = roomLights[li++];
      l.position.set(x, y, z);
      l.color.set(color);
      l.intensity = intensity;
      l.distance = dist;
      l.userData.base = intensity;
      return l;
    };
    room.props.forEach((p) => {
      const g = buildProp(p, th, useLight);
      if (g) roomGroup.add(g);
    });
    (room.plaques || []).forEach((p) => roomGroup.add(buildLectern(p)));
    if (room.id === "credits" || room.id === "vim" || room.id === "secret") {
      useLight(8.5, 3.5, 6, room.id === "vim" ? "#7be495" : "#ffb860", room.id === "vim" ? 5 : 9, 14);
    }
    builtFor = room.id;
    roomDirty = false;
  }

  function buildLectern(p) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.y);
    const wood = toon("#4e3f66");
    g.add(mesh(G.cyl, wood, 0, 0.38, 0, 0.07, 0.76, 0.07));
    g.add(mesh(rbox(0.5, 0.06, 0.34, 0.02), wood, 0, 0.04, 0));
    const top = mesh(rbox(0.82, 0.06, 0.52, 0.02), wood, 0, 0.8, 0);
    top.rotation.x = 0.45;
    g.add(top);
    const pageMat = glow("#f4ead2", 0.9);
    [-0.19, 0.19].forEach((ox) => {
      const pg = mesh(G.box, pageMat, ox, 0.86, 0.01, 0.34, 0.02, 0.4);
      pg.rotation.x = 0.45;
      pg.rotation.z = ox > 0 ? -0.08 : 0.08;
      g.add(pg);
    });
    const ring = mesh(G.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb547").multiplyScalar(2), transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.03, 0.15, 0.62, 0.62, 0.62, false);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    rings.push({ ring, p });
    return g;
  }

  function buildProp(p, th, useLight) {
    const g = new THREE.Group();
    const cx = p.x + p.w / 2;
    const cz = p.y + p.h / 2;
    g.position.set(cx, 0, cz);
    switch (p.t) {
      case "pillar": {
        g.add(mesh(rbox(p.w, 1.9, p.h, 0.08), toon(th.face), 0, 0.95, 0));
        g.add(mesh(rbox(p.w + 0.16, 0.18, p.h + 0.16, 0.05), toon(th.top), 0, 1.95, 0));
        g.add(mesh(rbox(p.w + 0.16, 0.18, p.h + 0.16, 0.05), toon(th.top), 0, 0.09, 0));
        break;
      }
      case "brazier": {
        const stone = toon("#3a3350");
        g.add(mesh(G.cyl, stone, 0, 0.3, 0, 0.26, 0.6, 0.26));
        g.add(mesh(G.cyl, toon("#2a2340"), 0, 0.66, 0, 0.42, 0.16, 0.42));
        const f1 = mesh(G.cone, glow("#ff7a2a", 2), 0, 0.95, 0, 0.26, 0.55, 0.26, false);
        const f2 = mesh(G.cone, glow("#ffd27a", 2.4), 0, 0.92, 0, 0.15, 0.38, 0.15, false);
        g.add(f1, f2);
        flames.push({ f1, f2, seed: p.x * 3 + p.y, light: useLight(cx, 1.3, cz, "#ff9a40", 7, 7) });
        break;
      }
      case "monitor": {
        const h3 = p.w / 1.86;
        const frame = toon("#0e1022");
        g.add(mesh(G.box, frame, 0, 0.28, 0, 0.3, 0.56, 0.25));
        g.add(mesh(rbox(p.w + 0.24, h3 + 0.24, 0.16, 0.06), frame, 0, 0.56 + h3 / 2, 0));
        screenMat = new THREE.MeshBasicMaterial({ map: TEX.engine, color: new THREE.Color(0.85, 0.85, 0.92) });
        const sc = mesh(G.plane, screenMat, 0, 0.56 + h3 / 2, 0.085, p.w, h3, 1, false);
        g.add(sc);
        useLight(cx, 1.6, cz + 1.4, "#8fb6ff", 6, 8);
        break;
      }
      case "rack": {
        g.add(mesh(rbox(p.w, 2.0, p.h, 0.05), toon("#232a48"), 0, 1.0, 0));
        const on = glow("#7be495", 3);
        const warn = glow("#ffb547", 3);
        const off = toon("#1a2036");
        for (let i = 0; i < 7; i++) {
          for (let j = 0; j < 3; j++) {
            const l = mesh(G.box, off, -p.w / 2 + 0.3 + j * 0.35, 0.35 + i * 0.24, p.h / 2 + 0.01, 0.12, 0.06, 0.02, false);
            g.add(l);
            leds.push({ l, on: j === 2 ? warn : on, off, k: Math.random() * 10 });
          }
        }
        break;
      }
      case "house": {
        const H = 1.35;
        g.add(mesh(rbox(p.w, H, p.h, 0.08), toon("#e2cfae"), 0, H / 2, 0));
        const roofShape = new THREE.Shape();
        const rw = p.w / 2 + 0.3;
        roofShape.moveTo(-rw, 0);
        roofShape.lineTo(0, 1.05);
        roofShape.lineTo(rw, 0);
        roofShape.lineTo(-rw, 0);
        const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: p.h + 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
        const roof = mesh(roofGeo, toon("#4f7194"), 0, H - 0.02, -(p.h + 0.5) / 2);
        g.add(roof);
        g.add(mesh(rbox(0.38, 0.8, 0.38, 0.04), toon("#7a6a5c"), p.w / 2 - 0.8, H + 0.7, -p.h / 4));
        g.add(mesh(rbox(0.52, 0.86, 0.08, 0.05), toon("#6a4a3a"), -p.w / 2 + 0.85, 0.43, p.h / 2 + 0.02));
        g.add(mesh(G.box, glow("#ffc565", 2.6), p.w / 2 - 1.0, 0.78, p.h / 2 + 0.015, 0.6, 0.48, 0.02, false));
        g.add(mesh(G.box, toon("#5a4636"), p.w / 2 - 1.0, 0.78, p.h / 2 + 0.03, 0.05, 0.5, 0.02, false));
        useLight(p.x + p.w - 1.0, 0.9, p.y + p.h + 0.7, "#ffb64d", 6, 6);
        break;
      }
      case "tree": {
        g.add(mesh(G.cyl, toon("#5a3e30"), 0, 0.55, 0, 0.12, 1.1, 0.12));
        [[0, 1.55, 0, 0.72, "#3f6447"], [-0.35, 1.3, 0.15, 0.48, "#4c7552"], [0.38, 1.28, -0.1, 0.45, "#365a3f"], [-0.05, 1.95, 0, 0.46, "#5d8a60"]].forEach(([x, y, z, r, col]) => {
          const b = mesh(G.lowSphere, toon(col), x, y, z, r, r, r);
          g.add(b);
        });
        break;
      }
      case "mushroom": {
        g.add(mesh(G.cyl, toon("#e8dcc4"), 0, 0.12, 0, 0.06, 0.24, 0.06));
        const cap = mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon("#d6545e"), 0, 0.2, 0);
        g.add(cap);
        [[0.06, 0.33, 0.08], [-0.09, 0.3, -0.04], [0.03, 0.36, -0.08]].forEach(([x, y, z]) => g.add(mesh(G.sphere, toon("#fff4e6"), x, y, z, 0.03, 0.03, 0.03, false)));
        break;
      }
      case "bench": {
        g.add(mesh(rbox(p.w, 0.72, p.h, 0.06), toon("#3f5470"), 0, 0.36, 0));
        const cols = ["#7be495", "#7fd6ff", "#ffb547"];
        for (let i = 0; i < 3; i++) {
          const fx = -p.w / 2 + 0.6 + i * 1.05;
          g.add(mesh(G.cyl, new THREE.MeshToonMaterial({ color: "#cfe3ff", gradientMap: grad, transparent: true, opacity: 0.35 }), fx, 0.98, 0, 0.12, 0.5, 0.12));
          g.add(mesh(G.cyl, glow(cols[i], 2.4), fx, 0.88, 0, 0.1, 0.28, 0.1, false));
        }
        useLight(cx, 1.4, cz + 0.6, "#7fd6ff", 3, 4.5);
        break;
      }
      case "block": {
        const z = (p.z || 0.5) * 1.3;
        g.add(mesh(rbox(p.w - 0.04, z, p.h - 0.04, 0.05), toon("#4a5078"), 0, z / 2, 0));
        for (let i = 0; i < p.w; i++) g.add(mesh(G.box, glow("#a493e6", 0.6), -p.w / 2 + 0.5 + i, z + 0.005, 0, 0.84, 0.01, 0.84, false));
        break;
      }
      case "lane": {
        g.add(mesh(rbox(p.w, 0.48, p.h, 0.04), toon("#3a3a44"), 0, 0.24, 0));
        for (let x = 0; x < p.w; x += 0.5) {
          const yel = Math.round(x * 2) % 2 === 0;
          g.add(mesh(G.box, yel ? toon("#ffd75e") : toon("#22222a"), -p.w / 2 + x + 0.25, 0.24, p.h / 2 + 0.005, 0.5, 0.46, 0.01, false));
        }
        break;
      }
      case "shelf": {
        g.add(mesh(rbox(p.w, 1.9, p.h, 0.05), toon("#5e4740"), 0, 0.95, 0));
        const cols = ["#c9705e", "#7fb0ff", "#d9a441", "#7be495", "#a493e6", "#e8dcc4"];
        for (let row = 0; row < 3; row++) {
          for (let i = 0; i < 9; i++) {
            const bh = 0.36 + ((i * 7 + row * 3) % 4) * 0.04;
            g.add(mesh(G.box, toon(cols[(i * 3 + row) % cols.length]), -p.w / 2 + 0.25 + i * 0.37, 0.28 + row * 0.56 + bh / 2, p.h / 2 + 0.02, 0.28, bh, 0.1, false));
          }
        }
        break;
      }
      case "trophy": {
        g.add(mesh(rbox(p.w, 0.8, p.h, 0.05), toon("#4a3a35"), 0, 0.4, 0));
        const list = window.achievementList ? window.achievementList() : [];
        list.forEach((a, i) => {
          const tx = -p.w / 2 + 0.3 + (i % 6) * 0.52;
          const tz = -0.15 + Math.floor(i / 6) * 0.3;
          const m = a.got ? glow("#ffcf6a", 1.6) : toon("#5a4a45");
          g.add(mesh(G.cup, m, tx, 0.98, tz, 0.11, 0.2, 0.11));
          g.add(mesh(G.cyl, m, tx, 0.84, tz, 0.03, 0.1, 0.03));
        });
        break;
      }
      case "crate": {
        g.add(mesh(rbox(p.w, 0.9, p.h, 0.05), toon("#7a5f3e"), 0, 0.45, 0));
        g.add(mesh(G.box, toon("#5a4430"), 0, 0.45, p.h / 2 + 0.005, p.w - 0.1, 0.1, 0.02, false));
        break;
      }
      case "crt": {
        g.add(mesh(rbox(p.w, 1.3, p.h, 0.12), toon("#3a3a44"), 0, 0.65, 0));
        g.add(mesh(G.plane, new THREE.MeshBasicMaterial({ map: TEX.crt, color: new THREE.Color(1.6, 1.6, 1.6) }), 0, 0.72, p.h / 2 + 0.01, p.w - 0.4, 0.85, 1, false));
        useLight(cx, 0.9, cz + 1, "#7be495", 3, 5);
        break;
      }
      default:
        return null;
    }
    return g;
  }

  // ------------------------------------------------------------ characters
  function contactShadow(r) {
    const s = mesh(G.circle, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.015, 0, r, r, r, false);
    s.rotation.x = -Math.PI / 2;
    s.receiveShadow = false;
    return s;
  }

  const playerObj = (() => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const coat = ownToon("#2f7277");
    const coatDark = ownToon("#235a5e");
    const skin = ownToon("#f1c8a0");
    const cap = ownToon("#dba542");
    const capDark = toon("#b88531");
    body.add(mesh(new THREE.CapsuleGeometry(0.25, 0.32, 6, 14), coat, 0, 0.46, 0));
    body.add(mesh(G.cyl, coatDark, 0, 0.22, 0, 0.27, 0.12, 0.27));
    [0.42, 0.56].forEach((y) => body.add(mesh(G.box, toon("#efe3c8"), 0.25, y, 0, 0.04, 0.05, 0.1, false)));
    body.add(mesh(G.sphere, skin, 0, 1.0, 0, 0.29, 0.27, 0.29));
    [-0.1, 0.1].forEach((z) => {
      body.add(mesh(G.sphere, toon("#2a1d2e"), 0.25, 0.98, z, 0.045, 0.065, 0.045, false));
      body.add(mesh(G.sphere, glow("#ffffff", 1.2), 0.285, 1.0, z - 0.012, 0.012, 0.016, 0.012, false));
    });
    [-0.17, 0.17].forEach((z) => body.add(mesh(G.sphere, toon("#f29a8e"), 0.21, 0.9, z, 0.05, 0.03, 0.05, false)));
    body.add(mesh(new THREE.SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), cap, -0.02, 1.04, 0));
    body.add(mesh(new THREE.TorusGeometry(0.262, 0.045, 8, 28), capDark, -0.02, 1.13, 0, 1, 1, 1, false).rotateX(Math.PI / 2));
    body.add(mesh(G.sphere, toon("#ecc76a"), -0.04, 1.38, 0, 0.09, 0.09, 0.09));
    // the lantern, held out in front
    const lan = new THREE.Group();
    lan.position.set(0.36, 0.5, 0.12);
    const frameM = toon("#4e3f66");
    lan.add(mesh(rbox(0.2, 0.04, 0.2, 0.01), frameM, 0, 0.13, 0));
    lan.add(mesh(rbox(0.2, 0.04, 0.2, 0.01), frameM, 0, -0.13, 0));
    lan.add(mesh(G.box, glow("#ffc46b", 3), 0, 0, 0, 0.14, 0.22, 0.14, false));
    lan.add(mesh(G.cyl, frameM, 0, 0.2, 0, 0.012, 0.12, 0.012, false));
    body.add(lan);
    g.add(contactShadow(0.36));
    body.scale.setScalar(1.12);
    g.userData = { body, lan, flash: [coat, coatDark, skin, cap] };
    scene.add(g);
    return g;
  })();

  function buildEnemy(e) {
    const d = ENEMY[e.type];
    const g = new THREE.Group();
    const inner = new THREE.Group();
    g.add(inner);
    const flash = [];
    const own = (c, x) => {
      const m = ownToon(c, x);
      flash.push(m);
      return m;
    };
    const s = e.r;
    switch (e.type) {
      case "ladybug":
      case "bug": {
        const shellM = own(e.type === "ladybug" ? "#d9434d" : "#c9473f");
        inner.add(mesh(G.sphere, shellM, 0, 0.32, 0, s * 1.0, s * 0.62, s * 0.82));
        inner.add(mesh(G.box, toon("#3a1418"), 0, 0.32 + s * 0.6, 0, s * 1.6, 0.02, 0.03, false));
        inner.add(mesh(G.sphere, toon("#1e1420"), s * 0.85, 0.3, 0, s * 0.42, s * 0.38, s * 0.42));
        [-0.1, 0.1].forEach((z) => inner.add(mesh(G.sphere, glow(e.type === "ladybug" ? "#ffffff" : "#ff6b5a", 2.6), s * 1.15, 0.36, z, 0.045, 0.045, 0.045, false)));
        if (e.type === "ladybug") [[0.05, 0.12], [-0.12, -0.1], [-0.05, 0.14], [0.12, -0.12]].forEach(([x, z]) => inner.add(mesh(G.sphere, toon("#1a1220"), x, 0.32 + s * 0.52, z, 0.06, 0.03, 0.06, false)));
        const legs = [];
        for (let i = 0; i < 6; i++) {
          const side = i < 3 ? 1 : -1;
          const leg = mesh(G.box, toon("#1a1220"), (i % 3 - 1) * s * 0.6, 0.12, side * s * 0.85, 0.05, 0.05, s * 0.7, false);
          inner.add(leg);
          legs.push(leg);
        }
        g.userData.legs = legs;
        break;
      }
      case "leak":
      case "leaklet": {
        const m = own("#a493e6", { transparent: true, opacity: 0.82 });
        inner.add(mesh(G.sphere, m, 0, s * 0.62, 0, s, s * 0.75, s));
        inner.add(mesh(G.sphere, glow("#ffffff", 0.9), -s * 0.25, s * 1.05, -s * 0.3, s * 0.2, s * 0.1, s * 0.15, false));
        [-0.12, 0.12].forEach((z) => inner.add(mesh(G.sphere, toon("#1a1220"), s * 0.85, s * 0.75, z * s * 2.4, 0.05, 0.07, 0.05, false)));
        break;
      }
      case "race": {
        const m = own("#ffb547", { emissive: new THREE.Color("#ff8a2a"), emissiveIntensity: 0.6 });
        const c = mesh(G.cone, m, 0, 0.32, 0, 0.18, 0.62, 0.18);
        c.rotation.z = -Math.PI / 2;
        inner.add(c);
        inner.add(mesh(G.sphere, glow("#ffd27a", 2.5), -0.3, 0.32, 0, 0.12, 0.06, 0.06, false));
        break;
      }
      case "nullptr": {
        const m = own("#e6e8f6", { transparent: true, opacity: 0.85 });
        inner.add(mesh(G.sphere, m, 0, 0.75, 0, s, s, s));
        inner.add(mesh(new THREE.CylinderGeometry(s, s * 1.12, 0.45, 16, 1, true), m, 0, 0.5, 0));
        [-0.11, 0.11].forEach((z) => inner.add(mesh(G.sphere, toon("#1a1220"), s * 0.9, 0.8, z, 0.05, 0.08, 0.05, false)));
        inner.add(mesh(G.box, toon("#1a1220"), s * 0.92, 0.62, 0, 0.02, 0.06, 0.16, false));
        break;
      }
      case "agent":
      case "subagent":
      case "worker": {
        const k = s / 0.34;
        inner.add(mesh(rbox(0.58 * k, 0.5 * k, 0.58 * k, 0.12 * k), own("#2f4566"), 0, 0.55 * k, 0));
        inner.add(mesh(G.sphere, glow("#7fd6ff", 3), 0.3 * k, 0.58 * k, 0, 0.11 * k, 0.11 * k, 0.11 * k, false));
        inner.add(mesh(G.cyl, toon("#2f4566"), 0, 0.92 * k, 0, 0.02 * k, 0.28 * k, 0.02 * k, false));
        inner.add(mesh(G.sphere, glow("#7fd6ff", 3), 0, 1.08 * k, 0, 0.05 * k, 0.05 * k, 0.05 * k, false));
        inner.add(mesh(G.cyl, toon("#22324d"), 0, 0.2 * k, 0, 0.16 * k, 0.24 * k, 0.16 * k));
        break;
      }
      case "unit": {
        inner.add(mesh(G.cone, own("#4b3f7a"), 0, 0.32, 0, 0.3, 0.64, 0.3));
        inner.add(mesh(G.sphere, own("#a493e6"), 0, 0.78, 0, 0.2, 0.2, 0.2));
        inner.add(mesh(rbox(0.08, 0.36, 0.3, 0.03), toon("#e8dcc4"), 0.26, 0.45, 0.12));
        const ring = mesh(G.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb547").multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false }), 0, 0.03, 0, 0.42, 0.42, 0.42, false);
        ring.rotation.x = -Math.PI / 2;
        g.add(ring);
        g.userData.ring = ring;
        break;
      }
      case "wisp": {
        const m = own("#bcb8dc", { transparent: true, opacity: 0.55 });
        [[0, 0.7, 0, 0.3], [0.15, 0.85, 0.12, 0.22], [-0.15, 0.82, -0.1, 0.24], [0.05, 0.55, -0.14, 0.2]].forEach(([x, y, z, r]) => inner.add(mesh(G.sphere, m, x, y, z, r, r, r, false)));
        [-0.09, 0.09].forEach((z) => inner.add(mesh(G.sphere, glow("#ffcf7a", 3), 0.27, 0.74, z, 0.04, 0.04, 0.04, false)));
        break;
      }
      case "target": {
        inner.add(mesh(G.cyl, toon("#3a3a44"), 0, 0.3, 0, 0.04, 0.6, 0.04));
        const disc = mesh(G.cyl, own("#ffffff", { map: TEX.bull }), 0, 0.82, 0, s, 0.06, s);
        disc.rotation.x = Math.PI / 2;
        inner.add(disc);
        g.userData.noTurn = true;
        break;
      }
      case "bot": {
        inner.add(mesh(G.sphere, own("#3d6048"), 0, 0.45, 0, 0.3, 0.3, 0.3));
        inner.add(mesh(G.box, glow("#7be495", 2.4), 0.22, 0.55, 0, 0.08, 0.07, 0.3, false));
        inner.add(mesh(G.cyl, toon("#1a1220"), 0.42, 0.42, 0, 0.05, 0.4, 0.05).rotateZ(Math.PI / 2));
        break;
      }
      case "esc": {
        inner.add(mesh(rbox(0.74, 0.3, 0.68, 0.1), toon("#1a1d36"), 0, 0.15, 0));
        inner.add(mesh(rbox(0.64, 0.24, 0.58, 0.09), own("#e4e6f4"), 0, 0.4, 0));
        const top = mesh(G.plane, new THREE.MeshBasicMaterial({ map: TEX.esc, transparent: false }), 0, 0.525, 0, 0.56, 0.5, 1, false);
        top.rotation.x = -Math.PI / 2;
        inner.add(top);
        g.userData.noTurn = true;
        break;
      }
      case "todo": {
        const note = mesh(G.plane, new THREE.MeshBasicMaterial({ map: TEX.todo, side: THREE.DoubleSide }), 0, 0.55, 0, 0.56, 0.56, 1, false);
        note.castShadow = true;
        inner.add(note);
        g.userData.billboard = note;
        g.userData.noTurn = true;
        break;
      }
      case "boss": {
        const body = mesh(new THREE.IcosahedronGeometry(1, 3), own("#7a4aa6"), 0, 1, 0, 1, 0.9, 1);
        inner.add(body);
        g.userData.blob = body;
        for (let i = 0; i < 9; i++) {
          const a = i * 2.39 + 0.4;
          const el = 0.2 + (i % 3) * 0.28;
          const nx = Math.cos(a) * Math.cos(el);
          const ny = Math.sin(el);
          const nz = Math.sin(a) * Math.cos(el);
          const note = mesh(G.plane, new THREE.MeshBasicMaterial({ map: TEX.notes[i % 3], side: THREE.DoubleSide }), nx * 1.0, 1 + ny * 0.9, nz * 1.0, 0.36, 0.36, 1, false);
          note.lookAt(nx * 3, 1 + ny * 3, nz * 3);
          inner.add(note);
        }
        const eyes = [];
        [-0.34, 0.34].forEach((z) => {
          inner.add(mesh(G.sphere, toon("#ffffff"), 0.86, 1.25, z, 0.2, 0.22, 0.2));
          const pupil = mesh(G.sphere, toon("#1a1220"), 1.03, 1.25, z, 0.09, 0.11, 0.09, false);
          inner.add(pupil);
          eyes.push(pupil);
        });
        inner.add(mesh(G.sphere, toon("#2a1530"), 0.92, 0.82, 0, 0.12, 0.08, 0.36, false));
        g.userData.mouth = inner.children[inner.children.length - 1];
        break;
      }
    }
    if (e.type !== "nullptr" && e.type !== "wisp") g.add(contactShadow(Math.max(0.25, s * 1.05)));
    g.userData.flash = flash;
    g.userData.base = s;
    scene.add(g);
    return g;
  }

  // ------------------------------------------------------------ dynamic bits
  const pools = new Map();
  function poolGet(kind, make) {
    let p = pools.get(kind);
    if (!p) {
      p = { free: [], used: new Map() };
      pools.set(kind, p);
    }
    return p;
  }
  // keep a 3D object per logic object; build on first sight, drop when it's gone
  function syncSet(kind, list, make, place) {
    const p = poolGet(kind);
    const seen = new Set();
    list.forEach((o) => {
      let obj = p.used.get(o);
      if (!obj) {
        obj = p.free.pop() || make(o);
        obj.visible = true;
        if (!obj.parent) scene.add(obj);
        p.used.set(o, obj);
      }
      seen.add(o);
      place(o, obj);
    });
    for (const [o, obj] of p.used) {
      if (!seen.has(o)) {
        p.used.delete(o);
        obj.visible = false;
        p.free.push(obj);
      }
    }
  }

  const emberGeo = new THREE.SphereGeometry(1, 12, 8);
  const ENEMY_OBJS = new Map();

  function syncEnemies(t) {
    const seen = new Set();
    S.enemies.forEach((e) => {
      let g = ENEMY_OBJS.get(e);
      if (!g) {
        g = buildEnemy(e);
        ENEMY_OBJS.set(e, g);
      }
      seen.add(e);
      placeEnemy(e, g, t);
    });
    for (const [e, g] of ENEMY_OBJS) {
      if (!seen.has(e)) {
        ENEMY_OBJS.delete(e);
        scene.remove(g);
        disposeTree(g);
      }
    }
  }

  function placeEnemy(e, g, t) {
    const u = g.userData;
    const inner = g.children[0];
    g.position.set(e.x, e.lift || 0, e.y);
    const a = Math.atan2(P.y - e.y, P.x - e.x);
    if (!u.noTurn) {
      let face = a;
      if (e.type === "race" || e.type === "bounce") face = Math.atan2(e.vy, e.vx);
      g.rotation.y = lerpAngle(g.rotation.y, -face, 0.25);
    }
    const flashOn = e.flash > 0;
    u.flash.forEach((m) => {
      if (!m.emissive) return;
      if (!m.userData.baseEm) m.userData.baseEm = m.emissive.clone();
      if (flashOn) m.emissive.setRGB(1.4, 1.4, 1.4);
      else m.emissive.copy(m.userData.baseEm);
      if (m.transparent) m.opacity = (m.userData.baseOp ??= m.opacity) * e.alpha;
    });
    inner.visible = e.alpha > 0.05;
    switch (e.type) {
      case "bug":
      case "ladybug": {
        const shake = e.st === "wind" ? Math.sin(t * 70) * 0.05 : 0;
        inner.position.z = shake;
        u.legs.forEach((l, i) => (l.rotation.y = Math.sin(t * 20 + i * 1.7) * 0.5));
        break;
      }
      case "leak":
      case "leaklet": {
        const w = Math.sin(t * 5 + e.dir) * 0.08;
        inner.scale.set(1 + w, 1 - w, 1 + w);
        break;
      }
      case "nullptr":
      case "wisp":
        inner.position.y = 0.15 + Math.sin(t * 2.4 + e.dir) * 0.08;
        break;
      case "agent":
      case "subagent":
      case "worker":
        inner.position.y = Math.abs(Math.sin(t * 6 + e.dir)) * 0.06;
        break;
      case "unit": {
        const charge = (e.hops % 3) / 3;
        u.ring.material.opacity = charge > 0.6 ? 0.8 : charge * 0.6;
        break;
      }
      case "esc":
        inner.rotation.y = Math.sin(t * 2 + e.dir) * 0.3;
        break;
      case "todo":
        u.billboard.quaternion.copy(camera.quaternion);
        u.billboard.rotateZ(Math.sin(t * 9 + e.dir) * 0.15);
        break;
      case "target":
        inner.rotation.y = 0;
        break;
      case "boss": {
        const k = e.r / 1.2;
        g.scale.setScalar(k);
        u.blob.scale.set(1 + Math.sin(t * 3) * 0.05, 0.9 + Math.sin(t * 2.3) * 0.05, 1 + Math.cos(t * 2.7) * 0.05);
        u.mouth.scale.y = S.bossPhase2 ? 0.16 : 0.08;
        break;
      }
    }
    if (e.type !== "boss") g.scale.setScalar(1);
  }

  function lerpAngle(a, b, t) {
    let d = b - a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return a + d * t;
  }

  function syncPlayer(t) {
    const g = playerObj;
    const u = g.userData;
    const speed = Math.hypot(P.vx, P.vy);
    const bob = Math.abs(Math.sin(P.walk * 2.6)) * 0.07 * Math.min(1, speed / 3);
    g.position.set(P.x, 0, P.y);
    u.body.position.y = bob;
    u.body.rotation.y = lerpAngle(u.body.rotation.y, -P.aim, 0.35);
    const squash = P.dashT > 0 ? 0.12 : 0;
    u.body.scale.set(1.12 * (1 + squash), 1.12 * (1 - squash), 1.12 * (1 - squash * 0.5));
    g.visible = !(P.inv > 0 && Math.floor(t * 20) % 2 && S.phase !== "dead") && !(S.phase === "dead" && Math.floor(t * 8) % 2);
    const flashOn = P.flash > 0;
    u.flash.forEach((m) => m.emissive.setRGB(flashOn ? 1.2 : 0, flashOn ? 0.4 : 0, flashOn ? 0.4 : 0));
    // the lantern light lives in the lantern
    const lp = new THREE.Vector3();
    u.lan.getWorldPosition(lp);
    const flick = 0.92 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.04;
    let dim = 1;
    S.enemies.forEach((e) => {
      if (ENEMY[e.type].dark) dim = Math.min(dim, 0.35 + 0.65 * clamp(Math.hypot(e.x - P.x, e.y - P.y) / 3.5, 0, 1));
    });
    // the light sits a little ahead of the kid, so the lantern lights the room
    // without blowing out the one holding it
    lantern.position.set(P.x + Math.cos(P.aim) * 0.85, 0.95, P.y + Math.sin(P.aim) * 0.85);
    lantern.intensity = (S.room.dark ? 4.2 : 4.6) * flick * dim;
    lantern.distance = S.room.dark ? 8 : 10;
  }

  function placeBullet(b, m) {
    m.position.set(b.x, 0.55, b.y);
  }

  function syncDynamics(t) {
    syncSet(
      "ember",
      S.bullets,
      () => mesh(emberGeo, glow("#ffc46b", 5), 0, 0, 0, 0.1, 0.1, 0.1, false),
      (b, m) => {
        placeBullet(b, m);
        m.scale.setScalar(b.r);
        m.material = b.drone ? glow("#8fdcff", 5) : glow("#ffc46b", 5);
      }
    );
    syncSet(
      "ebullet",
      S.ebullets,
      () => mesh(emberGeo, glow("#c58cff", 3), 0, 0, 0, 0.14, 0.14, 0.14, false),
      (b, m) => {
        placeBullet(b, m);
        m.scale.setScalar(b.r);
        m.material = b.label ? glow("#ffd75e", 2.6) : glow("#c58cff", 3);
      }
    );
    syncSet(
      "puddle",
      S.puddles,
      () => {
        const m = mesh(G.circle, new THREE.MeshBasicMaterial({ color: "#a493e6", transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.02, 0, 1, 1, 1, false);
        m.rotation.x = -Math.PI / 2;
        return m;
      },
      (p, m) => {
        m.position.set(p.x, 0.02, p.y);
        m.scale.set(p.r, p.r * 0.75, 1);
        m.material.opacity = 0.35 * Math.min(1, p.life / 1.2);
      }
    );
    syncSet(
      "spawn",
      S.spawns,
      () => {
        const m = mesh(G.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff4d5e").multiplyScalar(2.5), transparent: true, depthWrite: false }), 0, 0.03, 0, 1, 1, 1, false);
        m.rotation.x = -Math.PI / 2;
        return m;
      },
      (s, m) => {
        const k = 1 - s.t / s.max;
        m.position.set(s.x, 0.03, s.y);
        m.scale.setScalar(0.25 + k * 0.45);
        m.material.opacity = 0.3 + k * 0.7;
      }
    );
    let boonAt = null;
    syncSet(
      "pickup",
      S.pickups,
      (k) => {
        const g = new THREE.Group();
        if (k.kind === "coffee") {
          g.add(mesh(G.cyl, toon("#efe3c8"), 0, 0.22, 0, 0.14, 0.3, 0.14));
          g.add(mesh(G.cyl, toon("#5a3a28"), 0, 0.37, 0, 0.12, 0.01, 0.12, false));
          g.add(mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), toon("#efe3c8"), 0.16, 0.24, 0));
        } else {
          g.add(mesh(rbox(0.7, 0.32, 0.7, 0.06), toon("#4e3f66"), 0, 0.16, 0));
          const gem = mesh(new THREE.OctahedronGeometry(0.26, 0), glow("#ffb547", 3.2), 0, 0.85, 0, 1, 1, 1, false);
          g.add(gem);
          g.userData.gem = gem;
        }
        g.add(contactShadow(0.3));
        g.userData.kind = k.kind;
        return g;
      },
      (k, g) => {
        g.position.set(k.x, 0, k.y);
        if (g.userData.gem) {
          g.userData.gem.position.y = 0.85 + Math.sin(t * 3) * 0.1;
          g.userData.gem.rotation.y = t * 1.6;
          boonAt = k;
        } else {
          g.children[0].parent.position.y = Math.sin(t * 4) * 0.04;
        }
      }
    );
    if (boonAt) {
      pickupLight.position.set(boonAt.x, 1.1, boonAt.y);
      pickupLight.intensity = 6;
    } else {
      pickupLight.intensity = 0;
    }
    syncSet(
      "drone",
      S.drones,
      () => {
        const g = new THREE.Group();
        g.add(mesh(G.sphere, toon("#d97757"), 0, 0, 0, 0.13, 0.13, 0.13));
        g.add(mesh(G.sphere, glow("#ffffff", 2.5), 0.1, 0.02, 0, 0.035, 0.035, 0.035, false));
        return g;
      },
      (d, g) => {
        g.position.set(d.x, 1.0 + Math.sin(t * 4 + d.a) * 0.08, d.y);
        g.rotation.y = -d.a;
      }
    );
  }

  // ------------------------------------------------------------ particles
  const PMAX = 900;
  function makePoints(additive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PMAX * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(PMAX * 3), 3));
    geo.setAttribute("size", new THREE.BufferAttribute(new Float32Array(PMAX), 1));
    geo.setAttribute("alpha", new THREE.BufferAttribute(new Float32Array(PMAX), 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: `
        attribute float size; attribute float alpha; attribute vec3 color;
        varying float vA; varying vec3 vC;
        uniform float uScale;
        void main() {
          vA = alpha; vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA; varying vec3 vC;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = additive ? 3 : 2;
    scene.add(pts);
    return pts;
  }
  const sparkPts = makePoints(true);
  const motes = Array.from({ length: 70 }, () => ({ x: rand(1, RW - 1), y: rand(1, RH - 1), h: rand(0.2, 2.6), s: rand(0, 6) }));
  const smokePts = makePoints(false);
  const tmpC = new THREE.Color();

  function syncParticles() {
    let ns = 0;
    let nm = 0;
    const sp = sparkPts.geometry.attributes;
    const sm = smokePts.geometry.attributes;
    S.particles.forEach((p) => {
      const k = p.life / p.max;
      if (p.kind === "smoke") {
        if (nm >= PMAX) return;
        sm.position.setXYZ(nm, p.x, p.h ?? 0.5, p.y);
        tmpC.setRGB(0.55, 0.52, 0.7);
        sm.color.setXYZ(nm, tmpC.r, tmpC.g, tmpC.b);
        sm.size.setX(nm, p.size * 2.2 * (1.6 - k * 0.6));
        sm.alpha.setX(nm, k * 0.45);
        nm++;
      } else if (p.kind === "spark" || p.kind === "lantern" || p.kind === "ghost") {
        if (ns >= PMAX) return;
        if (p.kind === "ghost") {
          sp.position.setXYZ(ns, p.x, 0.55, p.y);
          tmpC.set("#3fa3a8");
          sp.size.setX(ns, 0.9);
          sp.alpha.setX(ns, k * 0.6);
        } else if (p.kind === "lantern") {
          sp.position.setXYZ(ns, p.x, p.h ?? 1, p.y);
          tmpC.set("#ffb860").multiplyScalar(2);
          sp.size.setX(ns, 0.5);
          sp.alpha.setX(ns, Math.min(1, k * 4));
        } else {
          sp.position.setXYZ(ns, p.x, p.h ?? 0.5, p.y);
          tmpC.set(p.color).multiplyScalar(2.2);
          sp.size.setX(ns, p.size * 2.4);
          sp.alpha.setX(ns, k);
        }
        sp.color.setXYZ(ns, tmpC.r, tmpC.g, tmpC.b);
        ns++;
      }
    });
    // dust in the air: it only shows up near light, like real dust
    motes.forEach((m) => {
      if (ns >= PMAX) return;
      const t = S.time;
      const x = m.x + Math.sin(t * 0.21 + m.s) * 0.4;
      const z = m.y + Math.cos(t * 0.17 + m.s) * 0.4;
      const hh = m.h + Math.sin(t * 0.3 + m.s * 2) * 0.25;
      const d = Math.hypot(x - P.x, z - P.y);
      const a = clamp(1 - d / 5, 0, 1) * 0.35 + 0.05;
      sp.position.setXYZ(ns, x, hh, z);
      tmpC.set(THEMES[S.room.theme].accent).multiplyScalar(0.9);
      sp.color.setXYZ(ns, tmpC.r, tmpC.g, tmpC.b);
      sp.size.setX(ns, 0.07);
      sp.alpha.setX(ns, a);
      ns++;
    });
    // embers leave a glow trail of their own
    S.bullets.forEach((b) => {
      if (ns >= PMAX) return;
      sp.position.setXYZ(ns, b.x, 0.55, b.y);
      tmpC.set(b.drone ? "#5fb8ff" : "#ff9a3a").multiplyScalar(1.6);
      sp.color.setXYZ(ns, tmpC.r, tmpC.g, tmpC.b);
      sp.size.setX(ns, 0.7);
      sp.alpha.setX(ns, 0.55);
      ns++;
    });
    [sp, sm].forEach((a) => Object.values(a).forEach((attr) => (attr.needsUpdate = true)));
    sparkPts.geometry.setDrawRange(0, ns);
    smokePts.geometry.setDrawRange(0, nm);
  }

  // ------------------------------------------------------------ camera
  let dpr = 1;
  let odpr = 1;
  let VW = 0;
  let VH = 0;
  const camPos = new THREE.Vector3(8.5, 14, 16);
  const camLook = new THREE.Vector3(8.5, 0, 5.5);
  const PITCH = 0.94; // about 54 degrees down

  function resize() {
    VW = window.innerWidth;
    VH = window.innerHeight;
    dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 1.75) * (typeof quality === "number" ? quality : 1));
    renderer.setPixelRatio(dpr);
    renderer.setSize(VW, VH, false);
    composer.setPixelRatio(dpr);
    composer.setSize(VW, VH);
    camera.aspect = VW / VH;
    camera.updateProjectionMatrix();
    odpr = Math.min(window.devicePixelRatio || 1, 2);
    overlay.width = Math.round(VW * odpr);
    overlay.height = Math.round(VH * odpr);
    const s = renderer.getPixelRatio() * VH * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    sparkPts.material.uniforms.uScale.value = s * 0.5;
    smokePts.material.uniforms.uScale.value = s * 0.5;
    fitCamera();
  }

  const PROBES = [
    [0, 0, RH], [RW, 0, RH], [0, 2.2, 0], [RW, 2.2, 0], [0, 0, 0], [RW, 0, 0],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  let fitDist = 20;

  // the smallest distance at which the whole room (walls included) fits the screen,
  // leaving room for the HUD; phones in portrait follow the player instead
  function fitCamera() {
    const look = new THREE.Vector3(RW / 2, 0, RH / 2 + 0.3);
    const top = (TOUCH ? 70 : 60) / VH * 2;
    const bottom = (TOUCH ? 150 : 24) / VH * 2;
    const fits = (d) => {
      camera.position.set(look.x, Math.sin(PITCH) * d, look.z + Math.cos(PITCH) * d);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      return PROBES.every((p) => {
        const v = p.clone().project(camera);
        return v.x > -0.98 && v.x < 0.98 && v.y < 1 - top && v.y > -1 + bottom;
      });
    };
    let lo = 6;
    let hi = 80;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    fitDist = hi + 0.4;
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    fitW = 2 * Math.tan(hf) * fitDist;
  }

  function wideView() {
    return camera.aspect >= 1.05;
  }

  // how much of the room you see across: the whole thing would make everyone tiny
  function viewWidth() {
    return wideView() ? clamp(fitWidth() * 0.78, 12, 15.5) : 10;
  }
  let fitW = 18;
  function fitWidth() {
    return fitW;
  }

  function camTarget() {
    const w = viewWidth();
    const half = w / 2 - 0.6;
    return [clamp(P.x, Math.min(half, RW / 2), Math.max(RW - half, RW / 2)), clamp(P.y - 0.2, 3.3, RH - 3.7)];
  }

  function camDistance() {
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * camera.aspect);
    return viewWidth() / (2 * Math.tan(hf));
  }

  function updateCamera(dt) {
    const dist = camDistance();
    const [tx, tz] = camTarget();
    const k = Math.min(1, dt * 5);
    camLook.x = lerp(camLook.x, tx, k);
    camLook.z = lerp(camLook.z, tz, k);
    camPos.set(camLook.x, Math.sin(PITCH) * dist, camLook.z + Math.cos(PITCH) * dist);
    camera.position.copy(camPos);
    if (S.shake > 0) {
      camera.position.x += rand(-1, 1) * S.shake * 0.35;
      camera.position.y += rand(-1, 1) * S.shake * 0.35;
    }
    camera.lookAt(camLook);
  }

  function snapCamera() {
    const [tx, tz] = camTarget();
    camLook.set(tx, 0, tz);
  }

  const ray = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.55);
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  function toWorld(sx, sy) {
    ndc.set((sx / VW) * 2 - 1, -(sy / VH) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(aimPlane, hit)) return { x: hit.x, y: hit.z };
    return { x: P.x, y: P.y };
  }

  const proj = new THREE.Vector3();
  function toScreen(x, h, y) {
    proj.set(x, h, y).project(camera);
    return [(proj.x * 0.5 + 0.5) * VW, (-proj.y * 0.5 + 0.5) * VH, proj.z < 1];
  }

  // ------------------------------------------------------------ overlay text
  function otext(str, sx, sy, px, color, opts = {}) {
    const c = octx;
    c.font = `${opts.weight || 650} ${px}px ${opts.mono ? MONO : FONT}`;
    c.textAlign = opts.align || "center";
    c.textBaseline = "middle";
    c.globalAlpha = opts.alpha ?? 1;
    if (opts.bg) {
      const w = c.measureText(str).width + px * 0.9;
      const h = px * 1.6;
      const bx = opts.align === "left" ? sx - px * 0.45 : opts.align === "right" ? sx - w + px * 0.45 : sx - w / 2;
      c.fillStyle = opts.bg;
      c.beginPath();
      c.roundRect(bx, sy - h / 2, w, h, h / 2);
      c.fill();
    }
    if (opts.shadow) {
      c.shadowColor = "rgba(8,7,26,0.9)";
      c.shadowBlur = 8;
    }
    c.fillStyle = color;
    c.fillText(str, sx, sy);
    c.shadowBlur = 0;
    c.globalAlpha = 1;
  }

  function unit() {
    // css px per world unit near the middle of the room
    const [ax, , ] = toScreen(RW / 2 - 0.5, 0, RH / 2);
    const [bx] = toScreen(RW / 2 + 0.5, 0, RH / 2);
    return Math.abs(bx - ax);
  }

  function drawOverlay() {
    octx.setTransform(odpr, 0, 0, odpr, 0, 0);
    octx.clearRect(0, 0, VW, VH);
    const U = unit();
    const room = S.room;

    // door labels
    ["n", "s", "e", "w"].forEach((side) => {
      const to = room.doors[side];
      if (!to) return;
      const r = ROOMS[to];
      let label = r.name;
      if (to === "boss" && countCleared() < BOSS_NEEDS) label = `Scope Creep: clear ${BOSS_NEEDS} rooms (${countCleared()} of ${BOSS_NEEDS})`;
      if (save.cleared.includes(to)) label += " ✓";
      const pos = { n: [8.5, 2.6, 0.5], s: [8.5, 1.0, RH - 0.6], w: [0.6, 2.0, 5.5], e: [RW - 0.6, 2.0, 5.5] }[side];
      const [sx, sy] = toScreen(pos[0], pos[1], pos[2]);
      const px = clamp(U * 0.3, 11, 17);
      octx.font = `650 ${px}px ${FONT}`;
      const half = octx.measureText(label).width / 2 + px;
      otext(label, clamp(sx, half + 8, VW - half - 8), clamp(sy, 70, VH - 20), px, "#ece8f4", { bg: "rgba(12,13,31,0.7)" });
    });

    if (room.id === "hub") {
      const lines = TOUCH
        ? ["Drag on the left to move.", "Your embers aim themselves. Dash with the button.", "Walk up to a book and tap Read."]
        : ["WASD to move, mouse to aim, hold click to fire.", "Space to dash. E to read. Esc to pause. ~ for the console.", "Every door is a project. Clear the bugs to open the next."];
      lines.forEach((l, i) => {
        const [sx, sy] = toScreen(8.5, 0, 7.9 + i * 0.55);
        otext(l, sx, sy, clamp(U * 0.27, 11, 17), `rgba(236,232,244,${i === 2 ? 0.7 : 0.9})`, { weight: 520, shadow: true });
      });
      if (!save.crackBroken && S.crack < 6) {
        const [sx, sy] = toScreen(4, 2.4, 0.9);
        otext("it's cracking", sx, sy, 12, "rgba(236,232,244,0.75)", { weight: 500, shadow: true });
      }
    }
    if (room.vim && S.vimLocked) {
      const [sx, sy] = toScreen(1.3, 0, RH - 1.9);
      otext(`:${S.vimBuf.replace(/^:/, "")}`, sx, sy, clamp(U * 0.32, 12, 20), "#7be495", { mono: true, align: "left", weight: 700 });
    }

    // damage numbers and other floating words
    S.particles.forEach((p) => {
      if (p.kind !== "text") return;
      const [sx, sy, ok] = toScreen(p.x, p.h ?? 1.2, p.y);
      if (!ok) return;
      otext(p.str, sx, sy, clamp(U * p.size * 0.95, 11, 30), p.color, { weight: 800, alpha: Math.min(1, (p.life / p.max) * 2), shadow: true });
    });
    S.ebullets.forEach((b) => {
      if (!b.label) return;
      const [sx, sy] = toScreen(b.x, 0.55, b.y);
      otext(b.label, sx, sy, clamp(U * 0.2, 9, 13), "#4a3510", { weight: 800 });
    });

    // ESP: the AC_CHEAT overlay, in its own room or anywhere with noclip
    if (room.esp || S.noclip) {
      const [px, py] = toScreen(P.x, 0.1, P.y);
      S.enemies.forEach((e) => {
        if (e.dead) return;
        const top = toScreen(e.x, Math.max(1, e.r * 2.4) + (e.type === "boss" ? e.r : 0), e.y);
        const bot = toScreen(e.x, 0, e.y);
        const h = Math.abs(bot[1] - top[1]);
        const w = h * 0.7;
        octx.strokeStyle = "rgba(255,77,94,0.95)";
        octx.lineWidth = 1.5;
        octx.strokeRect(bot[0] - w / 2, top[1], w, h);
        octx.strokeStyle = "rgba(127,214,255,0.5)";
        octx.beginPath();
        octx.moveTo(px, py);
        octx.lineTo(bot[0], bot[1]);
        octx.stroke();
        const f = Math.max(0, e.hp / e.max);
        octx.fillStyle = "rgba(0,0,0,0.5)";
        octx.fillRect(bot[0] - w / 2 - 7, top[1], 4, h);
        octx.fillStyle = "#3dff7a";
        octx.fillRect(bot[0] - w / 2 - 7, top[1] + h * (1 - f), 4, h * f);
        const d = (Math.hypot(e.x - P.x, e.y - P.y) * 3).toFixed(1);
        const label = e.type === "target" ? `[${d}m]` : `${ENEMY[e.type].name} [${d}m]`;
        otext(label, bot[0], top[1] - 9, 11, "#ffffff", { mono: true, weight: 500 });
      });
    }

    // enemy health bars (Dear ImGui boon)
    if (P.showHp) {
      S.enemies.forEach((e) => {
        if (e.type === "boss" || e.hp >= e.max) return;
        const [sx, sy] = toScreen(e.x, Math.max(1.1, e.r * 2.6), e.y);
        octx.fillStyle = "rgba(0,0,0,0.55)";
        octx.fillRect(sx - 18, sy, 36, 4);
        octx.fillStyle = "#7be495";
        octx.fillRect(sx - 18, sy, 36 * Math.max(0, e.hp / e.max), 4);
      });
    }

    // vignette and fades
    const g = octx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
    g.addColorStop(0, "rgba(7,6,26,0)");
    g.addColorStop(1, "rgba(7,6,26,0.55)");
    octx.fillStyle = g;
    octx.fillRect(0, 0, VW, VH);
    if (S.fade > 0) {
      octx.fillStyle = `rgba(7,6,26,${S.fade})`;
      octx.fillRect(0, 0, VW, VH);
    }
  }

  // ------------------------------------------------------------ render
  let lastT = 0;
  let frameEma = 16;
  let adaptT = 0;
  let quality = 1;
  function adaptResolution(dt) {
    if (dt <= 0) return;
    frameEma += (dt * 1000 - frameEma) * 0.05;
    adaptT += dt;
    if (adaptT < 2) return;
    adaptT = 0;
    const max = Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 1.75);
    let q = quality;
    if (frameEma > 24 && q > 0.5) q = Math.max(0.5, q - 0.15);
    else if (frameEma < 15 && q < 1) q = Math.min(1, q + 0.1);
    if (q !== quality) {
      quality = q;
      dpr = Math.max(0.6, max * quality);
      renderer.setPixelRatio(dpr);
      composer.setPixelRatio(dpr);
      composer.setSize(VW, VH);
    }
  }
  function render(t) {
    const dt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    if (roomDirty || builtFor !== S.room.id) {
      buildRoom();
      snapCamera();
    }
    // bars rise and sink with the room's state
    Object.values(bars).forEach((bg) => {
      const locked = doorLocked(S.room, bg.userData.side);
      bg.position.y = lerp(bg.position.y, locked ? 0 : -1.6, Math.min(1, dt * 8));
    });
    if (crackMesh) {
      crackMesh.position.x = (SECRET_GAP[0] + SECRET_GAP[1]) / 2 + (S.crack < 6 ? Math.sin(t * 50) * 0.01 * (6 - S.crack) : 0);
    }
    rings.forEach(({ ring, p }) => {
      const near = Math.hypot(p.x - P.x, p.y + 0.3 - P.y) < 1.25;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ring.material.opacity = 0.25 + pulse * 0.3 + (near ? 0.4 : 0);
      ring.scale.setScalar(0.6 + pulse * 0.08 + (near ? 0.08 : 0));
    });
    flames.forEach((f) => {
      const k = 1 + Math.sin(t * 11 + f.seed) * 0.12 + Math.sin(t * 17 + f.seed * 2) * 0.08;
      f.f1.scale.set(0.26, 0.55 * k, 0.26);
      f.f2.scale.set(0.15, 0.38 * (2 - k), 0.15);
      if (f.light) f.light.intensity = f.light.userData.base * (0.85 + (k - 1) * 1.2);
    });
    if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) {
      leds.forEach((l) => (l.l.material = Math.sin(t * 2 + l.k * 7) > 0.1 ? l.on : l.off));
    }

    adaptResolution(dt);
    syncPlayer(t);
    syncEnemies(t);
    syncDynamics(t);
    syncParticles();
    updateCamera(dt);
    composer.render();
    drawOverlay();
  }

  // ================================================================== loop
  let fpsAcc = 0;
  let fpsN = 0;
  let fpsShown = 0;
  let last = 0;
  let raf = 0;
  function frame(now) {
    if (S.mode !== "play") return;
    raf = requestAnimationFrame(frame);
    let dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;

    fpsAcc += dt;
    fpsN += 1;
    if (fpsAcc > 0.5) {
      fpsShown = fpsN / fpsAcc;
      fpsAcc = 0;
      fpsN = 0;
      if (ui.fps && S.showFps) ui.fps.textContent = `${fpsShown.toFixed(0)} fps`;
    }

    const blocked = S.paused || document.body.classList.contains("console-open") || document.body.classList.contains("codex-open");
    if (S.fadeTo) {
      S.fade += dt * (S.fadeDir > 0 ? 5 : -5);
      if (S.fadeDir > 0 && S.fade >= 1) {
        S.fade = 1;
        enterRoom(S.fadeTo.id, S.fadeTo.from);
        S.fadeDir = -1;
      } else if (S.fadeDir < 0 && S.fade <= 0) {
        S.fade = 0;
        S.fadeTo = null;
      }
    }
    if (!blocked && !S.fadeTo) {
      if (S.hitstop > 0) {
        S.hitstop -= dt;
      } else {
        update(dt * S.slow);
      }
    }
    S.shake = Math.max(0, S.shake - dt * 2.2);
    if (S.slow < 1 && S.phase !== "dead") S.slow = Math.min(1, S.slow + dt);
    render(S.time);
  }

  // ================================================================== api
  function start(fresh) {
    window.sfx?.init();
    if (fresh) {
      try {
        localStorage.removeItem("jy-save");
      } catch (e) {
        // ignore
      }
      Object.assign(save, { cleared: [], visited: [], boons: [], bossDown: false, crackBroken: false, ladybug: false });
    } else {
      loadSave();
    }
    resetPlayerStats();
    S.drones = [];
    syncDrones();
    S.mode = "play";
    S.paused = false;
    S.crack = 6;
    S.fade = 1;
    S.fadeTo = { id: "hub", from: null };
    S.fadeDir = -1;
    enterRoom("hub", null);
    lastHp = -1;
    renderHearts();
    renderBoons();
    resize();
    last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    canvas.focus({ preventScroll: true });
  }

  function stop() {
    S.mode = "off";
    cancelAnimationFrame(raf);
    window.sfx?.music(null);
  }

  window.addEventListener("resize", () => {
    if (S.mode === "play") resize();
  });

  window.game = {
    ready: true,
    start,
    stop,
    hasSave,
    get playing() {
      return S.mode === "play";
    },
    get room() {
      return S.roomId;
    },
    rooms: () => Object.values(ROOMS).map((r) => ({ id: r.id, name: r.name, visited: save.visited.includes(r.id), cleared: save.cleared.includes(r.id) })),
    boons: () => Object.entries(BOONS).map(([id, b]) => ({ id, name: b.name, text: b.text, got: save.boons.includes(id) })),
    god(on) {
      S.god = on === undefined ? !S.god : !!on;
      return S.god;
    },
    noclip(on) {
      S.noclip = on === undefined ? !S.noclip : !!on;
      return S.noclip;
    },
    give(id) {
      const key = Object.keys(BOONS).find((k) => k === id || BOONS[k].name.toLowerCase().replace(/[^a-z0-9+]/g, "") === String(id).toLowerCase().replace(/[^a-z0-9+]/g, ""));
      if (!key) return null;
      if (!save.boons.includes(key)) {
        save.boons.push(key);
        BOONS[key].apply(P);
        syncDrones();
        writeSave();
        renderBoons();
        lastHp = -1;
      }
      return BOONS[key].name;
    },
    kill() {
      const n = S.enemies.filter((e) => !e.dead).length;
      S.enemies.forEach((e) => killEnemy(e));
      S.spawns = [];
      return n;
    },
    heal() {
      P.hp = P.maxHp;
      lastHp = -1;
    },
    lives(n) {
      P.maxHp = Math.min(40, P.maxHp + n);
      P.hp = P.maxHp;
      lastHp = -1;
      banner("Thirty lives", "↑↑↓↓←→←→BA. Some codes never stop working.", 2400);
    },
    goto(id) {
      const r = ROOMS[id] || Object.values(ROOMS).find((x) => x.name.toLowerCase().startsWith(String(id).toLowerCase()));
      if (!r) return null;
      if (r.hidden && !save.crackBroken) return null;
      S.phase = "idle";
      startTransition(r.id, null, true);
      return r.name;
    },
    spawn(type, n = 1) {
      if (!ENEMY[type] || type === "boss") return 0;
      for (let i = 0; i < n; i++) {
        const s = freeSpot(3);
        queueSpawn(type, s.x, s.y, 0.5);
      }
      if (S.phase === "idle" || S.phase === "clear") S.phase = "fight";
      return n;
    },
    enemyTypes: () => Object.keys(ENEMY).filter((k) => k !== "boss"),
    fps(on) {
      S.showFps = on === undefined ? !S.showFps : !!on;
      if (ui.fps) {
        ui.fps.hidden = !S.showFps;
      }
      return S.showFps;
    },
    autoaim(on) {
      autoAim = on === undefined ? !autoAim : !!on;
      return autoAim;
    },
    openCard,
    state: () => ({ room: S.roomId, phase: S.phase, hp: P.hp, max: P.maxHp, enemies: S.enemies.length, cleared: [...save.cleared], boons: [...save.boons], bossDown: save.bossDown }),
  };
  window.dispatchEvent(new CustomEvent("game:ready"));
})();
