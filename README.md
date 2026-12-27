# Frame Time — After Effects Time Tracker & Break Companion

A lightweight, completely offline **Adobe After Effects CEP extension** that automatically tracks how much time you spend on every project, separates **Active Editing** from **Render Queue** time, visualizes your **Daily Goal Timeline**, and reminds you to stretch and hydrate on schedule.

Created by [Sleepy Nicko](https://github.com/SleepyNicko).

---

## Features

- **Instant Tracking (Even Before Saving)**: Starts timing new `Untitled` projects immediately and seamlessly carries the accumulated time over when you save with `Ctrl + S`.
- **Smart Work & Idle Detection**: Monitors After Effects composition activity (CTI scrubbing, layer transforms, effects/property values, work area, item edits, dirty state), keeps counting smoothly while dragging the CTI, auto-resumes if you keep editing while a break reminder is open, auto-pauses when you step away, and records **Idle Time** separately per project and per day.
- **Edit vs Render Queue Split**: Detects when After Effects is rendering (`Render Queue`) so render hours are tracked separately and break alarms don't interrupt renders.
- **Break, Hydration & Wellness Routine**: Tracks *active* working minutes (`30m` / `45m` / `60m`) with a reset countdown button, pops a non-blocking break reminder with built-in offline **WebAudio chimes** (`Soft Bell`, `Warm Marimba`, `Zen Chord`, or `Silent`), auto-dismisses cleanly if you continue working in AE, and tracks daily `Stretch`, `Water`, and `Eye Rest` routine goals.
- **Daily Goal Timeline**: Set a daily target (`4h`–`16h`) with a visual timeline, live playhead, and optional lightweight GPU fill-wave animation (toggleable in Settings). Protected against accidental mouse drags/scrolls by default (optional toggle in Settings + **Pencil Edit Mode** for manual session adjustments).
- **Safe Controls & Collapsible Cards**: Icon-based `Play/Pause`, **2-step Reset with warning**, optional `Lap` mode in Settings, collapsible Timeline/Break cards, and a **Responsive Mini Widget / Horizontal Toolbar Strip** when resized small.
- **Week/Month History Charts, Efficiency Drill-Down & CSV Export**: Switch between a browsable **`Hours × Days` Weekly Stacked Project Chart** (`‹ / ›` across all past weeks) and a **Monthly Heatmap Calendar**, click any day to inspect **Active Edit / Render / Idle Efficiency** (`Donut Ring` ↔ `Metric Tiles`), filter projects by `All Time` / `This Week` / `Today`, add custom tags, and export UTF-8 CSV reports.
- **6 Preset Themes + Custom Accent Picker**: Match your setup (`AE Classic`, `Crimson Pro`, `Emerald Focus`, `Sunset Gold`, `Neon Violet`, `OLED Cyan`) or pick any custom color, with AE-native dark scrollbars.
- **Crash-Safe Custom Storage & Update Checker**: Saves automatically every 10 seconds to `%APPDATA%\Frame_Time\data.json` (or any custom data/cache folder chosen in Settings) and checks GitHub for new versions.

---

## Installation

### Windows (1-Click GUI Installer)
1. Download or clone this repository.
2. Double-click **`Install-Frame-Time.bat`**.
3. Confirm the auto-detected After Effects folder (or click `Browse...` if installed in a custom path) and click **Install**.
4. Restart After Effects and open:
   `Window -> Extensions -> Frame Time`
5. Dock the panel anywhere in your workspace and save your Workspace (`Window -> Workspace -> Save Changes to this Workspace`) so it launches automatically with After Effects.

### macOS (Manual Install)
1. Copy the `frame-time` folder into:
   ```text
   ~/Library/Application Support/Adobe/CEP/extensions/frame-time
   ```
2. Enable `PlayerDebugMode` for your CSXS version (`9`–`15`) in Terminal:
   ```bash
   defaults write com.adobe.CSXS.11 PlayerDebugMode 1
   defaults write com.adobe.CSXS.12 PlayerDebugMode 1
   ```
3. Restart After Effects and open `Window -> Extensions -> Frame Time`.

---

## راهنمای فارسی (خلاصه نصب و امکانات)

**Frame Time** یک اکستنشن رایگان و کاملاً آفلاین برای **Adobe After Effects** است که بدون نیاز به استارت دستی، زمان کار روی هر پروژه را ثبت می‌کند.

### امکانات اصلی
- شروع خودکار زمان‌سنج از لحظه ساخت پروژه جدید (و انتقال زمان پس از اولین `Ctrl + S`)
- تشخیص فعالیت واقعی (اسلایدر افکت‌ها، ترنسفرم، تغییر تایم‌لاین و شمارش پیوسته هنگام درگ CTI)، خروج خودکار از نوتیف استراحت در صورت ادامه‌ی کار در افتر افکت، و ثبت دقیق **زمان بیکاری (`Idle`)**
- تفکیک زمان **ادیت واقعی** از زمان **رندر (`Render Queue`)**
- آلارم هوشمند استراحت + **روتین روزانه** (`Stretch`، `Water`، `Eye Rest`) و دکمه ریست تایمر استراحت
- نمودارهای **هفتگی (`Hours × Days`) با دکمه‌ی مرور هفته‌های قبل** و **تقویم ماهانه (`Heatmap`)** با قابلیت کلیک روی هر روز برای دیدن نمودار دایره‌ای کارایی (`Active / Render / Idle`)
- تایم‌لاین هدف روزانه با موج نورانی سبک (قابل خاموش/روشن در تنظیمات)، حالت ادیت دستی با مداد، و جمع‌شدن کارت‌ها با کلیک روی عنوان
- تبدیل خودکار به **مینی‌ویجت** یا **نوار افقی باریک** هنگام کوچک کردن پنجره پنل
- انتخاب پوشه‌ی دلخواه برای ذخیره‌ی کش و دیتا (`Browse...`)، خروجی `CSV` فارسی، و ۶ تم آماده + انتخابگر رنگ دلخواه

### نصب در ویندوز
1. فایل **`Install-Frame-Time.bat`** را اجرا کنید (دابل‌کلیک).
2. مسیر افتر افکت خودکار شناسایی می‌شود (یا با `Browse...` انتخابش کنید) و دکمه **Install** را بزنید.
3. افتر افکت را ری‌استارت کرده و از منوی `Window -> Extensions -> Frame Time` بازش کنید.

---

## Data Storage & Privacy
- 100% local & offline. No telemetry or external servers are contacted unless you manually click **Check for Updates**.
- Time logs and settings are stored locally at `%APPDATA%\Frame_Time\data.json` (Windows) or `~/Library/Application Support/Frame_Time/data.json` (macOS), or in your chosen custom storage folder via Settings.

## License
[MIT License](LICENSE) © 2026 Sleepy Nicko
