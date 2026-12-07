'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const SST = require('../extension/shared/core.js');
const SSTRender = require('../extension/shared/render.js');

const MIN = 60 * 1000;
const HR = 60 * MIN;

test('formatting and parsing time strings', () => {
  assert.equal(SST.formatStopwatch(0, true), '0:00:00');
  assert.equal(SST.formatStopwatch(5 * HR + 45 * MIN + 53000, true), '5:45:53');
  assert.equal(SST.formatStopwatch(0, false), '0h 00m');
  assert.equal(SST.formatStopwatch(5 * HR + 45 * MIN + 53000, false), '5h 45m');

  assert.equal(SST.formatCountdown(25 * MIN, true), '25:00');
  assert.equal(SST.formatCountdown(90 * MIN, true), '1:30:00');
  assert.equal(SST.formatCountdown(25 * MIN, false), '25m');
  assert.equal(SST.formatCountdown(5 * MIN, false), '05m');
  assert.equal(SST.formatCountdown(90 * MIN, false), '1h 30m');
  const DAY = 24 * HR;
  assert.equal(SST.formatCountdown(7 * DAY + 3 * HR + 4 * MIN + 30000, true), '7d 03:04:30');
  assert.equal(SST.formatCountdown(7 * DAY + 3 * HR + 4 * MIN, false), '7d 3h 04m');

  assert.equal(SST.formatHuman(0), '0m');
  assert.equal(SST.formatHuman(45 * MIN), '45m');
  assert.equal(SST.formatHuman(2 * HR), '2h');
  assert.equal(SST.formatHuman(2 * HR + 15 * MIN), '2h 15m');

  assert.equal(SST.parseTimeInput('5:45:53'), (5 * 3600 + 45 * 60 + 53) * 1000);
  assert.equal(SST.parseTimeInput('25:30'), (25 * 60 + 30) * 1000);
  assert.equal(SST.parseTimeInput('50'), 50 * MIN);
  assert.equal(SST.parseTimeInput(''), null);
  assert.equal(SST.parseTimeInput('abc'), null);
  assert.equal(SST.parseTimeInput('-5'), null);
});

test('mergeState migrates legacy v1.2 state without losing user data', () => {
  const legacyV12 = {
    mode: 'stopwatch',
    stopwatch: {
      running: false,
      elapsedMs: 3 * HR + 12 * MIN,
      startedAt: null,
      dateKey: '2026-12-04',
      autoResetDaily: false
    },
    pomodoro: {
      running: false,
      phase: 'focus',
      focusMinutes: 25,
      breakMinutes: 5,
      remainingMs: 25 * MIN,
      endAt: null,
      autoCycle: true,
      showPhaseLabel: true,
      showTodayTotal: true,
      completedSessions: 4
    },
    session: { enabled: true, current: 5, target: 12 },
    overlay: {
      enabled: true,
      x: 0.83,
      y: 0.24,
      fontFamily: 'mono',
      fontSize: 11,
      color: '#7DD3FC',
      opacity: 0.95,
      style: 'pill',
      showSeconds: false,
      mirrorText: true,
      mirrorCamera: false,
      topText: 'Deep Work',
      bottomText: ''
    }
  };

  const merged = SST.mergeState(legacyV12, new Date('2026-12-04T12:00:00').getTime());
  assert.equal(merged.stopwatch.elapsedMs, 3 * HR + 12 * MIN);
  assert.equal(merged.stopwatch.autoResetDaily, false);
  assert.equal(merged.pomodoro.focusMinutes, 25);
  assert.equal(merged.pomodoro.longBreakMinutes, 15);
  assert.equal(merged.pomodoro.longBreakEvery, 4);
  assert.equal(merged.goal.minutes, 480);
  assert.equal(merged.goal.showOnOverlay, false);
  assert.equal(merged.notify.enabled, true);
  assert.equal(merged.notify.sound, true);
  assert.equal(merged.overlay.theme, 'neon'); // auto-detected from mono + pill + #7DD3FC
  assert.equal(merged.overlay.topText, 'Deep Work');
  assert.equal(merged.overlay.sourceMode, 'camera');
  assert.equal(merged.overlay.bgPreset, 'midnight');
  assert.equal(merged.overlay.bgDim, false);
  assert.equal(merged.overlay.hasCustomPhoto, false);
});

