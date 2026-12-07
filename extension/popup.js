(() => {
  'use strict';

  const SST = globalThis.__SST_CORE__;
  const SSTRender = globalThis.__SST_RENDER__;
  if (!SST || !SSTRender) return;

  const api = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);
  const TAB_STORAGE_KEY = 'sst_active_tab';

  function storageGet(keys) {
    if (!api || !api.storage || !api.storage.local) return Promise.resolve({});
    if (typeof browser !== 'undefined' && browser.storage && browser.storage.local) {
      return browser.storage.local.get(keys).catch(() => ({}));
    }
    return new Promise((resolve) => {
      try {
        api.storage.local.get(keys, (res) => resolve(res || {}));
      } catch (_) {
        resolve({});
      }
    });
  }

  function storageSet(obj) {
    if (!api || !api.storage || !api.storage.local) return Promise.resolve();
    if (typeof browser !== 'undefined' && browser.storage && browser.storage.local) {
      return browser.storage.local.set(obj).catch(() => {});
    }
    return new Promise((resolve) => {
      try {
        api.storage.local.set(obj, () => resolve());
      } catch (_) {
        resolve();
      }
    });
  }

  function storageRemove(key) {
    if (!api || !api.storage || !api.storage.local) return Promise.resolve();
    if (typeof browser !== 'undefined' && browser.storage && browser.storage.local) {
      return browser.storage.local.remove(key).catch(() => {});
    }
    return new Promise((resolve) => {
      try {
        api.storage.local.remove(key, () => resolve());
      } catch (_) {
        resolve();
      }
    });
  }

  function queryActiveTab() {
    if (!api || !api.tabs || !api.tabs.query) return Promise.resolve([]);
    if (typeof browser !== 'undefined' && browser.tabs && browser.tabs.query) {
      return browser.tabs.query({ active: true, currentWindow: true }).catch(() => []);
    }
    return new Promise((resolve) => {
      try {
        api.tabs.query({ active: true, currentWindow: true }, (tabs) => resolve(tabs || []));
      } catch (_) {
        resolve([]);
      }
    });
  }

  function sendTabMessage(tabId, msg) {
    if (!api || !api.tabs || !api.tabs.sendMessage) return Promise.resolve(null);
    if (typeof browser !== 'undefined' && browser.tabs && browser.tabs.sendMessage) {
      return browser.tabs.sendMessage(tabId, msg).catch(() => null);
    }
    return new Promise((resolve) => {
      try {
        api.tabs.sendMessage(tabId, msg, (res) => {
          void api.runtime.lastError;
          resolve(res || null);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  function sendRuntimeMessage(msg) {
    if (!api || !api.runtime || !api.runtime.sendMessage) return;
    try {
      api.runtime.sendMessage(msg, () => {
        void api.runtime.lastError;
      });
    } catch (_) {}
  }

  // DOM refs
  const els = {
    cameraDot: document.getElementById('cameraDot'),
    cameraStatus: document.getElementById('cameraStatus'),
    updateBanner: document.getElementById('updateBanner'),
    reloadExtBtn: document.getElementById('reloadExtBtn'),
    overlayEnabled: document.getElementById('overlayEnabled'),
    modeStopwatch: document.getElementById('modeStopwatch'),
    modePomodoro: document.getElementById('modePomodoro'),
    modeCountdown: document.getElementById('modeCountdown'),
    heroCard: document.getElementById('heroCard'),
    phaseBadge: document.getElementById('phaseBadge'),
    secToggleBtn: document.getElementById('secToggleBtn'),
    editTimeBtn: document.getElementById('editTimeBtn'),
    timerReadout: document.getElementById('timerReadout'),
    cycleDots: document.getElementById('cycleDots'),
    editForm: document.getElementById('editForm'),
    editInput: document.getElementById('editInput'),
    editCancelBtn: document.getElementById('editCancelBtn'),
    goalStrip: document.getElementById('goalStrip'),
    goalFill: document.getElementById('goalFill'),
    goalText: document.getElementById('goalText'),
    goalPct: document.getElementById('goalPct'),
    timerControls: document.getElementById('timerControls'),
    cdDateLiveBar: document.getElementById('cdDateLiveBar'),
    cdDateLiveText: document.getElementById('cdDateLiveText'),
    startPauseBtn: document.getElementById('startPauseBtn'),
    startPauseLabel: document.getElementById('startPauseLabel'),
    startIcon: document.getElementById('startIcon'),
    pauseIcon: document.getElementById('pauseIcon'),
    restartBtn: document.getElementById('restartBtn'),
    resetBtn: document.getElementById('resetBtn'),
    skipPhaseBtn: document.getElementById('skipPhaseBtn'),
    // Tabs
    tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
    panels: {
      timer: document.getElementById('panel-timer'),
      overlay: document.getElementById('panel-overlay'),
      stats: document.getElementById('panel-stats')
    },
    // Timer tab
    sessionEnabled: document.getElementById('sessionEnabled'),
    sessionDecBtn: document.getElementById('sessionDecBtn'),
    sessionIncBtn: document.getElementById('sessionIncBtn'),
    sessionCurrentInput: document.getElementById('sessionCurrentInput'),
    sessionTargetInput: document.getElementById('sessionTargetInput'),
    swBar: document.getElementById('swBar'),
    autoResetDaily: document.getElementById('autoResetDaily'),
    pomoBar: document.getElementById('pomoBar'),
    focusMinInput: document.getElementById('focusMinInput'),
    breakMinInput: document.getElementById('breakMinInput'),
    longBreakMinInput: document.getElementById('longBreakMinInput'),
    longBreakEveryInput: document.getElementById('longBreakEveryInput'),
    pomoSessionEnabled: document.getElementById('pomoSessionEnabled'),
    pomoSessionDecBtn: document.getElementById('pomoSessionDecBtn'),
    pomoSessionIncBtn: document.getElementById('pomoSessionIncBtn'),
    pomoSessionCurrentInput: document.getElementById('pomoSessionCurrentInput'),
    pomoSessionTargetInput: document.getElementById('pomoSessionTargetInput'),
    pomoCycleResetBtn: document.getElementById('pomoCycleResetBtn'),
    cycleChips: Array.from(document.querySelectorAll('.cycle-chip')),
    pomoAutoCycle: document.getElementById('pomoAutoCycle'),
    pomoShowPhase: document.getElementById('pomoShowPhase'),
    pomoShowToday: document.getElementById('pomoShowToday'),
    cdBar: document.getElementById('cdBar'),
    cdKindDuration: document.getElementById('cdKindDuration'),
    cdKindDate: document.getElementById('cdKindDate'),
    cdDurationPanel: document.getElementById('cdDurationPanel'),
    cdDatePanel: document.getElementById('cdDatePanel'),
    cdPresetChips: Array.from(document.querySelectorAll('.cd-chip')),
    cdHoursInput: document.getElementById('cdHoursInput'),
    cdMinsInput: document.getElementById('cdMinsInput'),
    cdSecsInput: document.getElementById('cdSecsInput'),
    cdDateChips: Array.from(document.querySelectorAll('.cd-date-chip')),
    cdTargetInput: document.getElementById('cdTargetInput'),
    cdTitleInput: document.getElementById('cdTitleInput'),
    cdShowLabel: document.getElementById('cdShowLabel'),
    cdShowToday: document.getElementById('cdShowToday'),
    cdCountGoalWrap: document.getElementById('cdCountGoalWrap'),
    cdCountToGoal: document.getElementById('cdCountToGoal'),
    goalEnabled: document.getElementById('goalEnabled'),
    goalDecBtn: document.getElementById('goalDecBtn'),
    goalIncBtn: document.getElementById('goalIncBtn'),
    goalHoursLabel: document.getElementById('goalHoursLabel'),
    goalOnOverlay: document.getElementById('goalOnOverlay'),
    notifyEnabled: document.getElementById('notifyEnabled'),
    notifySound: document.getElementById('notifySound'),
    testChimeBtn: document.getElementById('testChimeBtn'),
    menuBarPill: document.getElementById('menuBarPill'),
    menuBarLabel: document.getElementById('menuBarLabel'),
    shortcutsBtn: document.getElementById('shortcutsBtn'),
    // Overlay tab
    previewStage: document.getElementById('previewStage'),
    camSilhouette: document.getElementById('camSilhouette'),
    previewCanvas: document.getElementById('previewCanvas'),
    previewHiddenMsg: document.getElementById('previewHiddenMsg'),
    srcModeCamera: document.getElementById('srcModeCamera'),
    srcModePhoto: document.getElementById('srcModePhoto'),
    photoOptions: document.getElementById('photoOptions'),
    bgSwatches: Array.from(document.querySelectorAll('.bg-swatch')),
    customBgWrap: document.getElementById('customBgWrap'),
    bgCustomSwatch: document.getElementById('bgCustomSwatch'),
    clearPhotoBtn: document.getElementById('clearPhotoBtn'),
    uploadPhotoBtn: document.getElementById('uploadPhotoBtn'),
    uploadPhotoLabel: document.getElementById('uploadPhotoLabel'),
    bgPhotoFileInput: document.getElementById('bgPhotoFileInput'),
    bgDimCheck: document.getElementById('bgDimCheck'),
    activeThemeNote: document.getElementById('activeThemeNote'),
    themeChips: Array.from(document.querySelectorAll('.theme-chip')),
    cornerBtns: Array.from(document.querySelectorAll('.corner-btn')),
    topTextInput: document.getElementById('topTextInput'),
    bottomTextInput: document.getElementById('bottomTextInput'),
    clearTextBtn: document.getElementById('clearTextBtn'),
    fontSelect: document.getElementById('fontSelect'),
    styleSelect: document.getElementById('styleSelect'),
    sizeRange: document.getElementById('sizeRange'),
    sizeVal: document.getElementById('sizeVal'),
    opacityRange: document.getElementById('opacityRange'),
    opacityVal: document.getElementById('opacityVal'),
    colorPicker: document.getElementById('colorPicker'),
    swatches: Array.from(document.querySelectorAll('.swatch')),
    showSeconds: document.getElementById('showSeconds'),
    mirrorCamera: document.getElementById('mirrorCamera'),
    mirrorText: document.getElementById('mirrorText'),
    // Stats tab
    statTodayVal: document.getElementById('statTodayVal'),
    statTodaySub: document.getElementById('statTodaySub'),
    statStreakVal: document.getElementById('statStreakVal'),
    statAvgVal: document.getElementById('statAvgVal'),
    chartGoalNote: document.getElementById('chartGoalNote'),
    chartGoalLine: document.getElementById('chartGoalLine'),
    chartBars: document.getElementById('chartBars'),
    statWeekTotal: document.getElementById('statWeekTotal'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
    // Undo toast
    undoToast: document.getElementById('undoToast'),
    undoToastMsg: document.getElementById('undoToastMsg'),
    undoBtn: document.getElementById('undoBtn'),
    undoCloseBtn: document.getElementById('undoCloseBtn')
  };

  let state = SST.createDefaultState();
  let historyMap = {};
  let bgPhotoMeta = null;
  let bgPhotoImg = null;
  let bgPhotoToken = '';
  let lastCycleDotsSig = '';
  let lastTabStatus = null;
  let lastTabUrl = '';
  let activeTab = 'timer';
  let pendingUndo = null;
  let undoHideTimer = null;
  let clearConfirmTimer = null;
  let clearConfirmArmed = false;

  // Save throttling (immediate for clicks, 150ms debounce for drags/sliders/typing)
  let saveTimer = null;
  let dirtySave = false;
  let suppressEchoUntil = 0;

  function flushSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    dirtySave = false;
    suppressEchoUntil = Date.now() + 260;
    storageSet({ [SST.STORAGE_KEY]: state });
  }

  function scheduleSave() {
    dirtySave = true;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 150);
  }

  function archiveIfNeeded(rec) {
    if (rec && rec.archivedDay) {
      historyMap = SST.mergeHistoryDay(historyMap, rec.archivedDay);
      storageSet({ [SST.HISTORY_KEY]: historyMap });
    }
  }

  // HiDPI preview canvas (rendered ONLY when Overlay tab is active)
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const PREVIEW_W = 200;
  const PREVIEW_H = 113;
  els.previewCanvas.width = Math.round(PREVIEW_W * dpr);
  els.previewCanvas.height = Math.round(PREVIEW_H * dpr);
  const previewCtx = els.previewCanvas.getContext('2d');
  const previewBgRenderer = SSTRender.createBackgroundRenderer();
  const previewRenderer = SSTRender.createOverlayRenderer({
    minPx: Math.round(10 * dpr),
    minCustomPx: Math.round(8 * dpr),
    minMetaPx: Math.round(7 * dpr)
  });

  function loadBgPhotoMeta(meta) {
    bgPhotoMeta = (meta && typeof meta === 'object' && meta.dataUrl) ? meta : null;
    if (!bgPhotoMeta) {
      bgPhotoImg = null;
      bgPhotoToken = '';
      els.bgCustomSwatch.style.backgroundImage = '';
      previewBgRenderer.invalidate();
      syncPhotoControls();
      renderPreview(Date.now());
      return;
    }

    const token = `${bgPhotoMeta.updatedAt || ''}:${bgPhotoMeta.dataUrl.length}`;
    els.bgCustomSwatch.style.backgroundImage = `url(${bgPhotoMeta.dataUrl})`;
    if (token === bgPhotoToken && bgPhotoImg) {
      syncPhotoControls();
      renderPreview(Date.now());
      return;
    }

    const img = new Image();
    img.onload = () => {
      bgPhotoImg = img;
      bgPhotoToken = token;
      previewBgRenderer.invalidate();
      syncPhotoControls();
      renderPreview(Date.now());
    };
    img.onerror = () => {
      bgPhotoImg = null;
      bgPhotoToken = '';
      previewBgRenderer.invalidate();
      syncPhotoControls();
      renderPreview(Date.now());
    };
    img.src = bgPhotoMeta.dataUrl;
  }

  function syncPhotoControls() {
    const isPhoto = state.overlay.sourceMode === 'photo';
    const hasPhoto = Boolean((bgPhotoMeta && bgPhotoMeta.dataUrl) || state.overlay.hasCustomPhoto);
    els.srcModeCamera.classList.toggle('active', !isPhoto);
    els.srcModePhoto.classList.toggle('active', isPhoto);
    els.photoOptions.classList.toggle('hidden', !isPhoto);
    els.camSilhouette.classList.toggle('hidden', isPhoto);
    els.customBgWrap.classList.toggle('hidden', !hasPhoto);
    els.uploadPhotoLabel.textContent = hasPhoto ? 'Change' : 'Upload';
    els.bgDimCheck.checked = Boolean(state.overlay.bgDim);

    const activeBg = (state.overlay.bgPreset === 'custom' && !hasPhoto)
      ? 'midnight'
      : (state.overlay.bgPreset || 'midnight');
    for (const sw of els.bgSwatches) {
      sw.classList.toggle('active', sw.dataset.bg === activeBg);
    }
  }

  function renderPreview(now) {
    if (activeTab !== 'overlay' || !previewCtx) return;
    const w = els.previewCanvas.width;
    const h = els.previewCanvas.height;
    const isPhoto = Boolean(state.overlay && state.overlay.sourceMode === 'photo');
    els.camSilhouette.classList.toggle('hidden', isPhoto);

    previewCtx.setTransform(1, 0, 0, 1, 0, 0);
    previewCtx.clearRect(0, 0, w, h);

    const enabled = Boolean(state.overlay && state.overlay.enabled);
    els.previewHiddenMsg.classList.toggle('hidden', enabled);

    // When "Flip text" is on (StudyStream mirrors your camera for you & others),
    // mirror the preview canvas horizontally so the preview shows the exact final
    // readable text and visual corner that appears on StudyStream.
    const mirrored = Boolean(state.overlay && state.overlay.mirrorText);
    previewCtx.save();
    if (mirrored) {
      previewCtx.setTransform(-1, 0, 0, 1, w, 0);
    }
    if (isPhoto) {
      previewBgRenderer.draw(previewCtx, w, h, state.overlay, bgPhotoImg, bgPhotoToken);
    }
    if (enabled) {
      previewRenderer.draw(previewCtx, w, h, state, now, SST);
    }
    previewCtx.restore();
  }

  function formatDatetimeLocal(ts) {
    if (!Number.isFinite(Number(ts)) || ts <= 0) return '';
    const d = new Date(Number(ts));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${hh}:${mm}`;
  }

  function formatShortTargetDate(ts) {
    if (!Number.isFinite(Number(ts)) || ts <= 0) return 'Pick a date below';
    try {
      const d = new Date(Number(ts));
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch (_) {
      return '';
    }
  }

  function formatGoalShort(mins) {
    const h = mins / 60;
    return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
  }

  let lastStatsSig = '';
  function renderStats(now, force) {
    if (activeTab !== 'stats') return;
    const gp = SST.goalProgress(state, now);
    const sig = `${Math.floor(gp.currentMs / 60000)}|${state.goal.enabled}|${state.goal.minutes}|${Object.keys(historyMap).length}|${Object.values(historyMap).reduce((a, b) => a + b, 0)}`;
    if (!force && sig === lastStatsSig) return;
    lastStatsSig = sig;
    const days = SST.getLast7Days(historyMap, state, now);
    const streak = SST.computeStreak(historyMap, state, now);

    const weekTotalMs = days.reduce((acc, d) => acc + d.ms, 0);
    const avgMs = Math.round(weekTotalMs / 7);
    const goalShort = formatGoalShort(state.goal.minutes);

    els.statTodayVal.textContent = SST.formatHuman(gp.currentMs);
    els.statTodaySub.textContent = `${gp.pct}% of ${goalShort}`;
    els.statStreakVal.textContent = `${streak}d`;
    els.statAvgVal.textContent = SST.formatHuman(avgMs);
    els.chartGoalNote.textContent = `Goal: ${goalShort}`;
    els.statWeekTotal.textContent = `Week total: ${SST.formatHuman(weekTotalMs)}`;

    const goalMs = Math.max(1, state.goal.minutes) * 60 * 1000;
    const maxDataMs = days.reduce((m, d) => Math.max(m, d.ms), 0);
    const scaleMaxMs = Math.max(state.goal.enabled ? goalMs : 0, maxDataMs, 60 * 60 * 1000);

    // Position dashed goal reference line inside bar plot area
    if (state.goal.enabled) {
      const bottomPx = 17 + Math.round((goalMs / scaleMaxMs) * 85);
      els.chartGoalLine.style.bottom = `${Math.min(102, bottomPx)}px`;
      els.chartGoalLine.classList.remove('hidden');
    } else {
      els.chartGoalLine.classList.add('hidden');
    }

    // Build 7 columns cleanly
    const frag = document.createDocumentFragment();
    for (const d of days) {
      const col = document.createElement('div');
      col.className = 'bar-col';
      col.title = `${d.dateKey} (${d.label}): ${SST.formatHuman(d.ms)}`;

      const track = document.createElement('div');
      track.className = 'bar-track';

      const fill = document.createElement('div');
      const pctH = d.ms > 0 ? Math.max(3, Math.round((d.ms / scaleMaxMs) * 100)) : 0;
      const met = state.goal.enabled && d.ms >= goalMs;
      fill.className = 'bar-fill' + (d.isToday ? ' today' : '') + (met ? ' met' : '');
      fill.style.height = `${pctH}%`;
      if (d.ms === 0) fill.style.minHeight = '0px';

      const lbl = document.createElement('span');
      lbl.className = 'bar-label' + (d.isToday ? ' today' : '');
      lbl.textContent = d.isToday ? 'Today' : d.shortLabel;

      track.appendChild(fill);
      col.appendChild(track);
      col.appendChild(lbl);
      frag.appendChild(col);
    }
    els.chartBars.textContent = '';
    els.chartBars.appendChild(frag);
  }

  function updateCornerHighlights() {
    const visX = SST.toVisualX(state.overlay.x, state.overlay.mirrorText);
    for (const btn of els.cornerBtns) {
      const bx = Number(btn.dataset.x);
      const by = Number(btn.dataset.y);
      const match = Math.abs(visX - bx) < 0.025 && Math.abs(state.overlay.y - by) < 0.025;
      btn.classList.toggle('active', match);
    }
  }

  function updateThemeHighlights() {
    const current = state.overlay.theme || SST.detectTheme(state.overlay);
    for (const chip of els.themeChips) {
      chip.classList.toggle('active', chip.dataset.theme === current);
    }
    const label = SST.THEMES[current] ? SST.THEMES[current].label : 'Custom';
    els.activeThemeNote.textContent = label;
  }

  function syncControlsFromState() {
    const isPomo = state.mode === 'pomodoro';
    const isCd = state.mode === 'countdown';
    const isSw = !isPomo && !isCd;
    const isDateCd = isCd && state.countdown && state.countdown.kind === 'date';
    els.overlayEnabled.checked = Boolean(state.overlay.enabled);

    els.modeStopwatch.classList.toggle('active', isSw);
    els.modeStopwatch.setAttribute('aria-selected', String(isSw));
    els.modePomodoro.classList.toggle('active', isPomo);
    els.modePomodoro.setAttribute('aria-selected', String(isPomo));
    els.modeCountdown.classList.toggle('active', isCd);
    els.modeCountdown.setAttribute('aria-selected', String(isCd));

    els.swBar.classList.toggle('hidden', !isSw);
    els.pomoBar.classList.toggle('hidden', !isPomo);
    els.cdBar.classList.toggle('hidden', !isCd);
    els.skipPhaseBtn.classList.toggle('hidden', !isPomo);
    els.timerControls.classList.toggle('hidden', isDateCd);
    els.cdDateLiveBar.classList.toggle('hidden', !isDateCd);
    els.editTimeBtn.classList.toggle('hidden', isDateCd);

    // Countdown tab fields
    const cd = state.countdown;
    if (cd) {
      const cdIsDate = cd.kind === 'date';
      els.cdKindDuration.classList.toggle('active', !cdIsDate);
      els.cdKindDate.classList.toggle('active', cdIsDate);
      els.cdDurationPanel.classList.toggle('hidden', cdIsDate);
      els.cdDatePanel.classList.toggle('hidden', !cdIsDate);
      els.cdCountGoalWrap.classList.toggle('hidden', cdIsDate);

      const durSec = Math.round(Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000) / 1000);
      const h = Math.floor(durSec / 3600);
      const m = Math.floor((durSec % 3600) / 60);
      const s = durSec % 60;
      if (document.activeElement !== els.cdHoursInput) els.cdHoursInput.value = h;
      if (document.activeElement !== els.cdMinsInput) els.cdMinsInput.value = m;
      if (document.activeElement !== els.cdSecsInput) els.cdSecsInput.value = s;

      for (const chip of els.cdPresetChips) {
        const min = Number(chip.dataset.cdMin);
        chip.classList.toggle('active', !cdIsDate && durSec === min * 60);
      }

      if (document.activeElement !== els.cdTargetInput) {
        els.cdTargetInput.value = cd.targetAt ? formatDatetimeLocal(cd.targetAt) : '';
      }
      if (document.activeElement !== els.cdTitleInput) {
        els.cdTitleInput.value = cd.title || '';
      }
      els.cdShowLabel.checked = cd.showLabel !== false;
      els.cdShowToday.checked = Boolean(cd.showTodayTotal);
      els.cdCountToGoal.checked = cd.countToGoal !== false;
    }

    // Timer tab fields
    const sessTarget = Math.max(1, Number(state.session.target) || 8);
    const sessCurrent = Math.max(0, Number(state.session.current) || 0);
    els.sessionEnabled.checked = Boolean(state.session.enabled);
    els.sessionCurrentInput.value = sessCurrent;
    els.sessionTargetInput.value = sessTarget;
    els.autoResetDaily.checked = Boolean(state.stopwatch.autoResetDaily);

    els.pomoSessionEnabled.checked = Boolean(state.session.enabled);
    els.pomoSessionCurrentInput.value = Math.max(1, sessCurrent || 1);
    els.pomoSessionTargetInput.value = sessTarget;
    for (const chip of els.cycleChips) {
      const n = Number(chip.dataset.cycles);
      chip.classList.toggle('active', Boolean(state.session.enabled) && n === sessTarget);
    }

    els.focusMinInput.value = state.pomodoro.focusMinutes;
    els.breakMinInput.value = state.pomodoro.breakMinutes;
    els.longBreakMinInput.value = state.pomodoro.longBreakMinutes;
    els.longBreakEveryInput.value = state.pomodoro.longBreakEvery;
    els.pomoAutoCycle.checked = Boolean(state.pomodoro.autoCycle);
    els.pomoShowPhase.checked = Boolean(state.pomodoro.showPhaseLabel);
    els.pomoShowToday.checked = Boolean(state.pomodoro.showTodayTotal);

    document.querySelectorAll('#pomoBar .chip').forEach((chip) => {
      const f = Number(chip.dataset.focus);
      const b = Number(chip.dataset.break);
      const l = Number(chip.dataset.long);
      const matchLong = Number.isFinite(l) ? l === state.pomodoro.longBreakMinutes : true;
      chip.classList.toggle(
        'active',
        f === state.pomodoro.focusMinutes && b === state.pomodoro.breakMinutes && matchLong
      );
    });

    // Goal & Notify
    els.goalEnabled.checked = Boolean(state.goal.enabled);
    els.goalHoursLabel.textContent = formatGoalShort(state.goal.minutes);
    els.goalOnOverlay.checked = Boolean(state.goal.showOnOverlay);
    els.goalOnOverlay.disabled = !state.goal.enabled;
    els.goalStrip.classList.toggle('hidden', !state.goal.enabled);

    els.notifyEnabled.checked = Boolean(state.notify.enabled);
    els.notifySound.checked = Boolean(state.notify.sound);

    // Overlay tab fields
    els.topTextInput.value = state.overlay.topText || '';
    els.bottomTextInput.value = state.overlay.bottomText || '';
    els.fontSelect.value = state.overlay.fontFamily;
    els.styleSelect.value = state.overlay.style;
    els.sizeRange.value = state.overlay.fontSize;
    els.sizeVal.textContent = `${state.overlay.fontSize}%`;
    const opPct = Math.round((state.overlay.opacity || 0.96) * 100);
    els.opacityRange.value = opPct;
    els.opacityVal.textContent = `${opPct}%`;
    els.colorPicker.value = state.overlay.color;
    const showSec = state.overlay.showSeconds !== false;
    els.showSeconds.checked = showSec;
    els.secToggleBtn.textContent = showSec ? 'H:M:S' : 'H:M';
    els.secToggleBtn.classList.toggle('hm-only', !showSec);
    els.secToggleBtn.setAttribute('aria-pressed', String(!showSec));
    els.mirrorCamera.checked = Boolean(state.overlay.mirrorCamera);
    els.mirrorText.checked = Boolean(state.overlay.mirrorText);

    const lowColor = String(state.overlay.color).toLowerCase();
    for (const sw of els.swatches) {
      sw.classList.toggle('active', sw.dataset.color.toLowerCase() === lowColor);
    }
    updateCornerHighlights();
    updateThemeHighlights();
    syncPhotoControls();
  }

  function renderCycleDots(isPomo, current, target, phase, isDone) {
    const show = isPomo && Boolean(state.session.enabled) && target >= 1 && target <= 12;
    els.cycleDots.classList.toggle('hidden', !show);
    if (!show) {
      lastCycleDotsSig = '';
      return;
    }

    const sig = `${current}|${target}|${phase}|${isDone ? '1' : '0'}`;
    if (sig === lastCycleDotsSig) return;
    lastCycleDotsSig = sig;

    const frag = document.createDocumentFragment();
    const isBreakPhase = phase === 'break' || phase === 'longbreak';
    for (let i = 1; i <= target; i++) {
      const dot = document.createElement('span');
      let cls = 'cycle-dot';
      if (isDone || i < current || (i === current && isBreakPhase)) {
        cls += ' done';
      } else if (i === current) {
        cls += ' active';
      }
      dot.className = cls;
      dot.title = `Session ${i}/${target}`;
      frag.appendChild(dot);
    }
    els.cycleDots.textContent = '';
    els.cycleDots.appendChild(frag);
  }

  function renderTick() {
    const now = Date.now();
    const rec = SST.reconcile(state, now);
    if (rec.archivedDay) {
      archiveIfNeeded(rec);
    }
    if (rec.dirty) {
      flushSave();
      syncControlsFromState();
      if (rec.pomodoroEvent) {
        sendRuntimeMessage({ type: 'POMO_EVENT', event: rec.pomodoroEvent });
      }
      if (rec.countdownEvent) {
        sendRuntimeMessage({ type: 'COUNTDOWN_EVENT', event: rec.countdownEvent });
      }
    }

    const isPomo = state.mode === 'pomodoro';
    const isCd = state.mode === 'countdown';
    const isRunning = isPomo
      ? state.pomodoro.running
      : (isCd ? Boolean(state.countdown && state.countdown.kind === 'duration' && state.countdown.running) : state.stopwatch.running);
    const showSec = state.overlay.showSeconds !== false;
    const sessTarget = Math.max(1, Number(state.session.target) || 8);

    if (isPomo) {
      const adv = SST.advancePomodoro(state.pomodoro, now, state.session);
      const sessCurrent = Math.min(99, Math.max(1, (Number(state.session.current) || 1) + (adv.startedFocus || 0)));
      const isDone = Boolean(adv.cycleCompleted || (!state.pomodoro.running && state.pomodoro.cycleCompleted));
      const sessStr = state.session.enabled ? ` · ${sessCurrent}/${sessTarget}` : '';

      els.timerReadout.textContent = SST.formatCountdown(adv.remainingMs, showSec);
      const isBreak = !isDone && adv.phase === 'break';
      const isLong = !isDone && adv.phase === 'longbreak';
      els.phaseBadge.textContent = (isDone ? 'DONE' : SST.phaseLabel(adv.phase)) + sessStr;
      els.phaseBadge.classList.toggle('break', isBreak || isDone);
      els.phaseBadge.classList.toggle('longbreak', isLong);
      els.phaseBadge.classList.remove('countdown');
      els.heroCard.classList.toggle('phase-break', isBreak || isDone);
      els.heroCard.classList.toggle('phase-longbreak', isLong);
      els.heroCard.classList.remove('phase-countdown');
      renderCycleDots(true, sessCurrent, sessTarget, adv.phase, isDone);
    } else if (isCd) {
      const cd = state.countdown;
      const adv = SST.advanceCountdown(cd, now);
      const isDone = Boolean(adv.completed);
      const customTitle = String((cd && cd.title) || '').trim();
      const baseBadge = customTitle ? customTitle.toUpperCase() : 'COUNTDOWN';
      els.timerReadout.textContent = SST.formatCountdown(adv.remainingMs, showSec);
      els.phaseBadge.textContent = isDone ? (customTitle ? `${baseBadge} · DONE` : 'DONE') : baseBadge;
      els.phaseBadge.classList.toggle('break', isDone);
      els.phaseBadge.classList.remove('longbreak');
      els.phaseBadge.classList.toggle('countdown', !isDone);
      els.heroCard.classList.toggle('phase-break', isDone);
      els.heroCard.classList.remove('phase-longbreak');
      els.heroCard.classList.toggle('phase-countdown', !isDone);
      renderCycleDots(false, 0, 0, 'focus', false);

      if (cd && cd.kind === 'date') {
        els.cdDateLiveBar.classList.toggle('done', isDone);
        if (!cd.targetAt) {
          els.cdDateLiveText.textContent = 'Pick a target date & time below';
        } else if (isDone) {
          els.cdDateLiveText.textContent = `Target reached · ${formatShortTargetDate(cd.targetAt)}`;
        } else {
          els.cdDateLiveText.textContent = `Live · Target: ${formatShortTargetDate(cd.targetAt)}`;
        }
      }
    } else {
      const sessStr = state.session.enabled ? ` · ${state.session.current}/${sessTarget}` : '';
      els.timerReadout.textContent = SST.formatStopwatch(SST.computeStopwatchMs(state, now), showSec);
      els.phaseBadge.textContent = 'TODAY' + sessStr;
      els.phaseBadge.classList.remove('break', 'longbreak', 'countdown');
      els.heroCard.classList.remove('phase-break', 'phase-longbreak', 'phase-countdown');
      renderCycleDots(false, 0, 0, 'focus', false);
    }

    // Start / Pause button
    els.startPauseLabel.textContent = isRunning ? 'Pause' : 'Start';
    els.startPauseBtn.classList.toggle('running', isRunning);
    els.startIcon.classList.toggle('hidden', isRunning);
    els.pauseIcon.classList.toggle('hidden', !isRunning);

    // Daily goal strip
    if (state.goal.enabled) {
      const gp = SST.goalProgress(state, now);
      els.goalFill.style.width = `${Math.round(gp.ratio * 100)}%`;
      els.goalFill.classList.toggle('reached', gp.reached);
      els.goalText.textContent = `Today ${SST.formatHuman(gp.currentMs)} / ${formatGoalShort(state.goal.minutes)}`;
      els.goalPct.textContent = gp.reached ? 'Goal reached ✓' : `${gp.pct}%`;
      els.goalPct.classList.toggle('reached', gp.reached);
    }

    renderPreview(now);
    renderStats(now);
  }

  // Aligned 1Hz tick — runs ONLY when a timer is actively running (0 CPU when paused)
  let tickTimer = null;
  function scheduleTick() {
    if (tickTimer) {
      clearTimeout(tickTimer);
      tickTimer = null;
    }
    const cd = state.countdown;
    const cdRunning = Boolean(
      cd && (
        (cd.kind === 'duration' && cd.running) ||
        (state.mode === 'countdown' && cd.kind === 'date' && cd.targetAt && cd.targetAt > Date.now())
      )
    );
    if (!state.stopwatch.running && !state.pomodoro.running && !cdRunning) return;
    const delay = Math.max(80, 1000 - (Date.now() % 1000) + 15);
    tickTimer = setTimeout(() => {
      renderTick();
      scheduleTick();
    }, delay);
  }

  function setActiveTab(tabName) {
    if (!els.panels[tabName]) tabName = 'timer';
    activeTab = tabName;
    try { localStorage.setItem(TAB_STORAGE_KEY, tabName); } catch (_) {}

    for (const btn of els.tabBtns) {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    for (const key of Object.keys(els.panels)) {
      els.panels[key].classList.toggle('hidden', key !== tabName);
    }

    const now = Date.now();
    if (tabName === 'overlay') {
      renderPreview(now);
    } else if (tabName === 'stats') {
      renderStats(now, true);
    }
  }

  // Undo Toast
  function hideUndoToast() {
    if (undoHideTimer) {
      clearTimeout(undoHideTimer);
      undoHideTimer = null;
    }
    els.undoToast.classList.add('hidden');
  }

  function showUndoToast(snapshot, durationMs) {
    pendingUndo = snapshot;
    const label = snapshot.mode === 'pomodoro'
      ? `Pomodoro reset (${SST.formatCountdown(snapshot.pomodoro.remainingMs, true)})`
      : (snapshot.mode === 'countdown' && snapshot.countdown
        ? `Countdown reset (${SST.formatCountdown(snapshot.countdown.remainingMs, true)})`
        : `Stopwatch reset (${SST.formatStopwatch(snapshot.stopwatch.elapsedMs, true)})`);
    els.undoToastMsg.textContent = label;
    els.undoToast.classList.remove('hidden');

    if (undoHideTimer) clearTimeout(undoHideTimer);
    undoHideTimer = setTimeout(() => {
      els.undoToast.classList.add('hidden');
    }, durationMs || 8000);
  }

  // Timer actions
  function toggleStartPause() {
    if (state.mode === 'countdown' && state.countdown && state.countdown.kind === 'date') return;
    const rec = SST.toggleStartPauseState(state, Date.now());
    archiveIfNeeded(rec);
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  }

  function restartTimer() {
    if (state.mode === 'countdown' && state.countdown && state.countdown.kind === 'date') return;
    SST.restartActiveTimer(state, Date.now());
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  }

  function resetTimer() {
    if (state.mode === 'countdown' && state.countdown && state.countdown.kind === 'date') return;
    const now = Date.now();
    const hadProgress = state.mode === 'pomodoro'
      ? (state.pomodoro.running || SST.advancePomodoro(state.pomodoro, now, state.session).remainingMs !== SST.getPhaseDurationMs(state.pomodoro, state.pomodoro.phase))
      : (state.mode === 'countdown'
        ? (state.countdown.running || state.countdown.completed || SST.advanceCountdown(state.countdown, now).remainingMs !== state.countdown.durationMs)
        : (state.stopwatch.running || SST.computeStopwatchMs(state, now) > 0));
    const snapshot = SST.resetActiveTimer(state, now);
    flushSave();
    if (hadProgress) {
      storageSet({ [SST.UNDO_KEY]: snapshot });
      showUndoToast(snapshot, 8000);
    }
    syncControlsFromState();
    renderTick();
    scheduleTick();
  }

  function performUndo() {
    if (!pendingUndo) return;
    const ok = SST.applyUndoSnapshot(state, pendingUndo, Date.now());
    pendingUndo = null;
    hideUndoToast();
    storageRemove(SST.UNDO_KEY);
    if (ok) {
      flushSave();
      syncControlsFromState();
      renderTick();
      scheduleTick();
    }
  }

  function skipPomodoroPhase() {
    SST.skipPomodoroPhaseState(state, Date.now());
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  }

  function openEditForm() {
    if (state.mode === 'countdown' && state.countdown && state.countdown.kind === 'date') return;
    const now = Date.now();
    els.editInput.value = state.mode === 'pomodoro'
      ? SST.formatCountdown(SST.advancePomodoro(state.pomodoro, now, state.session).remainingMs, true)
      : (state.mode === 'countdown'
        ? SST.formatCountdown(SST.advanceCountdown(state.countdown, now).remainingMs, true)
        : SST.formatStopwatch(SST.computeStopwatchMs(state, now), true));
    els.editForm.classList.remove('hidden');
    els.editInput.focus();
    els.editInput.select();
  }

  function closeEditForm() {
    els.editForm.classList.add('hidden');
  }

  // Event listeners
  els.overlayEnabled.addEventListener('change', () => {
    state.overlay.enabled = els.overlayEnabled.checked;
    flushSave();
    renderPreview(Date.now());
  });

  [els.modeStopwatch, els.modePomodoro, els.modeCountdown].forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      closeEditForm();
      flushSave();
      syncControlsFromState();
      renderTick();
      scheduleTick();
    });
  });

  for (const btn of els.tabBtns) {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
  }

  els.startPauseBtn.addEventListener('click', toggleStartPause);
  els.restartBtn.addEventListener('click', restartTimer);
  els.resetBtn.addEventListener('click', resetTimer);
  els.skipPhaseBtn.addEventListener('click', skipPomodoroPhase);
  els.undoBtn.addEventListener('click', performUndo);
  els.undoCloseBtn.addEventListener('click', hideUndoToast);

  els.secToggleBtn.addEventListener('click', () => {
    state.overlay.showSeconds = !(state.overlay.showSeconds !== false);
    flushSave();
    syncControlsFromState();
    renderTick();
  });

  els.editTimeBtn.addEventListener('click', openEditForm);
  els.timerReadout.addEventListener('dblclick', openEditForm);
  els.editCancelBtn.addEventListener('click', closeEditForm);

  els.editForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const parsed = SST.parseTimeInput(els.editInput.value);
    if (parsed === null) return;
    const now = Date.now();
    if (state.mode === 'pomodoro') {
      SST.commitLiveFocus(state, now);
      state.pomodoro.remainingMs = parsed;
      if (state.pomodoro.running) {
        state.pomodoro.endAt = now + parsed;
        state.pomodoro.lastFocusSyncAt = state.pomodoro.phase === 'focus' ? now : null;
      }
    } else if (state.mode === 'countdown') {
      const cd = state.countdown;
      if (cd && cd.kind === 'duration') {
        const clamped = Math.round(SST.clamp(parsed, 1000, 99 * 3600 * 1000, 30 * 60 * 1000));
        SST.commitLiveFocus(state, now);
        cd.durationMs = clamped;
        cd.remainingMs = clamped;
        cd.completed = false;
        if (cd.running) {
          cd.endAt = now + clamped;
          cd.lastFocusSyncAt = cd.countToGoal !== false ? now : null;
        }
      }
    } else {
      state.stopwatch.elapsedMs = parsed;
      state.stopwatch.dateKey = SST.getTodayKey(now);
      if (state.stopwatch.running) {
        state.stopwatch.startedAt = now;
      }
    }
    closeEditForm();
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  });

  // Session / Pomodoro Cycle controls
  function updateSession(current, target, minCurrent) {
    const minVal = typeof minCurrent === 'number' ? minCurrent : (state.mode === 'pomodoro' ? 1 : 0);
    state.session.current = Math.round(SST.clamp(current, minVal, 99, 1));
    state.session.target = Math.round(SST.clamp(target, 1, 99, 8));
    state.pomodoro.cycleCompleted = false;
    flushSave();
    syncControlsFromState();
    renderTick();
  }

  els.sessionEnabled.addEventListener('change', () => {
    state.session.enabled = els.sessionEnabled.checked;
    flushSave();
    syncControlsFromState();
    renderTick();
  });
  els.sessionDecBtn.addEventListener('click', () => updateSession(state.session.current - 1, state.session.target, 0));
  els.sessionIncBtn.addEventListener('click', () => updateSession(state.session.current + 1, state.session.target, 0));
  els.sessionCurrentInput.addEventListener('change', () => updateSession(els.sessionCurrentInput.value, state.session.target, 0));
  els.sessionTargetInput.addEventListener('change', () => updateSession(state.session.current, els.sessionTargetInput.value, 0));

  els.pomoSessionEnabled.addEventListener('change', () => {
    state.session.enabled = els.pomoSessionEnabled.checked;
    flushSave();
    syncControlsFromState();
    renderTick();
  });
  els.pomoSessionDecBtn.addEventListener('click', () => updateSession(Math.max(1, state.session.current) - 1, state.session.target, 1));
  els.pomoSessionIncBtn.addEventListener('click', () => updateSession(Math.max(1, state.session.current) + 1, state.session.target, 1));
  els.pomoSessionCurrentInput.addEventListener('change', () => updateSession(els.pomoSessionCurrentInput.value, state.session.target, 1));
  els.pomoSessionTargetInput.addEventListener('change', () => updateSession(Math.max(1, state.session.current), els.pomoSessionTargetInput.value, 1));
  els.pomoCycleResetBtn.addEventListener('click', () => {
    SST.resetPomodoroCycleState(state, Date.now());
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  });

  for (const chip of els.cycleChips) {
    chip.addEventListener('click', () => {
      const target = Math.round(SST.clamp(chip.dataset.cycles, 1, 99, 8));
      state.session.enabled = true;
      state.session.target = target;
      if (state.pomodoro.cycleCompleted || state.session.current > target || state.session.current < 1) {
        state.session.current = 1;
      }
      state.pomodoro.cycleCompleted = false;
      flushSave();
      syncControlsFromState();
      renderTick();
    });
  }

  els.autoResetDaily.addEventListener('change', () => {
    state.stopwatch.autoResetDaily = els.autoResetDaily.checked;
    flushSave();
  });

  // Pomodoro settings
  document.querySelectorAll('#pomoBar .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const f = Number(chip.dataset.focus);
      const b = Number(chip.dataset.break);
      const l = chip.dataset.long !== undefined ? Number(chip.dataset.long) : undefined;
      SST.applyPomodoroPreset(state.pomodoro, f, b, l);
      flushSave();
      syncControlsFromState();
      renderTick();
    });
  });

  function handlePomoSettingsChange() {
    state.pomodoro.focusMinutes = Math.round(SST.clamp(els.focusMinInput.value, 1, 360, 50));
    state.pomodoro.breakMinutes = Math.round(SST.clamp(els.breakMinInput.value, 1, 120, 10));
    state.pomodoro.longBreakMinutes = Math.round(SST.clamp(els.longBreakMinInput.value, 1, 180, 15));
    state.pomodoro.longBreakEvery = Math.round(SST.clamp(els.longBreakEveryInput.value, 0, 12, 4));
    if (!state.pomodoro.running) {
      state.pomodoro.remainingMs = SST.getPhaseDurationMs(state.pomodoro, state.pomodoro.phase);
    }
    flushSave();
    syncControlsFromState();
    renderTick();
  }

  els.focusMinInput.addEventListener('change', handlePomoSettingsChange);
  els.breakMinInput.addEventListener('change', handlePomoSettingsChange);
  els.longBreakMinInput.addEventListener('change', handlePomoSettingsChange);
  els.longBreakEveryInput.addEventListener('change', handlePomoSettingsChange);

  els.pomoAutoCycle.addEventListener('change', () => {
    state.pomodoro.autoCycle = els.pomoAutoCycle.checked;
    flushSave();
  });
  els.pomoShowPhase.addEventListener('change', () => {
    state.pomodoro.showPhaseLabel = els.pomoShowPhase.checked;
    flushSave();
    renderTick();
  });
  els.pomoShowToday.addEventListener('change', () => {
    state.pomodoro.showTodayTotal = els.pomoShowToday.checked;
    flushSave();
    renderTick();
  });

  // Countdown settings
  [els.cdKindDuration, els.cdKindDate].forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextKind = btn.dataset.cdKind === 'date' ? 'date' : 'duration';
      const cd = state.countdown;
      if (!cd || cd.kind === nextKind) return;
      const now = Date.now();
      if (cd.running) {
        SST.commitLiveFocus(state, now);
        cd.remainingMs = cd.endAt ? Math.max(0, cd.endAt - now) : cd.remainingMs;
        cd.running = false;
        cd.endAt = null;
      }
      cd.kind = nextKind;
      if (nextKind === 'date') {
        if (!cd.targetAt || cd.targetAt <= now) {
          cd.targetAt = SST.getDefaultCountdownTarget(now);
        }
        cd.completed = cd.targetAt <= now;
      } else {
        cd.completed = false;
        if (cd.remainingMs <= 0) {
          cd.remainingMs = Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000);
        }
      }
      closeEditForm();
      flushSave();
      syncControlsFromState();
      renderTick();
      scheduleTick();
    });
  });

  for (const chip of els.cdPresetChips) {
    chip.addEventListener('click', () => {
      const mins = Number(chip.dataset.cdMin);
      if (!Number.isFinite(mins) || mins <= 0) return;
      const now = Date.now();
      const cd = state.countdown;
      const ms = mins * 60 * 1000;
      SST.commitLiveFocus(state, now);
      cd.durationMs = ms;
      cd.remainingMs = ms;
      cd.completed = false;
      if (cd.running) {
        cd.endAt = now + ms;
        cd.lastFocusSyncAt = cd.countToGoal !== false ? now : null;
      }
      flushSave();
      syncControlsFromState();
      renderTick();
      scheduleTick();
    });
  }

  function handleCountdownHmsChange() {
    const h = Math.round(SST.clamp(els.cdHoursInput.value, 0, 99, 0));
    const m = Math.round(SST.clamp(els.cdMinsInput.value, 0, 59, 0));
    const s = Math.round(SST.clamp(els.cdSecsInput.value, 0, 59, 0));
    let ms = (h * 3600 + m * 60 + s) * 1000;
    if (ms < 1000) ms = 60 * 1000;
    const now = Date.now();
    const cd = state.countdown;
    SST.commitLiveFocus(state, now);
    SST.setCountdownDuration(cd, ms);
    if (!cd.running) {
      cd.remainingMs = cd.durationMs;
    } else {
      cd.endAt = now + cd.durationMs;
      cd.remainingMs = cd.durationMs;
      cd.lastFocusSyncAt = cd.countToGoal !== false ? now : null;
    }
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  }

  els.cdHoursInput.addEventListener('change', handleCountdownHmsChange);
  els.cdMinsInput.addEventListener('change', handleCountdownHmsChange);
  els.cdSecsInput.addEventListener('change', handleCountdownHmsChange);

  for (const chip of els.cdDateChips) {
    chip.addEventListener('click', () => {
      const days = Number(chip.dataset.cdDays);
      if (!Number.isFinite(days) || days <= 0) return;
      const now = Date.now();
      const target = Math.round((now + days * 86400 * 1000) / 60000) * 60000;
      state.countdown.kind = 'date';
      state.countdown.targetAt = target;
      state.countdown.completed = false;
      flushSave();
      syncControlsFromState();
      renderTick();
      scheduleTick();
    });
  }

  els.cdTargetInput.addEventListener('change', () => {
    const raw = els.cdTargetInput.value;
    if (!raw) return;
    const ts = new Date(raw).getTime();
    if (!Number.isFinite(ts) || ts <= 0) return;
    state.countdown.kind = 'date';
    state.countdown.targetAt = ts;
    state.countdown.completed = ts <= Date.now();
    flushSave();
    syncControlsFromState();
    renderTick();
    scheduleTick();
  });

  els.cdTitleInput.addEventListener('input', () => {
    state.countdown.title = els.cdTitleInput.value.slice(0, 32);
    renderTick();
    scheduleSave();
  });

  els.cdShowLabel.addEventListener('change', () => {
    state.countdown.showLabel = els.cdShowLabel.checked;
    flushSave();
    renderTick();
  });

  els.cdShowToday.addEventListener('change', () => {
    state.countdown.showTodayTotal = els.cdShowToday.checked;
    flushSave();
    renderTick();
  });

  els.cdCountToGoal.addEventListener('change', () => {
    const now = Date.now();
    const cd = state.countdown;
    const next = els.cdCountToGoal.checked;
    if (!next && cd.running) {
      SST.commitLiveFocus(state, now);
    }
    cd.countToGoal = next;
    if (next && cd.running) {
      cd.lastFocusSyncAt = now;
    } else if (!next) {
      cd.lastFocusSyncAt = null;
    }
    flushSave();
    renderTick();
  });

  // Daily Goal controls
  function adjustGoal(deltaMinutes) {
    state.goal.minutes = Math.round(SST.clamp(state.goal.minutes + deltaMinutes, 30, 1440, 480));
    flushSave();
    syncControlsFromState();
    renderTick();
  }

  els.goalEnabled.addEventListener('change', () => {
    state.goal.enabled = els.goalEnabled.checked;
    flushSave();
    syncControlsFromState();
    renderTick();
  });
  els.goalDecBtn.addEventListener('click', () => adjustGoal(-30));
  els.goalIncBtn.addEventListener('click', () => adjustGoal(30));
  els.goalOnOverlay.addEventListener('change', () => {
    state.goal.showOnOverlay = els.goalOnOverlay.checked;
    flushSave();
    renderPreview(Date.now());
  });

  // Alerts & Shortcuts
  els.notifyEnabled.addEventListener('change', () => {
    state.notify.enabled = els.notifyEnabled.checked;
    flushSave();
  });
  els.notifySound.addEventListener('change', () => {
    state.notify.sound = els.notifySound.checked;
    flushSave();
  });
  els.testChimeBtn.addEventListener('click', () => {
    sendRuntimeMessage({ type: 'TEST_CHIME' });
  });
  els.shortcutsBtn.addEventListener('click', () => {
    if (api && api.tabs && typeof api.tabs.create === 'function') {
      api.tabs.create({ url: 'chrome://extensions/shortcuts' });
    }
  });

  // Overlay Tab: Position snap + drag (visual coordinates match StudyStream display)
  for (const btn of els.cornerBtns) {
    btn.addEventListener('click', () => {
      state.overlay.x = SST.toRawX(Number(btn.dataset.x), state.overlay.mirrorText);
      state.overlay.y = Number(btn.dataset.y);
      flushSave();
      updateCornerHighlights();
      renderPreview(Date.now());
    });
  }

  let dragging = false;
  function updatePositionFromPointer(e) {
    const rect = els.previewStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const visX = SST.clamp((e.clientX - rect.left) / rect.width, 0.04, 0.96, 0.17);
    const y = SST.clamp((e.clientY - rect.top) / rect.height, 0.06, 0.94, 0.24);
    state.overlay.x = SST.toRawX(visX, state.overlay.mirrorText);
    state.overlay.y = Number(y.toFixed(3));
    updateCornerHighlights();
    renderPreview(Date.now());
    scheduleSave();
  }

  els.previewStage.addEventListener('pointerdown', (e) => {
    dragging = true;
    els.previewStage.classList.add('dragging');
    els.previewStage.setPointerCapture(e.pointerId);
    updatePositionFromPointer(e);
  });
  els.previewStage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updatePositionFromPointer(e);
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    els.previewStage.classList.remove('dragging');
    if (dirtySave) flushSave();
  };
  els.previewStage.addEventListener('pointerup', endDrag);
  els.previewStage.addEventListener('pointercancel', endDrag);

  // Overlay Tab: Background Source (Live Cam vs Photo Only / No Video)
  async function applyCustomPhotoFile(file) {
    if (!file) return;
    try {
      const encoded = await SSTRender.encodePhotoFile(file, {
        maxWidth: 1280,
        maxHeight: 720,
        quality: 0.85
      });
      state.overlay.sourceMode = 'photo';
      state.overlay.bgPreset = 'custom';
      state.overlay.hasCustomPhoto = true;
      await storageSet({ [SST.BG_PHOTO_KEY]: encoded });
      flushSave();
      loadBgPhotoMeta(encoded);
      syncControlsFromState();
      renderPreview(Date.now());
      refreshCameraStatus();
    } catch (_) {}
  }

  [els.srcModeCamera, els.srcModePhoto].forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.source === 'photo' ? 'photo' : 'camera';
      if (state.overlay.sourceMode === nextMode) return;
      state.overlay.sourceMode = nextMode;
      if (nextMode === 'photo' && state.overlay.hasCustomPhoto && bgPhotoMeta && state.overlay.bgPreset === 'midnight') {
        // Respect existing preset; user can click custom swatch or preset
      }
      flushSave();
      syncPhotoControls();
      renderPreview(Date.now());
      renderCameraStatusText(lastTabStatus, lastTabUrl);
      setTimeout(refreshCameraStatus, 220);
    });
  });

  for (const sw of els.bgSwatches) {
    sw.addEventListener('click', () => {
      const bg = sw.dataset.bg;
      if (!bg) return;
      state.overlay.sourceMode = 'photo';
      state.overlay.bgPreset = bg;
      flushSave();
      syncPhotoControls();
      renderPreview(Date.now());
    });
  }

  els.bgDimCheck.addEventListener('change', () => {
    state.overlay.bgDim = els.bgDimCheck.checked;
    flushSave();
    renderPreview(Date.now());
  });

  els.clearPhotoBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    state.overlay.hasCustomPhoto = false;
    if (state.overlay.bgPreset === 'custom') {
      state.overlay.bgPreset = 'midnight';
    }
    await storageRemove(SST.BG_PHOTO_KEY);
    flushSave();
    loadBgPhotoMeta(null);
    syncPhotoControls();
    renderPreview(Date.now());
  });

  els.uploadPhotoBtn.addEventListener('click', () => {
    // On macOS Chrome, native file dialogs dismiss the toolbar popup; open a tiny
    // dedicated extension popup window so picking a photo never closes prematurely.
    if (api && api.windows && typeof api.windows.create === 'function' && api.runtime && typeof api.runtime.getURL === 'function') {
      try {
        api.windows.create({
          url: api.runtime.getURL('photo_picker.html'),
          type: 'popup',
          width: 440,
          height: 430,
          focused: true
        });
        return;
      } catch (_) {}
    }
    els.bgPhotoFileInput.click();
  });

  els.bgPhotoFileInput.addEventListener('change', () => {
    const file = els.bgPhotoFileInput.files && els.bgPhotoFileInput.files[0];
    els.bgPhotoFileInput.value = '';
    if (file) applyCustomPhotoFile(file);
  });

  // Allow fast Drag & Drop or Paste (Cmd+V) of an image onto the preview stage
  els.previewStage.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      e.preventDefault();
      els.previewStage.classList.add('dragover-file');
    }
  });
  els.previewStage.addEventListener('dragleave', () => {
    els.previewStage.classList.remove('dragover-file');
  });
  els.previewStage.addEventListener('drop', (e) => {
    els.previewStage.classList.remove('dragover-file');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && file.type && file.type.startsWith('image/')) {
      e.preventDefault();
      applyCustomPhotoFile(file);
    }
  });
  document.addEventListener('paste', (e) => {
    if (activeTab !== 'overlay') return;
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          applyCustomPhotoFile(file);
          return;
        }
      }
    }
  });

  // Overlay Tab: One-click themes
  for (const chip of els.themeChips) {
    chip.addEventListener('click', () => {
      if (SST.applyTheme(state.overlay, chip.dataset.theme)) {
        flushSave();
        syncControlsFromState();
        renderPreview(Date.now());
      }
    });
  }

  // Overlay Tab: Custom text
  els.topTextInput.addEventListener('input', () => {
    state.overlay.topText = els.topTextInput.value;
    renderPreview(Date.now());
    scheduleSave();
  });
  els.bottomTextInput.addEventListener('input', () => {
    state.overlay.bottomText = els.bottomTextInput.value;
    renderPreview(Date.now());
    scheduleSave();
  });
  els.clearTextBtn.addEventListener('click', () => {
    state.overlay.topText = '';
    state.overlay.bottomText = '';
    els.topTextInput.value = '';
    els.bottomTextInput.value = '';
    flushSave();
    renderPreview(Date.now());
  });
  document.querySelectorAll('.text-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const txt = chip.dataset.text || '';
      if (chip.dataset.pos === 'bottom') {
        state.overlay.bottomText = txt;
        els.bottomTextInput.value = txt;
      } else {
        state.overlay.topText = txt;
        els.topTextInput.value = txt;
      }
      flushSave();
      renderPreview(Date.now());
    });
  });

  // Overlay Tab: Detailed Appearance
  function markCustomTheme() {
    state.overlay.theme = SST.detectTheme(state.overlay);
    updateThemeHighlights();
  }

  els.fontSelect.addEventListener('change', () => {
    state.overlay.fontFamily = els.fontSelect.value;
    markCustomTheme();
    flushSave();
    renderPreview(Date.now());
  });
  els.styleSelect.addEventListener('change', () => {
    state.overlay.style = els.styleSelect.value;
    markCustomTheme();
    flushSave();
    renderPreview(Date.now());
  });
  els.sizeRange.addEventListener('input', () => {
    state.overlay.fontSize = Number(els.sizeRange.value);
    els.sizeVal.textContent = `${state.overlay.fontSize}%`;
    renderPreview(Date.now());
    scheduleSave();
  });
  els.opacityRange.addEventListener('input', () => {
    const pct = Number(els.opacityRange.value);
    state.overlay.opacity = Number((pct / 100).toFixed(2));
    els.opacityVal.textContent = `${pct}%`;
    renderPreview(Date.now());
    scheduleSave();
  });
  for (const sw of els.swatches) {
    sw.addEventListener('click', () => {
      state.overlay.color = sw.dataset.color;
      markCustomTheme();
      flushSave();
      syncControlsFromState();
      renderPreview(Date.now());
    });
  }
  els.colorPicker.addEventListener('input', () => {
    state.overlay.color = els.colorPicker.value;
    markCustomTheme();
    syncControlsFromState();
    renderPreview(Date.now());
    scheduleSave();
  });
  els.showSeconds.addEventListener('change', () => {
    state.overlay.showSeconds = els.showSeconds.checked;
    flushSave();
    syncControlsFromState();
    renderTick();
  });
  els.mirrorCamera.addEventListener('change', () => {
    state.overlay.mirrorCamera = els.mirrorCamera.checked;
    flushSave();
  });
  els.mirrorText.addEventListener('change', () => {
    const next = els.mirrorText.checked;
    if (next !== Boolean(state.overlay.mirrorText)) {
      const prevVisX = SST.toVisualX(state.overlay.x, state.overlay.mirrorText);
      state.overlay.mirrorText = next;
      state.overlay.x = SST.toRawX(prevVisX, next);
    }
    flushSave();
    updateCornerHighlights();
    renderPreview(Date.now());
  });

  // Stats Tab: Clear History (2-step safe confirm)
  els.clearHistoryBtn.addEventListener('click', () => {
    if (!clearConfirmArmed) {
      clearConfirmArmed = true;
      els.clearHistoryBtn.textContent = 'Confirm clear?';
      if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
      clearConfirmTimer = setTimeout(() => {
        clearConfirmArmed = false;
        els.clearHistoryBtn.textContent = 'Clear history';
      }, 3000);
      return;
    }
    clearConfirmArmed = false;
    if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
    els.clearHistoryBtn.textContent = 'Clear history';
    historyMap = {};
    storageSet({ [SST.HISTORY_KEY]: {} });
    renderStats(Date.now());
  });

  // Keyboard shortcuts while popup is focused
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.editForm.classList.contains('hidden')) {
      closeEditForm();
      return;
    }
    if (e.code === 'Space') {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A') {
        return;
      }
      e.preventDefault();
      toggleStartPause();
    }
  });

  // Reload banner & camera status polling (3s interval)
  els.reloadExtBtn.addEventListener('click', () => {
    try {
      if (api && api.runtime && typeof api.runtime.reload === 'function') {
        api.runtime.reload();
      }
    } catch (_) {}
  });

  function checkManifestMismatch(status) {
    try {
      if (!api || !api.runtime || !api.runtime.getManifest) return;
      const loadedVer = api.runtime.getManifest().version;
      const oldManifest = loadedVer !== SST.MANIFEST_VERSION;
      const oldTabHook = Boolean(status && status.hookVersion && status.hookVersion !== SST.HOOK_VERSION);
      els.updateBanner.classList.toggle('hidden', !(oldManifest || oldTabHook));
    } catch (_) {}
  }

  let reconnectAttemptedForTab = null;

  function isSupportedUrl(url) {
    if (!url || typeof url !== 'string') return false;
    return /^https:\/\/([^/]*\.)?(studystream\.(live|com|app)|daily\.co|zoom\.us|livekit\.cloud|100ms\.live|whereby\.com)\//i.test(url)
      || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url);
  }

  async function tryReconnectBridge(tabId) {
    if (!api || !api.scripting || typeof api.scripting.executeScript !== 'function') return false;
    try {
      await api.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ['content_bridge.js'],
        world: 'ISOLATED'
      });
      await new Promise((r) => setTimeout(r, 140));
      return true;
    } catch (_) {
      return false;
    }
  }

  function renderCameraStatusText(status, tabUrl) {
    const isPhotoMode = state.overlay && state.overlay.sourceMode === 'photo';
    if (status && status.active) {
      if (status.hookVersion !== SST.HOOK_VERSION) {
        els.cameraDot.classList.remove('live');
        els.cameraStatus.textContent = 'Old tab script — refresh tab (Cmd+R)';
      } else {
        els.cameraDot.classList.add('live');
        const dims = status.width && status.height ? ` · ${status.width}×${status.height}` : '';
        const livePhoto = status.sourceMode === 'photo' || isPhotoMode;
        els.cameraStatus.textContent = livePhoto ? `Photo feed live${dims}` : `Camera live${dims}`;
      }
    } else if (status && status.hookVersion) {
      els.cameraDot.classList.remove('live');
      if (status.hookVersion !== SST.HOOK_VERSION) {
        els.cameraStatus.textContent = 'Old tab script — refresh tab (Cmd+R)';
      } else {
        els.cameraStatus.textContent = isPhotoMode
          ? 'Photo ready · turn on cam in room (no video)'
          : 'Ready · turn on camera in room';
      }
    } else if (status || isSupportedUrl(tabUrl)) {
      els.cameraDot.classList.remove('live');
      els.cameraStatus.textContent = 'Refresh StudyStream tab (Cmd+R) to connect';
    } else {
      els.cameraDot.classList.remove('live');
      els.cameraStatus.textContent = isPhotoMode
        ? 'Open StudyStream · Photo mode (no video)'
        : 'Open StudyStream to hook camera';
    }
  }

  async function refreshCameraStatus() {
    const tabs = await queryActiveTab();
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) {
      checkManifestMismatch(null);
      return;
    }
    let status = await sendTabMessage(tab.id, { type: 'GET_CAMERA_STATUS' });

    // If bridge was orphaned after an extension reload, silently re-attach it once
    if (!status && isSupportedUrl(tab.url) && reconnectAttemptedForTab !== tab.id) {
      reconnectAttemptedForTab = tab.id;
      const reconnected = await tryReconnectBridge(tab.id);
      if (reconnected) {
        status = await sendTabMessage(tab.id, { type: 'GET_CAMERA_STATUS' });
      }
    }

    lastTabStatus = status;
    lastTabUrl = tab.url || '';
    checkManifestMismatch(status);
    renderCameraStatusText(status, lastTabUrl);
  }

  // Sync if background shortcuts, photo picker, or alarms mutate state while popup is open
  if (api && api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes[SST.BG_PHOTO_KEY]) {
        loadBgPhotoMeta(changes[SST.BG_PHOTO_KEY].newValue || null);
      }
      if (changes[SST.HISTORY_KEY] && changes[SST.HISTORY_KEY].newValue) {
        historyMap = changes[SST.HISTORY_KEY].newValue;
        renderStats(Date.now());
      }
      if (changes[SST.UNDO_KEY] && changes[SST.UNDO_KEY].newValue) {
        const snap = changes[SST.UNDO_KEY].newValue;
        if (Date.now() - snap.savedAt < SST.UNDO_TTL_MS && Date.now() >= suppressEchoUntil) {
          showUndoToast(snap, 8000);
        }
      }
      if (changes[SST.STORAGE_KEY] && changes[SST.STORAGE_KEY].newValue) {
        if (Date.now() < suppressEchoUntil) return;
        state = SST.mergeState(changes[SST.STORAGE_KEY].newValue);
        syncControlsFromState();
        renderTick();
        scheduleTick();
      }
    });
  }

  // Flush debounced writes and free resources when popup closes
  let statusTimer = null;
  window.addEventListener('pagehide', () => {
    if (dirtySave) flushSave();
    if (tickTimer) clearTimeout(tickTimer);
    if (statusTimer) clearInterval(statusTimer);
    if (undoHideTimer) clearTimeout(undoHideTimer);
    if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
    if (saveTimer) clearTimeout(saveTimer);
    previewRenderer.dispose();
    previewBgRenderer.dispose();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dirtySave) flushSave();
  });

  function refreshMenuBarStatus() {
    if (!els.menuBarPill || !api || !api.runtime || typeof api.runtime.sendMessage !== 'function') return;
    try {
      api.runtime.sendMessage({ type: 'GET_MENUBAR_STATUS' }, (res) => {
        void api.runtime.lastError;
        const connected = Boolean(res && res.connected);
        els.menuBarPill.classList.toggle('online', connected);
        els.menuBarLabel.textContent = connected ? 'Bar Live' : 'Bar Off';
        els.menuBarPill.title = connected
          ? 'macOS top Menu Bar timer is running and synced'
          : 'macOS Menu Bar app is not running — open StudyStream MenuBar.app';
      });
    } catch (_) {}
  }

  // Boot
  storageGet([SST.STORAGE_KEY, SST.HISTORY_KEY, SST.UNDO_KEY, SST.BG_PHOTO_KEY]).then((res) => {
    if (res && res[SST.STORAGE_KEY]) {
      state = SST.mergeState(res[SST.STORAGE_KEY]);
    }
    if (res && res[SST.HISTORY_KEY] && typeof res[SST.HISTORY_KEY] === 'object') {
      historyMap = res[SST.HISTORY_KEY];
    }
    if (res && res[SST.BG_PHOTO_KEY]) {
      loadBgPhotoMeta(res[SST.BG_PHOTO_KEY]);
    }

    const now = Date.now();
    const rec = SST.reconcile(state, now);
    if (rec.archivedDay) archiveIfNeeded(rec);
    if (rec.dirty) flushSave();

    // Restore last opened tab
    let savedTab = 'timer';
    try { savedTab = localStorage.getItem(TAB_STORAGE_KEY) || 'timer'; } catch (_) {}

    syncControlsFromState();
    setActiveTab(savedTab);
    renderTick();
    scheduleTick();

    // Surface recent shortcut reset undo if still fresh
    const undoSnap = res && res[SST.UNDO_KEY];
    if (undoSnap && typeof undoSnap.savedAt === 'number' && now - undoSnap.savedAt < SST.UNDO_TTL_MS) {
      showUndoToast(undoSnap, 8000);
    }

    refreshCameraStatus();
    refreshMenuBarStatus();
    sendRuntimeMessage({ type: 'SYNC_MENUBAR' });
    statusTimer = setInterval(refreshCameraStatus, 3000);
  });
})();
