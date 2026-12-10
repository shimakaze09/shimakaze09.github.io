// console.js: the drop-down console. Press ~ (or the Console button) anywhere.
// A small shell with a virtual filesystem, the digital twin, Quake-style cheats for the
// game, r_ commands for the title screen's renderer, and the easter eggs that have been
// here since the site's first commit.

(() => {
  const consoleEl = document.getElementById("console");
  const consoleBody = document.getElementById("consoleBody");
  const shellOutput = document.getElementById("shellOutput");
  const shellInput = document.getElementById("shellInput");
  const shellPs1 = document.getElementById("shellPs1");
  const toggles = Array.from(document.querySelectorAll("[data-console-toggle]"));
  const achCount = document.getElementById("achCount");
  const BASH_PS1_INNER = shellPs1.innerHTML;
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const shellHistory = [];
  let historyIndex = -1;
  let shellBusy = false;
  let noclipOn = false;
  let twinMode = false;
  let isOpen = false;
  let booted = false;
  let returnFocus = null;

  // ------------------------------------------------------------ open / close
  function setOpen(open) {
    if (open === isOpen) {
      return;
    }
    isOpen = open;
    document.body.classList.toggle("console-open", open);
    consoleEl.setAttribute("aria-hidden", String(!open));
    if (open) {
      consoleEl.removeAttribute("inert");
    } else {
      consoleEl.setAttribute("inert", "");
    }
    document.querySelectorAll(".console-btn").forEach((b) => b.setAttribute("aria-expanded", String(open)));
    if (open) {
      returnFocus = document.activeElement;
      window.achieve?.("console");
      if (!booted) {
        booted = true;
        boot();
      }
      setTimeout(() => shellInput.focus({ preventScroll: true }), 60);
      keepPromptVisible();
    } else {
      shellInput.blur();
      if (returnFocus && returnFocus.focus && document.contains(returnFocus) && !returnFocus.closest(".console")) {
        returnFocus.focus({ preventScroll: true });
      }
    }
  }
  window.openConsole = () => setOpen(true);
  window.closeConsole = () => setOpen(false);

  toggles.forEach((b) =>
    b.addEventListener("click", (e) => {
      e.preventDefault();
      setOpen(!isOpen);
    })
  );
  achCount?.addEventListener("click", () => {
    setOpen(true);
    setTimeout(() => {
      if (!shellBusy && !twinMode) {
        runCommand("achievements");
      }
    }, 120);
  });

  // --------------------------------------------------------------- boot log
  const BOOT = [
    '<span class="dim">SHIMAKAZE BIOS v3.0, memory test 640K OK</span> <span class="dim">(should be enough for anyone)</span>',
    '<span class="ok">[  OK  ]</span> gpu0: one triangle, raymarched. no meshes were harmed',
    '<span class="ok">[  OK  ]</span> vfs: mounted /home/john (rw, your edits live in localStorage)',
    '<span class="ok">[  OK  ]</span> started twin_instance daemon (pid 1337)',
    '<span class="ok">[  OK  ]</span> reached target portfolio.target',
  ];

  const BANNER =
    "     _  ___  _   _ _   _\n" +
    "    | |/ _ \\| | | | \\ | |\n" +
    " _  | | | | | |_| |  \\| |\n" +
    "| |_| | |_| |  _  | |\\  |\n" +
    " \\___/ \\___/|_| |_|_| \\_|";

  function motd(delay = 0) {
    const el = document.createElement("div");
    el.className = "shell-result boot-line";
    el.style.animationDelay = `${delay}ms`;
    const last = new Date(Date.now() - 1000 * 60 * 47).toString().slice(0, 24);
    el.innerHTML =
      `<pre class="motd-banner" aria-label="John">${escapeHtml(BANNER)}</pre>` +
      `<span class="dim">Last login: ${escapeHtml(last)} from 127.0.0.1</span>\n` +
      'type <span class="hl">help</span> for commands, <span class="hl">twin</span> to talk to my digital twin, ' +
      'or <span class="hl">~</span> to close.';
    shellOutput.appendChild(el);
    keepPromptVisible();
  }

  // the boot log never blocks typing: the lines are all there at once and only
  // fade in one after another
  function boot() {
    BOOT.forEach((l, i) => {
      const d = document.createElement("div");
      d.className = "boot-line";
      d.style.animationDelay = `${i * 90}ms`;
      d.innerHTML = l;
      shellOutput.appendChild(d);
    });
    motd(BOOT.length * 90 + 60);
  }

  // ---------------------------------------------------- virtual filesystem
  const VFS = {
    "about.txt": {
      type: "file",
      content:
        "John Yang, shimakaze09 online.\n" +
        "Engine and systems programmer. Studying computer science at AUT, New Zealand.\n" +
        "Writing a C++23 game engine with its own editor, and making Ember Watch,\n" +
        "a roguelike set inside bedtime stories.\n" +
        "Motto: question the abstraction, then rebuild it.",
    },
    contact: {
      type: "file",
      content:
        "email:    yangtianzhuo970425@gmail.com\n" +
        "github:   github.com/shimakaze09\n" +
        "linkedin: linkedin.com/in/john-yang-70a5722a6",
    },
    ".secrets": {
      type: "file",
      content:
        "U2FsdGVkX1+qm3kzT9x0aGUgY2FrZSBpcyBhIGxpZQ==\n" +
        "(encrypted. the key is not on this page. some things you have to ask for.)",
    },
    projects: { type: "dir" },
    "projects/engine": { type: "dir" },
    "projects/engine/README.md": {
      type: "file",
      content:
        "# Engine\n" +
        "C++23 game engine with an editor and a standalone player.\n" +
        "bgfx (Vulkan proven), SDL3, Dear ImGui, Lua 5.4, miniaudio.\n" +
        "No exceptions, no RTTI, dependencies point down, the simulation owns time.\n" +
        "AI agents can drive it over MCP.\n" +
        "run `open engine` to read more, or find its room east of Spawn.",
    },
    "projects/ember-watch": { type: "dir" },
    "projects/ember-watch/README.md": {
      type: "file",
      content:
        "# Ember Watch\n" +
        "An action roguelike set inside bedtime stories. Unity 6, made solo as Kiln & Key.\n" +
        "Not released yet. No, you can't have a build. (Ask nicely by email.)\n" +
        "its room is south of Spawn, and it's dark in there.",
    },
    "projects/tactics-rpg": { type: "dir" },
    "projects/tactics-rpg/README.md": {
      type: "file",
      content: "# TacticsRPG\nUnity 6 tactics framework. 23 jobs, 135 abilities, all data, all checked in CI.",
    },
    "projects/agent-study": { type: "dir" },
    "projects/agent-study/RESULT.md": {
      type: "file",
      content:
        "# Do AI agent teams pay for themselves?\n" +
        "single agent: 6/6 tasks. team: 6/6 tasks, ~2.84x the cost, ~3.27x the wall time.\n" +
        "biggest overhead: every extra session re-sends its own starting context.",
    },
    "projects/ac_cheat": { type: "dir" },
    "projects/ac_cheat/README.md": {
      type: "file",
      content:
        "# AC_CHEAT\n" +
        "An educational cheat for AssaultCube: aimbot, ESP, snaplines, god mode.\n" +
        "Built to learn memory layout and reverse engineering.\n" +
        "(try `noclip` for a live demo on this very page)",
    },
  };

  let userFS = {};
  try {
    userFS = JSON.parse(localStorage.getItem("vfs") || "{}") || {};
  } catch (e) {
    userFS = {};
  }

  function saveUserFS() {
    try {
      localStorage.setItem("vfs", JSON.stringify(userFS));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizePath(p) {
    return (p || "")
      .replace(/^~\//, "")
      .replace(/^\/home\/john\//, "")
      .replace(/^\.\//, "")
      .replace(/\/+$/, "")
      .replace(/^~$/, "")
      .replace(/^\/$/, "/");
  }

  function vfsNode(path) {
    if (Object.prototype.hasOwnProperty.call(userFS, path)) {
      return { type: "file", content: userFS[path], user: true };
    }
    return VFS[path] || null;
  }

  function vfsIsDir(path) {
    if (VFS[path]?.type === "dir") {
      return true;
    }
    const prefix = path + "/";
    return Object.keys(userFS).some((k) => k.startsWith(prefix));
  }

  function vfsChildren(dir) {
    const prefix = dir ? dir + "/" : "";
    const dirs = new Set();
    const files = new Set();
    Object.keys(VFS)
      .concat(Object.keys(userFS))
      .forEach((key) => {
        if (!key.startsWith(prefix) || key === dir) {
          return;
        }
        const rest = key.slice(prefix.length);
        if (rest.includes("/")) {
          dirs.add(rest.slice(0, rest.indexOf("/")) + "/");
        } else if (VFS[key]?.type === "dir") {
          dirs.add(rest + "/");
        } else {
          files.add(rest);
        }
      });
    return [...dirs, ...files];
  }

  // --------------------------------------------------------- output helpers
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  const PS1_HTML =
    '<span class="ps1"><span class="ps1-user">john@shimakaze</span>' +
    '<span class="ps1-path">:~</span><span class="ps1-sym">$</span></span>';

  function echoCommand(raw) {
    const entry = document.createElement("div");
    entry.className = "shell-entry";
    const echo = document.createElement("div");
    echo.className = "shell-echo";
    echo.innerHTML = PS1_HTML + escapeHtml(raw);
    entry.appendChild(echo);
    shellOutput.appendChild(entry);
    return entry;
  }

  function printTo(entry, html) {
    const res = document.createElement("div");
    res.className = "shell-result";
    res.innerHTML = html;
    entry.appendChild(res);
    keepPromptVisible();
    return res;
  }

  function keepPromptVisible() {
    requestAnimationFrame(() => {
      consoleBody.scrollTop = consoleBody.scrollHeight;
    });
  }

  function linkify(html) {
    return html
      .replace(/(yangtianzhuo970425@gmail\.com)/, '<a href="mailto:$1">$1</a>')
      .replace(/(github\.com\/shimakaze09)/, '<a href="https://github.com/shimakaze09" target="_blank" rel="noopener">$1</a>')
      .replace(
        /(linkedin\.com\/in\/john-yang-70a5722a6)/,
        '<a href="https://www.linkedin.com/in/john-yang-70a5722a6" target="_blank" rel="noopener">$1</a>'
      );
  }

  // --------------------------------------------------------------- commands
  const HELP_TEXT =
    '<span class="hl">the basics</span>\n' +
    "  help              this text\n" +
    "  play              start (or continue) the game\n" +
    "  open &lt;entry&gt;      read a codex entry: engine, ember, tactics, research, ...\n" +
    "  whoami, neofetch  who's here\n" +
    "  ls, cat, nano     poke at the files (edits stay in your browser)\n" +
    "  contact           how to reach me\n" +
    "  twin              talk to my digital twin (a live AI)\n" +
    "  achievements      what you've found so far\n" +
    '<span class="hl">cheats (while playing)</span>\n' +
    "  god               no damage\n" +
    "  noclip            walk through walls, with ESP\n" +
    "  give &lt;boon&gt;       e.g. give vulkan, give all\n" +
    "  goto &lt;room&gt;       e.g. goto boss\n" +
    "  spawn &lt;enemy&gt; [n] e.g. spawn leak 3\n" +
    "  kill, heal, boons, rooms, cl_showfps, autoaim\n" +
    '<span class="hl">the title screen</span>\n' +
    "  r_view &lt;mode&gt;     lit, normals, depth, steps\n" +
    "  r_scale &lt;n|auto&gt;  render resolution\n" +
    "  lantern [n]       release some lanterns\n" +
    '<span class="hl">the rest</span>\n' +
    "  theme &lt;name&gt;      lamp, ember, moss, ice\n" +
    "  uptime, date, echo, history, clear, exit\n" +
    '<span class="dim">...and a few undocumented ones. explore.</span>';

  const COMMAND_NAMES = [
    "help", "play", "open", "whoami", "neofetch", "ls", "cat", "cd", "pwd", "contact", "twin",
    "achievements", "god", "noclip", "give", "goto", "spawn", "kill", "heal", "boons", "rooms",
    "cl_showfps", "autoaim", "r_view", "r_scale", "lantern", "lights", "theme", "uptime", "date",
    "echo", "history", "clear", "exit", "sudo", "rm", "touch", "nano", "vim", "vi", "emacs",
    "man", "ping", "top", "ps", "sl", "coffee", "make", "hack", "github", "email", "linkedin",
    "curl", "wget", "projects", "codex",
  ];

  const SECTIONS = {
    about: "codex-about",
    engine: "codex-engine",
    ember: "codex-ember",
    "ember-watch": "codex-ember",
    tactics: "codex-tactics",
    tacticsrpg: "codex-tactics",
    research: "codex-research",
    agents: "codex-research",
    microvi: "codex-microvi",
    vim: "codex-microvi",
    cheat: "codex-cheat",
    ac_cheat: "codex-cheat",
    more: "codex-more",
    work: "codex-more",
    rules: "codex-rules",
    contact: "codex-contact",
  };

  const playing = () => !!window.game?.playing;
  const NOT_PLAYING = '<span class="dim">that cheat needs a game to cheat at. type <span class="hl">play</span> first.</span>';

  function cmdLs(args) {
    const showHidden = args.some((a) => a.startsWith("-") && a.includes("a"));
    const target = normalizePath(args.find((a) => !a.startsWith("-")) || "");
    if (target && !vfsIsDir(target)) {
      if (vfsNode(target)) {
        return escapeHtml(target);
      }
      return `<span class="err">ls: cannot access '${escapeHtml(target)}': no such file or directory</span>`;
    }
    let names = vfsChildren(target);
    if (!showHidden) {
      names = names.filter((n) => !n.startsWith("."));
    }
    return names.map((n) => (n.endsWith("/") ? `<span class="hl">${escapeHtml(n)}</span>` : escapeHtml(n))).join("  ");
  }

  function cmdCat(args) {
    if (!args.length) {
      return '<span class="dim">usage: cat &lt;file&gt;, try: cat about.txt</span>';
    }
    const raw = args[0];
    if (raw === "/dev/urandom") {
      return { special: "urandom" };
    }
    const p = normalizePath(raw);
    const node = vfsNode(p);
    if (!node) {
      return `<span class="err">cat: ${escapeHtml(raw)}: no such file or directory</span>`;
    }
    if (node.type === "dir" || vfsIsDir(p)) {
      return `<span class="err">cat: ${escapeHtml(raw)}: is a directory</span>`;
    }
    return linkify(escapeHtml(node.content));
  }

  function fakeProcessList() {
    return (
      '<span class="dim">  PID USER   %CPU %MEM COMMAND</span>\n' +
      "    1 john    0.1  0.4 /sbin/init\n" +
      "  424 john   12.3  8.1 engine_editor_app --project island.project\n" +
      "  512 john    9.7  6.2 Unity -projectPath ember-watch\n" +
      ' 1337 john    3.2  2.4 <span class="hl">twin_instance</span>\n' +
      "31337 john    0.0  0.0 [definitely_not_a_cheat]"
    );
  }

  function scrollToSection(id) {
    if (!document.getElementById(id)) {
      return false;
    }
    setOpen(false);
    setTimeout(() => window.openCodex?.(id), 120);
    return true;
  }

  function achievementsText() {
    const list = window.achievementList ? window.achievementList() : [];
    const got = list.filter((a) => a.got).length;
    const lines = list.map((a) =>
      a.got
        ? `  <span class="ok">[x]</span> ${escapeHtml(a.title.padEnd(14))} <span class="dim">${escapeHtml(a.how)}</span>`
        : '  <span class="dim">[ ] ??????????????</span>'
    );
    return (
      `<span class="hl">achievements: ${got} of ${list.length}</span>\n` +
      lines.join("\n") +
      (got < list.length
        ? '\n<span class="dim">hints: the landscape is clickable. the cottage has a light switch. vim is a trap.</span>'
        : '\n<span class="ok">all of them. you should email me.</span>')
    );
  }

  function runCommand(raw) {
    const entry = echoCommand(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      return;
    }

    shellHistory.push(trimmed);
    historyIndex = shellHistory.length;

    if (trimmed.replace(/\s/g, "").startsWith(":(){")) {
      printTo(entry, '<span class="err">fork bomb detected.</span> nice try. my allocator has seen worse.');
      return;
    }

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const args = parts.slice(1);

    switch (cmd) {
      case "help":
      case "?":
        printTo(entry, HELP_TEXT);
        break;

      case "whoami":
        printTo(entry, 'john: engine and systems programmer.\n<span class="dim">(longer version: cat about.txt)</span>');
        break;

      case "neofetch": {
        const theme = document.documentElement.getAttribute("data-theme") || "lamp";
        const st = window.hero?.stats?.();
        printTo(
          entry,
          '<span class="hl">john@shimakaze</span>\n' +
            '<span class="dim">--------------</span>\n' +
            '<span class="ok">Status</span>:    student, shipping things\n' +
            '<span class="ok">Focus</span>:     game engines, rendering, tools\n' +
            '<span class="ok">Lang</span>:      C++23, C#, Lua\n' +
            '<span class="ok">Location</span>:  New Zealand\n' +
            `<span class="ok">Uptime</span>:    ${window.uptimeString()}\n` +
            (st ? `<span class="ok">GPU</span>:       ${st.fps.toFixed(0)} fps at ${st.scale.toFixed(2)}x\n` : "") +
            `<span class="ok">Theme</span>:     ${theme}`
        );
        break;
      }

      case "ls":
        printTo(entry, cmdLs(args));
        break;

      case "projects":
        printTo(entry, cmdLs(["projects"]) + '\n<span class="dim">try: open engine, open ember, open work</span>');
        break;

      case "cat": {
        const out = cmdCat(args);
        if (out && out.special === "urandom") {
          runUrandom(entry);
        } else {
          printTo(entry, out);
        }
        break;
      }

      case "cd":
        printTo(
          entry,
          '<span class="dim">this shell has exactly one directory, and you are in it.\n' +
            "try <span class=\"hl\">open engine</span> to read about something, or <span class=\"hl\">goto</span> a room in the game.</span>"
        );
        break;

      case "pwd":
        printTo(entry, "/home/john");
        break;

      case "open":
      case "codex": {
        const key = (args[0] || "").toLowerCase().replace(/^#/, "");
        const id = SECTIONS[key];
        if (!key) {
          setOpen(false);
          setTimeout(() => window.openCodex?.(), 120);
        } else if (!id) {
          printTo(entry, '<span class="dim">usage: open &lt;about|engine|ember|tactics|research|microvi|cheat|more|rules|contact&gt;</span>');
        } else {
          printTo(entry, `<span class="dim">opening the codex at ${escapeHtml(key)}...</span>`);
          scrollToSection(id);
        }
        break;
      }

      case "play":
      case "start": {
        printTo(entry, '<span class="dim">loading the lantern...</span>');
        setOpen(false);
        if (!playing()) {
          const has = window.game?.hasSave?.();
          setTimeout(() => {
            document.body.classList.remove("mode-title", "codex-open");
            document.body.classList.add("mode-game");
            document.getElementById("game").hidden = false;
            window.game?.start(!has);
          }, 150);
        }
        break;
      }

      case "god":
      case "iddqd":
        if (!playing()) {
          printTo(entry, NOT_PLAYING);
        } else {
          const on = window.game.god();
          printTo(entry, on ? 'god mode <span class="ok">ON</span>. <span class="dim">bugs can still touch you. it just doesn\'t hurt.</span>' : "god mode OFF.");
        }
        break;

      case "give": {
        if (!playing()) {
          printTo(entry, NOT_PLAYING);
          break;
        }
        const what = args.join(" ").toLowerCase();
        if (!what) {
          printTo(entry, '<span class="dim">usage: give &lt;boon|all&gt;. type <span class="hl">boons</span> for the list.</span>');
        } else if (what === "all") {
          const got = window.game.boons().map((b) => window.game.give(b.id)).filter(Boolean);
          printTo(entry, `merged ${got.length} pull requests. <span class="dim">that's not how code review works.</span>`);
        } else {
          const got = window.game.give(what);
          printTo(entry, got ? `gave <span class="hl">${escapeHtml(got)}</span>.` : `<span class="err">give: no boon called '${escapeHtml(what)}'</span>`);
        }
        break;
      }

      case "boons": {
        const list = window.game?.boons?.() || [];
        printTo(entry, list.map((b) => `  ${b.got ? '<span class="ok">[x]</span>' : "[ ]"} ${escapeHtml(b.id.padEnd(10))} <span class="dim">${escapeHtml(b.name)}: ${escapeHtml(b.text)}</span>`).join("\n"));
        break;
      }

      case "rooms": {
        const list = window.game?.rooms?.() || [];
        printTo(entry, list.filter((r) => r.visited || r.id !== "secret").map((r) => `  ${r.cleared ? '<span class="ok">[x]</span>' : r.visited ? "[.]" : "[ ]"} ${escapeHtml(r.id.padEnd(9))} <span class="dim">${escapeHtml(r.name)}</span>`).join("\n") + '\n<span class="dim">[x] cleared, [.] visited</span>');
        break;
      }

      case "goto":
      case "map": {
        if (!playing()) {
          printTo(entry, NOT_PLAYING);
          break;
        }
        const r = window.game.goto((args[0] || "").toLowerCase());
        if (r) {
          printTo(entry, `teleporting to <span class="hl">${escapeHtml(r)}</span>.`);
          setTimeout(() => setOpen(false), 250);
        } else {
          printTo(entry, '<span class="dim">usage: goto &lt;room&gt;. type <span class="hl">rooms</span> for the list.</span>');
        }
        break;
      }

      case "spawn": {
        if (!playing()) {
          printTo(entry, NOT_PLAYING);
          break;
        }
        const type = (args[0] || "").toLowerCase();
        const n = Math.max(1, Math.min(20, Number(args[1]) || 1));
        const types = window.game.enemyTypes();
        if (!types.includes(type)) {
          printTo(entry, `<span class="dim">usage: spawn &lt;enemy&gt; [n]. enemies: ${types.join(", ")}</span>`);
        } else {
          window.game.spawn(type, n);
          printTo(entry, `spawned ${n} ${escapeHtml(type)}. <span class="dim">close the console to meet them. you asked for this.</span>`);
        }
        break;
      }

      case "kill":
        if (!playing()) {
          printTo(entry, '<span class="dim">you can\'t kill a static page. it has no process.</span>');
        } else {
          printTo(entry, `killed ${window.game.kill()} enemies.`);
        }
        break;

      case "heal":
        if (!playing()) printTo(entry, NOT_PLAYING);
        else {
          window.game.heal();
          printTo(entry, "full hearts. <span class=\"dim\">have a coffee too.</span>");
        }
        break;

      case "cl_showfps":
      case "fps":
        if (!playing()) printTo(entry, NOT_PLAYING);
        else printTo(entry, `cl_showfps ${window.game.fps() ? 1 : 0}`);
        break;

      case "autoaim":
        if (!playing()) printTo(entry, NOT_PLAYING);
        else printTo(entry, `autoaim ${window.game.autoaim() ? '<span class="ok">on</span>: embers fire at the nearest bug when you\'re not aiming' : "off"}`);
        break;

      case "contact":
      case "email":
        printTo(entry, cmdCat(["contact"]));
        break;

      case "github":
        printTo(entry, linkify("github.com/shimakaze09"));
        break;

      case "linkedin":
        printTo(entry, linkify("linkedin.com/in/john-yang-70a5722a6"));
        break;

      case "twin":
      case "./twin":
      case "chat":
        startTwin(entry);
        break;

      case "achievements":
      case "trophies":
        printTo(entry, achievementsText());
        break;

      case "r_view":
      case "view": {
        const mode = (args[0] || "").toLowerCase();
        if (!window.hero) {
          printTo(entry, '<span class="err">r_view: no renderer (WebGL is off in this browser)</span>');
        } else if (!mode) {
          printTo(entry, `r_view is "${window.hero.view}"\nusage: r_view &lt;lit|normals|depth|steps&gt;`);
        } else if (window.hero.setView(/^[0-3]$/.test(mode) ? Number(mode) : mode)) {
          printTo(
            entry,
            `r_view set to <span class="hl">${escapeHtml(window.hero.view)}</span>` +
              (window.hero.view === "steps" ? '\n<span class="dim">bright = the GPU worked harder there.</span>' : "")
          );
        } else {
          printTo(entry, `<span class="err">r_view: unknown mode '${escapeHtml(mode)}'</span>`);
        }
        break;
      }

      case "r_scale": {
        if (!window.hero) {
          printTo(entry, '<span class="err">r_scale: no renderer</span>');
        } else if (!args[0]) {
          printTo(entry, `r_scale is ${window.hero.scale.toFixed(2)}\nusage: r_scale &lt;0.3 to 1.5 | auto&gt;`);
        } else if (window.hero.setScale(args[0] === "auto" ? "auto" : Math.max(0.3, Math.min(1.5, Number(args[0]))))) {
          printTo(
            entry,
            args[0] === "auto"
              ? "dynamic resolution back on."
              : `r_scale locked at ${window.hero.scale.toFixed(2)}. <span class="dim">(r_scale auto to undo)</span>`
          );
        } else {
          printTo(entry, '<span class="err">r_scale: expected a number or auto</span>');
        }
        break;
      }

      case "lantern":
      case "lanterns": {
        if (!window.hero) {
          printTo(entry, '<span class="err">lantern: no renderer</span>');
          break;
        }
        const n = window.hero.release(Number(args[0]) || 3);
        printTo(entry, `released ${n} lantern${n > 1 ? "s" : ""}. <span class="dim">scroll up to watch them go.</span>`);
        break;
      }

      case "fly":
        printTo(
          entry,
          "on the title screen, over the landscape:\n" +
            '  <span class="hl">W</span> faster   <span class="hl">S</span> brake   <span class="hl">A/D</span> turn   <span class="hl">Q/E</span> down/up\n' +
            '  <span class="hl">drag</span> to look around   <span class="hl">click</span> to release a lantern\n' +
            '  <span class="hl">1-4</span> switch the render view'
        );
        break;

      case "lights": {
        const btn = document.getElementById("clayLights");
        if (btn) {
          btn.click();
          printTo(entry, `cottage lights: <span class="hl">${btn.getAttribute("aria-pressed") === "true" ? "off" : "on"}</span>`);
        }
        break;
      }

      case "theme": {
        const name = (args[0] || "").toLowerCase();
        if (!name) {
          const current = document.documentElement.getAttribute("data-theme") || "lamp";
          printTo(entry, `current theme: <span class="hl">${current}</span>\nusage: theme &lt;lamp|ember|moss|ice&gt;`);
        } else if (window.applyTheme(name)) {
          printTo(entry, `theme set to <span class="hl">${name}</span>. every lantern on the page just changed colour.`);
        } else {
          printTo(entry, `<span class="err">unknown theme: ${escapeHtml(name)}</span>. try lamp, ember, moss or ice`);
        }
        break;
      }

      case "uptime": {
        const u = window.uptimeParts();
        printTo(
          entry,
          ` up ${u.days} days, ${u.hours}:${String(u.mins).padStart(2, "0")}, 1 user, load average: 0.00, 0.01, 0.05\n` +
            '<span class="dim">(counting since the first commit, 2025-11-07)</span>'
        );
        break;
      }

      case "date":
        printTo(entry, escapeHtml(new Date().toString()));
        break;

      case "echo": {
        let text = trimmed.slice(5) || "";
        text = text.replace(/\$HOME/g, "/home/john").replace(/\$USER/g, "john").replace(/\$SHELL/g, "/bin/portfolio");
        const redir = text.match(/^(.*?)\s*(>>?)\s*(\S+)\s*$/);
        if (redir && redir[3]) {
          const p = normalizePath(redir[3]);
          if (!p || vfsIsDir(p)) {
            printTo(entry, `<span class="err">bash: ${escapeHtml(redir[3])}: cannot write</span>`);
            break;
          }
          const prev = redir[2] === ">>" ? vfsNode(p)?.content ?? "" : "";
          userFS[p] = prev ? prev + "\n" + redir[1] : redir[1];
          if (!saveUserFS()) {
            printTo(entry, '<span class="err">disk full (localStorage quota)</span>');
          }
          break;
        }
        printTo(entry, escapeHtml(text));
        break;
      }

      case "history":
        printTo(entry, shellHistory.map((h, i) => `  ${String(i + 1).padStart(3)}  ${escapeHtml(h)}`).join("\n"));
        break;

      case "clear":
      case "cls":
        shellOutput.innerHTML = "";
        break;

      case "exit":
      case "logout":
      case "quit":
        printTo(entry, "logout");
        setTimeout(() => setOpen(false), 250);
        break;

      case "sudo":
        if (/^rm\s+-rf\s+\/(\s|$|--no-preserve-root)/.test(args.join(" "))) {
          runSelfDestruct(entry);
        } else if (args.join(" ").includes("make me a sandwich")) {
          printTo(entry, "okay.");
        } else {
          printTo(entry, 'john is not in the sudoers file. <span class="err">This incident will be reported.</span>');
        }
        break;

      case "rm":
        cmdRm(entry, args);
        break;

      case "touch": {
        const p = normalizePath(args[0] || "");
        if (!p) {
          printTo(entry, '<span class="dim">usage: touch &lt;file&gt;</span>');
        } else if (!vfsNode(p) && !vfsIsDir(p)) {
          userFS[p] = "";
          saveUserFS();
        }
        break;
      }

      case "vim":
      case "vi":
      case "nvim":
        if (args.length) {
          printTo(entry, '<span class="dim">real vim would have trapped you. opening the merciful editor instead.</span>');
          openEditor(entry, args[0]);
        } else {
          openVim(entry);
        }
        break;

      case "nano":
      case "edit":
        if (args.length) {
          openEditor(entry, args[0]);
        } else {
          printTo(entry, '<span class="dim">usage: nano &lt;file&gt;. edits save to your browser\'s localStorage</span>');
        }
        break;

      case "emacs":
        printTo(entry, "this is a vim household. (kidding. but also not.)");
        break;

      case "man":
        printTo(entry, `no manual entry for ${escapeHtml(args[0] || "man")}.\n<span class="dim">figure it out. that's half the fun.</span>`);
        break;

      case "ping":
        runPing(entry, args[0]);
        break;

      case "top":
      case "htop":
      case "ps":
        printTo(entry, fakeProcessList());
        break;

      case "sl":
        printTo(entry, '<span class="dim">you typed sl. the train forgives nothing.</span>');
        runTrain();
        window.achieve?.("train");
        break;

      case "coffee":
      case "brew":
        printTo(entry, '<span class="err">HTTP 418: I\'m a teapot.</span> brewing is not supported on this hardware.');
        break;

      case "make":
        if (args.join(" ").includes("coffee")) {
          printTo(entry, '<span class="err">HTTP 418: I\'m a teapot.</span> brewing is not supported on this hardware.');
        } else if (args.join(" ").includes("sandwich")) {
          printTo(entry, "what? make it yourself.");
        } else {
          printTo(entry, "make: *** no targets specified. this site is hand-written: there's nothing to build.");
        }
        break;

      case "cmake":
        printTo(entry, '<span class="dim">wrong repo. this one\'s HTML. (the engine is the one with 200 CMake files.)</span>');
        break;

      case "hack":
        runHack(entry);
        break;

      case "noclip":
        toggleNoclip(entry);
        break;

      case "god":
      case "iddqd":
        printTo(entry, "god mode ON. <span class=\"dim\">you were already invincible. it's a website.</span>");
        break;

      case "give":
        printTo(entry, '<span class="dim">nice try. achievements are earned, not given.</span>');
        break;

      case "curl":
      case "wget":
        printTo(entry, "no outbound network from this shell. it's a portfolio, not a botnet.");
        break;

      default:
        printTo(entry, `bash: ${escapeHtml(cmd)}: command not found\n<span class="dim">type help for the honest list.</span>`);
    }
  }

  // ---------------------------------------- rm: user files go, system files resist
  function cmdRm(entry, args) {
    const joined = args.join(" ");
    if (/^-rf\s+\//.test(joined)) {
      printTo(entry, '<span class="err">rm: permission denied.</span> <span class="dim">(you know what to do.)</span>');
      return;
    }
    const raw = args.find((a) => !a.startsWith("-"));
    if (!raw) {
      printTo(entry, '<span class="dim">usage: rm &lt;file&gt;</span>');
      return;
    }
    const p = normalizePath(raw);
    if (Object.prototype.hasOwnProperty.call(userFS, p)) {
      delete userFS[p];
      saveUserFS();
      if (VFS[p]) {
        printTo(entry, `<span class="dim">override removed, system file '${escapeHtml(p)}' restored</span>`);
      }
      return;
    }
    if (vfsIsDir(p)) {
      printTo(entry, `<span class="err">rm: cannot remove '${escapeHtml(raw)}': is a directory</span>`);
      return;
    }
    if (VFS[p]) {
      printTo(
        entry,
        `<span class="err">rm: cannot remove '${escapeHtml(raw)}': read-only file system</span> <span class="dim">(edit it instead: your copy shadows mine)</span>`
      );
      return;
    }
    printTo(entry, `<span class="err">rm: cannot remove '${escapeHtml(raw)}': no such file or directory</span>`);
  }

  // ------------------------------------------- working editor: nano <file>
  const edOverlay = document.getElementById("edOverlay");
  const edTitle = document.getElementById("edTitle");
  const edStatus = document.getElementById("edStatus");
  const edText = document.getElementById("edText");
  let editorActive = false;
  let edPath = "";
  let edEntry = null;
  let edSavedContent = null;

  function openEditor(entry, rawPath) {
    const p = normalizePath(rawPath);
    if (!p || p === "/") {
      printTo(entry, '<span class="err">nano: invalid filename</span>');
      return;
    }
    if (vfsIsDir(p)) {
      printTo(entry, `<span class="err">nano: ${escapeHtml(p)}: is a directory</span>`);
      return;
    }
    const node = vfsNode(p);
    editorActive = true;
    edPath = p;
    edEntry = entry;
    edSavedContent = node ? node.content : null;
    edTitle.textContent = `edit: ~/${p}` + (node ? "" : " (new file)");
    edStatus.textContent = "";
    edText.value = node ? node.content : "";
    edOverlay.hidden = false;
    shellInput.blur();
    edText.focus();
  }

  function edSave() {
    if (edText.value.length > 64 * 1024) {
      edStatus.textContent = "[file too large, 64K max]";
      return;
    }
    userFS[edPath] = edText.value;
    if (!saveUserFS()) {
      edStatus.textContent = "[write failed: localStorage full or blocked]";
      return;
    }
    edSavedContent = edText.value;
    edStatus.textContent = `[wrote ${edText.value.length} bytes]`;
    edTitle.textContent = `edit: ~/${edPath}`;
  }

  function edClose() {
    const dirty = edSavedContent !== edText.value;
    editorActive = false;
    edOverlay.hidden = true;
    if (edEntry) {
      const saved = Object.prototype.hasOwnProperty.call(userFS, edPath) && userFS[edPath] === edText.value;
      if (saved) {
        printTo(
          edEntry,
          `<span class="dim">wrote ~/${escapeHtml(edPath)} (${userFS[edPath].length} bytes, kept in your browser's localStorage)</span>`
        );
      } else if (dirty) {
        printTo(edEntry, `<span class="dim">closed ~/${escapeHtml(edPath)} without saving</span>`);
      }
    }
    shellInput.focus({ preventScroll: true });
    keepPromptVisible();
  }

  edText.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "o")) {
      e.preventDefault();
      edSave();
    } else if (((e.ctrlKey || e.metaKey) && (e.key === "x" || e.key === "q")) || e.key === "Escape") {
      e.preventDefault();
      edClose();
    }
  });

  edText.addEventListener("input", () => {
    if (edSavedContent !== edText.value) {
      edStatus.textContent = "[modified]";
    }
  });

  // ------------------------------------------------------------- twin mode
  const TWIN_SUGGESTIONS = [
    "why build your own engine?",
    "what is Ember Watch about?",
    "what did the agent study find?",
  ];

  function twinLine(isYou) {
    const line = document.createElement("div");
    line.className = "twin-line";
    const prefix = document.createElement("span");
    prefix.className = "twin-prefix" + (isYou ? " you" : "");
    prefix.textContent = isYou ? "you>" : "twin>";
    const body = document.createElement("div");
    body.className = "twin-body";
    line.appendChild(prefix);
    line.appendChild(body);
    shellOutput.appendChild(line);
    return body;
  }

  function startTwin(entry) {
    if (twinMode) {
      return;
    }
    twinMode = true;
    if (!entry) {
      entry = echoCommand("twin");
    }
    printTo(entry, '<span class="dim">[connected to twin_instance, pid 1337]</span>');
    twinLine(false).textContent = "Hey, I'm John's digital twin. Ask me anything, or pick a number:";
    const sug = document.createElement("div");
    sug.className = "shell-result";
    sug.innerHTML =
      TWIN_SUGGESTIONS.map((s, i) => `  <span class="hl">${i + 1}.</span> ${escapeHtml(s)}`).join("\n") +
      "\n<span class=\"dim\">(leave with exit or Ctrl+C)</span>";
    shellOutput.appendChild(sug);
    shellPs1.innerHTML = '<span class="twin-prefix you">you&gt;</span>&nbsp;';
    shellInput.placeholder = "ask anything, or exit to leave";
    shellInput.focus({ preventScroll: true });
    keepPromptVisible();
  }

  function exitTwin() {
    twinMode = false;
    const note = document.createElement("div");
    note.className = "shell-result";
    note.innerHTML = '<span class="dim">[twin disconnected, back to bash]</span>';
    shellOutput.appendChild(note);
    shellPs1.innerHTML = BASH_PS1_INNER;
    shellInput.placeholder = "type help";
    keepPromptVisible();
  }

  function twinHandleInput(raw) {
    const text = raw.trim();
    if (!text) {
      return;
    }
    if (["exit", "quit", "logout", ":q", ":q!"].includes(text.toLowerCase())) {
      exitTwin();
      return;
    }
    shellHistory.push(text);
    historyIndex = shellHistory.length;

    let msg = text;
    if (/^[0-9]$/.test(text) && TWIN_SUGGESTIONS[Number(text) - 1]) {
      msg = TWIN_SUGGESTIONS[Number(text) - 1];
    }

    twinLine(true).textContent = msg;
    const body = twinLine(false);
    body.classList.add("streaming");
    shellBusy = true;
    keepPromptVisible();

    window
      .twinSend(msg, (soFar) => {
        body.textContent = soFar;
        keepPromptVisible();
      })
      .then((final) => {
        body.textContent = final;
        window.achieve?.("twin");
      })
      .catch((error) => {
        body.textContent = error.message.startsWith("[") ? error.message : "[connection error: the twin is unavailable right now]";
        console.error(error);
      })
      .finally(() => {
        body.classList.remove("streaming");
        shellBusy = false;
        shellInput.focus({ preventScroll: true });
        keepPromptVisible();
      });
  }

  // ------------------------------------------------------------ easter eggs
  function runUrandom(entry) {
    shellBusy = true;
    const res = printTo(entry, "");
    const charset = "▓▒░█@#$%&*!?/\\<>[]{}0123456789abcdef";
    let lines = 0;
    const timer = setInterval(() => {
      let line = "";
      for (let i = 0; i < 48; i++) {
        line += charset[Math.floor(Math.random() * charset.length)];
      }
      res.textContent += line + "\n";
      keepPromptVisible();
      lines += 1;
      if (lines >= 7) {
        clearInterval(timer);
        res.innerHTML += '<span class="dim">^C</span>\n<span class="dim">(that\'s enough entropy for one visit)</span>';
        shellBusy = false;
        keepPromptVisible();
      }
    }, 110);
  }

  function runPing(entry, host) {
    if (!host) {
      printTo(entry, '<span class="dim">usage: ping &lt;host&gt;</span>');
      return;
    }
    shellBusy = true;
    const safe = escapeHtml(host);
    const res = printTo(entry, `PING ${safe} (127.0.0.1) 56(84) bytes of data.\n`);
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      const time = (12 + Math.random() * 30).toFixed(1);
      res.innerHTML += `64 bytes from ${safe}: icmp_seq=${count} ttl=64 time=${time} ms\n`;
      keepPromptVisible();
      if (count >= 4) {
        clearInterval(timer);
        res.innerHTML += `<span class="dim">--- ${safe} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss</span>`;
        shellBusy = false;
        keepPromptVisible();
      }
    }, 320);
  }

  function runHack(entry) {
    shellBusy = true;
    const res = printTo(entry, "");
    const steps = [
      "scanning target: localhost ...",
      "bypassing firewall .......... [<span class='ok'>OK</span>]",
      "injecting payload ........... [<span class='ok'>OK</span>]",
      "decrypting mainframe ........ [<span class='ok'>OK</span>]",
      "downloading more RAM ........ [<span class='ok'>OK</span>]",
      "<span class='ok'>ACCESS GRANTED.</span> welcome, agent.",
      "<span class='dim'>(nothing was hacked. probably.)</span>",
    ];
    let i = 0;
    const timer = setInterval(() => {
      res.innerHTML += steps[i] + "\n";
      keepPromptVisible();
      i += 1;
      if (i >= steps.length) {
        clearInterval(timer);
        shellBusy = false;
      }
    }, 380);
  }

  function toggleNoclip(entry) {
    if (!playing()) {
      printTo(entry, NOT_PLAYING);
      return;
    }
    noclipOn = window.game.noclip();
    if (noclipOn) {
      window.achieve?.("noclip");
      printTo(
        entry,
        '<span class="ok">noclip ON.</span> walls are optional and every bug wears an ESP box, a name, a distance and a health bar.\n' +
          '<span class="dim">(AC_CHEAT taught me this. type noclip again to turn it off.)</span>'
      );
    } else {
      printTo(entry, '<span class="dim">noclip OFF. walls are solid again.</span>');
    }
  }

  function runSelfDestruct(entry) {
    shellBusy = true;
    const res = printTo(entry, "");
    const victims = [
      ["/home/john/.save", ".hud"],
      ["/home/john/projects", ".title-menu"],
      ["/home/john/lantern", ".title-tag"],
      ["/usr/share/fonts", ".title-logo"],
      ["/home/john/world", "#gameCanvas"],
      ["/home/john", "#heroCanvas"],
      ["/boot", null],
      ["/", null],
    ];
    let i = 0;
    const timer = setInterval(() => {
      if (i < victims.length) {
        const [path, id] = victims[i];
        res.innerHTML += `removing ${path} ...\n`;
        keepPromptVisible();
        const el = id && document.querySelector(id);
        if (el) {
          el.classList.add("rm-doomed");
          setTimeout(() => {
            el.style.visibility = "hidden";
          }, 280);
        }
        i += 1;
      } else {
        clearInterval(timer);
        kernelPanic();
      }
    }, 280);
  }

  function kernelPanic() {
    const screen = document.getElementById("panicScreen");
    const logEl = document.getElementById("panicLog");
    screen.hidden = false;
    document.body.style.overflow = "hidden";
    logEl.textContent =
      "[ 1337.420690] Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000000\n" +
      "[ 1337.420691] CPU: 0 PID: 1 Comm: portfolio Not tainted 6.1.0-shimakaze\n" +
      "[ 1337.420692] Call Trace:\n" +
      "[ 1337.420693]  <TASK>\n" +
      "[ 1337.420694]  panic+0x134/0x2f0\n" +
      "[ 1337.420695]  do_exit+0x8d1/0x8f0\n" +
      "[ 1337.420696]  rm_rf_slash+0x666/0x1000\n" +
      "[ 1337.420697]  </TASK>\n" +
      "[ 1337.420698] ---[ end Kernel panic - you did this ]---\n\n";
    let count = 3;
    const timer = setInterval(() => {
      if (count > 0) {
        logEl.textContent += `rebooting in ${count}...\n`;
        count -= 1;
      } else {
        clearInterval(timer);
        try {
          sessionStorage.setItem("survivedPanic", "1");
        } catch (e) {
          // ignore
        }
        window.scrollTo(0, 0);
        location.reload();
      }
    }, 800);
  }

  // --------------------------------------------------------------- fake vim
  const vimOverlay = document.getElementById("vimOverlay");
  const vimBuffer = document.getElementById("vimBuffer");
  const vimStatusLeft = document.getElementById("vimStatusLeft");
  const vimCmdline = document.getElementById("vimCmdline");
  let vimActive = false;
  let vimMode = "normal";
  let vimCmd = "";
  let vimInsertText = "";
  let vimEntry = null;

  function renderVim() {
    const intro = [
      '<span class="vim-text">you opened vim.</span>',
      '<span class="vim-text">everyone makes this mistake once.</span>',
      "",
      vimInsertText ? '<span class="vim-text">' + escapeHtml(vimInsertText) + "</span>" : "",
      "",
      '<span class="vim-text">(hint: :q! you know this. everyone knows this. and yet.)</span>',
    ];
    const tildes = [];
    for (let i = intro.length; i < 18; i++) {
      tildes.push("~");
    }
    vimBuffer.innerHTML = intro.join("\n") + "\n" + tildes.join("\n");
    vimStatusLeft.textContent = vimMode === "insert" ? "-- INSERT --" : '"trapped.txt" [readonly]';
    vimCmdline.textContent = vimCmd;
  }

  function openVim(entry) {
    vimActive = true;
    vimMode = "normal";
    vimCmd = "";
    vimInsertText = "";
    vimEntry = entry;
    vimOverlay.hidden = false;
    shellInput.blur();
    renderVim();
  }

  function closeVim(message) {
    vimActive = false;
    vimOverlay.hidden = true;
    if (vimEntry) {
      printTo(vimEntry, message);
    }
    shellInput.focus({ preventScroll: true });
  }

  function vimKeydown(e) {
    e.preventDefault();
    const k = e.key;
    if (vimMode === "cmd") {
      if (k === "Enter") {
        const c = vimCmd.slice(1).trim();
        if (["q", "q!", "wq", "wq!", "x", "exit"].includes(c)) {
          closeVim('vim exited. you\'re free. <span class="dim">that\'s more than most can say.</span>');
          window.achieve?.("vim");
        } else {
          vimCmd = "";
          vimMode = "normal";
          vimStatusLeft.textContent = `E492: Not an editor command: ${c}`;
          vimCmdline.textContent = "";
        }
      } else if (k === "Escape") {
        vimMode = "normal";
        vimCmd = "";
        renderVim();
      } else if (k === "Backspace") {
        vimCmd = vimCmd.slice(0, -1);
        if (!vimCmd) {
          vimMode = "normal";
        }
        renderVim();
      } else if (k.length === 1) {
        vimCmd += k;
        vimCmdline.textContent = vimCmd;
      }
      return;
    }
    if (vimMode === "insert") {
      if (k === "Escape") {
        vimMode = "normal";
        renderVim();
      } else if (k === "Backspace") {
        vimInsertText = vimInsertText.slice(0, -1);
        renderVim();
      } else if (k === "Enter") {
        vimInsertText += " ";
        renderVim();
      } else if (k.length === 1) {
        vimInsertText += k;
        renderVim();
      }
      return;
    }
    if (k === ":") {
      vimMode = "cmd";
      vimCmd = ":";
      vimCmdline.textContent = vimCmd;
    } else if (k === "i" || k === "a" || k === "o") {
      vimMode = "insert";
      renderVim();
    } else if (k === "c" && (e.ctrlKey || e.metaKey)) {
      vimStatusLeft.textContent = "Type :q! and press <Enter> to abandon all hope-- er, changes";
    }
  }

  // ------------------------------------------------------------ input handling
  function tabComplete() {
    const value = shellInput.value;
    const parts = value.split(/\s+/);
    const last = parts[parts.length - 1];
    if (!last) {
      return;
    }
    let pool;
    if (parts.length === 1) {
      pool = COMMAND_NAMES;
    } else if (["open", "goto"].includes(parts[0])) {
      pool = Object.keys(SECTIONS);
    } else if (parts[0] === "r_view") {
      pool = ["lit", "normals", "depth", "steps"];
    } else if (parts[0] === "theme") {
      pool = window.THEMES || [];
    } else {
      const keys = new Set(Object.keys(VFS).concat(Object.keys(userFS)));
      pool = [...keys].map((k) => (VFS[k]?.type === "dir" || vfsIsDir(k) ? k + "/" : k));
    }
    const matches = pool.filter((c) => c.startsWith(normalizePath(last) || last));
    if (matches.length === 1) {
      parts[parts.length - 1] = matches[0];
      shellInput.value = parts.join(" ");
    } else if (matches.length > 1) {
      const entry = echoCommand(value);
      printTo(entry, '<span class="dim">' + matches.map(escapeHtml).join("  ") + "</span>");
    }
  }

  shellInput.addEventListener("keydown", (e) => {
    if (e.key === "`" || e.key === "~") {
      return; // handled globally: it closes the console
    }
    if (shellBusy) {
      if (e.key !== "Escape") {
        e.preventDefault();
      }
      return;
    }
    if (e.key === "Enter") {
      const value = shellInput.value;
      shellInput.value = "";
      if (twinMode) {
        twinHandleInput(value);
      } else {
        runCommand(value);
      }
      keepPromptVisible();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (historyIndex > 0) {
        historyIndex -= 1;
        shellInput.value = shellHistory[historyIndex] || "";
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex < shellHistory.length) {
        historyIndex += 1;
        shellInput.value = shellHistory[historyIndex] || "";
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (!twinMode) {
        tabComplete();
      }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      shellOutput.innerHTML = "";
    } else if (e.key === "c" && e.ctrlKey && !twinMode && !window.getSelection()?.toString()) {
      e.preventDefault();
      echoCommand(shellInput.value + "^C");
      shellInput.value = "";
      keepPromptVisible();
    }
  });

  consoleBody.addEventListener("click", (e) => {
    if (window.getSelection()?.toString() || e.target.closest("a, button")) {
      return;
    }
    shellInput.focus({ preventScroll: true });
  });

  // global keys: the console toggle, vim's trap, and the Konami code
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let konamiPos = 0;

  document.addEventListener("keydown", (e) => {
    if (vimActive) {
      vimKeydown(e);
      return;
    }
    if (editorActive) {
      return;
    }

    const typingElsewhere =
      e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") && e.target !== shellInput;

    if ((e.key === "`" || e.key === "~" || e.code === "Backquote") && !e.ctrlKey && !e.metaKey && !e.altKey && !typingElsewhere) {
      e.preventDefault();
      setOpen(!isOpen);
      return;
    }

    if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      setOpen(false);
      return;
    }

    if ((e.key === "c" || e.key === "d") && e.ctrlKey && twinMode && isOpen && !window.getSelection()?.toString()) {
      e.preventDefault();
      const line = document.createElement("div");
      line.className = "shell-result";
      line.innerHTML = '<span class="dim">^C</span>';
      shellOutput.appendChild(line);
      shellInput.value = "";
      exitTwin();
      return;
    }

    if (typingElsewhere || e.target === shellInput) {
      return;
    }
    const expect = KONAMI[konamiPos];
    if (e.key === expect || e.key.toLowerCase() === expect) {
      konamiPos += 1;
      if (konamiPos === KONAMI.length) {
        konamiPos = 0;
        if (playing()) {
          window.game.lives(30);
        }
      }
    } else {
      konamiPos = e.key === KONAMI[0] ? 1 : 0;
    }
  });

  // --------------------------------------------------------------- sl train
  function runTrain() {
    const train = document.createElement("pre");
    train.className = "sl-train";
    train.setAttribute("aria-hidden", "true");
    train.textContent =
      "      ====        ________\n" +
      "  _D _|  |_______/        \\__I_I_____===__|______\n" +
      "   |(_)---  |   H\\________/ |   |        =|___ __|\n" +
      "   /     |  |   H  |  |     |   |         ||_| |_|\n" +
      "  |      |  |   H  |__------------------| [___] |\n" +
      "  | ________|___H__/__|_____/[][]~\\_____|       |\n" +
      "  |/ |   |-----------I_____I [][] []  D |=======|\n" +
      "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y_________|\n" +
      " |/-=|___|=    ||    ||    ||    |_____/~\\___/\n" +
      "  \\_/      \\_O=====O=====O=====O_/      \\_/";
    document.body.appendChild(train);
    const width = 640;
    const from = window.innerWidth;
    const to = -width - 100;
    const duration = 3800;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      train.style.transform = `translateX(${(to - from) * t}px)`;
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        train.remove();
      }
    }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ status line
  const tsEl = document.getElementById("ts");
  const slUptimeEl = document.getElementById("slUptime");
  const pad2 = (n) => String(n).padStart(2, "0");
  function tick() {
    if (!isOpen) {
      return;
    }
    const d = new Date();
    tsEl.textContent = `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(
      d.getMinutes()
    )}:${pad2(d.getSeconds())}`;
    slUptimeEl.textContent = `up ${window.uptimeString()}`;
  }
  setInterval(tick, 1000);
  new MutationObserver(tick).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
