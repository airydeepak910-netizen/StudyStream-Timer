(() => {
  'use strict';

  const STORAGE_KEY = 'sst_state_v1';
  const HISTORY_KEY = 'sst_history_v1';
  const UNDO_KEY = 'sst_undo_v1';
  const BG_PHOTO_KEY = 'sst_bg_photo_v1';
  const HOOK_VERSION = '1.5.0';
  const MANIFEST_VERSION = '1.5.0';
  const MAX_HISTORY_DAYS = 30;
  const UNDO_TTL_MS = 60 * 1000;

  const VALID_MODES = ['stopwatch', 'pomodoro', 'countdown'];
  const VALID_COUNTDOWN_KINDS = ['duration', 'date'];
  const VALID_SOURCE_MODES = ['camera', 'photo'];
  const VALID_BG_PRESETS = ['midnight', 'warm', 'forest', 'sunset', 'custom'];

  const COUNTDOWN_PRESETS = [
    { minutes: 15, label: '15m' },
    { minutes: 30, label: '30m' },
    { minutes: 45, label: '45m' },
    { minutes: 60, label: '1h' },
    { minutes: 120, label: '2h' },
    { minutes: 180, label: '3h' }
  ];

  const POMODORO_PRESETS = [
    { focus: 25, break: 5, longBreak: 15, label: '25 / 5 / 15' },
    { focus: 30, break: 5, longBreak: 15, label: '30 / 5 / 15' },
    { focus: 45, break: 15, longBreak: 30, label: '45 / 15 / 30' },
    { focus: 50, break: 10, longBreak: 30, label: '50 / 10 / 30' },
    { focus: 60, break: 10, longBreak: 30, label: '60 / 10 / 30' },
    { focus: 90, break: 15, longBreak: 30, label: '90 / 15 / 30' }
  ];

  const CYCLE_PRESETS = [4, 6, 8, 10, 12];

  const VALID_FONTS = [
    'din-condensed',
    'din-alternate',
    'inter',
    'futura',
    'avenir',
    'mono',
    'serif',
    'impact'
  ];

  const VALID_STYLES = ['shadow', 'outline', 'pill', 'clean'];

  const THEMES = {
    classic: {
      label: 'Classic',
      fontFamily: 'din-condensed',
      style: 'shadow',
      color: '#FFFFFF',
      fontSize: 12,
      opacity: 0.96
    },
    minimal: {
      label: 'Minimal',
      fontFamily: 'inter',
      style: 'clean',
      color: '#F8FAFC',
      fontSize: 10,
      opacity: 0.92
    },
    neon: {
      label: 'Neon',
      fontFamily: 'mono',
      style: 'pill',
      color: '#7DD3FC',
      fontSize: 11,
      opacity: 0.95
    },
    academia: {
      label: 'Academia',
      fontFamily: 'serif',
      style: 'shadow',
      color: '#FDE68A',
      fontSize: 11.5,
      opacity: 0.94
    },
    bold: {
      label: 'Bold',
      fontFamily: 'impact',
      style: 'outline',
      color: '#FFFFFF',
      fontSize: 13,
      opacity: 1
    },
    soft: {
      label: 'Soft',
      fontFamily: 'avenir',
      style: 'pill',
      color: '#FDA4AF',
      fontSize: 11,
      opacity: 0.92
    }
  };

  function getDateKey(dateInput) {
    const d = dateInput instanceof Date
      ? dateInput
      : (typeof dateInput === 'number' ? new Date(dateInput) : new Date());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayKey(now) {
    return getDateKey(typeof now === 'number' ? now : Date.now());
  }

  function getNextMidnightMs(now) {
    const d = new Date(typeof now === 'number' ? now : Date.now());
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 5, 0);
    return next.getTime();
  }

  function clamp(n, min, max, fallback) {
    const v = Number(n);
    if (!Number.isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, v));
  }

  function createDefaultState(now) {
    const todayKey = getTodayKey(now);
    return {
      mode: 'stopwatch',
      stopwatch: {
        running: false,
        elapsedMs: 0,
        startedAt: null,
        dateKey: todayKey,
        autoResetDaily: true
      },
      pomodoro: {
        running: false,
        phase: 'focus', // 'focus' | 'break' | 'longbreak'
        focusMinutes: 50,
        breakMinutes: 10,
        longBreakMinutes: 15,
        longBreakEvery: 4, // 0 disables long break
        cycleCount: 0,
        remainingMs: 50 * 60 * 1000,
        endAt: null,
        lastFocusSyncAt: null,
        autoCycle: true,
        showPhaseLabel: true,
        showTodayTotal: false,
        completedSessions: 0,
        cycleCompleted: false
      },
      countdown: {
        kind: 'duration', // 'duration' | 'date'
        running: false,
        durationMs: 30 * 60 * 1000,
        remainingMs: 30 * 60 * 1000,
        endAt: null,
        lastFocusSyncAt: null,
        completed: false,
        targetAt: null,
        title: '',
        showLabel: true,
        showTodayTotal: false,
        countToGoal: true
      },
      session: {
        enabled: true,
        current: 1,
        target: 8
      },
      goal: {
        enabled: true,
        minutes: 480, // 8 hours
        showOnOverlay: false
      },
      today: {
        dateKey: todayKey,
        focusMs: 0
      },
      notify: {
        enabled: true,
        sound: true
      },
      overlay: {
        enabled: true,
        theme: 'classic',
        x: 0.17,
        y: 0.24,
        fontFamily: 'din-condensed',
        fontSize: 12,
        color: '#FFFFFF',
        opacity: 0.96,
        style: 'shadow',
        showSeconds: true,
        mirrorText: false,
        mirrorCamera: false,
        topText: '',
        bottomText: '',
        sourceMode: 'camera', // 'camera' | 'photo'
        bgPreset: 'midnight', // 'midnight' | 'warm' | 'forest' | 'sunset' | 'custom'
        bgDim: false,
        hasCustomPhoto: false
      }
    };
  }

  function normalizePhase(phase) {
    if (phase === 'break' || phase === 'longbreak') return phase;
    return 'focus';
  }

  function mergeState(incoming, now) {
    const def = createDefaultState(now);
    if (!incoming || typeof incoming !== 'object') return def;

    const sw = Object.assign({}, def.stopwatch, incoming.stopwatch || {});
    sw.running = Boolean(sw.running);
    sw.elapsedMs = Math.max(0, Number(sw.elapsedMs) || 0);
    sw.startedAt = sw.running && Number.isFinite(Number(sw.startedAt)) ? Number(sw.startedAt) : null;
    sw.dateKey = typeof sw.dateKey === 'string' && sw.dateKey ? sw.dateKey : def.stopwatch.dateKey;
    sw.autoResetDaily = sw.autoResetDaily !== false;

    const p = Object.assign({}, def.pomodoro, incoming.pomodoro || {});
    p.running = Boolean(p.running);
    p.phase = normalizePhase(p.phase);
    p.focusMinutes = Math.round(clamp(p.focusMinutes, 1, 360, 50));
    p.breakMinutes = Math.round(clamp(p.breakMinutes, 1, 120, 10));
    p.longBreakMinutes = Math.round(clamp(p.longBreakMinutes, 1, 180, 15));
    p.longBreakEvery = Math.round(clamp(p.longBreakEvery, 0, 12, 4));
    p.cycleCount = Math.max(0, Math.round(Number(p.cycleCount) || 0));
    p.remainingMs = Math.max(0, Number(p.remainingMs) || 0);
    p.endAt = p.running && Number.isFinite(Number(p.endAt)) ? Number(p.endAt) : null;
    p.lastFocusSyncAt = p.running && p.phase === 'focus' && Number.isFinite(Number(p.lastFocusSyncAt))
      ? Number(p.lastFocusSyncAt)
      : null;
    p.autoCycle = p.autoCycle !== false;
    p.showPhaseLabel = p.showPhaseLabel !== false;
    p.showTodayTotal = Boolean(p.showTodayTotal);
    p.completedSessions = Math.max(0, Math.round(Number(p.completedSessions) || 0));
    p.cycleCompleted = Boolean(p.cycleCompleted);

    const cd = Object.assign({}, def.countdown, incoming.countdown || {});
    cd.kind = VALID_COUNTDOWN_KINDS.includes(cd.kind) ? cd.kind : 'duration';
    cd.running = cd.kind === 'duration' ? Boolean(cd.running) : false;
    cd.durationMs = Math.round(clamp(cd.durationMs, 1000, 99 * 3600 * 1000, 30 * 60 * 1000));
    const rawCdRem = Number(cd.remainingMs);
    cd.remainingMs = Number.isFinite(rawCdRem) ? Math.max(0, Math.round(rawCdRem)) : cd.durationMs;
    cd.endAt = cd.running && Number.isFinite(Number(cd.endAt)) ? Number(cd.endAt) : null;
    if (cd.running && !cd.endAt) {
      cd.running = false;
    }
    cd.countToGoal = cd.countToGoal !== false;
    cd.lastFocusSyncAt = cd.running && cd.countToGoal && Number.isFinite(Number(cd.lastFocusSyncAt))
      ? Number(cd.lastFocusSyncAt)
      : null;
    cd.completed = Boolean(cd.completed);
    const rawTarget = Number(cd.targetAt);
    cd.targetAt = Number.isFinite(rawTarget) && rawTarget > 0 ? Math.round(rawTarget) : null;
    cd.title = typeof cd.title === 'string' ? cd.title.slice(0, 32) : '';
    cd.showLabel = cd.showLabel !== false;
    cd.showTodayTotal = Boolean(cd.showTodayTotal);

    const sess = Object.assign({}, def.session, incoming.session || {});
    sess.enabled = sess.enabled !== false;
    sess.current = Math.round(clamp(sess.current, 0, 99, 1));
    sess.target = Math.round(clamp(sess.target, 1, 99, 8));

    const goal = Object.assign({}, def.goal, incoming.goal || {});
    goal.enabled = goal.enabled !== false;
    goal.minutes = Math.round(clamp(goal.minutes, 15, 1440, 480));
    goal.showOnOverlay = Boolean(goal.showOnOverlay);

    const today = Object.assign({}, def.today, incoming.today || {});
    today.dateKey = typeof today.dateKey === 'string' && today.dateKey ? today.dateKey : def.today.dateKey;
    today.focusMs = Math.max(0, Number(today.focusMs) || 0);

    const notify = Object.assign({}, def.notify, incoming.notify || {});
    notify.enabled = notify.enabled !== false;
    notify.sound = notify.sound !== false;

    const ov = Object.assign({}, def.overlay, incoming.overlay || {});
    ov.enabled = ov.enabled !== false;
    ov.x = Number(clamp(ov.x, 0.04, 0.96, 0.17).toFixed(3));
    ov.y = Number(clamp(ov.y, 0.06, 0.94, 0.24).toFixed(3));
    ov.fontFamily = VALID_FONTS.includes(ov.fontFamily) ? ov.fontFamily : 'din-condensed';
    ov.fontSize = clamp(ov.fontSize, 4, 18, 12);
    ov.color = typeof ov.color === 'string' && ov.color ? ov.color : '#FFFFFF';
    ov.opacity = Number(clamp(ov.opacity, 0.2, 1, 0.96).toFixed(2));
    ov.style = VALID_STYLES.includes(ov.style) ? ov.style : 'shadow';
    ov.showSeconds = ov.showSeconds !== false;
    ov.mirrorText = Boolean(ov.mirrorText);
    ov.mirrorCamera = Boolean(ov.mirrorCamera);
    ov.topText = typeof ov.topText === 'string' ? ov.topText.slice(0, 40) : '';
    ov.bottomText = typeof ov.bottomText === 'string' ? ov.bottomText.slice(0, 40) : '';
    ov.sourceMode = VALID_SOURCE_MODES.includes(ov.sourceMode) ? ov.sourceMode : 'camera';
    ov.bgPreset = VALID_BG_PRESETS.includes(ov.bgPreset) ? ov.bgPreset : 'midnight';
    ov.bgDim = Boolean(ov.bgDim);
    ov.hasCustomPhoto = Boolean(ov.hasCustomPhoto);
    if (ov.bgPreset === 'custom' && !ov.hasCustomPhoto) {
      ov.bgPreset = 'midnight';
    }
    const rawTheme = incoming.overlay && incoming.overlay.theme;
    if (typeof rawTheme === 'string' && (THEMES[rawTheme] || rawTheme === 'custom')) {
      ov.theme = rawTheme;
    } else {
      ov.theme = detectTheme(ov);
    }

    return {
      mode: VALID_MODES.includes(incoming.mode) ? incoming.mode : 'stopwatch',
      stopwatch: sw,
      pomodoro: p,
      countdown: cd,
      session: sess,
      goal,
      today,
      notify,
      overlay: ov
    };
  }

  function detectTheme(ov) {
    const colorLow = String(ov.color || '').toLowerCase();
    for (const key of Object.keys(THEMES)) {
      const t = THEMES[key];
      if (
        t.fontFamily === ov.fontFamily &&
        t.style === ov.style &&
        t.color.toLowerCase() === colorLow
      ) {
        return key;
      }
    }
    return 'custom';
  }

  function applyTheme(overlay, themeKey) {
    const t = THEMES[themeKey];
    if (!t) return false;
    overlay.theme = themeKey;
    overlay.fontFamily = t.fontFamily;
    overlay.style = t.style;
    overlay.color = t.color;
    overlay.fontSize = t.fontSize;
    overlay.opacity = t.opacity;
    return true;
  }

  function applyPomodoroPreset(pomodoro, focusMin, breakMin, longBreakMin) {
    if (!pomodoro) return false;
    pomodoro.focusMinutes = Math.round(clamp(focusMin, 1, 360, 50));
    pomodoro.breakMinutes = Math.round(clamp(breakMin, 1, 120, 10));
    if (longBreakMin !== undefined && longBreakMin !== null && longBreakMin !== '') {
      pomodoro.longBreakMinutes = Math.round(clamp(longBreakMin, 1, 180, 15));
      if (!pomodoro.longBreakEvery) {
        pomodoro.longBreakEvery = 4;
      }
    }
    pomodoro.cycleCompleted = false;
    if (!pomodoro.running) {
      pomodoro.remainingMs = getPhaseDurationMs(pomodoro, pomodoro.phase);
    }
    return true;
  }

  function getPhaseDurationMs(p, phase) {
    const ph = normalizePhase(phase);
    if (ph === 'longbreak') {
      return Math.max(1, Number(p.longBreakMinutes) || 15) * 60 * 1000;
    }
    if (ph === 'break') {
      return Math.max(1, Number(p.breakMinutes) || 5) * 60 * 1000;
    }
    return Math.max(1, Number(p.focusMinutes) || 25) * 60 * 1000;
  }

  function getNextPhaseInfo(p, currentPhase, cycleCount) {
    const ph = normalizePhase(currentPhase);
    const every = Math.max(0, Math.round(Number(p.longBreakEvery) || 0));
    if (ph === 'focus') {
      const nextCycle = cycleCount + 1;
      if (every > 0 && nextCycle >= every) {
        return { phase: 'longbreak', cycleCount: 0, completedFocusDelta: 1, startedFocusDelta: 0 };
      }
      return { phase: 'break', cycleCount: nextCycle, completedFocusDelta: 1, startedFocusDelta: 0 };
    }
    return { phase: 'focus', cycleCount, completedFocusDelta: 0, startedFocusDelta: 1 };
  }

  /**
   * Pure Pomodoro evaluation at timestamp `now`.
   * Never mutates `p`. Returns projected values + deltas since persisted state.
   * When `sessionOpt` is supplied and `sessionOpt.enabled` is true, completing the
   * final break of `sessionOpt.target` cleanly finishes the cycle and pauses.
   */
  function advancePomodoro(p, now, sessionOpt) {
    const curPhase = normalizePhase(p.phase);
    const baseCycle = Math.max(0, Math.round(Number(p.cycleCount) || 0));
    const trackTarget = Boolean(sessionOpt && sessionOpt.enabled);
    const sessTarget = trackTarget ? Math.max(1, Math.round(Number(sessionOpt.target) || 8)) : 0;
    let simSession = trackTarget ? Math.max(1, Math.round(Number(sessionOpt.current) || 1)) : 1;

    if (!p.running || !p.endAt) {
      return {
        running: false,
        phase: curPhase,
        cycleCount: baseCycle,
        remainingMs: Math.max(0, Number(p.remainingMs) || 0),
        endAt: null,
        lastFocusSyncAt: null,
        completedFocus: 0,
        startedFocus: 0,
        cycleCompleted: Boolean(p.cycleCompleted),
        focusMsDone: 0,
        liveFocusMs: 0,
        transitioned: false,
        finishedPhase: null
      };
    }

    const remaining = p.endAt - now;
    if (remaining > 0) {
      const liveFocusMs = (curPhase === 'focus' && Number.isFinite(Number(p.lastFocusSyncAt)))
        ? Math.max(0, now - p.lastFocusSyncAt)
        : 0;
      return {
        running: true,
        phase: curPhase,
        cycleCount: baseCycle,
        remainingMs: remaining,
        endAt: p.endAt,
        lastFocusSyncAt: curPhase === 'focus' ? p.lastFocusSyncAt : null,
        completedFocus: 0,
        startedFocus: 0,
        cycleCompleted: false,
        focusMsDone: 0,
        liveFocusMs,
        transitioned: false,
        finishedPhase: null
      };
    }

    // Current phase reached 0
    let focusMsDone = 0;
    if (curPhase === 'focus') {
      const anchor = Number.isFinite(Number(p.lastFocusSyncAt))
        ? p.lastFocusSyncAt
        : (p.endAt - getPhaseDurationMs(p, 'focus'));
      focusMsDone += Math.max(0, p.endAt - anchor);
    }

    const firstNext = getNextPhaseInfo(p, curPhase, baseCycle);
    const firstNextDur = getPhaseDurationMs(p, firstNext.phase);

    // Finishing the break of the target final cycle completes the full cycle set
    if (firstNext.startedFocusDelta > 0 && trackTarget && simSession === sessTarget) {
      return {
        running: false,
        phase: 'focus',
        cycleCount: 0,
        remainingMs: firstNextDur,
        endAt: null,
        lastFocusSyncAt: null,
        completedFocus: firstNext.completedFocusDelta,
        startedFocus: 0,
        cycleCompleted: true,
        focusMsDone,
        liveFocusMs: 0,
        transitioned: true,
        finishedPhase: curPhase
      };
    }

    if (!p.autoCycle) {
      return {
        running: false,
        phase: firstNext.phase,
        cycleCount: firstNext.cycleCount,
        remainingMs: firstNextDur,
        endAt: null,
        lastFocusSyncAt: null,
        completedFocus: firstNext.completedFocusDelta,
        startedFocus: firstNext.startedFocusDelta,
        cycleCompleted: false,
        focusMsDone,
        liveFocusMs: 0,
        transitioned: true,
        finishedPhase: curPhase
      };
    }

    // Auto-cycle: step deterministically across overshoot (bounded to 64 transitions)
    let overshoot = -remaining;
    let phase = firstNext.phase;
    let cycleCount = firstNext.cycleCount;
    let completedFocus = firstNext.completedFocusDelta;
    let startedFocus = firstNext.startedFocusDelta;
    if (firstNext.startedFocusDelta > 0) {
      simSession = Math.min(99, simSession + firstNext.startedFocusDelta);
    }
    let finishedPhase = curPhase;

    for (let step = 0; step < 64; step++) {
      const dur = getPhaseDurationMs(p, phase);
      if (overshoot < dur) {
        if (phase === 'focus') {
          focusMsDone += overshoot;
        }
        const rem = dur - overshoot;
        return {
          running: true,
          phase,
          cycleCount,
          remainingMs: rem,
          endAt: now + rem,
          lastFocusSyncAt: phase === 'focus' ? now : null,
          completedFocus,
          startedFocus,
          cycleCompleted: false,
          focusMsDone,
          liveFocusMs: 0,
          transitioned: true,
          finishedPhase
        };
      }
      if (phase === 'focus') {
        focusMsDone += dur;
      }
      overshoot -= dur;
      finishedPhase = phase;
      const next = getNextPhaseInfo(p, phase, cycleCount);
      if (next.startedFocusDelta > 0 && trackTarget && simSession === sessTarget) {
        return {
          running: false,
          phase: 'focus',
          cycleCount: 0,
          remainingMs: getPhaseDurationMs(p, 'focus'),
          endAt: null,
          lastFocusSyncAt: null,
          completedFocus: completedFocus + next.completedFocusDelta,
          startedFocus,
          cycleCompleted: true,
          focusMsDone,
          liveFocusMs: 0,
          transitioned: true,
          finishedPhase
        };
      }
      phase = next.phase;
      cycleCount = next.cycleCount;
      completedFocus += next.completedFocusDelta;
      if (next.startedFocusDelta > 0) {
        startedFocus += next.startedFocusDelta;
        simSession = Math.min(99, simSession + next.startedFocusDelta);
      }
    }

    // Fallback after extremely long sleep (> 64 phases): settle cleanly into current phase
    const fallbackDur = getPhaseDurationMs(p, phase);
    return {
      running: true,
      phase,
      cycleCount,
      remainingMs: fallbackDur,
      endAt: now + fallbackDur,
      lastFocusSyncAt: phase === 'focus' ? now : null,
      completedFocus,
      startedFocus,
      cycleCompleted: false,
      focusMsDone,
      liveFocusMs: 0,
      transitioned: true,
      finishedPhase
    };
  }

  function advanceCountdown(cd, now) {
    if (!cd || typeof cd !== 'object') {
      return {
        running: false,
        remainingMs: 0,
        endAt: null,
        lastFocusSyncAt: null,
        completed: false,
        focusMsDone: 0,
        liveFocusMs: 0,
        transitioned: false
      };
    }

    if (cd.kind === 'date') {
      const targetAt = Number(cd.targetAt);
      if (!Number.isFinite(targetAt) || targetAt <= 0) {
        return {
          running: false,
          remainingMs: 0,
          endAt: null,
          lastFocusSyncAt: null,
          completed: false,
          focusMsDone: 0,
          liveFocusMs: 0,
          transitioned: false
        };
      }
      const rem = targetAt - now;
      if (rem > 0) {
        return {
          running: true,
          remainingMs: rem,
          endAt: targetAt,
          lastFocusSyncAt: null,
          completed: false,
          focusMsDone: 0,
          liveFocusMs: 0,
          transitioned: false
        };
      }
      return {
        running: false,
        remainingMs: 0,
        endAt: null,
        lastFocusSyncAt: null,
        completed: true,
        focusMsDone: 0,
        liveFocusMs: 0,
        transitioned: !cd.completed
      };
    }

    if (!cd.running || !cd.endAt) {
      return {
        running: false,
        remainingMs: Math.max(0, Number(cd.remainingMs) || 0),
        endAt: null,
        lastFocusSyncAt: null,
        completed: Boolean(cd.completed),
        focusMsDone: 0,
        liveFocusMs: 0,
        transitioned: false
      };
    }

    const remaining = cd.endAt - now;
    if (remaining > 0) {
      const liveFocusMs = (cd.countToGoal !== false && Number.isFinite(Number(cd.lastFocusSyncAt)))
        ? Math.max(0, now - cd.lastFocusSyncAt)
        : 0;
      return {
        running: true,
        remainingMs: remaining,
        endAt: cd.endAt,
        lastFocusSyncAt: cd.countToGoal !== false ? cd.lastFocusSyncAt : null,
        completed: false,
        focusMsDone: 0,
        liveFocusMs,
        transitioned: false
      };
    }

    let focusMsDone = 0;
    if (cd.countToGoal !== false) {
      const dur = Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000);
      const anchor = Number.isFinite(Number(cd.lastFocusSyncAt))
        ? cd.lastFocusSyncAt
        : (cd.endAt - dur);
      focusMsDone = Math.max(0, cd.endAt - anchor);
    }

    return {
      running: false,
      remainingMs: 0,
      endAt: null,
      lastFocusSyncAt: null,
      completed: true,
      focusMsDone,
      liveFocusMs: 0,
      transitioned: true
    };
  }

  function setCountdownDuration(countdown, ms) {
    if (!countdown) return false;
    const clamped = Math.round(clamp(ms, 1000, 99 * 3600 * 1000, 30 * 60 * 1000));
    countdown.durationMs = clamped;
    countdown.completed = false;
    if (!countdown.running) {
      countdown.remainingMs = clamped;
    }
    return true;
  }

  function getDefaultCountdownTarget(now) {
    const d = new Date(typeof now === 'number' ? now : Date.now());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7, 9, 0, 0, 0);
    return target.getTime();
  }

  function toVisualX(rawX, mirrorText) {
    const x = clamp(rawX, 0.04, 0.96, 0.17);
    return Number((mirrorText ? (1 - x) : x).toFixed(3));
  }

  function toRawX(visualX, mirrorText) {
    const x = clamp(visualX, 0.04, 0.96, 0.17);
    return Number((mirrorText ? (1 - x) : x).toFixed(3));
  }

  function computeStopwatchMs(state, now) {
    const sw = state.stopwatch;
    const today = getTodayKey(now);
    if (sw.autoResetDaily && sw.dateKey && sw.dateKey !== today && !sw.running) {
      return 0;
    }
    const base = Math.max(0, Number(sw.elapsedMs) || 0);
    if (sw.running && sw.startedAt) {
      return base + Math.max(0, now - sw.startedAt);
    }
    return base;
  }

  function computeTodayFocusMs(state, now) {
    const todayKey = getTodayKey(now);
    const storedFocus = (state.today && state.today.dateKey === todayKey)
      ? Math.max(0, Number(state.today.focusMs) || 0)
      : 0;
    const advPomo = advancePomodoro(state.pomodoro, now, state.session);
    const advCd = advanceCountdown(state.countdown, now);
    return storedFocus + advPomo.focusMsDone + advPomo.liveFocusMs + advCd.focusMsDone + advCd.liveFocusMs;
  }

  function todayTotalMs(state, now) {
    return computeStopwatchMs(state, now) + computeTodayFocusMs(state, now);
  }

  function goalProgress(state, now) {
    const g = state.goal || { enabled: true, minutes: 480, showOnOverlay: false };
    const targetMs = Math.max(1, Number(g.minutes) || 480) * 60 * 1000;
    const currentMs = todayTotalMs(state, now);
    const ratio = Math.min(1, currentMs / targetMs);
    const pct = Math.min(999, Math.round((currentMs / targetMs) * 100));
    return {
      enabled: Boolean(g.enabled),
      showOnOverlay: Boolean(g.showOnOverlay),
      currentMs,
      targetMs,
      ratio,
      pct,
      reached: currentMs >= targetMs
    };
  }

  /**
   * Reconciles `state` in place for `now`:
   *  - Handles midnight rollover and returns `archivedDay` if a previous day had tracked time.
   *  - Handles Pomodoro phase completions, focus time accounting, and session increments.
   *  - Handles Countdown completion and focus time accounting.
   * Returns `{ dirty, archivedDay, pomodoroEvent, countdownEvent }`.
   */
  function reconcile(state, now) {
    let dirty = false;
    let archivedDay = null;
    let pomodoroEvent = null;
    let countdownEvent = null;

    const todayKey = getTodayKey(now);
    const sw = state.stopwatch;
    const td = state.today || (state.today = { dateKey: todayKey, focusMs: 0 });

    // 1. Daily rollover check (archive yesterday's total before zeroing)
    const swStale = Boolean(sw.dateKey && sw.dateKey !== todayKey);
    const tdStale = Boolean(td.dateKey && td.dateKey !== todayKey);

    if (swStale || tdStale) {
      const prevKey = tdStale ? td.dateKey : sw.dateKey;
      let prevTotal = 0;

      if (tdStale) {
        prevTotal += Math.max(0, Number(td.focusMs) || 0);
        td.focusMs = 0;
        td.dateKey = todayKey;
        dirty = true;
      }

      if (swStale && !sw.running) {
        if (sw.dateKey === prevKey) {
          prevTotal += Math.max(0, Number(sw.elapsedMs) || 0);
        }
        if (sw.autoResetDaily) {
          sw.elapsedMs = 0;
          sw.startedAt = null;
        }
        sw.dateKey = todayKey;
        dirty = true;
      }

      if (prevKey && prevTotal > 0) {
        archivedDay = { dateKey: prevKey, totalMs: prevTotal };
      }
    }

    // 2. Pomodoro transitions
    const p = state.pomodoro;
    if (p.running && p.endAt && now >= p.endAt) {
      const adv = advancePomodoro(p, now, state.session);
      if (adv.transitioned) {
        if (adv.focusMsDone > 0) {
          td.dateKey = todayKey;
          td.focusMs = Math.max(0, Number(td.focusMs) || 0) + adv.focusMsDone;
        }
        if (adv.completedFocus > 0) {
          p.completedSessions = Math.max(0, Number(p.completedSessions) || 0) + adv.completedFocus;
        }
        if (adv.startedFocus > 0) {
          const baseSess = Math.max(1, Number(state.session.current) || 1);
          state.session.current = Math.min(99, baseSess + adv.startedFocus);
        }
        p.running = adv.running;
        p.phase = adv.phase;
        p.cycleCount = adv.cycleCount;
        p.remainingMs = adv.remainingMs;
        p.endAt = adv.endAt;
        p.lastFocusSyncAt = adv.lastFocusSyncAt;
        p.cycleCompleted = Boolean(adv.cycleCompleted);
        dirty = true;
        pomodoroEvent = {
          finishedPhase: adv.finishedPhase,
          nextPhase: adv.phase,
          running: adv.running,
          completedFocus: adv.completedFocus,
          startedFocus: adv.startedFocus,
          cycleCompleted: Boolean(adv.cycleCompleted)
        };
      }
    }

    // 3. Countdown completion
    const cd = state.countdown;
    if (cd) {
      const shouldCheck = (cd.kind === 'duration' && cd.running && cd.endAt && now >= cd.endAt)
        || (cd.kind === 'date' && cd.targetAt && !cd.completed && now >= cd.targetAt);
      if (shouldCheck) {
        const advCd = advanceCountdown(cd, now);
        if (advCd.transitioned) {
          if (advCd.focusMsDone > 0) {
            td.dateKey = todayKey;
            td.focusMs = Math.max(0, Number(td.focusMs) || 0) + advCd.focusMsDone;
          }
          cd.running = false;
          if (cd.kind === 'duration') {
            cd.remainingMs = 0;
            cd.endAt = null;
            cd.lastFocusSyncAt = null;
          }
          cd.completed = true;
          dirty = true;
          countdownEvent = {
            kind: cd.kind,
            title: cd.title || '',
            durationMs: cd.durationMs,
            targetAt: cd.targetAt
          };
        }
      }
    }

    return { dirty, archivedDay, pomodoroEvent, countdownEvent };
  }

  /**
   * Commit live Pomodoro/Countdown focus elapsed so far (call before pausing, skipping, or resetting).
   */
  function commitLiveFocus(state, now) {
    const todayKey = getTodayKey(now);
    const p = state.pomodoro;
    if (p && p.running && p.phase === 'focus' && Number.isFinite(Number(p.lastFocusSyncAt))) {
      const cap = p.endAt ? Math.min(now, p.endAt) : now;
      const delta = Math.max(0, cap - p.lastFocusSyncAt);
      if (delta > 0) {
        if (!state.today || state.today.dateKey !== todayKey) {
          state.today = { dateKey: todayKey, focusMs: 0 };
        }
        state.today.focusMs += delta;
      }
      p.lastFocusSyncAt = null;
    }

    const cd = state.countdown;
    if (cd && cd.kind === 'duration' && cd.running && cd.countToGoal !== false && Number.isFinite(Number(cd.lastFocusSyncAt))) {
      const cap = cd.endAt ? Math.min(now, cd.endAt) : now;
      const delta = Math.max(0, cap - cd.lastFocusSyncAt);
      if (delta > 0) {
        if (!state.today || state.today.dateKey !== todayKey) {
          state.today = { dateKey: todayKey, focusMs: 0 };
        }
        state.today.focusMs += delta;
      }
      cd.lastFocusSyncAt = null;
    }
  }

  function toggleStartPauseState(state, now) {
    const rec = reconcile(state, now);
    if (state.mode === 'pomodoro') {
      const p = state.pomodoro;
      if (p.running) {
        commitLiveFocus(state, now);
        p.remainingMs = p.endAt ? Math.max(0, p.endAt - now) : p.remainingMs;
        p.running = false;
        p.endAt = null;
      } else {
        if (p.cycleCompleted) {
          p.cycleCompleted = false;
          p.phase = 'focus';
          p.cycleCount = 0;
          p.remainingMs = getPhaseDurationMs(p, 'focus');
          if (state.session) {
            state.session.current = 1;
          }
        } else if (p.remainingMs <= 0) {
          p.remainingMs = getPhaseDurationMs(p, p.phase);
        }
        p.running = true;
        p.endAt = now + p.remainingMs;
        p.lastFocusSyncAt = p.phase === 'focus' ? now : null;
      }
    } else if (state.mode === 'countdown') {
      const cd = state.countdown;
      if (cd && cd.kind === 'duration') {
        if (cd.running) {
          commitLiveFocus(state, now);
          cd.remainingMs = cd.endAt ? Math.max(0, cd.endAt - now) : cd.remainingMs;
          cd.running = false;
          cd.endAt = null;
        } else {
          if (cd.completed || cd.remainingMs <= 0) {
            cd.completed = false;
            cd.remainingMs = Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000);
          }
          cd.running = true;
          cd.endAt = now + cd.remainingMs;
          cd.lastFocusSyncAt = cd.countToGoal !== false ? now : null;
        }
      }
    } else {
      const sw = state.stopwatch;
      sw.dateKey = getTodayKey(now);
      if (sw.running) {
        sw.elapsedMs = computeStopwatchMs(state, now);
        sw.running = false;
        sw.startedAt = null;
      } else {
        sw.running = true;
        sw.startedAt = now;
      }
    }
    return rec;
  }

  function createUndoSnapshot(state, now) {
    const swElapsed = computeStopwatchMs(state, now);
    const p = state.pomodoro;
    const adv = advancePomodoro(p, now, state.session);
    const cd = state.countdown;
    const advCd = advanceCountdown(cd, now);
    return {
      savedAt: now,
      mode: state.mode,
      stopwatch: {
        running: false,
        elapsedMs: swElapsed,
        dateKey: state.stopwatch.dateKey || getTodayKey(now)
      },
      pomodoro: {
        running: false,
        phase: adv.phase,
        cycleCount: adv.cycleCount,
        remainingMs: adv.remainingMs,
        cycleCompleted: Boolean(adv.cycleCompleted)
      },
      countdown: {
        kind: cd ? cd.kind : 'duration',
        running: false,
        durationMs: cd ? cd.durationMs : 30 * 60 * 1000,
        remainingMs: advCd.remainingMs,
        completed: Boolean(advCd.completed)
      }
    };
  }

  function resetActiveTimer(state, now) {
    const snapshot = createUndoSnapshot(state, now);
    if (state.mode === 'pomodoro') {
      const p = state.pomodoro;
      commitLiveFocus(state, now);
      p.running = false;
      p.endAt = null;
      p.lastFocusSyncAt = null;
      p.cycleCompleted = false;
      p.remainingMs = getPhaseDurationMs(p, p.phase);
    } else if (state.mode === 'countdown') {
      const cd = state.countdown;
      if (cd && cd.kind === 'duration') {
        commitLiveFocus(state, now);
        cd.running = false;
        cd.endAt = null;
        cd.lastFocusSyncAt = null;
        cd.completed = false;
        cd.remainingMs = Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000);
      }
    } else {
      const sw = state.stopwatch;
      sw.running = false;
      sw.elapsedMs = 0;
      sw.startedAt = null;
      sw.dateKey = getTodayKey(now);
    }
    return snapshot;
  }

  function applyUndoSnapshot(state, snapshot, now) {
    if (!snapshot || typeof snapshot !== 'object') return false;
    if (snapshot.mode === 'pomodoro' && snapshot.pomodoro) {
      const p = state.pomodoro;
      commitLiveFocus(state, now);
      p.running = false;
      p.endAt = null;
      p.lastFocusSyncAt = null;
      p.phase = normalizePhase(snapshot.pomodoro.phase);
      p.cycleCount = Math.max(0, Number(snapshot.pomodoro.cycleCount) || 0);
      p.cycleCompleted = Boolean(snapshot.pomodoro.cycleCompleted);
      p.remainingMs = Math.max(0, Number(snapshot.pomodoro.remainingMs) || getPhaseDurationMs(p, p.phase));
      return true;
    }
    if (snapshot.mode === 'countdown' && snapshot.countdown && state.countdown) {
      const cd = state.countdown;
      commitLiveFocus(state, now);
      cd.running = false;
      cd.endAt = null;
      cd.lastFocusSyncAt = null;
      cd.durationMs = Math.round(clamp(snapshot.countdown.durationMs, 1000, 99 * 3600 * 1000, cd.durationMs));
      cd.completed = Boolean(snapshot.countdown.completed);
      cd.remainingMs = Math.max(0, Number(snapshot.countdown.remainingMs) || cd.durationMs);
      return true;
    }
    if (snapshot.stopwatch) {
      const sw = state.stopwatch;
      sw.running = false;
      sw.startedAt = null;
      sw.elapsedMs = Math.max(0, Number(snapshot.stopwatch.elapsedMs) || 0);
      sw.dateKey = snapshot.stopwatch.dateKey || getTodayKey(now);
      return true;
    }
    return false;
  }

  function restartActiveTimer(state, now) {
    if (state.mode === 'pomodoro') {
      const p = state.pomodoro;
      commitLiveFocus(state, now);
      if (p.cycleCompleted) {
        p.cycleCompleted = false;
        p.phase = 'focus';
        p.cycleCount = 0;
        if (state.session) state.session.current = 1;
      }
      p.remainingMs = getPhaseDurationMs(p, p.phase);
      p.running = true;
      p.endAt = now + p.remainingMs;
      p.lastFocusSyncAt = p.phase === 'focus' ? now : null;
    } else if (state.mode === 'countdown') {
      const cd = state.countdown;
      if (cd && cd.kind === 'duration') {
        commitLiveFocus(state, now);
        cd.completed = false;
        cd.remainingMs = Math.max(1000, Number(cd.durationMs) || 30 * 60 * 1000);
        cd.running = true;
        cd.endAt = now + cd.remainingMs;
        cd.lastFocusSyncAt = cd.countToGoal !== false ? now : null;
      }
    } else {
      const sw = state.stopwatch;
      sw.elapsedMs = 0;
      sw.running = true;
      sw.startedAt = now;
      sw.dateKey = getTodayKey(now);
    }
  }

  function resetPomodoroCycleState(state, now) {
    const p = state.pomodoro;
    commitLiveFocus(state, now);
    p.running = false;
    p.endAt = null;
    p.lastFocusSyncAt = null;
    p.phase = 'focus';
    p.cycleCount = 0;
    p.cycleCompleted = false;
    p.remainingMs = getPhaseDurationMs(p, 'focus');
    if (state.session) {
      state.session.current = 1;
    }
  }

  function skipPomodoroPhaseState(state, now) {
    const p = state.pomodoro;
    commitLiveFocus(state, now);
    if (p.cycleCompleted) {
      resetPomodoroCycleState(state, now);
      return;
    }
    const next = getNextPhaseInfo(p, p.phase, p.cycleCount);
    const sess = state.session;
    if (next.startedFocusDelta > 0 && sess && sess.enabled) {
      const cur = Math.max(1, Number(sess.current) || 1);
      const target = Math.max(1, Number(sess.target) || 8);
      if (cur === target) {
        p.phase = 'focus';
        p.cycleCount = 0;
        p.cycleCompleted = true;
        p.running = false;
        p.endAt = null;
        p.lastFocusSyncAt = null;
        p.remainingMs = getPhaseDurationMs(p, 'focus');
        return;
      }
      sess.current = Math.min(99, cur + next.startedFocusDelta);
    }
    p.phase = next.phase;
    p.cycleCount = next.cycleCount;
    p.cycleCompleted = false;
    p.remainingMs = getPhaseDurationMs(p, p.phase);
    if (p.running) {
      p.endAt = now + p.remainingMs;
      p.lastFocusSyncAt = p.phase === 'focus' ? now : null;
    } else {
      p.endAt = null;
      p.lastFocusSyncAt = null;
    }
  }

  function formatStopwatch(ms, showSeconds) {
    const totalSec = Math.floor(Math.max(0, ms) / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return showSeconds !== false ? `${hrs}:${mm}:${ss}` : `${hrs}h ${mm}m`;
  }

  function formatCountdown(ms, showSeconds) {
    const totalSec = Math.ceil(Math.max(0, ms) / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const hh = String(hrs).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    if (days > 0) {
      return showSeconds !== false ? `${days}d ${hh}:${mm}:${ss}` : `${days}d ${hrs}h ${mm}m`;
    }
    if (hrs > 0) {
      return showSeconds !== false ? `${hrs}:${mm}:${ss}` : `${hrs}h ${mm}m`;
    }
    return showSeconds !== false ? `${mm}:${ss}` : `${mm}m`;
  }

  function formatHuman(ms) {
    const totalMin = Math.floor(Math.max(0, ms) / 60000);
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs === 0) return `${mins}m`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  }

  function parseTimeInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (s.includes(':')) {
      const parts = s.split(':').map((x) => Number(x.trim()));
      if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
      if (parts.length === 2) {
        return (parts[0] * 60 + parts[1]) * 1000;
      }
      if (parts.length === 3) {
        return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
      }
      return null;
    }
    const mins = Number(s);
    if (Number.isNaN(mins) || mins < 0) return null;
    return Math.round(mins * 60 * 1000);
  }

  function phaseLabel(phase) {
    if (phase === 'longbreak') return 'LONG BREAK';
    if (phase === 'break') return 'BREAK';
    return 'FOCUS';
  }

  /**
   * Builds a lightweight value object + cache key describing everything
   * the overlay renderer needs for the current instant.
   */
  function buildOverlayModel(state, now) {
    const ov = state.overlay;
    if (!ov || !ov.enabled) return null;

    let mainText = '';
    const topLines = [];
    const bottomLines = [];

    const customTop = String(ov.topText || '').trim();
    const customBottom = String(ov.bottomText || '').trim();
    const sess = state.session || { enabled: false, current: 1, target: 8 };
    const sessTarget = Math.max(1, Number(sess.target) || 8);
    const showSec = ov.showSeconds !== false;

    if (customTop) {
      topLines.push({ text: customTop, kind: 'custom' });
    }

    if (state.mode === 'pomodoro') {
      const adv = advancePomodoro(state.pomodoro, now, sess);
      mainText = formatCountdown(adv.remainingMs, showSec);
      const sessCurrent = Math.min(99, Math.max(1, (Number(sess.current) || 1) + (adv.startedFocus || 0)));
      const isDone = Boolean(adv.cycleCompleted || (!state.pomodoro.running && state.pomodoro.cycleCompleted));
      const sessTag = sess.enabled ? `${sessCurrent}/${sessTarget}` : '';

      if (state.pomodoro.showPhaseLabel) {
        const word = isDone ? 'DONE' : phaseLabel(adv.phase);
        const label = sessTag ? `${word}  \u00B7  ${sessTag}` : word;
        const kind = isDone
          ? 'break'
          : (adv.phase === 'longbreak' ? 'longbreak' : (adv.phase === 'break' ? 'break' : 'phase'));
        topLines.push({ text: label, kind });
      } else if (sessTag) {
        topLines.push({ text: isDone ? `DONE ${sessTag}` : `SESSION ${sessTag}`, kind: isDone ? 'break' : 'phase' });
      }
      if (state.pomodoro.showTodayTotal) {
        bottomLines.push({ text: `TODAY ${formatStopwatch(todayTotalMs(state, now), showSec)}`, kind: 'sub' });
      }
    } else if (state.mode === 'countdown') {
      const cd = state.countdown;
      const adv = advanceCountdown(cd, now);
      mainText = formatCountdown(adv.remainingMs, showSec);
      const isDone = Boolean(adv.completed);
      const customCdTitle = String((cd && cd.title) || '').trim();
      if (cd && cd.showLabel !== false) {
        const baseLabel = customCdTitle ? customCdTitle.toUpperCase() : 'COUNTDOWN';
        const label = isDone ? (customCdTitle ? `${baseLabel}  \u00B7  DONE` : 'DONE') : baseLabel;
        topLines.push({ text: label, kind: isDone ? 'break' : 'phase' });
      }
      if (cd && cd.showTodayTotal) {
        bottomLines.push({ text: `TODAY ${formatStopwatch(todayTotalMs(state, now), showSec)}`, kind: 'sub' });
      }
    } else {
      mainText = formatStopwatch(computeStopwatchMs(state, now), showSec);
      if (sess.enabled) {
        const sessCurrent = Math.max(0, Number(sess.current) || 1);
        topLines.push({ text: `SESSION ${sessCurrent}/${sessTarget}`, kind: 'phase' });
      }
    }

    if (customBottom) {
      bottomLines.push({ text: customBottom, kind: 'custom' });
    }

    const gp = goalProgress(state, now);
    const showGoalBar = gp.enabled && gp.showOnOverlay;
    // Quantize ratio to 1% so the sprite only repaints when progress visibly moves
    const goalPctStep = showGoalBar ? Math.min(100, Math.round(gp.ratio * 100)) : -1;

    const topSig = topLines.map((l) => `${l.kind}:${l.text}`).join('\n');
    const botSig = bottomLines.map((l) => `${l.kind}:${l.text}`).join('\n');
    const styleKey = [
      mainText,
      topSig,
      botSig,
      goalPctStep,
      ov.fontFamily,
      ov.fontSize,
      ov.color,
      ov.style,
      ov.mirrorText ? '1' : '0'
    ].join('|');

    return {
      mainText,
      topLines,
      bottomLines,
      showGoalBar,
      goalRatio: showGoalBar ? goalPctStep / 100 : 0,
      fontFamily: ov.fontFamily,
      fontSize: clamp(ov.fontSize, 3, 20, 12),
      color: ov.color || '#FFFFFF',
      opacity: clamp(ov.opacity, 0.15, 1, 0.96),
      style: ov.style || 'shadow',
      mirrorText: Boolean(ov.mirrorText),
      x: clamp(ov.x, 0.04, 0.96, 0.17),
      y: clamp(ov.y, 0.06, 0.94, 0.24),
      key: styleKey
    };
  }

  /**
   * History helpers (pure, work on plain map { 'YYYY-MM-DD': totalMs }).
   */
  function mergeHistoryDay(historyMap, archivedDay) {
    const map = Object.assign({}, historyMap && typeof historyMap === 'object' ? historyMap : {});
    if (archivedDay && archivedDay.dateKey && archivedDay.totalMs > 0) {
      const prev = Math.max(0, Number(map[archivedDay.dateKey]) || 0);
      map[archivedDay.dateKey] = Math.max(prev, Math.round(archivedDay.totalMs));
    }
    const keys = Object.keys(map).sort();
    while (keys.length > MAX_HISTORY_DAYS) {
      const oldest = keys.shift();
      delete map[oldest];
    }
    return map;
  }

  function getLast7Days(historyMap, state, now) {
    const map = historyMap && typeof historyMap === 'object' ? historyMap : {};
    const d0 = new Date(typeof now === 'number' ? now : Date.now());
    const todayKey = getDateKey(d0);
    const liveTodayMs = todayTotalMs(state, now);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - i);
      const key = getDateKey(d);
      const isToday = key === todayKey;
      const ms = isToday ? Math.max(liveTodayMs, Number(map[key]) || 0) : Math.max(0, Number(map[key]) || 0);
      days.push({
        dateKey: key,
        label: isToday ? 'Today' : dayNames[d.getDay()],
        shortLabel: dayNames[d.getDay()].slice(0, 2),
        ms,
        isToday
      });
    }
    return days;
  }

  function computeStreak(historyMap, state, now) {
    const map = historyMap && typeof historyMap === 'object' ? historyMap : {};
    const targetMs = Math.max(1, Number(state.goal && state.goal.minutes) || 480) * 60 * 1000;
    const d0 = new Date(typeof now === 'number' ? now : Date.now());
    const todayKey = getDateKey(d0);
    const liveTodayMs = Math.max(todayTotalMs(state, now), Number(map[todayKey]) || 0);

    let streak = 0;
    let offset = 0;
    if (liveTodayMs >= targetMs) {
      streak = 1;
      offset = 1;
    } else {
      // Today still in progress: count consecutive days ending yesterday
      offset = 1;
    }

    for (let i = offset; i <= MAX_HISTORY_DAYS; i++) {
      const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - i);
      const key = getDateKey(d);
      const ms = Math.max(0, Number(map[key]) || 0);
      if (ms >= targetMs) {
        streak += 1;
      } else {
        break;
      }
    }
    return streak;
  }

  function formatBadge(state, now) {
    if (!state) return { text: '', color: '#4f8cff', title: 'StudyStream Timer' };
    const ts = typeof now === 'number' ? now : Date.now();
    const sess = state.session || { enabled: false, current: 1, target: 8 };
    const sessTarget = Math.max(1, Number(sess.target) || 8);

    if (state.mode === 'pomodoro') {
      const p = state.pomodoro;
      const adv = advancePomodoro(p, ts, sess);
      const sessCurrent = Math.min(99, Math.max(1, (Number(sess.current) || 1) + (adv.startedFocus || 0)));
      const isDone = Boolean(adv.cycleCompleted || (!p.running && p.cycleCompleted));
      const sessStr = sess.enabled ? ` ${sessCurrent}/${sessTarget}` : '';

      if (isDone) {
        return {
          text: 'DONE',
          color: '#10b981',
          title: `StudyStream Timer · Done${sessStr}`
        };
      }
      if (!adv.running) {
        return {
          text: '',
          color: '#4f8cff',
          title: `StudyStream Timer · ${phaseLabel(adv.phase)}${sessStr} (${formatCountdown(adv.remainingMs, true)} paused)`
        };
      }
      const totalSec = Math.ceil(Math.max(0, adv.remainingMs) / 1000);
      let text = '';
      if (totalSec < 60) {
        text = `${totalSec}s`;
      } else {
        const mins = Math.ceil(totalSec / 60);
        text = mins < 100 ? `${mins}m` : `${Math.floor(mins / 60)}h`;
      }
      const color = adv.phase === 'longbreak'
        ? '#0d9488'
        : (adv.phase === 'break' ? '#10b981' : '#3b82f6');
      return {
        text,
        color,
        title: `StudyStream Timer · ${phaseLabel(adv.phase)}${sessStr} · ${formatCountdown(adv.remainingMs, true)}`
      };
    }

    if (state.mode === 'countdown') {
      const cd = state.countdown;
      const adv = advanceCountdown(cd, ts);
      const titleTag = (cd && cd.title) ? cd.title.trim() : 'Countdown';
      if (adv.completed) {
        return {
          text: 'DONE',
          color: '#10b981',
          title: `StudyStream Timer · ${titleTag} complete`
        };
      }
      if (!adv.running) {
        return {
          text: '',
          color: '#8b5cf6',
          title: `StudyStream Timer · ${titleTag} (${formatCountdown(adv.remainingMs, true)} paused)`
        };
      }
      const totalSec = Math.ceil(Math.max(0, adv.remainingMs) / 1000);
      let text = '';
      if (totalSec < 60) {
        text = `${totalSec}s`;
      } else if (totalSec < 100 * 60) {
        text = `${Math.ceil(totalSec / 60)}m`;
      } else if (totalSec < 48 * 3600) {
        text = `${Math.floor(totalSec / 3600)}h`;
      } else {
        text = `${Math.floor(totalSec / 86400)}d`;
      }
      return {
        text,
        color: '#8b5cf6',
        title: `StudyStream Timer · ${titleTag} · ${formatCountdown(adv.remainingMs, true)}`
      };
    }

    const sw = state.stopwatch;
    const elapsed = computeStopwatchMs(state, ts);
    if (!sw.running) {
      return {
        text: '',
        color: '#4f8cff',
        title: `StudyStream Timer · Stopwatch (${formatStopwatch(elapsed, true)} paused)`
      };
    }
    const totalMin = Math.floor(elapsed / 60000);
    let text = '';
    if (totalMin < 60) {
      text = `${totalMin}m`;
    } else {
      const hrs = totalMin / 60;
      text = hrs < 10 ? `${hrs.toFixed(1)}h` : `${Math.floor(hrs)}h`;
    }
    return {
      text,
      color: '#3b82f6',
      title: `StudyStream Timer · ${formatStopwatch(elapsed, true)}`
    };
  }

  const SST = {
    STORAGE_KEY,
    HISTORY_KEY,
    UNDO_KEY,
    BG_PHOTO_KEY,
    HOOK_VERSION,
    MANIFEST_VERSION,
    MAX_HISTORY_DAYS,
    UNDO_TTL_MS,
    VALID_MODES,
    VALID_COUNTDOWN_KINDS,
    VALID_FONTS,
    VALID_STYLES,
    VALID_SOURCE_MODES,
    VALID_BG_PRESETS,
    POMODORO_PRESETS,
    COUNTDOWN_PRESETS,
    CYCLE_PRESETS,
    THEMES,
    getDateKey,
    getTodayKey,
    getNextMidnightMs,
    clamp,
    createDefaultState,
    mergeState,
    detectTheme,
    applyTheme,
    applyPomodoroPreset,
    getPhaseDurationMs,
    advancePomodoro,
    advanceCountdown,
    setCountdownDuration,
    getDefaultCountdownTarget,
    toVisualX,
    toRawX,
    computeStopwatchMs,
    computeTodayFocusMs,
    todayTotalMs,
    goalProgress,
    reconcile,
    commitLiveFocus,
    toggleStartPauseState,
    createUndoSnapshot,
    resetActiveTimer,
    applyUndoSnapshot,
    restartActiveTimer,
    resetPomodoroCycleState,
    skipPomodoroPhaseState,
    formatStopwatch,
    formatCountdown,
    formatHuman,
    formatBadge,
    parseTimeInput,
    phaseLabel,
    buildOverlayModel,
    mergeHistoryDay,
    getLast7Days,
    computeStreak
  };

  if (typeof window === 'undefined' && typeof module !== 'undefined' && module.exports) {
    module.exports = SST;
  } else {
    Object.defineProperty(globalThis, '__SST_CORE__', {
      value: SST,
      configurable: true,
      writable: false,
      enumerable: false
    });
  }
})();