test('Pomodoro transitions, round-based session counter (1/8, 2/8, 3/8), and long break every N', () => {
  const t0 = new Date('2026-12-04T10:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';
  state.session.enabled = true;
  state.session.current = 1;
  state.session.target = 8;
  state.pomodoro.focusMinutes = 25;
  state.pomodoro.breakMinutes = 5;
  state.pomodoro.longBreakMinutes = 15;
  state.pomodoro.longBreakEvery = 2;
  state.pomodoro.cycleCount = 0;
  state.pomodoro.remainingMs = 25 * MIN;
  state.pomodoro.running = true;
  state.pomodoro.endAt = t0 + 25 * MIN;
  state.pomodoro.lastFocusSyncAt = t0;

  // 1st focus completes -> short break of Session 1/8 (cycleCount = 1)
  let rec = SST.reconcile(state, t0 + 25 * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.phase, 'break');
  assert.equal(state.pomodoro.cycleCount, 1);
  assert.equal(state.pomodoro.remainingMs, 5 * MIN);
  assert.equal(state.session.current, 1);
  assert.equal(state.pomodoro.completedSessions, 1);
  assert.equal(state.today.focusMs, 25 * MIN);
  assert.equal(rec.pomodoroEvent.finishedPhase, 'focus');
  assert.equal(rec.pomodoroEvent.nextPhase, 'break');

  // Break 1 completes -> Focus of Session 2/8 begins
  rec = SST.reconcile(state, t0 + 30 * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.session.current, 2);
  assert.equal(rec.pomodoroEvent.finishedPhase, 'break');
  assert.equal(rec.pomodoroEvent.nextPhase, 'focus');

  // Overshoot Focus 2 (25m) + 3m into long break = +28m -> Long Break of Session 2/8
  rec = SST.reconcile(state, t0 + (30 + 25 + 3) * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.phase, 'longbreak');
  assert.equal(state.pomodoro.cycleCount, 0);
  assert.equal(state.pomodoro.remainingMs, 12 * MIN);
  assert.equal(state.session.current, 2);
  assert.equal(state.pomodoro.completedSessions, 2);
  assert.equal(state.today.focusMs, 50 * MIN);
  assert.equal(rec.pomodoroEvent.nextPhase, 'longbreak');

  // Long Break 2 completes -> Focus of Session 3/8 begins
  rec = SST.reconcile(state, t0 + (30 + 25 + 15) * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.session.current, 3);
});

test('Pomodoro 50/10/30 preset and full 8-cycle completion (1/8..8/8)', () => {
  const t0 = new Date('2026-12-04T08:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';

  // Verify 50/10/30 preset exists and applies focus, short break, and long break
  const p50 = SST.POMODORO_PRESETS.find((x) => x.focus === 50 && x.break === 10 && x.longBreak === 30);
  assert.ok(p50, '50/10/30 preset should be included');
  state.pomodoro.longBreakEvery = 0;
  SST.applyPomodoroPreset(state.pomodoro, 50, 10, 30);
  assert.equal(state.pomodoro.focusMinutes, 50);
  assert.equal(state.pomodoro.breakMinutes, 10);
  assert.equal(state.pomodoro.longBreakMinutes, 30);
  assert.equal(state.pomodoro.longBreakEvery, 4);
  assert.equal(state.pomodoro.remainingMs, 50 * MIN);

  // Set target to 8 cycles and verify overlay labels for 1/8 -> 2/8 -> ... -> 8/8 -> DONE
  state.session.enabled = true;
  state.session.current = 1;
  state.session.target = 8;
  assert.equal(SST.buildOverlayModel(state, t0).topLines[0].text, 'FOCUS  ·  1/8');

  // Start Session 1/8 and fast-forward through Session 8/8 long break completion:
  // Cycles 1-3: 3 * (50+10) = 180m; Cycle 4: 50+30 = 80m -> 260m
  // Cycles 5-7: 3 * (50+10) = 180m; Cycle 8: 50+30 = 80m -> 520m total
  SST.toggleStartPauseState(state, t0);
  const rec = SST.reconcile(state, t0 + 520 * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.running, false);
  assert.equal(state.pomodoro.cycleCompleted, true);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.session.current, 8);
  assert.equal(state.pomodoro.completedSessions, 8);
  assert.equal(state.today.focusMs, 8 * 50 * MIN);
  assert.equal(rec.pomodoroEvent.cycleCompleted, true);
  assert.equal(SST.buildOverlayModel(state, t0 + 520 * MIN).topLines[0].text, 'DONE  ·  8/8');

  // Pressing Start after cycle completion begins a fresh 1/8 cycle
  SST.toggleStartPauseState(state, t0 + 521 * MIN);
  assert.equal(state.pomodoro.running, true);
  assert.equal(state.pomodoro.cycleCompleted, false);
  assert.equal(state.session.current, 1);
  assert.equal(SST.buildOverlayModel(state, t0 + 521 * MIN).topLines[0].text, 'FOCUS  ·  1/8');
});

test('skipPomodoroPhaseState advances session counter on break -> focus and resets cycle cleanly', () => {
  const t0 = new Date('2026-12-04T09:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';
  state.session.enabled = true;
  state.session.current = 1;
  state.session.target = 3;

  // Skip Focus 1 -> Break 1 (still 1/3)
  SST.skipPomodoroPhaseState(state, t0);
  assert.equal(state.pomodoro.phase, 'break');
  assert.equal(state.session.current, 1);

  // Skip Break 1 -> Focus 2 (2/3)
  SST.skipPomodoroPhaseState(state, t0);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.session.current, 2);

  // Reset cycle back to 1/3
  SST.resetPomodoroCycleState(state, t0);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.session.current, 1);
  assert.equal(state.pomodoro.cycleCount, 0);
});

