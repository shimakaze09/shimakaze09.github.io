// site.js: page-level behaviour. Top bar, the intro moment, themes, uptime,
// achievements, the live "latest merged" line and the noclip ESP overlay.

(() => {
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- top bar
  const topbar = document.getElementById("topbar");
  const onScroll = () => topbar.classList.toggle("scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ------------------------------------------------------------ intro moment
  // The title rises while the landscape's exposure comes up. Fonts first, so it
  // doesn't rise twice.
  const ready = () => requestAnimationFrame(() => document.body.classList.add("ready"));
  if (document.fonts && document.fonts.ready && !REDUCED) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(ready);
  } else {
    ready();
  }

  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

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
    { id: "console", title: "Tilde", how: "Opened the console." },
    { id: "lantern", title: "Make a wish", how: "Released a lantern." },
    { id: "lamplighter", title: "Lamplighter", how: "Released ten lanterns." },
    { id: "pilot", title: "Pilot", how: "Took the camera for a flight." },
    { id: "xray", title: "X-ray", how: "Switched the render view." },
    { id: "bedtime", title: "Bedtime", how: "Turned off the cottage lights." },
    { id: "vim", title: "Escaped vim", how: "Got out of vim. Most don't." },
    { id: "noclip", title: "Wallhack", how: "Turned on noclip." },
    { id: "twin", title: "Small talk", how: "Talked to the digital twin." },
    { id: "train", title: "Choo choo", how: "Mistyped ls." },
    { id: "konami", title: "Thirty lives", how: "Entered the Konami code." },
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

  // ----------------------------------------------------------- noclip (ESP)
  // Labels every [data-esp] element like the AssaultCube cheat did:
  // name, distance from the middle of the screen, and a health bar.
  let espTimer = null;
  function updateEsp() {
    const cy = window.innerHeight / 2;
    document.querySelectorAll("[data-esp]").forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - cy) / 42;
      el.setAttribute("data-dist", d.toFixed(1));
      if (!el.style.getPropertyValue("--hp")) {
        el.style.setProperty("--hp", `${40 + ((i * 37) % 61)}%`);
      }
    });
  }
  window.setNoclip = (on) => {
    document.body.classList.toggle("noclip", on);
    if (on) {
      updateEsp();
      window.addEventListener("scroll", updateEsp, { passive: true });
      espTimer = setInterval(updateEsp, 500);
      window.achieve("noclip");
    } else {
      window.removeEventListener("scroll", updateEsp);
      clearInterval(espTimer);
    }
    return on;
  };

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
      "%cthere's a better shell on the page: press ~.\n" +
      "since you're here: try  noclip,  vim,  or  sudo rm -rf /\n\n" +
      "mail: yangtianzhuo970425@gmail.com",
    "color:#7be495; font-weight:bold; font-family:monospace;",
    "color:#9aa3cc; font-family:monospace;"
  );
})();
