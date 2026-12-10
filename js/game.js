// game.js: the portfolio, as a game.
// A top-down roguelike in the spirit of Ember Watch: you carry a lantern through
// rooms, each room is a project, the enemies are bugs, the boons are the tech stack,
// and the boss is Scope Creep. Canvas 2D, no libraries.

(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext("2d");
  const lightCv = document.createElement("canvas");
  const lctx = lightCv.getContext("2d");
  const roomCv = document.createElement("canvas");
  const rctx = roomCv.getContext("2d");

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

  function loadImg(src) {
    const i = new Image();
    i.src = src;
    return i;
  }
  const IMG = { engine: loadImg("assets/engine.webp"), cheat: loadImg("assets/cheat.webp") };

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
    hub: { floor: "#2a2741", alt: "#2e2a47", top: "#4b4572", face: "#28233f", ambient: 0.4, accent: "#ffb547" },
    research: { floor: "#1e2736", alt: "#212b3b", top: "#3d5068", face: "#1c2535", ambient: 0.46, accent: "#7fd6ff" },
    engine: { floor: "#1a1f31", alt: "#1d2336", top: "#3b4670", face: "#1d223a", ambient: 0.5, accent: "#7fb0ff" },
    ember: { floor: "#2b2a3e", alt: "#2b2a3e", top: "#4a3f66", face: "#2a2340", ambient: 0.7, accent: "#ffb547" },
    tactics: { floor: "#2a2e48", alt: "#252840", top: "#4a5078", face: "#262a44", ambient: 0.44, accent: "#a493e6" },
    cheat: { floor: "#2a2a30", alt: "#26262c", top: "#4a4a55", face: "#25252c", ambient: 0.52, accent: "#ff4d5e" },
    vim: { floor: "#0c0d17", alt: "#0c0d17", top: "#2a2f55", face: "#141832", ambient: 0.22, accent: "#7be495" },
    boss: { floor: "#2a1b2e", alt: "#2e1e33", top: "#57385e", face: "#2a1a30", ambient: 0.5, accent: "#ff7a45" },
    credits: { floor: "#3a2b2a", alt: "#3f2f2d", top: "#5e4740", face: "#33231f", ambient: 0.28, accent: "#ffb547" },
    secret: { floor: "#33291f", alt: "#382d21", top: "#5c4a33", face: "#30251a", ambient: 0.5, accent: "#ffd27a" },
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
    cacheDirty = true;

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
    S.particles.push({ kind: "text", x, y, vx: rand(-0.3, 0.3), vy: -1.6, life: 0.8, max: 0.8, str, color, size });
  }

  function burst(x, y, color, n = 10, speed = 4) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(speed * 0.3, speed);
      S.particles.push({ kind: "spark", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.25, 0.55), max: 0.55, color, size: rand(0.05, 0.11) });
    }
  }

  function smoke(x, y, n = 5) {
    for (let i = 0; i < n; i++) {
      S.particles.push({ kind: "smoke", x: x + rand(-0.2, 0.2), y: y + rand(-0.2, 0.2), vx: rand(-0.4, 0.4), vy: rand(-0.9, -0.3), life: rand(0.5, 0.9), max: 0.9, color: "rgba(180,170,210,", size: rand(0.15, 0.3) });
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
      P.aim = Math.atan2(w.y - (P.y - 0.1), w.x - P.x);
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
          cacheDirty = true;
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
    }

    // ambient: braziers spit embers, the end room releases lanterns
    if (Math.random() < dt * 6) {
      S.room.props.forEach((pr) => {
        if (pr.t === "brazier" && Math.random() < 0.5) {
          S.particles.push({ kind: "spark", x: pr.x + pr.w / 2 + rand(-0.15, 0.15), y: pr.y - 0.5, vx: rand(-0.3, 0.3), vy: rand(-1.6, -0.8), life: rand(0.5, 1), max: 1, color: "#ffb547", size: rand(0.03, 0.06) });
        }
      });
    }
    if (S.room.id === "credits" && Math.random() < dt * 1.2) {
      S.particles.push({ kind: "lantern", x: rand(2, 15), y: RH - 1, vx: rand(-0.1, 0.1), vy: rand(-0.7, -0.45), life: 14, max: 14, size: rand(0.1, 0.16) });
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

  // ================================================================ camera
  let dpr = 1;
  let SC = 48; // css px per tile
  let VW = 0;
  let VH = 0;
  let camX = 0;
  let camY = 0;
  let cacheDirty = true;
  let cacheScale = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    VW = window.innerWidth;
    VH = window.innerHeight;
    canvas.width = Math.round(VW * dpr);
    canvas.height = Math.round(VH * dpr);
    lightCv.width = Math.max(1, Math.round(canvas.width / 2));
    lightCv.height = Math.max(1, Math.round(canvas.height / 2));
    const top = TOUCH ? 64 : 56;
    const bottom = TOUCH ? 150 : 24;
    let s = Math.min(VW / (RW + 0.4), (VH - top - bottom) / (RH + 0.2));
    if (VW < VH) s = Math.max(s, VW / 10);
    SC = clamp(s, 18, 92);
    cacheDirty = true;
  }

  function updateCamera() {
    const rw = RW * SC;
    const rh = RH * SC;
    const top = TOUCH ? 64 : 56;
    const bottom = TOUCH ? 150 : 24;
    if (rw <= VW) camX = -(VW - rw) / 2;
    else camX = clamp(P.x * SC - VW / 2, -16, rw - VW + 16);
    const availH = VH - top - bottom;
    if (rh <= availH) camY = -(top + (availH - rh) / 2);
    else camY = clamp(P.y * SC - (top + availH / 2), -top, rh - VH + bottom);
  }

  function toWorld(sx, sy) {
    return { x: (sx + camX) / SC, y: (sy + camY) / SC };
  }

  // =============================================================== drawing
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function box(c, x, y, w, h, z, top, face, edge) {
    // a 3/4 view block: footprint (x,y,w,h), height z
    c.fillStyle = face;
    c.fillRect(x, y + h - z, w, z);
    c.fillStyle = top;
    c.fillRect(x, y - z, w, h);
    if (edge) {
      c.fillStyle = edge;
      c.fillRect(x, y + h - z - 0.04, w, 0.04);
    }
  }

  // text in screen space, so small type stays crisp at any zoom
  function wtext(c, str, x, y, size, color, opts = {}) {
    const sx = x * SC - (c === ctx ? camX : 0);
    const sy = y * SC - (c === ctx ? camY : 0);
    c.save();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = `${opts.weight || 600} ${size * SC}px ${opts.mono ? MONO : FONT}`;
    c.textAlign = opts.align || "center";
    c.textBaseline = opts.base || "middle";
    c.globalAlpha = opts.alpha ?? 1;
    if (opts.stretch) c.fontStretch = opts.stretch;
    if (opts.bg) {
      const m = c.measureText(str);
      const pad = size * SC * 0.35;
      const w = m.width + pad * 2;
      const h = size * SC * 1.5;
      const bx = opts.align === "left" ? sx - pad : opts.align === "right" ? sx - w + pad : sx - w / 2;
      c.fillStyle = opts.bg;
      rrect(c, bx, sy - h / 2, w, h, h / 2);
      c.fill();
    }
    c.fillStyle = color;
    c.fillText(str, sx, sy);
    c.restore();
  }

  function paintFloor(c, room) {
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
    paintWalls(c, room, th);
  }

  function paintWalls(c, room, th) {
    // side walls and the bottom lip are seen from above; the north wall shows its face
    const doorGapOpen = (side) => room.doors[side];
    const segs = (side, len) => {
      const gaps = [];
      if (doorGapOpen(side)) gaps.push(GAP[side]);
      if (room.id === "hub" && side === "n" && save.crackBroken) gaps.push(SECRET_GAP);
      gaps.sort((a, b) => a[0] - b[0]);
      const out = [];
      let at = 0;
      gaps.forEach(([a, b]) => {
        if (a > at) out.push([at, a]);
        at = b;
      });
      if (at < len) out.push([at, len]);
      return out;
    };
    // floor shows through door gaps
    c.fillStyle = th.floor;
    if (doorGapOpen("n")) c.fillRect(GAP.n[0], 0, 2, 1);
    if (room.id === "hub" && save.crackBroken) c.fillRect(SECRET_GAP[0], 0, 2, 1);
    // north wall: top + face
    segs("n", RW).forEach(([a, b]) => {
      c.fillStyle = th.top;
      c.fillRect(a, 0, b - a, 0.38);
      c.fillStyle = th.face;
      c.fillRect(a, 0.38, b - a, 0.62);
      c.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0.5; y < 1; y += 0.22) {
        for (let x = a + ((y * 10) % 2 ? 0 : 0.3); x < b; x += 0.6) c.fillRect(x, y, 0.02, 0.2);
        c.fillRect(a, y - 0.02, b - a, 0.02);
      }
    });
    if (room.id === "hub" && !save.crackBroken) {
      c.strokeStyle = "rgba(0,0,0,0.5)";
      c.lineWidth = 0.035;
      c.beginPath();
      c.moveTo(3.4, 0.4);
      c.lineTo(3.7, 0.6);
      c.lineTo(3.55, 0.75);
      c.lineTo(3.95, 0.95);
      c.moveTo(3.7, 0.6);
      c.lineTo(4.2, 0.55);
      c.lineTo(4.45, 0.8);
      c.stroke();
    }
    // south wall: seen from above
    segs("s", RW).forEach(([a, b]) => {
      c.fillStyle = th.top;
      c.fillRect(a, RH - 1, b - a, 1);
      c.fillStyle = "rgba(0,0,0,0.25)";
      c.fillRect(a, RH - 1, b - a, 0.06);
    });
    // west and east walls
    segs("w", RH).forEach(([a, b]) => {
      c.fillStyle = th.top;
      c.fillRect(0, a, 1, b - a);
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(0.94, Math.max(a, 0.38), 0.06, b - Math.max(a, 0.38));
    });
    segs("e", RH).forEach(([a, b]) => {
      c.fillStyle = th.top;
      c.fillRect(RW - 1, a, 1, b - a);
      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(RW - 1, Math.max(a, 0.38), 0.06, b - Math.max(a, 0.38));
    });
    // a little shadow along the north wall's foot
    const g = c.createLinearGradient(0, 1, 0, 1.6);
    g.addColorStop(0, "rgba(10,8,25,0.45)");
    g.addColorStop(1, "rgba(10,8,25,0)");
    c.fillStyle = g;
    c.fillRect(1, 1, RW - 2, 0.6);
  }

  function buildCache() {
    const w = Math.round(RW * SC * dpr);
    const h = Math.round(RH * SC * dpr);
    roomCv.width = w;
    roomCv.height = h;
    rctx.setTransform(SC * dpr, 0, 0, SC * dpr, 0, 0);
    paintFloor(rctx, S.room);
    // painted words go in the cache, in screen space
    const R = S.room;
    if (R.id === "hub") {
      wtext(rctx, "John Yang", 8.5, 5.0, 1.55, "rgba(236,232,244,0.16)", { weight: 750, stretch: "condensed" });
      wtext(rctx, "I build game engines.", 8.5, 6.15, 0.55, "rgba(255,181,71,0.22)", { weight: 600 });
    } else if (R.id === "research") {
      [["Output 3.39×", 0], ["Wall time 3.27×", 1], ["Cost 2.84×", 2], ["Input 1.84×", 3], ["Tasks solved 1.00×", 4]].forEach(([t, i]) =>
        wtext(rctx, t, 5.0, 5.2 + i * 0.85, 0.3, "rgba(236,232,244,0.4)", { align: "right", weight: 500 })
      );
      wtext(rctx, "single agent", 7.4, 4.55, 0.24, "rgba(236,232,244,0.45)", { align: "left", weight: 500 });
    } else if (R.id === "vim") {
      for (let y = 1.4; y < RH - 1.6; y += 0.55) wtext(rctx, "~", 1.5, y, 0.4, "#3a4785", { mono: true, weight: 500 });
      rctx.fillStyle = "#2a2f55";
      rctx.fillRect(1, RH - 1.55, RW - 2, 0.42);
      wtext(rctx, '"portfolio.txt" [readonly]', 1.3, RH - 1.34, 0.26, "#aab1d6", { align: "left", mono: true, weight: 700 });
      wtext(rctx, "0,0-1 All", RW - 1.3, RH - 1.34, 0.26, "#aab1d6", { align: "right", mono: true, weight: 700 });
      wtext(rctx, "you opened vim.", 2.2, 1.95, 0.3, "rgba(236,232,244,0.55)", { align: "left", mono: true, weight: 500 });
      wtext(rctx, "everyone makes this mistake once.", 2.2, 2.5, 0.3, "rgba(236,232,244,0.55)", { align: "left", mono: true, weight: 500 });
    } else if (R.id === "boss") {
      [["TODO", 3, 5.5], ["+1", 6, 8.8], ["v2?", 11, 5.2], ["just one more thing", 8.5, 9.4], ["+1", 14, 4.4], ["TBD", 10.5, 2.2]].forEach(([t, x, y]) =>
        wtext(rctx, t, x, y, 0.36, "rgba(255,215,94,0.2)", { weight: 600 })
      );
    } else if (R.id === "credits") {
      wtext(rctx, "Thanks for playing", 8.5, 7.6, 0.95, "rgba(255,181,71,0.16)", { weight: 750, stretch: "condensed" });
    } else if (R.id === "secret") {
      wtext(rctx, "the cake is a lie", 8.5, 8.2, 0.32, "rgba(255,210,122,0.2)", { weight: 500, mono: true });
    } else if (R.id === "cheat") {
      ["10m", "20m", "30m"].forEach((t, i) => wtext(rctx, t, 1.6, 6.5 - i * 1.6, 0.24, "rgba(255,215,94,0.3)", { mono: true, weight: 500 }));
    }
    cacheDirty = false;
    cacheScale = SC;
  }

  // ---- props
  function drawProp(c, p, t) {
    const th = THEMES[S.room.theme];
    switch (p.t) {
      case "pillar":
        box(c, p.x, p.y, p.w, p.h, 1.3, th.top, th.face, "rgba(255,255,255,0.05)");
        break;
      case "brazier": {
        box(c, p.x, p.y, p.w, p.h, 0.45, "#3a3350", "#29233d");
        const fx = p.x + p.w / 2;
        const fy = p.y - 0.45 + 0.25;
        for (let i = 0; i < 3; i++) {
          const f = Math.sin(t * 9 + i * 2) * 0.05;
          c.fillStyle = ["#ff7a45", "#ffb547", "#fff1c2"][i];
          c.beginPath();
          c.ellipse(fx + f, fy - i * 0.06, 0.24 - i * 0.07, 0.3 - i * 0.08, 0, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      case "monitor": {
        const z = p.w / 1.86 + 0.45;
        c.fillStyle = "#14172a";
        c.fillRect(p.x + p.w / 2 - 0.15, p.y - 0.4, 0.3, 0.9);
        c.fillStyle = "#0b0d1a";
        rrect(c, p.x - 0.1, p.y - z, p.w + 0.2, z - 0.2, 0.08);
        c.fill();
        if (IMG.engine.complete && IMG.engine.naturalWidth) {
          c.drawImage(IMG.engine, p.x, p.y - z + 0.1, p.w, z - 0.4);
        }
        c.fillStyle = "rgba(127,176,255,0.06)";
        for (let y = p.y - z + 0.1; y < p.y - 0.3; y += 0.08) c.fillRect(p.x, y, p.w, 0.02);
        c.fillStyle = "#262b48";
        c.fillRect(p.x - 0.1, p.y - 0.2, p.w + 0.2, 0.2);
        break;
      }
      case "rack": {
        box(c, p.x, p.y, p.w, p.h, 1.9, "#2a3150", "#171b30", "rgba(255,255,255,0.05)");
        for (let i = 0; i < 6; i++) {
          for (let j = 0; j < 3; j++) {
            const on = Math.sin(t * (3 + i) + j * 7 + p.x) > 0.2;
            c.fillStyle = on ? (j === 2 ? "#ffb547" : "#7be495") : "#22304a";
            c.fillRect(p.x + 0.2 + j * 0.3, p.y + p.h - 1.75 + i * 0.27, 0.12, 0.06);
          }
        }
        break;
      }
      case "house": {
        const z = 1.4;
        box(c, p.x, p.y, p.w, p.h, z, "#d9c7a8", "#c2ad8c");
        // window and door on the front
        const lit = 1;
        c.fillStyle = lit ? "#ffcf6a" : "#2a2d50";
        c.fillRect(p.x + p.w - 1.25, p.y + p.h - z + 0.35, 0.55, 0.5);
        c.fillStyle = "rgba(0,0,0,0.25)";
        c.fillRect(p.x + p.w - 1.0, p.y + p.h - z + 0.35, 0.04, 0.5);
        c.fillStyle = "#6a4a3a";
        rrect(c, p.x + 0.55, p.y + p.h - 0.85, 0.5, 0.85, 0.12);
        c.fill();
        // roof
        c.fillStyle = "#4b6a86";
        c.beginPath();
        c.moveTo(p.x - 0.25, p.y - z + p.h * 0.5 + 0.1);
        c.lineTo(p.x + p.w / 2, p.y - z - 0.9);
        c.lineTo(p.x + p.w + 0.25, p.y - z + p.h * 0.5 + 0.1);
        c.lineTo(p.x + p.w + 0.25, p.y - z + p.h + 0.05);
        c.lineTo(p.x - 0.25, p.y - z + p.h + 0.05);
        c.closePath();
        c.fill();
        c.fillStyle = "#3a5570";
        c.fillRect(p.x - 0.25, p.y - z + p.h - 0.15, p.w + 0.5, 0.2);
        c.fillStyle = "#5b7d9c";
        c.beginPath();
        c.moveTo(p.x - 0.25, p.y - z + p.h * 0.5 + 0.1);
        c.lineTo(p.x + p.w / 2, p.y - z - 0.9);
        c.lineTo(p.x + p.w / 2, p.y - z + p.h - 0.15);
        c.lineTo(p.x - 0.25, p.y - z + p.h - 0.15);
        c.closePath();
        c.fill();
        // chimney
        box(c, p.x + p.w - 0.9, p.y - z - 0.2, 0.35, 0.3, 0.55, "#7a6a5c", "#5e5046");
        break;
      }
      case "tree": {
        const cx = p.x + p.w / 2;
        const by = p.y + p.h;
        c.fillStyle = "#5a3e30";
        c.fillRect(cx - 0.1, by - 0.9, 0.2, 0.9);
        const blobs = [[0, -1.55, 0.7, "#3d5a42"], [-0.3, -1.35, 0.45, "#466a4b"], [0.32, -1.3, 0.42, "#3a5440"], [-0.1, -1.8, 0.42, "#5c8460"]];
        blobs.forEach(([ox, oy, r, col]) => {
          c.fillStyle = col;
          c.beginPath();
          c.arc(cx + ox, by + oy, r, 0, Math.PI * 2);
          c.fill();
        });
        c.fillStyle = "rgba(60,40,110,0.35)";
        c.beginPath();
        c.arc(cx + 0.25, by - 1.35, 0.5, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "mushroom": {
        c.fillStyle = "#e8dcc4";
        c.fillRect(p.x - 0.05, p.y - 0.2, 0.1, 0.2);
        c.fillStyle = "#d6545e";
        c.beginPath();
        c.ellipse(p.x, p.y - 0.22, 0.2, 0.13, 0, Math.PI, 0);
        c.fill();
        c.fillStyle = "#fff";
        c.fillRect(p.x - 0.08, p.y - 0.3, 0.05, 0.04);
        c.fillRect(p.x + 0.05, p.y - 0.27, 0.04, 0.04);
        break;
      }
      case "bench": {
        box(c, p.x, p.y, p.w, p.h, 0.6, "#3f5470", "#25324a", "rgba(255,255,255,0.06)");
        const cols = ["#7be495", "#7fd6ff", "#ffb547"];
        for (let i = 0; i < 3; i++) {
          const fx = p.x + 0.6 + i * 1.05;
          c.fillStyle = "rgba(220,235,255,0.35)";
          c.fillRect(fx - 0.09, p.y - 0.95, 0.18, 0.4);
          c.fillStyle = cols[i];
          c.fillRect(fx - 0.07, p.y - 0.75 + Math.sin(t * 2 + i) * 0.03, 0.14, 0.18);
        }
        break;
      }
      case "block": {
        box(c, p.x, p.y, p.w, p.h, p.z || 0.5, "#4a5078", "#2d3150", "rgba(255,255,255,0.08)");
        c.strokeStyle = "rgba(164,147,230,0.3)";
        c.lineWidth = 0.02;
        for (let i = 0; i < p.w; i++) c.strokeRect(p.x + i + 0.05, p.y - (p.z || 0.5) + 0.05, 0.9, p.h - 0.1);
        break;
      }
      case "lane": {
        const z = 0.45;
        c.fillStyle = "#3a3a44";
        c.fillRect(p.x, p.y - z, p.w, p.h);
        for (let x = p.x; x < p.x + p.w; x += 0.5) {
          c.fillStyle = Math.round((x - p.x) * 2) % 2 ? "#ffd75e" : "#22222a";
          c.fillRect(x, p.y + p.h - z, 0.5, z);
        }
        break;
      }
      case "shelf": {
        box(c, p.x, p.y, p.w, p.h, 1.7, "#5e4740", "#3e2c26");
        const cols = ["#c9705e", "#7fb0ff", "#d9a441", "#7be495", "#a493e6", "#e8dcc4"];
        for (let row = 0; row < 3; row++) {
          for (let i = 0; i < 9; i++) {
            c.fillStyle = cols[(i * 3 + row) % cols.length];
            c.fillRect(p.x + 0.12 + i * 0.37, p.y + p.h - 1.6 + row * 0.5, 0.26, 0.4);
          }
        }
        break;
      }
      case "trophy": {
        box(c, p.x, p.y, p.w, p.h, 1.2, "#4a3a35", "#33251f");
        const list = window.achievementList ? window.achievementList() : [];
        list.forEach((a, i) => {
          const tx = p.x + 0.22 + (i % 6) * 0.47;
          const ty = p.y + p.h - 1.05 + Math.floor(i / 6) * 0.48;
          c.fillStyle = a.got ? "#ffcf6a" : "rgba(255,255,255,0.12)";
          c.beginPath();
          c.moveTo(tx, ty);
          c.lineTo(tx + 0.3, ty);
          c.lineTo(tx + 0.22, ty + 0.2);
          c.lineTo(tx + 0.08, ty + 0.2);
          c.closePath();
          c.fill();
          c.fillRect(tx + 0.12, ty + 0.2, 0.06, 0.12);
          c.fillRect(tx + 0.06, ty + 0.3, 0.18, 0.05);
        });
        break;
      }
      case "crate":
        box(c, p.x, p.y, p.w, p.h, 0.9, "#7a5f3e", "#5a4430", "rgba(255,255,255,0.06)");
        c.strokeStyle = "rgba(0,0,0,0.3)";
        c.lineWidth = 0.04;
        c.strokeRect(p.x + 0.1, p.y + p.h - 0.8, p.w - 0.2, 0.7);
        break;
      case "crt": {
        box(c, p.x, p.y, p.w, p.h, 1.3, "#3a3a44", "#2a2a33");
        c.fillStyle = "#0c1a12";
        rrect(c, p.x + 0.2, p.y + p.h - 1.15, p.w - 0.4, 0.85, 0.12);
        c.fill();
        const lines = ["john@shimakaze:~$", "help", "> the old site", "> lives on in ~"];
        lines.forEach((l, i) => {
          c.fillStyle = "rgba(123,228,149,0.8)";
          c.fillRect(p.x + 0.32, p.y + p.h - 1.05 + i * 0.18, Math.min(p.w - 0.7, l.length * 0.07), 0.07);
        });
        break;
      }
    }
  }

  function drawPlaque(c, p, t) {
    const near = Math.hypot(p.x - P.x, p.y + 0.3 - P.y) < 1.25;
    c.fillStyle = "#3a2f4f";
    c.fillRect(p.x - 0.08, p.y - 0.35, 0.16, 0.45);
    c.fillStyle = "#4e3f66";
    c.beginPath();
    c.moveTo(p.x - 0.42, p.y - 0.62);
    c.lineTo(p.x + 0.42, p.y - 0.62);
    c.lineTo(p.x + 0.36, p.y - 0.3);
    c.lineTo(p.x - 0.36, p.y - 0.3);
    c.closePath();
    c.fill();
    c.fillStyle = "#efe6d2";
    c.fillRect(p.x - 0.33, p.y - 0.6, 0.31, 0.24);
    c.fillRect(p.x + 0.02, p.y - 0.6, 0.31, 0.24);
    c.fillStyle = "rgba(60,50,90,0.5)";
    for (let i = 0; i < 3; i++) {
      c.fillRect(p.x - 0.29, p.y - 0.55 + i * 0.06, 0.22, 0.02);
      c.fillRect(p.x + 0.06, p.y - 0.55 + i * 0.06, 0.22, 0.02);
    }
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    c.strokeStyle = `rgba(255,181,71,${0.25 + pulse * 0.3 + (near ? 0.35 : 0)})`;
    c.lineWidth = near ? 0.06 : 0.04;
    c.beginPath();
    c.ellipse(p.x, p.y + 0.12, 0.5 + pulse * 0.08, 0.17 + pulse * 0.03, 0, 0, Math.PI * 2);
    c.stroke();
  }

  // ---- characters
  function shadowAt(c, x, y, r) {
    c.fillStyle = "rgba(8,6,20,0.38)";
    c.beginPath();
    c.ellipse(x, y + 0.02, r, r * 0.42, 0, 0, Math.PI * 2);
    c.fill();
  }

  function drawPlayer(c, t, ghost) {
    const x = ghost ? ghost.x : P.x;
    const y = ghost ? ghost.y : P.y;
    const face = ghost ? ghost.face : P.face;
    const bob = ghost ? 0 : Math.abs(Math.sin(P.walk * 2.6)) * 0.06;
    if (!ghost) shadowAt(c, x, y, 0.3);
    if (!ghost && P.inv > 0 && Math.floor(t * 20) % 2) return;
    c.save();
    if (ghost) c.globalAlpha = 0.25;
    const flash = !ghost && P.flash > 0;
    // coat
    c.fillStyle = flash ? "#fff" : "#2f6f73";
    rrect(c, x - 0.27, y - 0.62 - bob, 0.54, 0.6, 0.22);
    c.fill();
    c.fillStyle = flash ? "#fff" : "#245a5d";
    c.fillRect(x - 0.27, y - 0.2 - bob, 0.54, 0.16);
    // toggles
    c.fillStyle = "#e8dcc4";
    c.fillRect(x - 0.02 + face * 0.05, y - 0.5 - bob, 0.05, 0.08);
    c.fillRect(x - 0.02 + face * 0.05, y - 0.36 - bob, 0.05, 0.08);
    // head
    c.fillStyle = flash ? "#fff" : "#f0c8a0";
    c.beginPath();
    c.arc(x, y - 0.82 - bob, 0.22, 0, Math.PI * 2);
    c.fill();
    // eyes look where you aim
    c.fillStyle = "#2a1d2e";
    const ex = Math.cos(P.aim) * 0.06;
    const ey = Math.sin(P.aim) * 0.04;
    c.fillRect(x - 0.08 + ex, y - 0.82 - bob + ey, 0.04, 0.06);
    c.fillRect(x + 0.05 + ex, y - 0.82 - bob + ey, 0.04, 0.06);
    // knitted cap
    c.fillStyle = flash ? "#fff" : "#d9a441";
    c.beginPath();
    c.arc(x, y - 0.9 - bob, 0.23, Math.PI, 0);
    c.fill();
    c.fillStyle = "#b88531";
    c.fillRect(x - 0.23, y - 0.92 - bob, 0.46, 0.07);
    c.fillStyle = "#e9c46a";
    c.beginPath();
    c.arc(x, y - 1.15 - bob, 0.07, 0, Math.PI * 2);
    c.fill();
    c.restore();
    if (ghost) return;
    // the lantern, held toward the aim
    const lx = x + Math.cos(P.aim) * 0.38;
    const ly = y - 0.32 + Math.sin(P.aim) * 0.22;
    c.strokeStyle = "#3a2f4f";
    c.lineWidth = 0.03;
    c.beginPath();
    c.moveTo(lx, ly - 0.14);
    c.lineTo(lx, ly - 0.2);
    c.stroke();
    c.fillStyle = "#4e3f66";
    c.fillRect(lx - 0.09, ly - 0.14, 0.18, 0.03);
    c.fillRect(lx - 0.09, ly + 0.1, 0.18, 0.03);
    c.fillStyle = "#ffcf7a";
    c.fillRect(lx - 0.07, ly - 0.11, 0.14, 0.21);
    c.fillStyle = "#fff4d6";
    c.fillRect(lx - 0.03, ly - 0.05, 0.06, 0.1);
  }

  function drawEnemy(c, e, t) {
    const d = ENEMY[e.type];
    const flash = e.flash > 0 && e.type !== "boss";
    const col = flash ? "#ffffff" : d.color;
    const x = e.x;
    const y = e.y - (e.lift || 0);
    if (e.type !== "wisp" && e.type !== "nullptr") shadowAt(c, e.x, e.y, e.r * 0.9);
    c.save();
    c.globalAlpha = e.alpha;
    switch (e.type) {
      case "ladybug":
      case "bug": {
        const wind = e.st === "wind" ? Math.sin(t * 60) * 0.04 : 0;
        const a = Math.atan2(P.y - e.y, P.x - e.x);
        c.translate(x + wind, y - e.r * 0.6);
        c.rotate(a + Math.PI / 2);
        c.strokeStyle = "#1a1220";
        c.lineWidth = 0.04;
        for (let i = -1; i <= 1; i++) {
          const k = Math.sin(t * 18 + i) * 0.06;
          c.beginPath();
          c.moveTo(-e.r * 0.6, i * 0.14);
          c.lineTo(-e.r * 1.15, i * 0.2 + k);
          c.moveTo(e.r * 0.6, i * 0.14);
          c.lineTo(e.r * 1.15, i * 0.2 - k);
          c.stroke();
        }
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(0, 0.04, e.r * 0.85, e.r, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(0,0,0,0.35)";
        c.fillRect(-0.015, -e.r * 0.6, 0.03, e.r * 1.5);
        if (e.type === "ladybug") {
          c.fillStyle = "#1a1220";
          [[-0.12, 0.05], [0.12, 0.08], [-0.08, 0.2], [0.1, -0.1]].forEach(([px, py]) => {
            c.beginPath();
            c.arc(px, py, 0.045, 0, Math.PI * 2);
            c.fill();
          });
        }
        c.fillStyle = "#1a1220";
        c.beginPath();
        c.arc(0, -e.r * 0.85, e.r * 0.42, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = e.st === "wind" ? "#ffb547" : "#ff7f8c";
        c.fillRect(-0.09, -e.r - 0.02, 0.05, 0.05);
        c.fillRect(0.04, -e.r - 0.02, 0.05, 0.05);
        break;
      }
      case "leak":
      case "leaklet": {
        const w = Math.sin(t * 5 + e.dir) * 0.05;
        c.fillStyle = flash ? "#fff" : "rgba(164,147,230,0.85)";
        c.beginPath();
        c.ellipse(x, y - e.r * 0.55, e.r + w, e.r * 0.8 - w, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.35)";
        c.beginPath();
        c.ellipse(x - e.r * 0.35, y - e.r * 0.9, e.r * 0.22, e.r * 0.14, -0.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#1a1220";
        c.fillRect(x - e.r * 0.35, y - e.r * 0.6, 0.06, 0.08);
        c.fillRect(x + e.r * 0.2, y - e.r * 0.6, 0.06, 0.08);
        break;
      }
      case "race": {
        const a = Math.atan2(e.vy, e.vx);
        c.translate(x, y - 0.25);
        c.rotate(a);
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0.32, 0);
        c.lineTo(-0.22, -0.22);
        c.lineTo(-0.1, 0);
        c.lineTo(-0.22, 0.22);
        c.closePath();
        c.fill();
        c.fillStyle = "rgba(255,181,71,0.3)";
        c.fillRect(-0.55, -0.04, 0.3, 0.08);
        break;
      }
      case "nullptr": {
        c.fillStyle = flash ? "#fff" : "rgba(216,220,239,0.82)";
        c.beginPath();
        c.arc(x, y - 0.55, e.r, Math.PI, 0);
        c.lineTo(x + e.r, y - 0.15);
        for (let i = 0; i < 4; i++) {
          const sx = x + e.r - ((i + 0.5) * (2 * e.r)) / 4;
          c.lineTo(sx, y - 0.15 + (i % 2 ? 0 : 0.1) + Math.sin(t * 8 + i) * 0.03);
        }
        c.lineTo(x - e.r, y - 0.15);
        c.closePath();
        c.fill();
        c.restore();
        wtext(ctx, "0x0", x, y - 0.5, 0.17, `rgba(26,18,32,${e.alpha})`, { mono: true, weight: 700 });
        c.save();
        break;
      }
      case "agent":
      case "subagent":
      case "worker": {
        const s = e.r / 0.34;
        c.fillStyle = flash ? "#fff" : "#2a3a55";
        rrect(c, x - 0.3 * s, y - 0.72 * s, 0.6 * s, 0.55 * s, 0.12 * s);
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y - 0.46 * s, 0.13 * s, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#2a3a55";
        c.lineWidth = 0.04 * s;
        c.beginPath();
        c.moveTo(x, y - 0.72 * s);
        c.lineTo(x, y - 0.9 * s);
        c.stroke();
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y - 0.92 * s, 0.05 * s, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case "unit": {
        c.fillStyle = flash ? "#fff" : "#4b3f7a";
        c.beginPath();
        c.moveTo(x - 0.3, y - 0.05);
        c.lineTo(x + 0.3, y - 0.05);
        c.lineTo(x + 0.18, y - 0.55);
        c.lineTo(x - 0.18, y - 0.55);
        c.closePath();
        c.fill();
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y - 0.7, 0.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#e8dcc4";
        rrect(c, x + 0.12, y - 0.55, 0.22, 0.3, 0.06);
        c.fill();
        const charge = (e.hops % 3) / 3;
        c.fillStyle = "rgba(255,181,71,0.9)";
        c.fillRect(x - 0.25, y + 0.05, 0.5 * charge, 0.05);
        break;
      }
      case "wisp": {
        const w = Math.sin(t * 3 + e.dir) * 0.06;
        c.fillStyle = flash ? "#fff" : "rgba(184,180,216,0.55)";
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.arc(x + Math.cos(i * 1.7 + t) * 0.15, y - 0.6 + Math.sin(i * 2.3 + t) * 0.1 + w, 0.24, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = "#ffcf7a";
        c.fillRect(x - 0.1, y - 0.64 + w, 0.05, 0.05);
        c.fillRect(x + 0.06, y - 0.64 + w, 0.05, 0.05);
        break;
      }
      case "target": {
        c.fillStyle = "#3a3a44";
        c.fillRect(x - 0.03, y - 0.4, 0.06, 0.4);
        const rings = ["#ff4d5e", "#f4efe6", "#ff4d5e", "#f4efe6"];
        rings.forEach((rc, i) => {
          c.fillStyle = flash ? "#fff" : rc;
          c.beginPath();
          c.arc(x, y - 0.72, e.r - i * 0.08, 0, Math.PI * 2);
          c.fill();
        });
        break;
      }
      case "bot": {
        const a = Math.atan2(P.y - e.y, P.x - e.x);
        c.fillStyle = flash ? "#fff" : "#3a5a44";
        c.beginPath();
        c.arc(x, y - 0.45, 0.3, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "#1a1220";
        c.lineWidth = 0.08;
        c.beginPath();
        c.moveTo(x, y - 0.45);
        c.lineTo(x + Math.cos(a) * 0.5, y - 0.45 + Math.sin(a) * 0.5);
        c.stroke();
        c.fillStyle = col;
        c.fillRect(x - 0.12, y - 0.55, 0.24, 0.07);
        break;
      }
      case "esc": {
        c.fillStyle = "#1a1d36";
        rrect(c, x - 0.38, y - 0.62, 0.76, 0.62, 0.1);
        c.fill();
        c.fillStyle = flash ? "#fff" : "#d8dcef";
        rrect(c, x - 0.34, y - 0.7, 0.68, 0.55, 0.09);
        c.fill();
        c.restore();
        wtext(ctx, "Esc", x, y - 0.43, 0.22, "#1a1d36", { mono: true, weight: 700 });
        c.save();
        break;
      }
      case "todo": {
        const w = Math.sin(t * 10 + e.dir) * 0.08;
        c.translate(x, y - 0.4);
        c.rotate(w);
        c.fillStyle = flash ? "#fff" : "#ffd75e";
        c.fillRect(-0.28, -0.28, 0.56, 0.56);
        c.fillStyle = "rgba(0,0,0,0.12)";
        c.fillRect(-0.28, -0.28, 0.56, 0.08);
        c.restore();
        wtext(ctx, "TODO", x, y - 0.38, 0.14, "#5a4520", { mono: true, weight: 800 });
        c.save();
        break;
      }
      case "boss": {
        const r = e.r;
        const cy = y - r * 0.8;
        c.fillStyle = e.flash > 0 ? "#9a6bc6" : "#7a4aa6";
        c.beginPath();
        for (let i = 0; i <= 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          const rr = r * (1 + Math.sin(a * 5 + t * 3) * 0.05 + Math.sin(a * 3 - t * 2) * 0.04);
          const px = x + Math.cos(a) * rr;
          const py = cy + Math.sin(a) * rr * 0.86;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.12)";
        c.beginPath();
        c.ellipse(x - r * 0.35, cy - r * 0.45, r * 0.35, r * 0.18, -0.4, 0, Math.PI * 2);
        c.fill();
        // sticky notes stuck all over it
        for (let i = 0; i < 7; i++) {
          const a = i * 2.4 + 0.6;
          const px = x + Math.cos(a) * r * 0.7;
          const py = cy + Math.sin(a) * r * 0.55;
          c.save();
          c.translate(px, py);
          c.rotate(Math.sin(i * 3 + t) * 0.2);
          c.fillStyle = ["#ffd75e", "#ff9fb2", "#9fe2ff"][i % 3];
          c.fillRect(-0.16, -0.16, 0.32, 0.32);
          c.restore();
        }
        // eyes
        const la = Math.atan2(P.y - cy, P.x - x);
        [-0.32, 0.32].forEach((ox) => {
          c.fillStyle = "#fff";
          c.beginPath();
          c.arc(x + ox * r, cy - r * 0.15, r * 0.17, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "#1a1220";
          c.beginPath();
          c.arc(x + ox * r + Math.cos(la) * r * 0.06, cy - r * 0.15 + Math.sin(la) * r * 0.06, r * 0.08, 0, Math.PI * 2);
          c.fill();
        });
        c.fillStyle = "#2a1530";
        c.beginPath();
        c.ellipse(x, cy + r * 0.3, r * 0.3, r * (S.bossPhase2 ? 0.16 : 0.08), 0, 0, Math.PI * 2);
        c.fill();
        break;
      }
    }
    c.restore();
    if (P.showHp && e.type !== "boss" && e.hp < e.max) {
      c.fillStyle = "rgba(0,0,0,0.5)";
      c.fillRect(e.x - 0.3, e.y - e.r * 2 - 0.35, 0.6, 0.07);
      c.fillStyle = "#7be495";
      c.fillRect(e.x - 0.3, e.y - e.r * 2 - 0.35, 0.6 * Math.max(0, e.hp / e.max), 0.07);
    }
  }

  function drawPickup(c, k, t) {
    if (k.kind === "coffee") {
      shadowAt(c, k.x, k.y, 0.2);
      const b = Math.sin(t * 4) * 0.05;
      c.fillStyle = "#e8dcc4";
      rrect(c, k.x - 0.15, k.y - 0.42 + b, 0.3, 0.32, 0.05);
      c.fill();
      c.strokeStyle = "#e8dcc4";
      c.lineWidth = 0.05;
      c.beginPath();
      c.arc(k.x + 0.18, k.y - 0.27 + b, 0.08, -1.2, 1.2);
      c.stroke();
      c.fillStyle = "#6a4a3a";
      c.fillRect(k.x - 0.12, k.y - 0.4 + b, 0.24, 0.05);
    } else {
      const b = Math.sin(t * 3) * 0.08;
      shadowAt(c, k.x, k.y, 0.4);
      c.fillStyle = "#4e3f66";
      c.fillRect(k.x - 0.35, k.y - 0.3, 0.7, 0.3);
      c.fillStyle = "#ffb547";
      c.save();
      c.translate(k.x, k.y - 0.75 + b);
      c.rotate(t * 1.5);
      c.fillRect(-0.18, -0.18, 0.36, 0.36);
      c.restore();
      c.fillStyle = "#fff4d6";
      c.beginPath();
      c.arc(k.x, k.y - 0.75 + b, 0.1, 0, Math.PI * 2);
      c.fill();
    }
  }

  // ---- lighting: darkness everywhere, then light cut out of it
  function lightPass(t) {
    const th = THEMES[S.room.theme];
    const L = lctx;
    const k = 0.5 * dpr;
    L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalCompositeOperation = "source-over";
    L.clearRect(0, 0, lightCv.width, lightCv.height);
    L.fillStyle = `rgba(8,7,24,${th.ambient})`;
    L.fillRect(0, 0, lightCv.width, lightCv.height);
    L.globalCompositeOperation = "destination-out";
    const lights = [];
    const flick = 0.96 + Math.sin(t * 13) * 0.02 + Math.sin(t * 7.3) * 0.02;
    lights.push([P.x, P.y - 0.4, (S.room.dark ? 4.2 : 5.2) * flick, 1]);
    S.bullets.slice(0, 40).forEach((b) => lights.push([b.x, b.y, 1.1, 0.8]));
    S.room.props.forEach((p) => {
      if (p.t === "brazier") lights.push([p.x + p.w / 2, p.y - 0.3, 3.4 * flick, 1]);
      if (p.t === "monitor") lights.push([p.x + p.w / 2, p.y - 1, 4.2, 0.85]);
      if (p.t === "house") lights.push([p.x + p.w - 1, p.y + p.h + 0.2, 2.6 * flick, 1]);
      if (p.t === "bench") lights.push([p.x + p.w / 2, p.y - 0.5, 1.8, 0.6]);
      if (p.t === "crt") lights.push([p.x + p.w / 2, p.y + 0.3, 2, 0.8]);
    });
    (S.room.plaques || []).forEach((p) => lights.push([p.x, p.y - 0.2, 1.9, 0.75]));
    S.pickups.forEach((p) => lights.push([p.x, p.y - 0.5, p.kind === "boon" ? 2.4 : 1, 0.9]));
    S.enemies.forEach((e) => lights.push([e.x, e.y - 0.4, e.type === "boss" ? 3 : 0.9, 0.5]));
    S.ebullets.slice(0, 40).forEach((b) => lights.push([b.x, b.y, 0.7, 0.6]));
    S.particles.forEach((p) => {
      if (p.kind === "lantern") lights.push([p.x, p.y, 1.2, 0.8]);
    });
    if (S.room.id === "vim" || S.room.id === "credits") lights.push([8.5, 5.5, 9, 0.5]);
    for (const [x, y, r, a] of lights) {
      const sx = (x * SC - camX) * k;
      const sy = (y * SC - camY) * k;
      const rr = r * SC * k;
      const g = L.createRadialGradient(sx, sy, 0, sx, sy, rr);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      L.fillStyle = g;
      L.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    }
    // wisps drink the light around them
    L.globalCompositeOperation = "source-over";
    S.enemies.forEach((e) => {
      if (!ENEMY[e.type].dark) return;
      const sx = (e.x * SC - camX) * k;
      const sy = (e.y * SC - camY) * k;
      const rr = 1.8 * SC * k;
      const g = L.createRadialGradient(sx, sy, 0, sx, sy, rr);
      g.addColorStop(0, "rgba(8,7,24,0.55)");
      g.addColorStop(1, "rgba(8,7,24,0)");
      L.fillStyle = g;
      L.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    });
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lightCv, 0, 0, canvas.width, canvas.height);
    // warm additive glow around the lantern and embers
    ctx.globalCompositeOperation = "lighter";
    const warm = (x, y, r, a, col) => {
      const sx = (x * SC - camX) * dpr;
      const sy = (y * SC - camY) * dpr;
      const rr = r * SC * dpr;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
      g.addColorStop(0, col.replace("A", a));
      g.addColorStop(1, col.replace("A", 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    };
    warm(P.x + Math.cos(P.aim) * 0.38, P.y - 0.32, 2.2, 0.22 * flick, "rgba(255,170,80,A)");
    S.bullets.slice(0, 30).forEach((b) => warm(b.x, b.y, 0.5, 0.35, b.drone ? "rgba(120,200,255,A)" : "rgba(255,160,70,A)"));
    S.room.props.forEach((p) => {
      if (p.t === "brazier") warm(p.x + p.w / 2, p.y - 0.4, 1.6, 0.2 * flick, "rgba(255,140,60,A)");
      if (p.t === "monitor") warm(p.x + p.w / 2, p.y - 1.2, 3, 0.08, "rgba(120,170,255,A)");
      if (p.t === "house") warm(p.x + p.w - 1, p.y + 0.3, 1.6, 0.25 * flick, "rgba(255,190,90,A)");
    });
    ctx.restore();
  }

  function drawEsp(c) {
    // the AC_CHEAT overlay: boxes, names, distances, snaplines
    S.enemies.forEach((e) => {
      if (e.dead) return;
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      const h = e.r * 2.6;
      const w = e.r * 1.8;
      const x0 = e.x - w / 2;
      const y0 = e.y - h + 0.1;
      c.strokeStyle = "rgba(255,77,94,0.9)";
      c.lineWidth = 0.03;
      c.strokeRect(x0, y0, w, h);
      c.strokeStyle = "rgba(127,214,255,0.45)";
      c.beginPath();
      c.moveTo(P.x, P.y);
      c.lineTo(e.x, e.y);
      c.stroke();
      c.fillStyle = "rgba(0,0,0,0.5)";
      c.fillRect(x0 - 0.12, y0, 0.06, h);
      c.fillStyle = "#3dff7a";
      const f = Math.max(0, e.hp / e.max);
      c.fillRect(x0 - 0.12, y0 + h * (1 - f), 0.06, h * f);
      const label = e.type === "target" ? `[${(d * 3).toFixed(1)}m]` : `${ENEMY[e.type].name} [${(d * 3).toFixed(1)}m]`;
      wtext(ctx, label, e.x, y0 - 0.2, 0.22, "#fff", { mono: true, weight: 500 });
    });
  }

  function drawDoorBits(t) {
    const room = S.room;
    const th = THEMES[room.theme];
    ["n", "s", "e", "w"].forEach((side) => {
      const to = room.doors[side];
      if (!to) return;
      const locked = doorLocked(room, side);
      const [a, b] = GAP[side];
      ctx.save();
      // bars across a locked doorway
      if (locked) {
        ctx.strokeStyle = room.vim && S.vimLocked ? "#7be495" : "rgba(164,147,230,0.95)";
        ctx.lineWidth = 0.08;
        for (let i = 0; i < 5; i++) {
          const f = a + 0.2 + i * ((b - a - 0.4) / 4);
          ctx.beginPath();
          if (side === "n") {
            ctx.moveTo(f, 0);
            ctx.lineTo(f, 1);
          } else if (side === "s") {
            ctx.moveTo(f, RH - 1);
            ctx.lineTo(f, RH);
          } else if (side === "w") {
            ctx.moveTo(0, f);
            ctx.lineTo(1, f);
          } else {
            ctx.moveTo(RW - 1, f);
            ctx.lineTo(RW, f);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  }

  function drawDoorLabels() {
    const room = S.room;
    ["n", "s", "e", "w"].forEach((side) => {
      const to = room.doors[side];
      if (!to) return;
      const r = ROOMS[to];
      let label = r.name;
      if (to === "boss" && countCleared() < BOSS_NEEDS) label = `Scope Creep: clear ${BOSS_NEEDS} rooms (${countCleared()} of ${BOSS_NEEDS})`;
      if (save.cleared.includes(to)) label += " ✓";
      const pos = { n: [8.5, 1.45], s: [8.5, RH - 1.4], w: [1.25, 4.15], e: [RW - 1.25, 4.15] }[side];
      const align = side === "w" ? "left" : side === "e" ? "right" : "center";
      wtext(ctx, label, pos[0], pos[1], 0.3, "#ece8f4", { weight: 600, align, bg: "rgba(12,13,31,0.62)", alpha: 0.95 });
    });
  }

  function drawTutorial() {
    if (S.room.id !== "hub") return;
    const lines = TOUCH
      ? ["Drag on the left to move.", "Your embers aim themselves. Dash with the button.", "Walk to a book and tap Read."]
      : ["WASD to move, mouse to aim, hold click to fire.", "Space to dash. E to read. Esc to pause. ~ for the console.", "Every door is a project. Clear the bugs to open the next."];
    lines.forEach((l, i) => wtext(ctx, l, 8.5, 7.75 + i * 0.5, 0.29, `rgba(236,232,244,${i === 2 ? 0.62 : 0.82})`, { weight: 500 }));
  }

  let fpsAcc = 0;
  let fpsN = 0;
  let fpsShown = 0;

  function render(t) {
    if (cacheDirty || cacheScale !== SC) buildCache();
    updateCamera();
    let sx = 0;
    let sy = 0;
    if (S.shake > 0) {
      sx = rand(-1, 1) * S.shake * 10;
      sy = rand(-1, 1) * S.shake * 10;
    }
    camX += sx;
    camY += sy;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#08071a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(SC * dpr, 0, 0, SC * dpr, -camX * dpr, -camY * dpr);
    ctx.drawImage(roomCv, 0, 0, RW, RH);

    // floor-level things
    S.puddles.forEach((p) => {
      ctx.fillStyle = `rgba(164,147,230,${0.28 * Math.min(1, p.life / 1.2)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    S.spawns.forEach((s) => {
      const k = 1 - s.t / s.max;
      ctx.strokeStyle = `rgba(255,77,94,${0.3 + k * 0.6})`;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 0.2 + k * 0.4, (0.2 + k * 0.4) * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    drawDoorBits(t);

    // everything with a foot gets sorted by it
    const list = [];
    S.room.props.forEach((p) => list.push([p.y + p.h, () => drawProp(ctx, p, t)]));
    (S.room.plaques || []).forEach((p) => list.push([p.y, () => drawPlaque(ctx, p, t)]));
    S.pickups.forEach((k) => list.push([k.y, () => drawPickup(ctx, k, t)]));
    S.enemies.forEach((e) => list.push([e.y, () => drawEnemy(ctx, e, t)]));
    S.particles.forEach((p) => {
      if (p.kind === "ghost") list.push([p.y - 0.01, () => drawPlayer(ctx, t, p)]);
    });
    if (S.phase !== "dead" || Math.floor(t * 8) % 2) list.push([P.y, () => drawPlayer(ctx, t)]);
    S.drones.forEach((d) =>
      list.push([d.y + 0.6, () => {
        ctx.fillStyle = "#d97757";
        ctx.beginPath();
        ctx.arc(d.x, d.y - 0.6, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(d.x - 0.03, d.y - 0.63, 0.06, 0.06);
      }])
    );
    list.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());

    // shots and sparks glow above everything
    S.bullets.forEach((b) => {
      ctx.fillStyle = b.drone ? "#9fe2ff" : "#ffcf7a";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff6e0";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    });
    S.ebullets.forEach((b) => {
      ctx.fillStyle = b.label ? "#ffd75e" : "#c58cff";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });
    S.particles.forEach((p) => {
      const k = p.life / p.max;
      if (p.kind === "spark") {
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.kind === "smoke") {
        ctx.globalAlpha = k * 0.5;
        ctx.fillStyle = p.color + "1)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.5 - k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ring") {
        ctx.globalAlpha = k;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 0.06;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "lantern") {
        ctx.globalAlpha = Math.min(1, k * 4);
        ctx.fillStyle = "#ffcf7a";
        ctx.fillRect(p.x - p.size / 2, p.y - p.size * 0.7, p.size, p.size * 1.4);
      }
      ctx.globalAlpha = 1;
    });

    lightPass(t);

    // unlit overlays: labels, numbers, ESP
    ctx.setTransform(SC * dpr, 0, 0, SC * dpr, -camX * dpr, -camY * dpr);
    if (S.room.esp || S.noclip) drawEsp(ctx);
    ctx.setTransform(SC * dpr, 0, 0, SC * dpr, -camX * dpr, -camY * dpr);
    S.ebullets.forEach((b) => {
      if (b.label) wtext(ctx, b.label, b.x, b.y, 0.2, "#5a4520", { weight: 800 });
    });
    S.particles.forEach((p) => {
      if (p.kind === "text") wtext(ctx, p.str, p.x, p.y, p.size, p.color, { weight: 750, alpha: Math.min(1, (p.life / p.max) * 2) });
    });
    drawDoorLabels();
    drawTutorial();
    if (S.room.vim && S.vimLocked) wtext(ctx, `:${S.vimBuf.replace(/^:/, "")}`, 1.3, RH - 1.85, 0.3, "#7be495", { mono: true, align: "left", weight: 700 });
    if (S.room.id === "hub" && !save.crackBroken && S.crack < 6) wtext(ctx, "it's cracking", 4, 1.55, 0.22, "rgba(236,232,244,0.6)", { weight: 500 });

    if (S.fade > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(8,7,26,${S.fade})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    camX -= sx;
    camY -= sy;
  }

  // ================================================================== loop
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
})();
