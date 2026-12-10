// site.js: page-level behaviour. Switching between the title screen, the game and
// the codex; themes; uptime; achievements; the live "latest merged" line.

(() => {
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = document.body;

  // ------------------------------------------------------------ intro moment
  const ready = () => requestAnimationFrame(() => body.classList.add("ready"));
  if (document.fonts && document.fonts.ready && !REDUCED) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(ready);
  } else {
    ready();
  }

  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // ------------------------------------------------- title, game and codex
  const gameEl = document.getElementById("game");
  const codexEl = document.getElementById("codex");
  const menu = document.querySelector(".title-menu");
  const contBtn = menu?.querySelector('[data-act="continue"]');
  const newLabel = menu?.querySelector(".new-label");

  function refreshMenu() {
    const has = window.game?.hasSave?.();
    if (contBtn) contBtn.hidden = !has;
    if (newLabel) newLabel.textContent = has ? "New game" : "Play";
    try {
      const s = JSON.parse(localStorage.getItem("jy-save") || "null");
      codexEl?.classList.toggle("attic-found", !!(s && s.crackBroken));
    } catch (e) {
      // ignore
    }
  }

  function startGame(fresh) {
    if (!window.game) return;
    if (fresh && window.game.hasSave() && !confirmFresh()) return;
    body.classList.remove("mode-title");
    body.classList.add("mode-game");
    gameEl.hidden = false;
    window.game.start(fresh);
  }

  // a new game wipes the save: ask once, in the menu itself rather than a browser dialog
  let armed = false;
  function confirmFresh() {
    if (armed) {
      armed = false;
      return true;
    }
    armed = true;
    if (newLabel) newLabel.textContent = "New game: press again to wipe your save";
    setTimeout(() => {
      armed = false;
      refreshMenu();
    }, 3500);
    return false;
  }

  function showTitle() {
    window.game?.stop();
    body.classList.remove("mode-game", "codex-open");
    body.classList.add("mode-title");
    gameEl.hidden = true;
    refreshMenu();
    setTimeout(() => menu?.querySelector(".menu-item:not([hidden])")?.focus({ preventScroll: true }), 60);
  }

  let codexReturn = null;
  function openCodex(hash) {
    refreshMenu();
    codexReturn = document.activeElement;
    body.classList.add("codex-open");
    codexEl.scrollTop = 0;
    if (hash) {
      document.getElementById(hash)?.scrollIntoView({ block: "start" });
    }
    setTimeout(() => codexEl.focus({ preventScroll: true }), 30);
  }
  function closeCodex() {
    body.classList.remove("codex-open");
    if (codexReturn && document.contains(codexReturn)) codexReturn.focus({ preventScroll: true });
    else if (body.classList.contains("mode-game")) document.getElementById("gameCanvas")?.focus({ preventScroll: true });
  }
  window.showTitle = showTitle;
  window.openCodex = openCodex;
  window.closeCodex = closeCodex;

  menu?.addEventListener("click", (e) => {
    const b = e.target.closest(".menu-item");
    if (!b) return;
    const act = b.dataset.act;
    if (act === "continue") startGame(false);
    else if (act === "new") startGame(true);
    else if (act === "codex") openCodex();
    else if (act === "console") window.openConsole?.();
  });

  // arrow keys walk the menu, like a game's would
  document.addEventListener("keydown", (e) => {
    if (!body.classList.contains("mode-title") || body.classList.contains("codex-open") || body.classList.contains("console-open")) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = Array.from(menu.querySelectorAll(".menu-item:not([hidden])"));
    const i = items.indexOf(document.activeElement);
    const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[i < 0 ? 0 : next].focus();
    window.sfx?.play("blip");
    e.preventDefault();
  });

  document.querySelectorAll("[data-open-codex]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openCodex();
    })
  );
  document.getElementById("codexClose")?.addEventListener("click", closeCodex);
  codexEl?.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && body.classList.contains("codex-open") && !body.classList.contains("console-open")) {
      e.stopPropagation();
      closeCodex();
    }
  });
  // codex links jump inside the codex rather than touching the page's hash
  codexEl?.querySelectorAll('.codex-toc a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      if (!document.documentElement.classList.contains("js")) return;
      e.preventDefault();
      document.getElementById(a.getAttribute("href").slice(1))?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    })
  );

  // the skip link and deep links like #codex-engine open the codex
  if (location.hash.startsWith("#codex")) {
    const h = location.hash.slice(1);
    setTimeout(() => openCodex(h === "codex" ? null : h), 50);
  }

  refreshMenu();
  window.addEventListener("game:ready", refreshMenu);
  setTimeout(() => {
    if (body.classList.contains("mode-title") && !body.classList.contains("codex-open")) {
      menu?.querySelector(".menu-item:not([hidden])")?.focus({ preventScroll: true });
    }
  }, 1400);

  // ------------------------------------------------------------------ themes
  const THEMES = ["lamp", "ember", "moss", "ice"];
  function applyTheme(name) {
    if (!THEMES.includes(name)) {
      return false;
    }
    if (name === "lamp") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", name);
    }
    try {
      localStorage.setItem("theme", name);
    } catch (e) {
      // private mode
    }
    return true;
  }
  window.THEMES = THEMES;
  window.applyTheme = applyTheme;

  // ------------------------------------------------------------------ uptime
  // the site went up with its first commit
  const LAUNCH = new Date("2025-11-07T10:41:19Z").getTime();
  const pad2 = (n) => String(n).padStart(2, "0");
  window.uptimeParts = () => {
    let s = Math.max(0, Math.floor((Date.now() - LAUNCH) / 1000));
    const days = Math.floor(s / 86400);
    s -= days * 86400;
    const hours = Math.floor(s / 3600);
    s -= hours * 3600;
    const mins = Math.floor(s / 60);
    return { days, hours, mins, secs: s - mins * 60 };
  };
  window.uptimeString = () => {
    const u = window.uptimeParts();
    return `${u.days}d ${pad2(u.hours)}:${pad2(u.mins)}:${pad2(u.secs)}`;
  };

  // ------------------------------------------------------------ achievements
  const ACHIEVEMENTS = [
    { id: "firstblood", title: "Hello, World", how: "Squashed your first bug." },
    { id: "nohit", title: "Zero warnings", how: "Cleared a room without taking a hit." },
    { id: "allrooms", title: "Full coverage", how: "Cleared every project room." },
    { id: "boss", title: "Shipped", how: "Beat Scope Creep." },
    { id: "secret", title: "Ghidra'd", how: "Found the room behind the wall." },
    { id: "vim", title: "Escaped vim", how: "Got out of the vim room. Most don't." },
    { id: "dead", title: "Core dumped", how: "Died once. It happens." },
    { id: "console", title: "Tilde", how: "Opened the console." },
    { id: "noclip", title: "Wallhack", how: "Turned on noclip." },
    { id: "lamplighter", title: "Lamplighter", how: "Released ten lanterns on the title screen." },
    { id: "twin", title: "Small talk", how: "Talked to the digital twin." },
    { id: "panic", title: "Kernel panic", how: "Ran sudo rm -rf / and lived." },
  ];
  let unlocked = [];
  try {
    unlocked = JSON.parse(localStorage.getItem("achievements") || "[]") || [];
  } catch (e) {
    unlocked = [];
  }
  unlocked = unlocked.filter((id) => ACHIEVEMENTS.some((a) => a.id === id));

  const toasts = document.getElementById("toasts");
  const achCount = document.getElementById("achCount");

  function renderCount() {
    if (achCount) {
      achCount.textContent = `Achievements: ${unlocked.length} of ${ACHIEVEMENTS.length}`;
    }
  }

  const TROPHY =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/>' +
    '<path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';

  function toast(a) {
    if (!toasts) {
      return;
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.innerHTML =
      `<span class="toast-icon">${TROPHY}</span>` +
      `<span><span class="toast-kicker">Achievement unlocked, ${unlocked.length} of ${ACHIEVEMENTS.length}</span>` +
      `<span class="toast-title"></span><span class="toast-sub"></span></span>`;
    el.querySelector(".toast-title").textContent = a.title;
    el.querySelector(".toast-sub").textContent = a.how;
    toasts.appendChild(el);
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 400);
    }, 4200);
  }

  window.achieve = (id) => {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a || unlocked.includes(id)) {
      return false;
    }
    unlocked.push(id);
    try {
      localStorage.setItem("achievements", JSON.stringify(unlocked));
    } catch (e) {
      // fine, it just won't persist
    }
    renderCount();
    toast(a);
    return true;
  };
  window.achievementList = () => ACHIEVEMENTS.map((a) => ({ ...a, got: unlocked.includes(a.id) }));
  window.resetAchievements = () => {
    unlocked = [];
    try {
      localStorage.removeItem("achievements");
    } catch (e) {
      // ignore
    }
    renderCount();
  };
  renderCount();

  // coming back from a kernel panic counts as surviving it
  try {
    if (sessionStorage.getItem("survivedPanic") === "1") {
      sessionStorage.removeItem("survivedPanic");
      setTimeout(() => window.achieve("panic"), 1600);
    }
  } catch (e) {
    // ignore
  }

  // --------------------------------------------- live: latest merged pull request
  const live = document.getElementById("engineLive");
  const liveText = document.getElementById("engineLiveText");

  function ago(date) {
    const s = Math.max(1, Math.round((Date.now() - date.getTime()) / 1000));
    const units = [
      ["year", 31536000],
      ["month", 2592000],
      ["week", 604800],
      ["day", 86400],
      ["hour", 3600],
      ["minute", 60],
    ];
    for (const [name, secs] of units) {
      const n = Math.floor(s / secs);
      if (n >= 1) {
        return `${n} ${name}${n > 1 ? "s" : ""} ago`;
      }
    }
    return "just now";
  }

  function showLive(pr) {
    if (!live || !pr) {
      return;
    }
    liveText.textContent = "Latest merged: ";
    const a = document.createElement("a");
    a.href = pr.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = `#${pr.number} ${pr.title}`;
    liveText.appendChild(a);
    liveText.appendChild(document.createTextNode(`, ${ago(new Date(pr.merged))}.`));
    live.hidden = false;
  }

  async function loadLive() {
    try {
      const cached = JSON.parse(sessionStorage.getItem("enginePR") || "null");
      if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
        showLive(cached.pr);
        return;
      }
    } catch (e) {
      // ignore
    }
    try {
      const res = await fetch(
        "https://api.github.com/repos/shimakaze09/Engine/pulls?state=closed&sort=updated&direction=desc&per_page=10",
        { headers: { Accept: "application/vnd.github+json" } }
      );
      if (!res.ok) {
        return;
      }
      const list = await res.json();
      const merged = list
        .filter((p) => p.merged_at)
        .sort((a, b) => new Date(b.merged_at) - new Date(a.merged_at))[0];
      if (!merged) {
        return;
      }
      const pr = { number: merged.number, title: merged.title, url: merged.html_url, merged: merged.merged_at };
      try {
        sessionStorage.setItem("enginePR", JSON.stringify({ at: Date.now(), pr }));
      } catch (e) {
        // ignore
      }
      showLive(pr);
    } catch (e) {
      // offline or rate-limited: the line just stays hidden
    }
  }

  window.addEventListener("game:read", (e) => {
    if (e.detail?.id === "engine") loadLive();
  });
  if (live && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          io.disconnect();
          loadLive();
        }
      },
      { rootMargin: "400px 0px" }
    );
    io.observe(live.parentElement);
  }

  // ------------------------------------------------------- devtools greeting
  console.log(
    "%c\n" +
      "     _  ___  _   _ _   _\n" +
      "    | |/ _ \\| | | | \\ | |\n" +
      " _  | | | | | |_| |  \\| |\n" +
      "| |_| | |_| |  _  | |\\  |\n" +
      " \\___/ \\___/|_| |_|_| \\_|\n",
    "color:#ffb547; font-family:monospace;"
  );
  console.log(
    "%cyou found the debug port.\n" +
      "%cthere's a better shell in the page: press ~.\n" +
      "since you're here: start a game, then try  noclip,  god  or  give vulkan\n\n" +
      "mail: yangtianzhuo970425@gmail.com",
    "color:#7be495; font-weight:bold; font-family:monospace;",
    "color:#9aa3cc; font-family:monospace;"
  );
})();