test('Pomodoro with autoCycle off advances to next phase paused', () => {
  const t0 = new Date('2026-12-04T10:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';
  state.pomodoro.autoCycle = false;
  state.pomodoro.focusMinutes = 30;
  state.pomodoro.breakMinutes = 5;
  state.pomodoro.longBreakEvery = 0;
  state.pomodoro.remainingMs = 30 * MIN;
  state.pomodoro.running = true;
  state.pomodoro.endAt = t0 + 30 * MIN;
  state.pomodoro.lastFocusSyncAt = t0;

  // Focus 1 finishes -> pauses on Break 1 (still 1/8)
  let rec = SST.reconcile(state, t0 + 31 * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.running, false);
  assert.equal(state.pomodoro.phase, 'break');
  assert.equal(state.pomodoro.remainingMs, 5 * MIN);
  assert.equal(state.pomodoro.endAt, null);
  assert.equal(state.today.focusMs, 30 * MIN);
  assert.equal(state.session.current, 1);

  // Start Break 1 and finish it -> pauses on Focus 2 (2/8)
  SST.toggleStartPauseState(state, t0 + 32 * MIN);
  rec = SST.reconcile(state, t0 + 38 * MIN);
  assert.equal(rec.dirty, true);
  assert.equal(state.pomodoro.running, false);
  assert.equal(state.pomodoro.phase, 'focus');
  assert.equal(state.pomodoro.remainingMs, 30 * MIN);
  assert.equal(state.session.current, 2);
});

test('live Pomodoro focus time is reflected in todayTotalMs and preserved on pause', () => {
  const t0 = new Date('2026-12-04T09:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';
  state.pomodoro.focusMinutes = 50;
  state.pomodoro.remainingMs = 50 * MIN;
  state.stopwatch.elapsedMs = 1 * HR;

  // Start Pomodoro focus
  SST.toggleStartPauseState(state, t0);
  assert.equal(state.pomodoro.running, true);

  // 12 minutes into focus -> today total = 1h 12m
  assert.equal(SST.todayTotalMs(state, t0 + 12 * MIN), 1 * HR + 12 * MIN);

  // Pause at 12 minutes -> 12m committed to today.focusMs
  SST.toggleStartPauseState(state, t0 + 12 * MIN);
  assert.equal(state.pomodoro.running, false);
  assert.equal(state.today.focusMs, 12 * MIN);
  assert.equal(SST.todayTotalMs(state, t0 + 20 * MIN), 1 * HR + 12 * MIN);
});

test('midnight rollover archives yesterday and resets daily counters', () => {
  const day1 = new Date('2026-12-03T22:00:00').getTime();
  const day2 = new Date('2026-12-04T00:01:00').getTime();

  const state = SST.createDefaultState(day1);
  state.stopwatch.elapsedMs = 4 * HR;
  state.stopwatch.dateKey = '2026-12-03';
  state.today.focusMs = 1 * HR;
  state.today.dateKey = '2026-12-03';

  const rec = SST.reconcile(state, day2);
  assert.equal(rec.dirty, true);
  assert.deepEqual(rec.archivedDay, { dateKey: '2026-12-03', totalMs: 5 * HR });
  assert.equal(state.stopwatch.elapsedMs, 0);
  assert.equal(state.stopwatch.dateKey, '2026-12-04');
  assert.equal(state.today.focusMs, 0);
  assert.equal(state.today.dateKey, '2026-12-04');
});

test('reset and undo snapshot restores timer state', () => {
  const t0 = new Date('2026-12-04T11:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.stopwatch.elapsedMs = 2 * HR + 30 * MIN;
  state.stopwatch.running = true;
  state.stopwatch.startedAt = t0;

  const snap = SST.resetActiveTimer(state, t0 + 5 * MIN);
  assert.equal(state.stopwatch.elapsedMs, 0);
  assert.equal(state.stopwatch.running, false);
  assert.equal(snap.stopwatch.elapsedMs, 2 * HR + 35 * MIN);

  const ok = SST.applyUndoSnapshot(state, snap, t0 + 6 * MIN);
  assert.equal(ok, true);
  assert.equal(state.stopwatch.elapsedMs, 2 * HR + 35 * MIN);
  assert.equal(state.stopwatch.running, false);
});

test('goalProgress, history pruning, 7-day stats, and streak', () => {
  const now = new Date('2026-12-04T15:00:00').getTime();
  const state = SST.createDefaultState(now);
  state.goal.minutes = 240; // 4h goal
  state.stopwatch.elapsedMs = 2 * HR; // 50% today

  const gp = SST.goalProgress(state, now);
  assert.equal(gp.pct, 50);
  assert.equal(gp.ratio, 0.5);
  assert.equal(gp.reached, false);

  let hist = {
    '2026-12-03': 4 * HR + 30 * MIN,
    '2026-12-02': 4 * HR,
    '2026-12-01': 1 * HR
  };
  // Today not reached yet -> streak from yesterday = 2 days (Dec 3 + Dec 2)
  assert.equal(SST.computeStreak(hist, state, now), 2);

  // Reach today's goal -> streak becomes 3
  state.stopwatch.elapsedMs = 4 * HR + 10 * MIN;
  assert.equal(SST.computeStreak(hist, state, now), 3);

  const days = SST.getLast7Days(hist, state, now);
  assert.equal(days.length, 7);
  assert.equal(days[6].isToday, true);
  assert.equal(days[6].ms, 4 * HR + 10 * MIN);
  assert.equal(days[5].dateKey, '2026-12-03');
  assert.equal(days[5].ms, 4 * HR + 30 * MIN);

  // Pruning to MAX_HISTORY_DAYS (30)
  for (let i = 1; i <= 40; i++) {
    const d = new Date(2026, 9, i);
    hist = SST.mergeHistoryDay(hist, { dateKey: SST.getDateKey(d), totalMs: 1 * HR });
  }
  assert.equal(Object.keys(hist).length, SST.MAX_HISTORY_DAYS);
});

test('themes and overlay model cache key stability', () => {
  const t0 = new Date('2026-12-04T15:00:00.100').getTime();
  const state = SST.createDefaultState(t0);
  state.stopwatch.elapsedMs = 12 * MIN + 16000;
  state.goal.showOnOverlay = true;

  assert.equal(SST.applyTheme(state.overlay, 'academia'), true);
  assert.equal(state.overlay.fontFamily, 'serif');
  assert.equal(state.overlay.color, '#FDE68A');

  // Same visible second -> identical cache key (sprite does NOT repaint!)
  const m1 = SST.buildOverlayModel(state, t0);
  const m2 = SST.buildOverlayModel(state, t0 + 400);
  assert.equal(m1.key, m2.key);
  assert.equal(m1.mainText, '0:12:16');
  assert.equal(m1.showGoalBar, true);

  // Next second while running -> cache key changes
  state.stopwatch.running = true;
  state.stopwatch.startedAt = t0;
  const m3 = SST.buildOverlayModel(state, t0 + 1100);
  assert.notEqual(m1.key, m3.key);
  assert.equal(m3.mainText, '0:12:17');
});

test('H:M only mode hides seconds and keeps cache key stable for full minute', () => {
  const t0 = new Date('2026-12-04T15:00:00.000').getTime();
  const state = SST.createDefaultState(t0);
  state.overlay.showSeconds = false;
  state.stopwatch.elapsedMs = 40 * MIN;
  state.stopwatch.running = true;
  state.stopwatch.startedAt = t0;

  const m1 = SST.buildOverlayModel(state, t0 + 5000);
  const m2 = SST.buildOverlayModel(state, t0 + 55000);
  const m3 = SST.buildOverlayModel(state, t0 + 61000);
  assert.equal(m1.mainText, '0h 40m');
  assert.equal(m1.key, m2.key); // no sprite repaint within same minute!
  assert.equal(m3.mainText, '0h 41m');
  assert.notEqual(m1.key, m3.key);
});

test('tabular digit measurement locks pill width regardless of proportional digit widths', () => {
  // Proportional font mock where "1" is narrow (5px) and "8" is wide (12px)
  const widths = { '0': 11, '1': 5, '2': 10, '3': 10, '4': 11, '5': 10, '6': 11, '7': 9, '8': 12, '9': 11, ':': 4, 'h': 9, 'm': 13, ' ': 4 };
  const mockCtx = {
    measureText: (str) => ({
      width: [...str].reduce((acc, ch) => acc + (widths[ch] || 10), 0)
    })
  };

  const w1 = SSTRender.measureTabularText(mockCtx, '1:11:11').totalW;
  const w8 = SSTRender.measureTabularText(mockCtx, '8:88:88').totalW;
  const wMix = SSTRender.measureTabularText(mockCtx, '0:40:51').totalW;
  assert.equal(w1, w8);
  assert.equal(wMix, w8);

  const hm1 = SSTRender.measureTabularText(mockCtx, '1h 11m').totalW;
  const hm8 = SSTRender.measureTabularText(mockCtx, '8h 88m').totalW;
  assert.equal(hm1, hm8);
});

test('photo background state normalization and cover-crop math', () => {
  // Invalid sourceMode / bgPreset fallback safely; custom without uploaded photo falls back to midnight
  const s1 = SST.mergeState({
    overlay: { sourceMode: 'photo', bgPreset: 'custom', bgDim: true, hasCustomPhoto: false }
  });
  assert.equal(s1.overlay.sourceMode, 'photo');
  assert.equal(s1.overlay.bgPreset, 'midnight');
  assert.equal(s1.overlay.bgDim, true);

  const s2 = SST.mergeState({
    overlay: { sourceMode: 'photo', bgPreset: 'custom', bgDim: true, hasCustomPhoto: true }
  });
  assert.equal(s2.overlay.bgPreset, 'custom');
  assert.equal(s2.overlay.hasCustomPhoto, true);

  // Verify drawImageCover centers and covers a portrait photo on a 16:9 canvas without distortion
  let drawArgs = null;
  const mockCtx = {
    drawImage: (...args) => { drawArgs = args; }
  };
  const portraitImg = { naturalWidth: 600, naturalHeight: 1000 };
  const ok = SSTRender.drawImageCover(mockCtx, portraitImg, 1280, 720);
  assert.equal(ok, true);
  assert.equal(drawArgs[1], 0); // dx = 0 (width fills 1280)
  assert.ok(drawArgs[2] < 0);   // dy < 0 (cropped vertically, centered)
  assert.equal(Math.round(drawArgs[3]), 1280);
  assert.ok(drawArgs[4] > 720);
});

test('formatBadge produces compact toolbar badges for Pomodoro and Stopwatch', () => {
  const t0 = new Date('2026-12-05T15:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'pomodoro';
  state.session = { enabled: true, current: 2, target: 8 };
  state.pomodoro.running = true;
  state.pomodoro.phase = 'focus';
  state.pomodoro.remainingMs = 8 * MIN + 55000;
  state.pomodoro.endAt = t0 + 8 * MIN + 55000;

  const bFocus = SST.formatBadge(state, t0);
  assert.equal(bFocus.text, '9m');
  assert.match(bFocus.title, /FOCUS 2\/8/);

  // Under 60 seconds -> shows seconds
  const bSec = SST.formatBadge(state, t0 + 8 * MIN + 20000);
  assert.equal(bSec.text, '35s');

  // Break phase -> emerald badge
  state.pomodoro.phase = 'break';
  state.pomodoro.endAt = t0 + 10 * MIN;
  const bBreak = SST.formatBadge(state, t0);
  assert.equal(bBreak.text, '10m');
  assert.equal(bBreak.color, '#10b981');

  // Cycle completed -> DONE
  state.pomodoro.running = false;
  state.pomodoro.endAt = null;
  state.pomodoro.cycleCompleted = true;
  assert.equal(SST.formatBadge(state, t0).text, 'DONE');

  // Stopwatch running -> compact hours/minutes
  state.mode = 'stopwatch';
  state.stopwatch.running = true;
  state.stopwatch.elapsedMs = 2 * HR + 12 * MIN;
  state.stopwatch.startedAt = t0;
  assert.equal(SST.formatBadge(state, t0).text, '2.2h');

  // Countdown running (minutes, hours, days) and completed
  state.mode = 'countdown';
  state.countdown.kind = 'duration';
  state.countdown.running = true;
  state.countdown.remainingMs = 45 * MIN;
  state.countdown.endAt = t0 + 45 * MIN;
  const bCdMin = SST.formatBadge(state, t0);
  assert.equal(bCdMin.text, '45m');
  assert.equal(bCdMin.color, '#8b5cf6');

  state.countdown.kind = 'date';
  state.countdown.targetAt = t0 + 7 * 24 * HR;
  assert.equal(SST.formatBadge(state, t0).text, '7d');

  state.countdown.kind = 'duration';
  state.countdown.running = false;
  state.countdown.endAt = null;
  state.countdown.completed = true;
  assert.equal(SST.formatBadge(state, t0).text, 'DONE');
});

test('Countdown duration mode: start, pause, focus accounting, completion, reset, undo, restart', () => {
  const t0 = new Date('2026-12-07T10:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'countdown';
  SST.setCountdownDuration(state.countdown, 45 * MIN);
  state.countdown.title = 'Mock Test';
  assert.equal(state.countdown.durationMs, 45 * MIN);
  assert.equal(state.countdown.remainingMs, 45 * MIN);

  // Start countdown
  SST.toggleStartPauseState(state, t0);
  assert.equal(state.countdown.running, true);
  assert.equal(state.countdown.endAt, t0 + 45 * MIN);

  // 10 minutes in -> 35:00 remaining and 10m live focus counted in todayTotalMs
  assert.equal(SST.advanceCountdown(state.countdown, t0 + 10 * MIN).remainingMs, 35 * MIN);
  assert.equal(SST.todayTotalMs(state, t0 + 10 * MIN), 10 * MIN);
  const ovMid = SST.buildOverlayModel(state, t0 + 10 * MIN);
  assert.equal(ovMid.mainText, '35:00');
  assert.equal(ovMid.topLines[0].text, 'MOCK TEST');

  // Pause at 10m -> commits 10m to today.focusMs
  SST.toggleStartPauseState(state, t0 + 10 * MIN);
  assert.equal(state.countdown.running, false);
  assert.equal(state.countdown.remainingMs, 35 * MIN);
  assert.equal(state.today.focusMs, 10 * MIN);

  // Reset + Undo restores remaining time
  const snap = SST.resetActiveTimer(state, t0 + 11 * MIN);
  assert.equal(state.countdown.remainingMs, 45 * MIN);
  assert.equal(snap.countdown.remainingMs, 35 * MIN);
  assert.equal(SST.applyUndoSnapshot(state, snap, t0 + 12 * MIN), true);
  assert.equal(state.countdown.remainingMs, 35 * MIN);

  // Resume and complete -> triggers countdownEvent and commits remaining 35m
  SST.toggleStartPauseState(state, t0 + 12 * MIN);
  const rec = SST.reconcile(state, t0 + 47 * MIN);
  assert.equal(rec.dirty, true);
  assert.ok(rec.countdownEvent);
  assert.equal(rec.countdownEvent.title, 'Mock Test');
  assert.equal(state.countdown.running, false);
  assert.equal(state.countdown.completed, true);
  assert.equal(state.countdown.remainingMs, 0);
  assert.equal(state.today.focusMs, 45 * MIN);
  assert.equal(SST.buildOverlayModel(state, t0 + 47 * MIN).topLines[0].text, 'MOCK TEST  ·  DONE');

  // Restart immediately runs full 45m again
  SST.restartActiveTimer(state, t0 + 50 * MIN);
  assert.equal(state.countdown.running, true);
  assert.equal(state.countdown.completed, false);
  assert.equal(state.countdown.remainingMs, 45 * MIN);
  assert.equal(state.countdown.endAt, t0 + 95 * MIN);
});

test('Countdown target date mode: live multi-day countdown and completion without inflating study focus', () => {
  const t0 = new Date('2026-12-07T09:00:00').getTime();
  const state = SST.createDefaultState(t0);
  state.mode = 'countdown';
  state.countdown.kind = 'date';
  state.countdown.title = 'Exams in';
  state.countdown.targetAt = t0 + (7 * 24 * HR + 3 * HR + 4 * MIN + 30000);

  const adv = SST.advanceCountdown(state.countdown, t0);
  assert.equal(adv.running, true);
  assert.equal(adv.completed, false);
  const model = SST.buildOverlayModel(state, t0);
  assert.equal(model.mainText, '7d 03:04:30');
  assert.equal(model.topLines[0].text, 'EXAMS IN');
  assert.equal(SST.todayTotalMs(state, t0 + 2 * HR), 0); // wall-clock date countdown does not inflate study time

  const rec = SST.reconcile(state, state.countdown.targetAt + 1000);
  assert.equal(rec.dirty, true);
  assert.ok(rec.countdownEvent);
  assert.equal(rec.countdownEvent.kind, 'date');
  assert.equal(state.countdown.completed, true);
});

test('mirror preview X coordinate mapping matches StudyStream visual corners', () => {
  // Without mirrorText, visual X === raw X
  assert.equal(SST.toVisualX(0.17, false), 0.17);
  assert.equal(SST.toRawX(0.17, false), 0.17);

  // With mirrorText (StudyStream mirrors camera horizontally), raw right (0.83) appears at visual left (0.17)
  assert.equal(SST.toVisualX(0.83, true), 0.17);
  assert.equal(SST.toRawX(0.17, true), 0.83);

  // Round-trip stability
  const vis = SST.toVisualX(0.78, true);
  assert.equal(vis, 0.22);
  assert.equal(SST.toRawX(vis, true), 0.78);
});
