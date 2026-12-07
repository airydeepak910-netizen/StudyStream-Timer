# StudyStream Timer (Chrome Extension v1.5)

An ultra-lightweight Chrome extension (no OBS, no virtual camera driver, minimal RAM) that overlays a customizable **Stopwatch** (`5:45:53`), **Pomodoro**, or **Countdown** (`45:00` / `7d 03:04:30`) timer onto your live webcam **or a no-video Photo Background** in StudyStream.

## Install / Update in Chrome
1. Open Chrome and go to `chrome://extensions`
2. Turn **Developer mode** ON (top-right toggle)
3. Click **Load unpacked** and select the `extension` folder (or click **Reload** if updating)
4. Pin **StudyStream Timer** in Chrome's toolbar, then open or refresh **StudyStream** (`app.studystream.live`)

## Features
- **Zero-Scroll Tabbed UI**: Hero timer controls on top with 3 clean tabs (**Timer** | **Overlay** | **Stats**).
- **Count-up Stopwatch**: Tracks today's total across reloads and auto-resets on a new day (optional).
- **Pomodoro with Long Breaks & Cycle Tracking**: 6 one-click presets (`25/5/15`, `30/5/15`, `45/15/30`, `50/10/30`, `60/10/30`, `90/15/30`), custom Focus/Break/Long Break minutes, long break after every N focus sessions, total cycle targets (e.g. `4`, `6`, `8`, `10`, `12` with live `1/8`, `2/8`, `3/8` progress dots and auto-stop on completion), auto-cycle, and desktop notifications + optional soft 2-tone chime even when the popup is closed.
- **Countdown Mode (Timer + Target Date)**: Count down from quick presets (`15m`, `30m`, `45m`, `1h`, `2h`, `3h`) or custom `H:MM:SS`, or switch to **Target Date** mode (`7d 03:04:30`) for exam/deadline countdowns — with optional custom on-cam label, Today total tracking, desktop notification + chime on completion, Chrome badge, and macOS Menu Bar sync.
- **Photo Background Mode (No Video)**: Switch from **Live Cam** to **Photo Only** in the Overlay tab to stream a custom uploaded photo (or 4 built-in study wallpapers: `Midnight`, `Warm`, `Forest`, `Sunset`) with your live timer overlay — your real webcam stays off (no green camera light) and you can switch seamlessly between camera and photo mid-session.
- **macOS Top Menu Bar & Chrome Badge**: Run `menubar/StudyStream MenuBar.app` (native Swift, ~10 MB RAM, 0% idle CPU, with Launch at Login) to see your live Pomodoro/Stopwatch/Countdown timer (`08:55 · 2/8`) right in your Mac's top Menu Bar across all apps, plus live minutes on the Chrome toolbar icon badge.
- **WYSIWYG Mirror Preview**: When **Flip text** is enabled to compensate for StudyStream's mirrored video, the Overlay preview, drag controls, and corner snap buttons (`TL`/`TR`/`BL`/`BR`) show the exact readable final placement seen on StudyStream.
- **Undo Reset**: Accidentally reset your timer? Click **Undo** in the toast (also works after keyboard shortcut resets).
- **Daily Goal & 7-Day Stats**: Set a daily target (default 8h), track live progress in the popup and optionally on your webcam overlay, and view your streak and last 7 days bar chart.
- **One-Click Themes & Drag Preview**: Pick from 6 camera-ready themes (`Classic`, `Minimal`, `Neon`, `Academia`, `Bold`, `Soft`), drag to position or snap to corners, add custom text above/below, or fine-tune font, size, opacity, color, and mirror options.
- **Global Keyboard Shortcuts** (customizable at `chrome://extensions/shortcuts`):
  - `Alt+Shift+S` (`⌥⇧S`): Start / Pause
  - `Alt+Shift+R` (`⌥⇧R`): Reset (with Undo)
  - `Alt+Shift+H` (`⌥⇧H`): Show / hide camera overlay
  - `Space` (while popup is open): Start / Pause

## Built for Minimal RAM & CPU
- **Sprite-cached camera overlay**: Text measurement and drop-shadow rendering run only once per second (when the displayed second changes) onto a tiny sprite canvas; every camera frame does a single fast `drawImage` blit with near-zero garbage collection.
- **On-demand background worker**: No persistent Blob Worker while the StudyStream tab is visible; the worker is spawned only when the tab goes into the background and terminated immediately when you return.
- **Event-driven service worker & ephemeral audio**: Background worker sleeps at 0% CPU between alarms; the offscreen audio document closes ~1.8s after playing the chime.
- **Idle-zero popup**: 1Hz aligned tick only while running, lazy preview rendering only on the Overlay tab, and debounced storage writes during drags/sliders.
