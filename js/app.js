/* Frame Time — Application Logic */
(function () {
  "use strict";

  var STORAGE_KEY = "frame_time_v1";
  var APP_VERSION = "1.0.3";
  var pendingDownloadUrl = "";
  var cs = new window.AECEPBridge();
  var inAE = cs.inCEPHost();

  var iconPencil = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  var iconCheck = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  var iconPlay = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  var iconPause = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
  var iconExpand = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
  var iconCollapse = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

  function updateResponsiveWidgetMode() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var autoWidget = (w <= 265 || h <= 260);
    var isWidget = manualWidgetMode || autoWidget;
    var isStrip = isWidget && (h <= 145 && w >= 270);

    document.body.classList.toggle("is-widget", isWidget);
    document.body.classList.toggle("is-strip", isStrip);

    var toggleBtn = document.getElementById("toggle-widget-btn");
    if (toggleBtn) {
      toggleBtn.classList.toggle("active", manualWidgetMode);
      toggleBtn.innerHTML = manualWidgetMode ? iconExpand : iconCollapse;
      toggleBtn.title = manualWidgetMode ? "Expand to Full Panel" : "Switch to Mini Widget Mode";
    }

    if (isWidget) {
      document.getElementById("tab-timer").classList.remove("hidden");
      document.getElementById("tab-projects").classList.add("hidden");
      document.getElementById("tab-settings").classList.add("hidden");
    } else {
      var activeTab = document.querySelector(".tab-btn.active");
      var target = activeTab ? activeTab.getAttribute("data-tab") : "timer";
      ["timer", "projects", "settings"].forEach(function (t) {
        document.getElementById("tab-" + t).classList.toggle("hidden", t !== target);
      });
    }
  }

  var themePresets = {
    "ae-blue": { accent: "#2d8ceb", surface: "#232323", inner: "#1a1a1a", header: "#2a2a2a", border: "#383838", text: "#f1f5f9", muted: "#9ca3af" },
    "crimson": { accent: "#ef4444", surface: "#1f1719", inner: "#151011", header: "#261c1e", border: "#3b282c", text: "#f8fafc", muted: "#b89da3" },
    "emerald": { accent: "#10b981", surface: "#141e1b", inner: "#0e1513", header: "#192622", border: "#253b34", text: "#f0fdf4", muted: "#95b5a8" },
    "amber":   { accent: "#f59e0b", surface: "#1f1b14", inner: "#15120d", header: "#272118", border: "#3d3324", text: "#fffbeb", muted: "#bfb199" },
    "violet":  { accent: "#8b5cf6", surface: "#1a1724", inner: "#12101a", header: "#211d2e", border: "#342d47", text: "#f5f3ff", muted: "#a99fc4" },
    "obsidian":{ accent: "#06b6d4", surface: "#111317", inner: "#090a0c", header: "#16191f", border: "#242933", text: "#f8fafc", muted: "#94a3b8" }
  };

  function defaultState() {
    return {
      version: 1,
      settings: {
        themeKey: "ae-blue",
        accentColor: "#2d8ceb",
        dailyGoalHours: 8,
        breakIntervalMin: 30,
        breakEnabled: true,
        lapFeatureEnabled: false,
        mouseTimelineEdit: false,
        autoStartUnsaved: true,
        carryOnSave: true,
        trackRender: true,
        timelineAnimation: true,
        idleMinutes: 5,
        chimeType: "soft-bell",
        volume: 65,
        pauseOnBreak: true,
        autoResumeBreakOnActivity: true,
        routineEnabled: true,
        routineTargets: { stretch: 3, water: 6, eye: 6 },
        collapsedCards: { timeline: false, break: false },
        efficiencyView: "donut",
        updateUrl: ""
      },
      dailyLogs: {},
      projects: {}
    };
  }

  var state = defaultState();

  // Runtime session state
  var currentProjectKey = "__unsaved__";
  var currentProjectName = "Untitled Project";
  var currentProjectSaved = false;
  var sessionSeconds = 0;
  var breakSecondsElapsed = 0;
  var isPaused = false;
  var isIdle = false;
  var isRendering = false;
  var isEditTimeMode = false;
  var isScrubbingTimeline = false;
  var pollingInFlight = false;
  var lastActivitySig = "";
  var lastActivityMs = Date.now();
  var lastTickMs = Date.now();
  var ticksSinceSave = 0;
  var periodFilter = "all";
  var statsMode = "week";
  var weekOffset = 0;
  var calYear = new Date().getFullYear();
  var calMonth = new Date().getMonth();
  var selectedChartDateKey = null;
  var chartsCollapsed = false;
  var manualWidgetMode = false;
  var resetArmed = false;
  var resetArmTimer = null;
  var breakModalTimer = null;
  var breakElapsedSec = 0;
  var isBreakModalOpen = false;
  var breakModalOpenedMs = 0;
  var breakWasManual = false;
  var breakActivityChanges = 0;
  var armedDeleteKey = null;
  var armedDeleteTimer = null;
  var audioCtx = null;

  function dateKeyOffset(daysAgo) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function formatShortMonthDay(daysAgo) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[d.getMonth()] + " " + d.getDate();
  }

  function shortDayLabel(daysAgo) {
    if (daysAgo === 0) return "Today";
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return names[d.getDay()];
  }

  function todayKey() {
    return dateKeyOffset(0);
  }

  function fmtHMS(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return [h, m, s].map(function (v) { return String(v).padStart(2, "0"); }).join(":");
  }

  function fmtMS(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function fmtHM(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    return String(h).padStart(2, "0") + "h " + String(m).padStart(2, "0") + "m";
  }

  function ensureTodayLog() {
    var tk = todayKey();
    if (!state.dailyLogs[tk]) {
      state.dailyLogs[tk] = { blocks: [], idleSeconds: 0, routine: { stretch: 0, water: 0, eye: 0 } };
    }
    if (!state.dailyLogs[tk].routine) {
      state.dailyLogs[tk].routine = { stretch: 0, water: 0, eye: 0 };
    }
    if (typeof state.dailyLogs[tk].idleSeconds !== "number") {
      state.dailyLogs[tk].idleSeconds = 0;
    }
    return state.dailyLogs[tk];
  }

  function adjustRoutine(key, delta) {
    var log = ensureTodayLog();
    var cur = Number(log.routine[key] || 0);
    log.routine[key] = Math.max(0, cur + delta);
    persistState();
    renderRoutine();
    renderCollapsedCards();
  }

  function renderCollapsedCards() {
    var cc = state.settings.collapsedCards || { timeline: false, break: false };

    var tCollapsed = Boolean(cc.timeline);
    document.getElementById("timeline-card").classList.toggle("is-collapsed", tCollapsed);
    document.getElementById("timeline-card-body").classList.toggle("hidden", tCollapsed);
    document.getElementById("timeline-head-controls").classList.toggle("hidden", tCollapsed);
    document.getElementById("timeline-chevron").textContent = tCollapsed ? "▸" : "▾";

    var bCollapsed = Boolean(cc.break);
    document.getElementById("break-card").classList.toggle("is-collapsed", bCollapsed);
    document.getElementById("break-card-body").classList.toggle("hidden", bCollapsed);
    document.getElementById("break-head-controls").classList.toggle("hidden", bCollapsed);
    document.getElementById("break-chevron").textContent = bCollapsed ? "▸" : "▾";
  }

  function renderRoutine() {
    var list = document.getElementById("routine-list");
    if (!list) return;
    list.classList.toggle("hidden", !state.settings.routineEnabled);

    var log = ensureTodayLog();
    var r = log.routine;
    var targets = state.settings.routineTargets || { stretch: 3, water: 6, eye: 6 };
    var labels = { stretch: "Stretch", water: "Water", eye: "Eye Rest" };

    ["stretch", "water", "eye"].forEach(function (k) {
      var count = Number(r[k] || 0);
      var target = Math.max(1, Number(targets[k] || 1));
      var done = count >= target;
      var btn = list.querySelector('[data-routine="' + k + '"]');
      if (btn) {
        btn.textContent = labels[k] + " " + count + "/" + target + (done ? " ✓" : "");
        btn.classList.toggle("done", done);
      }
      var mCnt = document.getElementById("modal-cnt-" + k);
      if (mCnt) {
        mCnt.textContent = count + "/" + target;
      }
    });
  }

  function ensureProject(key, name, path) {
    if (!state.projects[key]) {
      state.projects[key] = {
        key: key,
        name: name || "Untitled Project",
        path: path || "",
        tag: "",
        editSeconds: 0,
        renderSeconds: 0,
        idleSeconds: 0,
        lastActiveISO: new Date().toISOString(),
        laps: []
      };
    } else {
      if (name) { state.projects[key].name = name; }
      if (path) { state.projects[key].path = path; }
    }
    return state.projects[key];
  }

  function addSecondsToTodayBlock(key, name, secDelta, kind) {
    if (secDelta === 0) return;
    var log = ensureTodayLog();
    var blocks = log.blocks;
    var last = blocks.length ? blocks[blocks.length - 1] : null;
    if (last && last.projectKey === key && last.kind === kind) {
      last.sec = Math.max(0, last.sec + secDelta);
      last.projectName = name;
    } else if (secDelta > 0) {
      blocks.push({
        projectKey: key,
        projectName: name,
        sec: secDelta,
        kind: kind
      });
    }
  }

  function persistState() {
    var raw = JSON.stringify(state);
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch (e) {}
    if (inAE) {
      cs.evalScript("FRAME_TIME_writeData(" + JSON.stringify(raw) + ")");
    }
  }

  function mergeLoadedData(parsed) {
    if (!parsed || typeof parsed !== "object") return;
    var def = defaultState();
    state.settings = Object.assign({}, def.settings, parsed.settings || {});
    state.settings.routineTargets = Object.assign({}, def.settings.routineTargets, (parsed.settings && parsed.settings.routineTargets) || {});
    state.settings.collapsedCards = Object.assign({}, def.settings.collapsedCards, (parsed.settings && parsed.settings.collapsedCards) || {});
    state.dailyLogs = parsed.dailyLogs || {};
    state.projects = parsed.projects || {};
  }

  function loadInitialState(done) {
    var localRaw = "";
    try { localRaw = localStorage.getItem(STORAGE_KEY) || ""; } catch (e) {}

    if (inAE) {
      cs.evalScript("FRAME_TIME_readData()", function (diskRaw) {
        var chosen = (diskRaw && diskRaw.trim().length > 2) ? diskRaw : localRaw;
        if (chosen) {
          try { mergeLoadedData(JSON.parse(chosen)); } catch (e) {}
        }
        done();
      });
    } else {
      if (localRaw) {
        try { mergeLoadedData(JSON.parse(localRaw)); } catch (e) {}
      } else {
        // Seed friendly demo data only for standalone browser preview
        var tk = todayKey();
        state.projects["demo_1"] = {
          key: "demo_1",
          name: "Instagram_Reel_04.aep",
          path: "D:/Projects/Reels/Instagram_Reel_04.aep",
          tag: "Client: Studio",
          editSeconds: 5 * 3600 + 18 * 60 + 40,
          renderSeconds: 14 * 60 + 20,
          idleSeconds: 22 * 60 + 10,
          lastActiveISO: new Date().toISOString(),
          laps: [{ num: 1, sec: 57 * 60 }]
        };
        state.projects["demo_2"] = {
          key: "demo_2",
          name: "Brand_Logo_Reveal_v2.aep",
          path: "D:/Projects/Brand/Brand_Logo_Reveal_v2.aep",
          tag: "Final Render",
          editSeconds: 12 * 3600 + 45 * 60,
          renderSeconds: 42 * 60,
          idleSeconds: 38 * 60,
          lastActiveISO: new Date(Date.now() - 86400000).toISOString(),
          laps: []
        };
        state.dailyLogs[dateKeyOffset(5)] = { idleSeconds: 18 * 60, blocks: [{ projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 190 * 60, kind: "edit" }, { projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 20 * 60, kind: "render" }] };
        state.dailyLogs[dateKeyOffset(4)] = { idleSeconds: 24 * 60, blocks: [{ projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 260 * 60, kind: "edit" }] };
        state.dailyLogs[dateKeyOffset(2)] = { idleSeconds: 15 * 60, blocks: [{ projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 145 * 60, kind: "edit" }, { projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 22 * 60, kind: "render" }] };
        state.dailyLogs[dateKeyOffset(1)] = { idleSeconds: 22 * 60, blocks: [{ projectKey: "demo_1", projectName: "Instagram_Reel_04.aep", sec: 210 * 60, kind: "edit" }, { projectKey: "demo_1", projectName: "Instagram_Reel_04.aep", sec: 14 * 60, kind: "render" }] };
        state.dailyLogs[tk] = {
          idleSeconds: 16 * 60,
          blocks: [
            { projectKey: "demo_2", projectName: "Brand_Logo_Reveal_v2.aep", sec: 95 * 60, kind: "edit" },
            { projectKey: "demo_1", projectName: "Instagram_Reel_04.aep", sec: 57 * 60, kind: "edit" }
          ]
        };
        currentProjectKey = "demo_1";
        currentProjectName = "Instagram_Reel_04.aep";
        currentProjectSaved = true;
        sessionSeconds = 42 * 60 + 18;
      }
      done();
    }
  }

  // ---------- WebAudio Gentle Chimes ----------
  function playChime(typeOverride) {
    var chimeType = typeOverride || state.settings.chimeType;
    if (chimeType === "silent" || state.settings.volume <= 0) return;

    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") { audioCtx.resume(); }

      var vol = (state.settings.volume / 100) * 0.25;
      var now = audioCtx.currentTime;

      function tone(freq, startOffset, dur, wave) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = wave || "sine";
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.04);
      }

      if (chimeType === "soft-bell") {
        tone(523.25, 0.0, 0.9, "sine");   // C5
        tone(659.25, 0.16, 1.0, "sine");  // E5
        tone(783.99, 0.34, 1.2, "triangle"); // G5
      } else if (chimeType === "wood-tick") {
        tone(392.0, 0.0, 0.28, "triangle"); // G4
        tone(587.33, 0.14, 0.35, "triangle"); // D5
      } else if (chimeType === "zen-chord") {
        tone(261.63, 0.0, 1.5, "sine");   // C4
        tone(329.63, 0.05, 1.5, "sine");  // E4
        tone(392.0, 0.10, 1.5, "sine");   // G4
        tone(587.33, 0.15, 1.6, "sine");  // D5
      }
    } catch (e) {}
  }

  // ---------- Theme & Accent ----------
  function getContrastFg(hex) {
    var clean = hex.replace("#", "");
    if (clean.length !== 6) return "#ffffff";
    var r = parseInt(clean.slice(0, 2), 16);
    var g = parseInt(clean.slice(2, 4), 16);
    var b = parseInt(clean.slice(4, 6), 16);
    var yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 155 ? "#0f172a" : "#ffffff";
  }

  function applyAccent(hex, save) {
    state.settings.accentColor = hex;
    var root = document.documentElement;
    root.style.setProperty("--ae-accent", hex);
    root.style.setProperty("--ae-accent-fg", getContrastFg(hex));
    document.getElementById("custom-accent-picker").value = hex;
    document.getElementById("accent-hex-label").textContent = hex.toUpperCase();
    if (save) persistState();
  }

  function applyTheme(key, save, keepAccent) {
    var t = themePresets[key] || themePresets["ae-blue"];
    state.settings.themeKey = key;
    var root = document.documentElement;
    root.style.setProperty("--ae-surface", t.surface);
    root.style.setProperty("--ae-surface-inner", t.inner);
    root.style.setProperty("--ae-surface-header", t.header);
    root.style.setProperty("--ae-border", t.border);
    root.style.setProperty("--ae-text", t.text);
    root.style.setProperty("--ae-muted", t.muted);

    document.querySelectorAll(".theme-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme") === key);
    });
    if (!keepAccent) {
      applyAccent(t.accent, false);
    }
    if (save) persistState();
  }

  // ---------- Rendering UI ----------
  function renderStatus() {
    var dot = document.getElementById("status-dot");
    var badge = document.getElementById("status-badge");
    var detail = document.getElementById("activity-detail");
    var pauseBtn = document.getElementById("pause-btn");

    if (isRendering) {
      dot.className = "status-dot pulsing";
      dot.style.backgroundColor = "var(--ae-render)";
      badge.textContent = "Rendering";
      badge.style.color = "var(--ae-render)";
      detail.textContent = "Render Queue active (break timer paused)";
      detail.style.color = "var(--ae-render)";
      pauseBtn.innerHTML = isPaused ? iconPlay : iconPause;
    } else if (isPaused) {
      dot.className = "status-dot";
      dot.style.backgroundColor = "var(--ae-muted)";
      badge.textContent = "Paused";
      badge.style.color = "var(--ae-muted)";
      detail.textContent = "Timer manually paused";
      detail.style.color = "var(--ae-muted)";
      pauseBtn.innerHTML = iconPlay;
      pauseBtn.title = "Resume Timer";
    } else if (isIdle) {
      dot.className = "status-dot";
      dot.style.backgroundColor = "var(--ae-warning)";
      badge.textContent = "Idle";
      badge.style.color = "var(--ae-warning)";
      detail.textContent = "No AE activity for " + state.settings.idleMinutes + "m (auto-paused)";
      detail.style.color = "var(--ae-warning)";
      pauseBtn.innerHTML = iconPlay;
      pauseBtn.title = "Resume Now";
    } else {
      dot.className = "status-dot pulsing";
      dot.style.backgroundColor = "var(--ae-success)";
      badge.textContent = "Active";
      badge.style.color = "var(--ae-success)";
      var ago = Math.max(0, Math.round((Date.now() - lastActivityMs) / 1000));
      detail.textContent = inAE ? ("AE activity " + ago + "s ago") : "Preview active";
      detail.style.color = "var(--ae-success)";
      pauseBtn.innerHTML = iconPause;
      pauseBtn.title = "Pause Timer";
    }
    document.body.classList.toggle(
      "is-actively-filling",
      state.settings.timelineAnimation !== false && !isPaused && !isIdle
    );
  }

  function renderLaps() {
    var proj = state.projects[currentProjectKey];
    var laps = (proj && proj.laps) ? proj.laps : [];
    document.getElementById("lap-badge").textContent = "Lap #" + (laps.length + 1);
    document.getElementById("laps-count").textContent = laps.length + (laps.length === 1 ? " lap" : " laps");
    var list = document.getElementById("laps-list");
    list.innerHTML = "";
    laps.slice(-4).forEach(function (lap) {
      var pill = document.createElement("span");
      pill.className = "lap-pill tabular-nums";
      pill.textContent = "#" + lap.num + " • " + fmtHMS(lap.sec);
      list.appendChild(pill);
    });
  }

  function renderLapVisibility() {
    var on = Boolean(state.settings.lapFeatureEnabled);
    document.getElementById("controls-grid").classList.toggle("with-lap", on);
    document.getElementById("lap-session-btn").classList.toggle("hidden", !on);
    document.getElementById("lap-badge").classList.toggle("hidden", !on);
    document.getElementById("laps-container").classList.toggle("hidden", !on);
  }

  function renderTimeline() {
    var goalHours = state.settings.dailyGoalHours;
    var goalSec = goalHours * 3600;
    var ruler = document.getElementById("timeline-ruler");
    var ticks = [0, 0.25, 0.5, 0.75, 1].map(function (f) {
      var v = goalHours * f;
      return (Number.isInteger(v) ? v : Number(v.toFixed(1))) + "h";
    });
    ruler.innerHTML = ticks.map(function (t) { return "<span>" + t + "</span>"; }).join("");

    var log = ensureTodayLog();
    var blocks = log.blocks || [];
    var totalWorkedSec = blocks.reduce(function (sum, b) { return sum + (b.sec || 0); }, 0);

    var segsContainer = document.getElementById("timeline-segments");
    segsContainer.innerHTML = "";
    var usedPct = 0;

    blocks.forEach(function (blk, idx) {
      if (!blk.sec || blk.sec <= 0) return;
      var pct = (blk.sec / goalSec) * 100;
      var clipped = Math.min(pct, Math.max(0, 100 - usedPct));
      if (clipped <= 0) return;
      usedPct += clipped;

      var seg = document.createElement("div");
      var isLast = (idx === blocks.length - 1) && blk.projectKey === currentProjectKey;
      seg.className = "timeline-seg " + (isLast ? "live" : (idx === 0 ? "past" : "lap"));
      if (blk.kind === "render") {
        seg.style.backgroundColor = "var(--ae-render)";
      }
      seg.style.width = clipped + "%";
      seg.title = blk.projectName + " (" + fmtHMS(blk.sec) + ")";
      seg.addEventListener("mouseenter", function () {
        if (!isScrubbingTimeline) {
          document.getElementById("timeline-hover-info").textContent = blk.projectName + " • " + fmtHMS(blk.sec);
        }
      });
      segsContainer.appendChild(seg);
    });

    var clampedPct = Math.min(100, usedPct);
    var wave = document.getElementById("timeline-wave");
    if (wave) {
      wave.style.width = clampedPct + "%";
    }
    document.getElementById("timeline-playhead").style.left = clampedPct + "%";
    document.getElementById("timeline-worked").textContent = fmtHM(totalWorkedSec);

    var remEl = document.getElementById("timeline-remaining");
    if (totalWorkedSec >= goalSec) {
      remEl.textContent = "Goal reached! +" + fmtHM(totalWorkedSec - goalSec);
      remEl.style.color = "var(--ae-success)";
    } else {
      remEl.textContent = "Left: " + fmtHM(goalSec - totalWorkedSec);
      remEl.style.color = "var(--ae-muted)";
    }

    var pctOfGoal = Math.round((totalWorkedSec / goalSec) * 100);
    var wFill = document.getElementById("widget-goal-fill");
    if (wFill) {
      wFill.style.width = Math.min(100, pctOfGoal) + "%";
    }
    if (isScrubbingTimeline && !isEditTimeMode) {
      document.getElementById("timeline-hover-info").textContent =
        "Setting Daily Goal: " + goalHours + "h (" + pctOfGoal + "% completed)";
    } else {
      document.getElementById("timeline-hover-info").textContent =
        (isScrubbingTimeline ? "Editing Time: " : "Now: ") + currentProjectName + " • " + pctOfGoal + "% of " + goalHours + "h goal";
    }
  }

  function renderClocks() {
    var proj = ensureProject(currentProjectKey, currentProjectName, currentProjectSaved ? currentProjectKey : "");
    var totalSec = (proj.editSeconds || 0) + (proj.renderSeconds || 0);

    document.getElementById("project-name").textContent = currentProjectName;
    document.getElementById("project-saved-pill").textContent = currentProjectSaved ? "Saved" : "Unsaved";
    document.getElementById("session-clock").textContent = fmtHMS(sessionSeconds);
    document.getElementById("total-clock").textContent = fmtHMS(totalSec);
    document.getElementById("edit-total-readout").textContent = fmtHMS(proj.editSeconds || 0);
    document.getElementById("render-total-readout").textContent = fmtHMS(proj.renderSeconds || 0);
    document.getElementById("idle-total-readout").textContent = fmtHMS(proj.idleSeconds || 0);

    var breakLimitSec = state.settings.breakIntervalMin * 60;
    var remaining = Math.max(0, breakLimitSec - breakSecondsElapsed);
    var pct = Math.min(100, Math.round((breakSecondsElapsed / breakLimitSec) * 100));
    document.getElementById("break-countdown").textContent = fmtMS(remaining);
    document.getElementById("break-progress-bar").style.width = pct + "%";
    var wBreak = document.getElementById("widget-break-chip");
    if (wBreak) {
      wBreak.textContent = "Break " + fmtMS(remaining);
    }

    renderTimeline();
  }

  var PROJECT_COLORS = ["var(--ae-accent)", "#10b981", "#a855f7", "#f59e0b", "#ec4899", "#06b6d4"];

  function getProjectColorMap() {
    var keys = Object.keys(state.projects)
      .filter(function (k) { return k !== "__unsaved__"; })
      .sort(function (a, b) {
        var pa = state.projects[a], pb = state.projects[b];
        return ((pb.editSeconds || 0) + (pb.renderSeconds || 0)) - ((pa.editSeconds || 0) + (pa.renderSeconds || 0));
      });
    var map = {};
    keys.forEach(function (k, idx) {
      map[k] = PROJECT_COLORS[idx % PROJECT_COLORS.length];
    });
    return map;
  }

  function formatAxisHour(h) {
    return (Number.isInteger(h) ? h : Number(h.toFixed(1))) + "h";
  }

  function renderProjectsChart(filteredItems) {
    var weekEl = document.getElementById("week-bars");
    var xAxisEl = document.getElementById("week-xaxis");
    var yAxisEl = document.getElementById("xy-yaxis");
    var legendEl = document.getElementById("chart-legend");
    var projBarsEl = document.getElementById("proj-bars");
    var weekBadge = document.getElementById("week-total-badge");
    var readout = document.getElementById("chart-hover-readout");
    if (!weekEl || !projBarsEl) return;

    var colorMap = getProjectColorMap();

    // 1. Build 7-Day Window per-project stacked data from dailyLogs (supports browsing past weeks)
    var days = [];
    var maxDaySec = 0;
    var weekTotalSec = 0;
    var seenWeekProjects = {};
    var weekProjTotals = {};
    var startDaysAgo = weekOffset * 7 + 6;
    var endDaysAgo = weekOffset * 7;

    var weekLabelEl = document.getElementById("week-range-label");
    var weekNextBtn = document.getElementById("week-next-btn");
    var weekTodayBtn = document.getElementById("week-today-btn");
    var rangeLabel = weekOffset === 0
      ? "Last 7 Days"
      : (formatShortMonthDay(startDaysAgo) + " – " + formatShortMonthDay(endDaysAgo));
    if (weekLabelEl) weekLabelEl.textContent = rangeLabel;
    if (weekNextBtn) weekNextBtn.disabled = (weekOffset <= 0);
    if (weekTodayBtn) weekTodayBtn.classList.toggle("hidden", weekOffset <= 0);

    for (var dAgo = startDaysAgo; dAgo >= endDaysAgo; dAgo--) {
      var dk = dateKeyOffset(dAgo);
      var log = state.dailyLogs[dk];
      var byProj = {};
      var tot = 0;
      var dEdit = 0;
      var dRender = 0;
      var dIdle = (log && typeof log.idleSeconds === "number") ? log.idleSeconds : 0;
      if (log && log.blocks) {
        log.blocks.forEach(function (b) {
          var sec = b.sec || 0;
          if (sec <= 0) return;
          if (b.kind === "render") dRender += sec;
          else dEdit += sec;
          var pk = b.projectKey || "__unsaved__";
          if (!byProj[pk]) {
            byProj[pk] = { key: pk, name: b.projectName || "Project", sec: 0 };
          }
          byProj[pk].sec += sec;
          if (pk !== "__unsaved__") {
            if (!weekProjTotals[pk]) {
              weekProjTotals[pk] = { key: pk, name: b.projectName || "Project", editSeconds: 0, renderSeconds: 0 };
            }
            if (b.kind === "render") weekProjTotals[pk].renderSeconds += sec;
            else weekProjTotals[pk].editSeconds += sec;
          }
          tot += sec;
          seenWeekProjects[pk] = byProj[pk].name;
        });
      }
      weekTotalSec += tot;
      if (tot > maxDaySec) maxDaySec = tot;
      var segs = Object.keys(byProj).map(function (k) { return byProj[k]; });
      var dayName = shortDayLabel(dAgo);
      var fullLbl = dAgo === 0 ? "Today" : (weekOffset === 0 ? dayName : (dayName + ", " + formatShortMonthDay(dAgo)));
      days.push({
        dateKey: dk,
        label: fullLbl,
        shortLabel: dAgo === 0 ? "To" : dayName.slice(0, 2),
        isToday: dAgo === 0,
        segs: segs,
        editSec: dEdit,
        renderSec: dRender,
        idleSec: dIdle,
        totalSec: tot
      });
    }

    // Dynamic Y-axis top value scaled to the highest hour total in the week
    var maxScaleHours = maxDaySec <= 3600 ? 1 : Math.max(2, Math.ceil(maxDaySec / 7200) * 2);
    var scaleMaxSec = maxScaleHours * 3600;

    yAxisEl.innerHTML = [1, 0.75, 0.5, 0.25, 0].map(function (f) {
      return "<span>" + formatAxisHour(maxScaleHours * f) + "</span>";
    }).join("");

    weekBadge.textContent = "Week: " + fmtHM(weekTotalSec);
    weekEl.innerHTML = "";
    xAxisEl.innerHTML = "";

    days.forEach(function (d) {
      var isSel = selectedChartDateKey === d.dateKey;
      var col = document.createElement("div");
      col.className = "xy-col" + (isSel ? " is-selected" : "");
      col.title = "Click to inspect " + d.label + " (" + fmtHM(d.totalSec) + ")";

      d.segs.forEach(function (seg, idx) {
        var pct = (seg.sec / scaleMaxSec) * 100;
        if (seg.sec > 0 && pct < 2) pct = 2;
        var bar = document.createElement("div");
        bar.className = "xy-seg" + (idx === 0 ? " top" : "");
        bar.style.height = Math.min(100, pct) + "%";
        bar.style.backgroundColor = colorMap[seg.key] || "var(--ae-accent)";
        col.appendChild(bar);
      });

      col.addEventListener("mouseenter", function () {
        if (!d.segs.length) {
          readout.textContent = d.label + ": 00h 00m" + (d.idleSec ? " (Idle " + fmtHM(d.idleSec) + ")" : "");
          return;
        }
        var parts = d.segs.map(function (s) { return s.name + " " + fmtHM(s.sec); }).join(", ");
        readout.textContent = d.label + " • " + fmtHM(d.totalSec) + " (" + parts + ")";
      });
      col.addEventListener("click", function () {
        selectedChartDateKey = (selectedChartDateKey === d.dateKey) ? null : d.dateKey;
        renderProjectsChart(filteredItems);
      });
      weekEl.appendChild(col);

      var xLbl = document.createElement("span");
      xLbl.className = (d.isToday ? "is-today " : "") + (isSel ? "is-selected" : "");
      xLbl.textContent = d.shortLabel;
      xAxisEl.appendChild(xLbl);
    });

    // Legend for active week projects
    legendEl.innerHTML = "";
    var weekKeys = Object.keys(seenWeekProjects).filter(function (k) { return k !== "__unsaved__"; });
    if (!weekKeys.length) {
      legendEl.classList.add("hidden");
    } else {
      legendEl.classList.remove("hidden");
      weekKeys.slice(0, 6).forEach(function (pk) {
        var item = document.createElement("span");
        item.className = "split-pill";
        var dot = document.createElement("span");
        dot.className = "mini-dot";
        dot.style.backgroundColor = colorMap[pk] || "var(--ae-accent)";
        var nm = document.createElement("span");
        nm.className = "truncate";
        nm.style.maxWidth = "95px";
        nm.textContent = seenWeekProjects[pk];
        item.appendChild(dot);
        item.appendChild(nm);
        legendEl.appendChild(item);
      });
    }

    document.getElementById("week-view-box").classList.toggle("hidden", statsMode !== "week");
    document.getElementById("month-view-box").classList.toggle("hidden", statsMode !== "month");
    document.getElementById("stats-mode-week").classList.toggle("active", statsMode === "week");
    document.getElementById("stats-mode-month").classList.toggle("active", statsMode === "month");

    if (statsMode === "month") {
      renderMonthCalendar(filteredItems);
    } else {
      renderEfficiency(filteredItems, days, rangeLabel);
    }

    // 2. Per-Project Share Horizontal Bars (scoped to selected past week when browsing history)
    projBarsEl.innerHTML = "";
    var barSource = filteredItems || [];
    if (statsMode === "week" && weekOffset > 0) {
      var searchQ = (document.getElementById("project-search").value || "").trim().toLowerCase();
      barSource = Object.keys(weekProjTotals).map(function (pk) { return weekProjTotals[pk]; }).filter(function (wp) {
        if (!searchQ) return true;
        var orig = state.projects[wp.key];
        var hay = (wp.name + " " + ((orig && orig.tag) || "")).toLowerCase();
        return hay.indexOf(searchQ) !== -1;
      });
    }
    var sorted = barSource.slice().sort(function (a, b) {
      return ((b.editSeconds || 0) + (b.renderSeconds || 0)) - ((a.editSeconds || 0) + (a.renderSeconds || 0));
    }).slice(0, 5);

    if (!sorted.length) {
      var noData = document.createElement("div");
      noData.className = "muted";
      noData.textContent = "No projects in selected filter.";
      projBarsEl.appendChild(noData);
      return;
    }

    var grandTotal = sorted.reduce(function (s, p) { return s + (p.editSeconds || 0) + (p.renderSeconds || 0); }, 0);
    var maxProj = Math.max(1, (sorted[0].editSeconds || 0) + (sorted[0].renderSeconds || 0));

    sorted.forEach(function (p) {
      var tS = (p.editSeconds || 0) + (p.renderSeconds || 0);
      var sharePct = grandTotal > 0 ? Math.round((tS / grandTotal) * 100) : 0;
      var pColor = colorMap[p.key] || "var(--ae-accent)";

      var row = document.createElement("div");
      row.className = "proj-bar-row";

      var top = document.createElement("div");
      top.className = "row-between";
      var nameWrap = document.createElement("span");
      nameWrap.className = "split-pill truncate";
      nameWrap.style.minWidth = "0";
      var pDot = document.createElement("span");
      pDot.className = "mini-dot";
      pDot.style.backgroundColor = pColor;
      pDot.style.flexShrink = "0";
      var nameEl = document.createElement("span");
      nameEl.className = "truncate";
      nameEl.style.fontSize = "12px";
      nameEl.textContent = p.name;
      nameWrap.appendChild(pDot);
      nameWrap.appendChild(nameEl);

      var valEl = document.createElement("span");
      valEl.className = "muted tabular-nums";
      valEl.style.flexShrink = "0";
      valEl.textContent = fmtHM(tS) + " (" + sharePct + "%)";

      top.appendChild(nameWrap);
      top.appendChild(valEl);

      var barTrack = document.createElement("div");
      barTrack.className = "proj-bar-track";
      var w = (tS / maxProj) * 100;
      if (tS > 0 && w < 2) w = 2;

      var segEl = document.createElement("div");
      segEl.style.width = w + "%";
      segEl.style.height = "100%";
      segEl.style.backgroundColor = pColor;
      barTrack.appendChild(segEl);

      row.appendChild(top);
      row.appendChild(barTrack);
      projBarsEl.appendChild(row);
    });
  }

  var MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function renderMonthCalendar(filteredItems) {
    var grid = document.getElementById("cal-grid");
    var lbl = document.getElementById("cal-month-label");
    var badge = document.getElementById("week-total-badge");
    var readout = document.getElementById("chart-hover-readout");
    if (!grid || !lbl) return;

    lbl.textContent = MONTH_NAMES[calMonth] + " " + calYear;
    var daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    var firstDow = new Date(calYear, calMonth, 1).getDay();
    var offset = (firstDow + 1) % 7; // Sa=0..Fr=6
    var todayStr = todayKey();

    var monthDays = [];
    var maxSec = 3600;
    var monthTotalSec = 0;

    for (var day = 1; day <= daysInMonth; day++) {
      var dk = calYear + "-" + String(calMonth + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
      var log = state.dailyLogs[dk];
      var dEdit = 0, dRender = 0;
      var dIdle = (log && typeof log.idleSeconds === "number") ? log.idleSeconds : 0;
      var byProj = {};
      if (log && log.blocks) {
        log.blocks.forEach(function (b) {
          var s = b.sec || 0;
          if (s <= 0) return;
          if (b.kind === "render") dRender += s;
          else dEdit += s;
          var pk = b.projectKey || "__unsaved__";
          if (!byProj[pk]) byProj[pk] = { name: b.projectName || "Project", sec: 0 };
          byProj[pk].sec += s;
        });
      }
      var tot = dEdit + dRender;
      monthTotalSec += tot;
      if (tot > maxSec) maxSec = tot;
      monthDays.push({
        day: day,
        dateKey: dk,
        label: MONTH_NAMES[calMonth] + " " + day,
        isToday: dk === todayStr,
        editSec: dEdit,
        renderSec: dRender,
        idleSec: dIdle,
        totalSec: tot,
        projs: Object.keys(byProj).map(function (k) { return byProj[k]; })
      });
    }

    badge.textContent = MONTH_NAMES[calMonth] + ": " + fmtHM(monthTotalSec);
    grid.innerHTML = "";

    for (var e = 0; e < offset; e++) {
      grid.appendChild(document.createElement("div"));
    }

    monthDays.forEach(function (d) {
      var isSel = selectedChartDateKey === d.dateKey;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-cell" +
        (d.totalSec > 0 ? " has-work" : "") +
        (d.isToday ? " is-today" : "") +
        (isSel ? " is-selected" : "");
      btn.title = d.label + ": " + fmtHM(d.totalSec);

      if (d.totalSec > 0) {
        var fill = document.createElement("span");
        fill.className = "cal-fill";
        var ratio = d.totalSec / maxSec;
        fill.style.opacity = ratio <= 0.35 ? "0.28" : (ratio <= 0.70 ? "0.56" : "0.94");
        btn.appendChild(fill);
      }

      var num = document.createElement("span");
      num.className = "cal-num";
      num.textContent = String(d.day);
      btn.appendChild(num);

      btn.addEventListener("mouseenter", function () {
        if (!d.projs.length) {
          readout.textContent = d.label + ": 00h 00m" + (d.idleSec ? " (Idle " + fmtHM(d.idleSec) + ")" : "");
          return;
        }
        var pTxt = d.projs.map(function (p) { return p.name + " " + fmtHM(p.sec); }).join(", ");
        readout.textContent = d.label + " • " + fmtHM(d.totalSec) + " (" + pTxt + ")";
      });

      btn.addEventListener("click", function () {
        selectedChartDateKey = (selectedChartDateKey === d.dateKey) ? null : d.dateKey;
        renderMonthCalendar(filteredItems);
      });

      grid.appendChild(btn);
    });

    renderEfficiency(filteredItems, monthDays);
  }

  function renderEfficiency(filteredItems, daysData, rangeLabel) {
    var titleEl = document.getElementById("eff-scope-title");
    var clearBtn = document.getElementById("eff-clear-day");
    var focusBadge = document.getElementById("eff-focus-badge");
    if (!titleEl || !focusBadge) return;

    var eSec = 0, rSec = 0, iSec = 0;
    var selectedDay = null;
    if (selectedChartDateKey && daysData) {
      for (var i = 0; i < daysData.length; i++) {
        if (daysData[i].dateKey === selectedChartDateKey) {
          selectedDay = daysData[i];
          break;
        }
      }
    }

    if (selectedDay) {
      eSec = selectedDay.editSec || 0;
      rSec = selectedDay.renderSec || 0;
      iSec = selectedDay.idleSec || 0;
      titleEl.textContent = selectedDay.label + " • Efficiency";
      clearBtn.textContent = selectedDay.label + " ×";
      clearBtn.classList.remove("hidden");
    } else {
      clearBtn.classList.add("hidden");
      if (statsMode === "month" && daysData) {
        daysData.forEach(function (d) {
          eSec += d.editSec || 0;
          rSec += d.renderSec || 0;
          iSec += d.idleSec || 0;
        });
        titleEl.textContent = MONTH_NAMES[calMonth] + " • Efficiency";
      } else if (weekOffset > 0 && statsMode === "week" && daysData) {
        daysData.forEach(function (d) {
          eSec += d.editSec || 0;
          rSec += d.renderSec || 0;
          iSec += d.idleSec || 0;
        });
        titleEl.textContent = (rangeLabel || "Past Week") + " • Efficiency";
      } else if (periodFilter === "today" && daysData && daysData.length) {
        var todayObj = daysData[daysData.length - 1];
        eSec = todayObj.editSec || 0;
        rSec = todayObj.renderSec || 0;
        iSec = todayObj.idleSec || 0;
        titleEl.textContent = "Today • Efficiency";
      } else if (periodFilter === "week" && daysData) {
        daysData.forEach(function (d) {
          eSec += d.editSec || 0;
          rSec += d.renderSec || 0;
          iSec += d.idleSec || 0;
        });
        titleEl.textContent = "This Week • Efficiency";
      } else {
        (filteredItems || []).forEach(function (p) {
          eSec += p.editSeconds || 0;
          rSec += p.renderSeconds || 0;
          iSec += p.idleSeconds || 0;
        });
        titleEl.textContent = "All Time • Efficiency";
      }
    }

    var tot = eSec + rSec + iSec;
    var ePct = tot > 0 ? Math.round((eSec / tot) * 100) : 0;
    var rPct = tot > 0 ? Math.round((rSec / tot) * 100) : 0;
    var iPct = tot > 0 ? Math.max(0, 100 - ePct - rPct) : 0;
    var focusPct = (eSec + iSec) > 0 ? Math.round((eSec / (eSec + iSec)) * 100) : 0;

    focusBadge.textContent = "Focus " + focusPct + "%";

    // Donut Ring (r=27 => C = 169.646)
    var C = 2 * Math.PI * 27;
    var eLen = C * (ePct / 100);
    var rLen = C * (rPct / 100);
    var iLen = C * (iPct / 100);

    var arcE = document.getElementById("eff-arc-edit");
    var arcR = document.getElementById("eff-arc-render");
    var arcI = document.getElementById("eff-arc-idle");
    arcE.setAttribute("stroke-dasharray", eLen + " " + C);
    arcE.setAttribute("stroke-dashoffset", "0");
    arcR.setAttribute("stroke-dasharray", rLen + " " + C);
    arcR.setAttribute("stroke-dashoffset", String(-eLen));
    arcI.setAttribute("stroke-dasharray", iLen + " " + C);
    arcI.setAttribute("stroke-dashoffset", String(-(eLen + rLen)));

    document.getElementById("eff-center-pct").textContent = ePct + "%";
    document.getElementById("eff-d-edit").textContent = fmtHM(eSec) + " (" + ePct + "%)";
    document.getElementById("eff-d-render").textContent = fmtHM(rSec) + " (" + rPct + "%)";
    document.getElementById("eff-d-idle").textContent = fmtHM(iSec) + " (" + iPct + "%)";

    // 3 Metric Tiles
    document.getElementById("eff-t-edit-pct").textContent = ePct + "%";
    document.getElementById("eff-t-render-pct").textContent = rPct + "%";
    document.getElementById("eff-t-idle-pct").textContent = iPct + "%";
    document.getElementById("eff-t-edit-hm").textContent = fmtHM(eSec);
    document.getElementById("eff-t-render-hm").textContent = fmtHM(rSec);
    document.getElementById("eff-t-idle-hm").textContent = fmtHM(iSec);

    var showTiles = (state.settings.efficiencyView === "tiles");
    document.getElementById("eff-donut-view").classList.toggle("hidden", showTiles);
    document.getElementById("eff-tiles-view").classList.toggle("hidden", !showTiles);
  }

  function renderProjects() {
    var listEl = document.getElementById("project-list");
    var q = (document.getElementById("project-search").value || "").trim().toLowerCase();
    var now = Date.now();
    var todayStr = todayKey();
    listEl.innerHTML = "";

    var items = Object.keys(state.projects)
      .filter(function (k) { return k !== "__unsaved__"; })
      .map(function (k) { return state.projects[k]; })
      .filter(function (p) {
        if (q) {
          var hay = (p.name + " " + (p.tag || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        if (periodFilter === "today") {
          return (p.lastActiveISO || "").slice(0, 10) === todayStr;
        }
        if (periodFilter === "week") {
          var t = Date.parse(p.lastActiveISO || 0);
          return (now - t) <= 7 * 86400000;
        }
        return true;
      })
      .sort(function (a, b) {
        return Date.parse(b.lastActiveISO || 0) - Date.parse(a.lastActiveISO || 0);
      });

    renderProjectsChart(items);

    if (!items.length) {
      var empty = document.createElement("div");
      empty.className = "muted";
      empty.style.textAlign = "center";
      empty.style.padding = "16px 6px";
      empty.textContent = "No matching projects logged yet.";
      listEl.appendChild(empty);
      return;
    }

    items.forEach(function (p) {
      var card = document.createElement("div");
      card.className = "project-item";

      var topRow = document.createElement("div");
      topRow.className = "row-between";
      var left = document.createElement("div");
      left.style.minWidth = "0";
      var title = document.createElement("div");
      title.className = "truncate";
      title.style.fontWeight = "600";
      title.style.fontSize = "12px";
      title.textContent = p.name;

      var sub = document.createElement("div");
      sub.className = "muted";
      var dateLabel = (p.lastActiveISO || "").slice(0, 10) === todayStr ? "Today" : (p.lastActiveISO || "").slice(0, 10);
      sub.textContent = dateLabel + (p.key === currentProjectKey ? " • Active" : "");
      left.appendChild(title);
      left.appendChild(sub);

      var tot = document.createElement("div");
      tot.className = "tabular-nums";
      tot.style.fontWeight = "600";
      tot.style.fontSize = "12px";
      tot.style.flexShrink = "0";
      tot.textContent = fmtHMS((p.editSeconds || 0) + (p.renderSeconds || 0));

      topRow.appendChild(left);
      topRow.appendChild(tot);

      var midRow = document.createElement("div");
      midRow.className = "row-between";
      var splits = document.createElement("span");
      splits.className = "muted tabular-nums";
      splits.textContent = "Edit " + fmtHM(p.editSeconds || 0) + " • Render " + fmtHM(p.renderSeconds || 0) + " • Idle " + fmtHM(p.idleSeconds || 0);

      var rightActions = document.createElement("div");
      rightActions.className = "row-gap";

      var tagInput = document.createElement("input");
      tagInput.type = "text";
      tagInput.className = "project-tag-input";
      tagInput.placeholder = "Client / tag...";
      tagInput.value = p.tag || "";
      tagInput.addEventListener("change", function () {
        p.tag = tagInput.value.trim();
        persistState();
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      var isArmed = (armedDeleteKey === p.key);
      delBtn.className = isArmed ? "btn-sm btn-danger" : "btn-sm btn-ghost";
      delBtn.textContent = isArmed ? "Confirm?" : "Del";
      delBtn.addEventListener("click", function () {
        if (armedDeleteKey !== p.key) {
          armedDeleteKey = p.key;
          clearTimeout(armedDeleteTimer);
          armedDeleteTimer = setTimeout(function () {
            armedDeleteKey = null;
            renderProjects();
          }, 3500);
          renderProjects();
          return;
        }
        delete state.projects[p.key];
        armedDeleteKey = null;
        persistState();
        renderProjects();
      });

      rightActions.appendChild(tagInput);
      rightActions.appendChild(delBtn);

      midRow.appendChild(splits);
      midRow.appendChild(rightActions);

      card.appendChild(topRow);
      card.appendChild(midRow);
      listEl.appendChild(card);
    });
  }

  // ---------- AE Polling & Activity Detection ----------
  function handleSnapshot(snap) {
    if (!snap || !snap.ok) return;

    var newKey = snap.isSaved && snap.projectPath ? snap.projectPath : "__unsaved__";
    var newName = snap.projectName || "Untitled Project";

    // Carry over Unsaved time when user saves with Ctrl+S
    if (currentProjectKey === "__unsaved__" && newKey !== "__unsaved__" && state.settings.carryOnSave) {
      var unsavedProj = state.projects["__unsaved__"];
      var targetProj = ensureProject(newKey, newName, snap.projectPath);
      if (unsavedProj) {
        targetProj.editSeconds += (unsavedProj.editSeconds || 0);
        targetProj.renderSeconds += (unsavedProj.renderSeconds || 0);
        targetProj.idleSeconds = (targetProj.idleSeconds || 0) + (unsavedProj.idleSeconds || 0);
        if (unsavedProj.laps && unsavedProj.laps.length) {
          targetProj.laps = (targetProj.laps || []).concat(unsavedProj.laps);
        }
        delete state.projects["__unsaved__"];
      }
      var log = ensureTodayLog();
      log.blocks.forEach(function (b) {
        if (b.projectKey === "__unsaved__") {
          b.projectKey = newKey;
          b.projectName = newName;
        }
      });
    } else if (newKey !== currentProjectKey) {
      sessionSeconds = 0;
      disarmReset();
      ensureProject(newKey, newName, snap.projectPath);
    }

    currentProjectKey = newKey;
    currentProjectName = newName;
    currentProjectSaved = Boolean(snap.isSaved);
    isRendering = Boolean(snap.isRendering);

    if (snap.activitySig && snap.activitySig !== lastActivitySig) {
      lastActivitySig = snap.activitySig;
      lastActivityMs = Date.now();
      if (isIdle) {
        isIdle = false;
      }
      if (isBreakModalOpen && state.settings.autoResumeBreakOnActivity !== false) {
        var sinceModalMs = Date.now() - breakModalOpenedMs;
        var settleMs = breakWasManual ? 12000 : 4000;
        if (sinceModalMs >= settleMs) {
          breakActivityChanges += 1;
          if (breakActivityChanges >= 2 || sinceModalMs >= 15000) {
            var tookRealBreak = breakElapsedSec >= 60;
            closeBreakModal(tookRealBreak);
            showFeedback(tookRealBreak ? "Welcome back — timer resumed" : "AE work detected — timer kept running");
          }
        }
      }
    }
  }

  function pollAEHost() {
    if (!inAE || pollingInFlight) return;
    pollingInFlight = true;
    cs.evalScript("FRAME_TIME_getSnapshot()", function (res) {
      pollingInFlight = false;
      if (res) {
        try {
          handleSnapshot(JSON.parse(res));
          renderStatus();
          renderClocks();
        } catch (e) {}
      }
    });
  }

  function tickOneSecond() {
    var now = Date.now();
    var diffMs = now - lastTickMs;
    if (diffMs < 900) return;

    var elapsedSec;
    if (diffMs > 60000) {
      // Guard against OS sleep/hibernation jumps
      elapsedSec = 1;
      lastTickMs = now;
    } else {
      elapsedSec = Math.max(1, Math.floor(diffMs / 1000));
      lastTickMs += elapsedSec * 1000;
    }

    if (inAE) {
      pollAEHost();
    } else {
      lastActivityMs = now;
    }

    advanceCounters(elapsedSec);
  }

  function advanceCounters(deltaSec) {
    var sec = Math.max(1, Number(deltaSec) || 1);

    if (currentProjectKey === "__unsaved__" && !state.settings.autoStartUnsaved) {
      renderStatus();
      renderClocks();
      return;
    }

    var proj = ensureProject(currentProjectKey, currentProjectName, currentProjectSaved ? currentProjectKey : "");

    if (isRendering && state.settings.trackRender) {
      proj.renderSeconds += sec;
      sessionSeconds += sec;
      proj.lastActiveISO = new Date().toISOString();
      addSecondsToTodayBlock(currentProjectKey, currentProjectName, sec, "render");
    } else if (!isPaused) {
      var idleSecLimit = state.settings.idleMinutes * 60;
      if (inAE && idleSecLimit > 0 && ((Date.now() - lastActivityMs) / 1000) >= idleSecLimit) {
        isIdle = true;
      }
      if (!isIdle) {
        proj.editSeconds += sec;
        sessionSeconds += sec;
        proj.lastActiveISO = new Date().toISOString();
        addSecondsToTodayBlock(currentProjectKey, currentProjectName, sec, "edit");

        if (state.settings.breakEnabled) {
          breakSecondsElapsed += sec;
          if (breakSecondsElapsed >= state.settings.breakIntervalMin * 60) {
            openBreakModal(false);
          }
        }
      } else {
        proj.idleSeconds = (proj.idleSeconds || 0) + sec;
        var todayLog = ensureTodayLog();
        todayLog.idleSeconds = (todayLog.idleSeconds || 0) + sec;
      }
    }

    ticksSinceSave += sec;
    if (ticksSinceSave >= 10) {
      ticksSinceSave = 0;
      persistState();
    }

    renderStatus();
    renderClocks();
  }

  // ---------- Controls & Events ----------
  function showFeedback(msg) {
    var fb = document.getElementById("action-feedback");
    fb.textContent = msg;
    fb.classList.remove("hidden");
    setTimeout(function () { fb.classList.add("hidden"); }, 2500);
  }

  function disarmReset() {
    resetArmed = false;
    clearTimeout(resetArmTimer);
    document.getElementById("reset-session-btn").className = "ctrl-btn btn-ghost";
    document.getElementById("reset-confirm-banner").classList.add("hidden");
  }

  function setDailyGoalHours(hrs) {
    state.settings.dailyGoalHours = Math.max(1, Math.min(16, Math.round(hrs * 2) / 2));
    document.getElementById("goal-hours-badge").textContent = state.settings.dailyGoalHours + "h";
    var sel = document.getElementById("settings-goal-select");
    if (Array.prototype.some.call(sel.options, function (o) { return Number(o.value) === state.settings.dailyGoalHours; })) {
      sel.value = String(state.settings.dailyGoalHours);
    }
    persistState();
    renderTimeline();
  }

  function setEditTimeMode(enabled) {
    isEditTimeMode = enabled;
    var btn = document.getElementById("edit-time-btn");
    var banner = document.getElementById("edit-mode-banner");
    var clock = document.getElementById("session-clock");
    var pLine = document.getElementById("timeline-playhead-line");
    var pHead = document.getElementById("timeline-playhead-head");

    if (isEditTimeMode) {
      btn.innerHTML = iconCheck;
      btn.classList.add("active");
      banner.classList.remove("hidden");
      clock.style.color = "var(--ae-accent)";
      pLine.style.backgroundColor = "var(--ae-accent)";
      pHead.style.backgroundColor = "var(--ae-accent)";
    } else {
      btn.innerHTML = iconPencil;
      btn.classList.remove("active");
      banner.classList.add("hidden");
      clock.style.color = "";
      pLine.style.backgroundColor = "";
      pHead.style.backgroundColor = "";
      persistState();
    }
    renderTimelineMouseState();
    renderTimeline();
  }

  function renderTimelineMouseState() {
    var allowGoalMouse = Boolean(state.settings.mouseTimelineEdit);
    var ti = document.getElementById("timeline-interactive");
    var gb = document.getElementById("goal-hours-badge");
    var ruler = document.getElementById("timeline-ruler");
    var grip = document.querySelector(".goal-grip");

    ti.classList.toggle("mouse-editable", allowGoalMouse || isEditTimeMode);
    gb.classList.toggle("mouse-editable", allowGoalMouse);
    ruler.classList.toggle("mouse-editable", allowGoalMouse);
    if (grip) {
      grip.classList.toggle("hidden", !allowGoalMouse);
    }

    ti.title = isEditTimeMode
      ? "Edit Mode ON: Drag to adjust session time"
      : (allowGoalMouse ? "Drag left/right to set daily goal • Scroll to zoom" : "Timeline mouse editing is locked (enable in Settings)");
    gb.title = allowGoalMouse ? "Drag left/right to set goal hours" : "Use - / + buttons (or enable mouse editing in Settings)";
    ruler.title = allowGoalMouse ? "Scroll wheel to zoom daily goal" : "";
  }

  function openBreakModal(isManual) {
    isBreakModalOpen = true;
    breakModalOpenedMs = Date.now();
    breakWasManual = Boolean(isManual);
    breakActivityChanges = 0;

    if (state.settings.pauseOnBreak) {
      isPaused = true;
      renderStatus();
    }
    playChime();
    document.getElementById("modal-subtitle").textContent =
      "You've been actively working for " + state.settings.breakIntervalMin + " minutes";
    breakElapsedSec = 0;
    document.getElementById("break-elapsed").textContent = "00:00";
    ["stretch", "water", "eye"].forEach(function (k) {
      var chk = document.getElementById("modal-chk-" + k);
      if (chk) chk.checked = false;
    });
    renderRoutine();
    renderCollapsedCards();
    document.getElementById("break-modal").classList.remove("hidden");
    clearInterval(breakModalTimer);
    breakModalTimer = setInterval(function () {
      breakElapsedSec += 1;
      document.getElementById("break-elapsed").textContent = fmtMS(breakElapsedSec);
    }, 1000);
  }

  function closeBreakModal(resetBreak) {
    isBreakModalOpen = false;
    breakActivityChanges = 0;
    clearInterval(breakModalTimer);
    document.getElementById("break-modal").classList.add("hidden");
    if (resetBreak) {
      breakSecondsElapsed = 0;
    } else {
      breakSecondsElapsed = Math.max(0, state.settings.breakIntervalMin * 60 - 5 * 60);
    }
    isPaused = false;
    isIdle = false;
    lastActivityMs = Date.now();
    renderStatus();
    renderClocks();
  }

  function exportCSV() {
    var rows = ["Project Name,Tag,Edit Time,Render Time,Idle Time,Total Work Time,Last Active,Path"];
    Object.keys(state.projects).forEach(function (k) {
      if (k === "__unsaved__") return;
      var p = state.projects[k];
      var tot = (p.editSeconds || 0) + (p.renderSeconds || 0);
      var esc = function (v) { return '"' + String(v || "").replace(/"/g, '""') + '"'; };
      rows.push([
        esc(p.name),
        esc(p.tag || ""),
        esc(fmtHMS(p.editSeconds || 0)),
        esc(fmtHMS(p.renderSeconds || 0)),
        esc(fmtHMS(p.idleSeconds || 0)),
        esc(fmtHMS(tot)),
        esc((p.lastActiveISO || "").slice(0, 10)),
        esc(p.path || "")
      ].join(","));
    });
    var csvText = rows.join("\r\n");

    if (inAE) {
      cs.evalScript("FRAME_TIME_exportCSV(" + JSON.stringify(csvText) + ", 'frame_time_report.csv')", function (res) {
        var toast = document.getElementById("export-toast");
        if (res && res !== "cancelled" && res !== "error") {
          toast.textContent = "Saved CSV report!";
          toast.classList.remove("hidden");
          setTimeout(function () { toast.classList.add("hidden"); }, 3000);
        }
      });
    } else {
      var blob = new Blob(["\uFEFF" + csvText], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "frame_time_report.csv";
      a.click();
      URL.revokeObjectURL(url);
      var toast = document.getElementById("export-toast");
      toast.textContent = "Downloaded frame_time_report.csv";
      toast.classList.remove("hidden");
      setTimeout(function () { toast.classList.add("hidden"); }, 2500);
    }
  }

  function bindUIEvents() {
    // Tabs
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-tab");
        document.querySelectorAll(".tab-btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        ["timer", "projects", "settings"].forEach(function (t) {
          document.getElementById("tab-" + t).classList.toggle("hidden", t !== target);
        });
        if (target === "projects") {
          renderProjects();
        }
      });
    });

    document.getElementById("toggle-widget-btn").addEventListener("click", function () {
      manualWidgetMode = !manualWidgetMode;
      updateResponsiveWidgetMode();
    });
    window.addEventListener("resize", updateResponsiveWidgetMode);

    // Controls
    document.getElementById("pause-btn").addEventListener("click", function () {
      if (isIdle) {
        isIdle = false;
        isPaused = false;
        lastActivityMs = Date.now();
      } else {
        isPaused = !isPaused;
      }
      renderStatus();
    });

    document.getElementById("lap-session-btn").addEventListener("click", function () {
      disarmReset();
      if (sessionSeconds <= 0) {
        showFeedback("Current session is 00:00:00");
        return;
      }
      var proj = ensureProject(currentProjectKey, currentProjectName, currentProjectSaved ? currentProjectKey : "");
      proj.laps = proj.laps || [];
      var nextNum = proj.laps.length + 1;
      proj.laps.push({ num: nextNum, sec: sessionSeconds });
      sessionSeconds = 0;
      persistState();
      renderLaps();
      renderClocks();
      showFeedback("Saved Lap #" + nextNum);
    });

    document.getElementById("reset-session-btn").addEventListener("click", function () {
      if (!resetArmed) {
        resetArmed = true;
        document.getElementById("reset-session-btn").className = "ctrl-btn btn-danger";
        document.getElementById("reset-confirm-banner").classList.remove("hidden");
        clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(disarmReset, 4000);
        return;
      }
      var proj = ensureProject(currentProjectKey, currentProjectName, currentProjectSaved ? currentProjectKey : "");
      var sub = Math.min(proj.editSeconds || 0, sessionSeconds);
      proj.editSeconds = Math.max(0, (proj.editSeconds || 0) - sub);
      addSecondsToTodayBlock(currentProjectKey, currentProjectName, -sub, "edit");
      sessionSeconds = 0;
      disarmReset();
      persistState();
      renderClocks();
      showFeedback("Current session discarded");
    });

    document.getElementById("cancel-reset-btn").addEventListener("click", disarmReset);
    document.getElementById("manual-break-btn").addEventListener("click", function () { openBreakModal(true); });

    // Edit Mode
    document.getElementById("edit-time-btn").addEventListener("click", function () { setEditTimeMode(!isEditTimeMode); });
    document.getElementById("edit-done-inline").addEventListener("click", function () { setEditTimeMode(false); });

    // Goal controls & Mouse Timeline
    document.getElementById("goal-dec-btn").addEventListener("click", function () { setDailyGoalHours(state.settings.dailyGoalHours - 1); });
    document.getElementById("goal-inc-btn").addEventListener("click", function () { setDailyGoalHours(state.settings.dailyGoalHours + 1); });
    document.getElementById("settings-goal-select").addEventListener("change", function (e) { setDailyGoalHours(Number(e.target.value)); });

    var timelineInteractive = document.getElementById("timeline-interactive");
    var timelineTrack = document.getElementById("timeline-track");
    var playhead = document.getElementById("timeline-playhead");
    var dragStartX = 0;
    var dragStartGoal = 8;

    function scrubSessionToX(clientX) {
      var rect = timelineTrack.getBoundingClientRect();
      if (!rect.width) return;
      var ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      var targetTotalToday = Math.round(ratio * state.settings.dailyGoalHours * 3600);
      var log = ensureTodayLog();
      var earlierToday = 0;
      for (var i = 0; i < log.blocks.length - 1; i++) {
        earlierToday += (log.blocks[i].sec || 0);
      }
      var newSession = Math.max(0, targetTotalToday - earlierToday);
      var delta = newSession - sessionSeconds;
      sessionSeconds = newSession;
      var proj = ensureProject(currentProjectKey, currentProjectName, currentProjectSaved ? currentProjectKey : "");
      proj.editSeconds = Math.max(0, (proj.editSeconds || 0) + delta);
      addSecondsToTodayBlock(currentProjectKey, currentProjectName, delta, "edit");
      renderClocks();
    }

    timelineInteractive.addEventListener("pointerdown", function (e) {
      if (!isEditTimeMode && !state.settings.mouseTimelineEdit) return;
      isScrubbingTimeline = true;
      dragStartX = e.clientX;
      dragStartGoal = state.settings.dailyGoalHours;
      playhead.classList.add("no-anim");
      timelineInteractive.setPointerCapture(e.pointerId);
      if (isEditTimeMode) scrubSessionToX(e.clientX);
      else renderTimeline();
    });

    timelineInteractive.addEventListener("pointermove", function (e) {
      if (!isScrubbingTimeline) return;
      if (isEditTimeMode) {
        scrubSessionToX(e.clientX);
      } else if (state.settings.mouseTimelineEdit) {
        var steps = Math.round((e.clientX - dragStartX) / 18);
        setDailyGoalHours(dragStartGoal + steps * 0.5);
      }
    });

    function endScrub() {
      if (!isScrubbingTimeline) return;
      isScrubbingTimeline = false;
      playhead.classList.remove("no-anim");
      persistState();
      renderTimeline();
    }
    timelineInteractive.addEventListener("pointerup", endScrub);
    timelineInteractive.addEventListener("pointercancel", endScrub);

    // Scrubby goal badge (only when mouse timeline editing is enabled)
    var goalBadge = document.getElementById("goal-hours-badge");
    var scrubbingBadge = false;
    var badgeStartX = 0;
    var badgeStartGoal = 8;
    goalBadge.addEventListener("pointerdown", function (e) {
      if (!state.settings.mouseTimelineEdit) return;
      scrubbingBadge = true;
      badgeStartX = e.clientX;
      badgeStartGoal = state.settings.dailyGoalHours;
      goalBadge.setPointerCapture(e.pointerId);
    });
    goalBadge.addEventListener("pointermove", function (e) {
      if (!scrubbingBadge) return;
      var steps = Math.round((e.clientX - badgeStartX) / 14);
      setDailyGoalHours(badgeStartGoal + steps * 0.5);
    });
    goalBadge.addEventListener("pointerup", function () { scrubbingBadge = false; });
    goalBadge.addEventListener("pointercancel", function () { scrubbingBadge = false; });

    document.getElementById("timeline-card").addEventListener("wheel", function (e) {
      if (!state.settings.mouseTimelineEdit) return;
      e.preventDefault();
      setDailyGoalHours(state.settings.dailyGoalHours + (e.deltaY < 0 ? 0.5 : -0.5));
    }, { passive: false });

    // Collapsible cards on title click
    document.getElementById("timeline-title-toggle").addEventListener("click", function () {
      state.settings.collapsedCards = state.settings.collapsedCards || { timeline: false, break: false };
      state.settings.collapsedCards.timeline = !state.settings.collapsedCards.timeline;
      renderCollapsedCards();
      persistState();
    });

    document.getElementById("break-title-toggle").addEventListener("click", function () {
      state.settings.collapsedCards = state.settings.collapsedCards || { timeline: false, break: false };
      state.settings.collapsedCards.break = !state.settings.collapsedCards.break;
      renderCollapsedCards();
      persistState();
    });

    // Break settings
    document.getElementById("reset-break-btn").addEventListener("click", function () {
      breakSecondsElapsed = 0;
      renderClocks();
    });

    document.getElementById("break-enabled").addEventListener("change", function (e) {
      state.settings.breakEnabled = e.target.checked;
      persistState();
    });

    document.querySelectorAll(".interval-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.settings.breakIntervalMin = Number(btn.getAttribute("data-interval"));
        breakSecondsElapsed = Math.min(breakSecondsElapsed, state.settings.breakIntervalMin * 60 - 60);
        document.querySelectorAll(".interval-btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        persistState();
        renderClocks();
      });
    });

    document.getElementById("snooze-btn").addEventListener("click", function () { closeBreakModal(false); });
    document.getElementById("resume-work-btn").addEventListener("click", function () { closeBreakModal(true); });

    // Daily Routine chips & break modal checkboxes
    document.querySelectorAll(".routine-btn").forEach(function (btn) {
      var key = btn.getAttribute("data-routine");
      btn.addEventListener("click", function () { adjustRoutine(key, 1); });
      btn.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        adjustRoutine(key, -1);
      });
    });

    ["stretch", "water", "eye"].forEach(function (k) {
      var chk = document.getElementById("modal-chk-" + k);
      if (chk) {
        chk.addEventListener("change", function () {
          adjustRoutine(k, chk.checked ? 1 : -1);
        });
      }
    });

    // Projects tab
    document.getElementById("toggle-charts-btn").addEventListener("click", function () {
      chartsCollapsed = !chartsCollapsed;
      document.getElementById("projects-chart-body").classList.toggle("hidden", chartsCollapsed);
      document.getElementById("toggle-charts-btn").innerHTML = chartsCollapsed
        ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>'
        : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>';
    });
    document.getElementById("stats-mode-week").addEventListener("click", function () {
      statsMode = "week";
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("week-prev-btn").addEventListener("click", function () {
      weekOffset += 1;
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("week-next-btn").addEventListener("click", function () {
      if (weekOffset > 0) {
        weekOffset -= 1;
        selectedChartDateKey = null;
        renderProjects();
      }
    });
    document.getElementById("week-today-btn").addEventListener("click", function () {
      weekOffset = 0;
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("stats-mode-month").addEventListener("click", function () {
      statsMode = "month";
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("cal-prev-btn").addEventListener("click", function () {
      calMonth -= 1;
      if (calMonth < 0) { calMonth = 11; calYear -= 1; }
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("cal-next-btn").addEventListener("click", function () {
      calMonth += 1;
      if (calMonth > 11) { calMonth = 0; calYear += 1; }
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("efficiency-toggle-area").addEventListener("click", function () {
      state.settings.efficiencyView = (state.settings.efficiencyView === "tiles") ? "donut" : "tiles";
      persistState();
      renderProjects();
    });
    document.getElementById("eff-clear-day").addEventListener("click", function () {
      selectedChartDateKey = null;
      renderProjects();
    });
    document.getElementById("project-search").addEventListener("input", renderProjects);
    document.getElementById("export-csv-btn").addEventListener("click", exportCSV);
    document.querySelectorAll(".period-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        periodFilter = btn.getAttribute("data-period");
        document.querySelectorAll(".period-btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderProjects();
      });
    });

    // Settings controls
    document.querySelectorAll(".theme-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.getAttribute("data-theme"), true, false);
      });
    });

    document.querySelectorAll(".accent-dot").forEach(function (dot) {
      dot.addEventListener("click", function () {
        applyAccent(dot.getAttribute("data-accent"), true);
      });
    });

    document.getElementById("custom-accent-picker").addEventListener("input", function (e) {
      applyAccent(e.target.value, true);
    });

    document.getElementById("toggle-lap-feature").addEventListener("change", function (e) {
      state.settings.lapFeatureEnabled = e.target.checked;
      renderLapVisibility();
      persistState();
    });

    document.getElementById("opt-mouse-timeline").addEventListener("change", function (e) {
      state.settings.mouseTimelineEdit = e.target.checked;
      renderTimelineMouseState();
      persistState();
    });

    document.getElementById("opt-autostart-unsaved").addEventListener("change", function (e) {
      state.settings.autoStartUnsaved = e.target.checked;
      persistState();
    });

    document.getElementById("opt-carry-save").addEventListener("change", function (e) {
      state.settings.carryOnSave = e.target.checked;
      persistState();
    });

    document.getElementById("opt-track-render").addEventListener("change", function (e) {
      state.settings.trackRender = e.target.checked;
      persistState();
    });

    document.getElementById("opt-timeline-anim").addEventListener("change", function (e) {
      state.settings.timelineAnimation = e.target.checked;
      renderStatus();
      persistState();
    });

    document.getElementById("opt-idle-min").addEventListener("change", function (e) {
      state.settings.idleMinutes = Number(e.target.value);
      persistState();
    });

    document.getElementById("opt-chime-type").addEventListener("change", function (e) {
      state.settings.chimeType = e.target.value;
      persistState();
    });

    document.getElementById("opt-volume").addEventListener("input", function (e) {
      state.settings.volume = Number(e.target.value);
      persistState();
    });

    document.getElementById("test-sound-btn").addEventListener("click", function () {
      playChime();
    });

    document.getElementById("opt-pause-on-break").addEventListener("change", function (e) {
      state.settings.pauseOnBreak = e.target.checked;
      persistState();
    });

    document.getElementById("opt-auto-resume-break").addEventListener("change", function (e) {
      state.settings.autoResumeBreakOnActivity = e.target.checked;
      persistState();
    });

    document.getElementById("opt-routine-enabled").addEventListener("change", function (e) {
      state.settings.routineEnabled = e.target.checked;
      renderRoutine();
    renderCollapsedCards();
      persistState();
    });

    ["stretch", "water", "eye"].forEach(function (k) {
      var inp = document.getElementById("opt-target-" + k);
      if (inp) {
        inp.addEventListener("change", function () {
          var v = Math.max(1, Math.min(20, Number(inp.value) || 1));
          inp.value = String(v);
          state.settings.routineTargets[k] = v;
          renderRoutine();
    renderCollapsedCards();
          persistState();
        });
      }
    });

    document.getElementById("choose-data-dir-btn").addEventListener("click", chooseCustomDataDir);
    document.getElementById("open-data-dir-btn").addEventListener("click", openActiveDataDir);
    document.getElementById("reset-data-dir-btn").addEventListener("click", resetCustomDataDir);

    document.getElementById("opt-update-url").addEventListener("change", function (e) {
      state.settings.updateUrl = e.target.value.trim();
      persistState();
    });

    document.getElementById("check-update-btn").addEventListener("click", checkForUpdates);
    document.getElementById("download-update-btn").addEventListener("click", function () {
      if (pendingDownloadUrl) {
        cs.openURL(pendingDownloadUrl);
      }
    });
  }

  function showStorageFeedback(msg, isWarn) {
    var el = document.getElementById("data-dir-feedback");
    if (!el) return;
    el.style.color = isWarn ? "var(--ae-warning)" : "var(--ae-success)";
    el.textContent = msg;
    el.classList.remove("hidden");
    setTimeout(function () { el.classList.add("hidden"); }, 3000);
  }

  function refreshDataDirLabel() {
    var pathEl = document.getElementById("data-dir-path");
    if (!pathEl) return;
    if (!inAE) {
      pathEl.textContent = "Browser localStorage (AE uses AppData or custom folder)";
      pathEl.title = pathEl.textContent;
      return;
    }
    cs.evalScript("FRAME_TIME_getDataDir()", function (dirPath) {
      if (dirPath) {
        pathEl.textContent = dirPath;
        pathEl.title = dirPath;
      }
    });
  }

  function chooseCustomDataDir() {
    if (!inAE) {
      showStorageFeedback("Folder picker runs inside After Effects.", true);
      return;
    }
    cs.evalScript("FRAME_TIME_chooseDataDir()", function (raw) {
      if (!raw) return;
      try {
        var res = JSON.parse(raw);
        if (!res.ok) return;
        refreshDataDirLabel();
        if (res.hasExisting) {
          cs.evalScript("FRAME_TIME_readData()", function (diskRaw) {
            if (diskRaw && diskRaw.trim().length > 2) {
              try { mergeLoadedData(JSON.parse(diskRaw)); } catch (e) {}
              hydrateSettingsUI();
              renderClocks();
              renderProjects();
              showStorageFeedback("Loaded existing data.json from selected folder.");
            }
          });
        } else {
          persistState();
          showStorageFeedback("Storage folder updated & data.json moved.");
        }
      } catch (e) {}
    });
  }

  function openActiveDataDir() {
    if (!inAE) {
      showStorageFeedback("Open folder runs inside After Effects.", true);
      return;
    }
    cs.evalScript("FRAME_TIME_openDataDir()");
  }

  function resetCustomDataDir() {
    if (!inAE) {
      showStorageFeedback("Default folder applies inside After Effects.", true);
      return;
    }
    cs.evalScript("FRAME_TIME_resetDataDir()", function (dirPath) {
      refreshDataDirLabel();
      persistState();
      showStorageFeedback("Reverted to default storage folder.");
    });
  }

  function compareSemver(a, b) {
    var pa = String(a || "0.0.0").replace(/^v/i, "").split(".").map(Number);
    var pb = String(b || "0.0.0").replace(/^v/i, "").split(".").map(Number);
    for (var i = 0; i < 3; i++) {
      var na = pa[i] || 0;
      var nb = pb[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  function loadLocalVersionManifest() {
    if (typeof fetch !== "function") return;
    fetch("version.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (info) {
        if (!info) return;
        if (info.version) {
          APP_VERSION = String(info.version);
          document.getElementById("current-version-badge").textContent = "v" + APP_VERSION;
        }
        if (info.updateUrl && !state.settings.updateUrl) {
          state.settings.updateUrl = info.updateUrl;
          document.getElementById("opt-update-url").value = info.updateUrl;
        }
      })
      .catch(function () {});
  }

  function checkForUpdates() {
    var statusEl = document.getElementById("update-status-text");
    var dlBtn = document.getElementById("download-update-btn");
    var url = (document.getElementById("opt-update-url").value || state.settings.updateUrl || "").trim();
    state.settings.updateUrl = url;
    persistState();
    dlBtn.classList.add("hidden");
    pendingDownloadUrl = "";

    if (!url) {
      statusEl.style.color = "var(--ae-muted)";
      statusEl.textContent = "Running v" + APP_VERSION + ". Paste a version.json URL above or run Install-Frame-Time.bat with a newer folder to update.";
      return;
    }

    statusEl.style.color = "var(--ae-muted)";
    statusEl.textContent = "Checking for updates...";

    fetch(url, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (remote) {
        var remoteVer = String((remote && remote.version) || "").trim();
        if (!remoteVer) throw new Error("Invalid version manifest");

        if (compareSemver(remoteVer, APP_VERSION) > 0) {
          statusEl.style.color = "var(--ae-success)";
          statusEl.textContent = "Update available: v" + remoteVer + (remote.releaseNotes ? " — " + remote.releaseNotes : "");
          pendingDownloadUrl = remote.downloadUrl || remote.zipUrl || "";
          if (pendingDownloadUrl) {
            dlBtn.classList.remove("hidden");
          }
        } else {
          statusEl.style.color = "var(--ae-success)";
          statusEl.textContent = "You're up to date (v" + APP_VERSION + ").";
        }
      })
      .catch(function (err) {
        statusEl.style.color = "var(--ae-warning)";
        statusEl.textContent = "Update check failed (" + err.message + ").";
      });
  }

  function hydrateSettingsUI() {
    var s = state.settings;
    applyTheme(s.themeKey, false, true);
    applyAccent(s.accentColor, false);
    document.getElementById("goal-hours-badge").textContent = s.dailyGoalHours + "h";
    document.getElementById("settings-goal-select").value = String(s.dailyGoalHours);
    document.getElementById("break-enabled").checked = Boolean(s.breakEnabled);
    document.querySelectorAll(".interval-btn").forEach(function (b) {
      b.classList.toggle("active", Number(b.getAttribute("data-interval")) === s.breakIntervalMin);
    });
    document.getElementById("toggle-lap-feature").checked = Boolean(s.lapFeatureEnabled);
    document.getElementById("opt-mouse-timeline").checked = Boolean(s.mouseTimelineEdit);
    document.getElementById("opt-autostart-unsaved").checked = Boolean(s.autoStartUnsaved);
    document.getElementById("opt-carry-save").checked = Boolean(s.carryOnSave);
    document.getElementById("opt-track-render").checked = Boolean(s.trackRender);
    document.getElementById("opt-timeline-anim").checked = s.timelineAnimation !== false;
    document.getElementById("opt-idle-min").value = String(s.idleMinutes);
    document.getElementById("opt-chime-type").value = s.chimeType;
    document.getElementById("opt-volume").value = String(s.volume);
    document.getElementById("opt-pause-on-break").checked = Boolean(s.pauseOnBreak);
    document.getElementById("opt-auto-resume-break").checked = s.autoResumeBreakOnActivity !== false;
    document.getElementById("opt-routine-enabled").checked = Boolean(s.routineEnabled);
    var rt = s.routineTargets || { stretch: 3, water: 6, eye: 6 };
    document.getElementById("opt-target-stretch").value = String(rt.stretch || 3);
    document.getElementById("opt-target-water").value = String(rt.water || 6);
    document.getElementById("opt-target-eye").value = String(rt.eye || 6);
    renderRoutine();
    renderCollapsedCards();
    document.getElementById("opt-update-url").value = s.updateUrl || "";
    document.getElementById("current-version-badge").textContent = "v" + APP_VERSION;
    renderLapVisibility();
    renderTimelineMouseState();
    updateResponsiveWidgetMode();
    refreshDataDirLabel();
  }

  // ---------- Boot ----------
  loadInitialState(function () {
    hydrateSettingsUI();
    loadLocalVersionManifest();
    bindUIEvents();
    renderLaps();
    renderStatus();
    renderClocks();
    renderProjects();

    document.getElementById("host-mode-note").textContent = inAE
      ? "Connected to After Effects • Auto-saving"
      : "Browser Preview Mode (Simulated AE)";

    lastTickMs = Date.now();
    if (inAE) {
      pollAEHost();
    }
    setInterval(tickOneSecond, 1000);
  });
})();
