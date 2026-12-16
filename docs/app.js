/* Frame Time — Landing Page Interactive Logic
   Structured cleanly for future i18n (e.g., adding "fa" RTL localization). */

(function () {
  "use strict";

  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Adaptive Navbar on Scroll + Mobile Drawer
  var siteNav = document.getElementById("site-nav");
  var menuBtn = document.getElementById("mobile-menu-btn");
  var mobileDrawer = document.getElementById("mobile-drawer");

  function syncNavScroll() {
    if (!siteNav) return;
    siteNav.classList.toggle("scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", syncNavScroll, { passive: true });
  syncNavScroll();

  if (menuBtn && mobileDrawer) {
    menuBtn.addEventListener("click", function () {
      var expanded = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!expanded));
      mobileDrawer.hidden = expanded;
    });
    mobileDrawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        menuBtn.setAttribute("aria-expanded", "false");
        mobileDrawer.hidden = true;
      });
    });
  }

  // 2. Hero Live Rolling Timecode Odometer
  var odoEl = document.getElementById("hero-odometer");
  if (odoEl) {
    var totalSeconds = 4 * 3600 + 28 * 60 + 19;
    var reels = odoEl.querySelectorAll(".odo-reel");

    function renderOdometer(sec) {
      var h = String(Math.floor(sec / 3600)).padStart(2, "0");
      var m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
      var s = String(sec % 60).padStart(2, "0");
      var digits = (h + m + s).split("");
      reels.forEach(function (reel, idx) {
        if (reel.textContent !== digits[idx]) {
          reel.textContent = digits[idx];
          if (!REDUCED_MOTION) {
            reel.style.transform = "translateY(-4px)";
            requestAnimationFrame(function () {
              reel.style.transform = "translateY(0)";
            });
          }
        }
      });
    }

    if (!REDUCED_MOTION) {
      setInterval(function () {
        totalSeconds += 1;
        renderOdometer(totalSeconds);
      }, 1000);
    }
  }

  // 3. Auto-Cycling 4-Step Workflow Accordion
  var wfSteps = Array.from(document.querySelectorAll(".wf-step"));
  var wfPanels = Array.from(document.querySelectorAll(".wf-visual"));
  var activeStep = 0;
  var cycleTimer = null;

  function setWorkflowStep(index) {
    activeStep = index;
    wfSteps.forEach(function (btn, i) {
      var on = i === index;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
      // Restart progress bar animation cleanly
      var bar = btn.querySelector(".wf-progress");
      if (bar) {
        bar.style.animation = "none";
        void bar.offsetWidth;
        bar.style.animation = "";
      }
    });
    wfPanels.forEach(function (panel, i) {
      panel.classList.toggle("active", i === index);
    });
  }

  function startWorkflowCycle() {
    if (REDUCED_MOTION || wfSteps.length === 0) return;
    clearInterval(cycleTimer);
    cycleTimer = setInterval(function () {
      setWorkflowStep((activeStep + 1) % wfSteps.length);
    }, 5000);
  }

  wfSteps.forEach(function (btn, idx) {
    btn.addEventListener("click", function () {
      setWorkflowStep(idx);
      startWorkflowCycle();
    });
  });
  startWorkflowCycle();

  // 4. Interactive Frame Time 6-Theme Previewer (Exact Palette from Extension)
  var THEMES = {
    "ae-blue":  { accent: "#2d8ceb", bg: "#232323", inner: "#1a1a1a", header: "#2a2a2a", border: "#383838", text: "#f1f5f9", muted: "#9ca3af" },
    "crimson":  { accent: "#ef4444", bg: "#1f1719", inner: "#151011", header: "#261c1e", border: "#3b282c", text: "#f8fafc", muted: "#b89da3" },
    "emerald":  { accent: "#10b981", bg: "#141e1b", inner: "#0e1513", header: "#192622", border: "#253b34", text: "#f0fdf4", muted: "#95b5a8" },
    "amber":    { accent: "#f59e0b", bg: "#1f1b14", inner: "#15120d", header: "#272118", border: "#3d3324", text: "#fffbeb", muted: "#bfb199" },
    "violet":   { accent: "#8b5cf6", bg: "#1a1724", inner: "#12101a", header: "#211d2e", border: "#342d47", text: "#f5f3ff", muted: "#a99fc4" },
    "obsidian": { accent: "#06b6d4", bg: "#111317", inner: "#090a0c", header: "#16191f", border: "#242933", text: "#f8fafc", muted: "#94a3b8" }
  };

  var previewPanel = document.getElementById("live-panel-preview");
  var themeChips = document.querySelectorAll("[data-preview-theme]");
  if (previewPanel) {
    themeChips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var key = chip.getAttribute("data-preview-theme");
        var t = THEMES[key] || THEMES["ae-blue"];
        previewPanel.style.setProperty("--pm-accent", t.accent);
        previewPanel.style.setProperty("--pm-bg", t.bg);
        previewPanel.style.setProperty("--pm-inner", t.inner);
        previewPanel.style.setProperty("--pm-header", t.header);
        previewPanel.style.setProperty("--pm-border", t.border);
        previewPanel.style.setProperty("--pm-text", t.text);
        previewPanel.style.setProperty("--pm-muted", t.muted);

        themeChips.forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
      });
    });
  }

  // 5. Copy macOS Terminal Snippet
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy");
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        var old = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(function () { btn.textContent = old; }, 1600);
      });
    });
  });

  // 6. Pill-Filtered FAQ Accordion
  var FAQ_DATA = {
    setup: [
      { q: "Which Adobe After Effects versions are supported?", a: "Frame Time targets Adobe After Effects CC 2017 (v14.0) through the latest releases on both Windows and macOS via Adobe CEP." },
      { q: "How does the Windows 1-Click Installer work?", a: "Extract the ZIP, double-click Install-Frame-Time.bat, confirm your auto-detected After Effects folder (or Browse...), and click Install. Then restart AE and open Window -> Extensions -> Frame Time." },
      { q: "Can I keep Frame Time open automatically with AE?", a: "Yes. Dock the panel anywhere in your After Effects layout and run Window -> Workspace -> Save Changes to this Workspace." }
    ],
    tracking: [
      { q: "What happens if I start working before saving my project?", a: "Frame Time immediately begins tracking Untitled projects and seamlessly transfers the accumulated time to your saved .aep project as soon as you hit Ctrl + S." },
      { q: "How does it separate Active Editing from Render Queue?", a: "Frame Time polls After Effects composition activity (CTI scrubbing, layer/property changes, item edits) and detects active Render Queue jobs so render hours are tracked separately and never trigger break alarms." },
      { q: "Can I adjust a session manually if I forgot to pause?", a: "Yes. Enable Pencil Edit Mode on the Daily Goal Timeline (or enable mouse timeline adjustment in Settings) to trim or adjust session blocks." }
    ],
    privacy: [
      { q: "Does Frame Time send any project names or hours online?", a: "Never. It is 100% local and offline. No external requests are made unless you manually press Check for Updates in Settings." },
      { q: "Where are my time logs and settings saved?", a: "Logs auto-save every 10 seconds to %APPDATA%\\Frame_Time\\data.json on Windows (or Application Support/Frame_Time on macOS). You can also choose any custom folder in Settings." }
    ],
    export: [
      { q: "What formats can I export for client billing?", a: "You can filter projects by All Time, This Week, Today, or custom tags and export clean UTF-8 CSV reports in one click." },
      { q: "Are break chimes annoying or blocking?", a: "No. Break reminders use gentle offline WebAudio chimes (Soft Bell, Warm Marimba, Zen Chord, or Silent) and open a non-blocking modal with a 5-minute snooze option." }
    ]
  };

  var faqList = document.getElementById("faq-list");
  var faqCats = document.querySelectorAll("[data-faq-cat]");

  function renderFaqCategory(cat) {
    if (!faqList) return;
    var items = FAQ_DATA[cat] || FAQ_DATA.setup;
    faqList.innerHTML = "";
    items.forEach(function (item, i) {
      var wrap = document.createElement("div");
      wrap.className = "faq-item";

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "faq-q";
      btn.setAttribute("aria-expanded", i === 0 ? "true" : "false");

      var title = document.createElement("span");
      title.textContent = item.q;
      var plus = document.createElement("span");
      plus.className = "faq-plus";
      plus.textContent = i === 0 ? "−" : "+";

      btn.appendChild(title);
      btn.appendChild(plus);

      var ans = document.createElement("p");
      ans.className = "faq-a";
      ans.textContent = item.a;
      ans.hidden = i !== 0;

      btn.addEventListener("click", function () {
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", String(!open));
        ans.hidden = open;
        plus.textContent = open ? "+" : "−";
      });

      wrap.appendChild(btn);
      wrap.appendChild(ans);
      faqList.appendChild(wrap);
    });
  }

  faqCats.forEach(function (catBtn) {
    catBtn.addEventListener("click", function () {
      faqCats.forEach(function (b) { b.classList.remove("active"); });
      catBtn.classList.add("active");
      renderFaqCategory(catBtn.getAttribute("data-faq-cat"));
    });
  });
  renderFaqCategory("setup");

  // 7. Comparison Modal
  var compareModal = document.getElementById("compare-modal");
  var openCompareBtn = document.getElementById("open-compare-btn");
  var closeCompareBtn = document.getElementById("close-compare-btn");

  function closeModal() {
    if (compareModal) compareModal.hidden = true;
  }

  if (openCompareBtn && compareModal) {
    openCompareBtn.addEventListener("click", function () {
      compareModal.hidden = false;
    });
  }
  if (closeCompareBtn) {
    closeCompareBtn.addEventListener("click", closeModal);
  }
  if (compareModal) {
    compareModal.addEventListener("click", function (e) {
      if (e.target === compareModal) closeModal();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeModal();
      closeLightbox();
    }
  });

  // 8. Inside After Effects Screenshot Switcher & Lightbox
  var SHOTS = [
    {
      src: "assets/ae-panel-full.png",
      label: "AE Classic · Left Docked Panel",
      caption: "Full panel docked on the left showing Session clock, Edit/Render/Idle breakdown, Daily Goal Timeline, and Break & Hydration Alarm.",
      meta: "Theme: AE Classic (#2d8ceb)"
    },
    {
      src: "assets/ae-workspace-timeline.png",
      label: "AE Classic · Docked Beside Effects & Timeline",
      caption: "Docked cleanly inside an active composition layout alongside Effects & Presets, Align, and multi-track timeline layers.",
      meta: "Layout: Compact Vertical Dock"
    },
    {
      src: "assets/ae-mini-widget.png",
      label: "Crimson Pro · Responsive Mini Widget Mode",
      caption: "Resized to a compact horizontal strip showing project name, live timer, break countdown chip, and icon controls.",
      meta: "Theme: Crimson Pro (#ef4444)"
    }
  ];

  var shotMainImg = document.getElementById("shot-main-img");
  var shotLabel = document.getElementById("shot-label");
  var shotCaption = document.getElementById("shot-caption");
  var shotMeta = document.getElementById("shot-meta");
  var shotTabs = document.querySelectorAll(".shot-tab");
  var shotThumbs = document.querySelectorAll(".shot-thumb");
  var shotLightbox = document.getElementById("shot-lightbox");
  var shotLightboxImg = document.getElementById("shot-lightbox-img");
  var shotZoomBtn = document.getElementById("shot-zoom-btn");
  var closeLightboxBtn = document.getElementById("close-lightbox-btn");

  function selectShot(idx) {
    var s = SHOTS[idx] || SHOTS[0];
    if (shotMainImg) shotMainImg.src = s.src;
    if (shotLightboxImg) shotLightboxImg.src = s.src;
    if (shotLabel) shotLabel.textContent = s.label;
    if (shotCaption) shotCaption.textContent = s.caption;
    if (shotMeta) shotMeta.textContent = s.meta;

    shotTabs.forEach(function (t, i) {
      var on = i === idx;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
    });
    shotThumbs.forEach(function (th, i) {
      th.classList.toggle("active", i === idx);
    });
  }

  document.querySelectorAll("[data-shot]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      selectShot(Number(btn.getAttribute("data-shot")));
    });
  });

  function openLightbox() {
    if (shotLightbox) shotLightbox.hidden = false;
  }
  function closeLightbox() {
    if (shotLightbox) shotLightbox.hidden = true;
  }

  if (shotMainImg) shotMainImg.addEventListener("click", openLightbox);
  if (shotZoomBtn) shotZoomBtn.addEventListener("click", openLightbox);
  if (closeLightboxBtn) closeLightboxBtn.addEventListener("click", closeLightbox);
  if (shotLightbox) {
    shotLightbox.addEventListener("click", function (e) {
      if (e.target === shotLightbox) closeLightbox();
    });
  }
})();
