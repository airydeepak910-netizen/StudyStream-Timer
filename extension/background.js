/* global importScripts */
importScripts('shared/core.js');

(() => {
  'use strict';

  const SST = globalThis.__SST_CORE__;
  const api = typeof browser !== 'undefined' ? browser : chrome;

  const ALARM_POMO = 'sst-pomo-end';
  const ALARM_COUNTDOWN = 'sst-countdown-end';
  const ALARM_MIDNIGHT = 'sst-midnight-rollover';
  const ALARM_BADGE = 'sst-badge-tick';
  const MENUBAR_BASE = 'http://127.0.0.1:47831';
  const MENUBAR_URL = `${MENUBAR_BASE}/state`;
  const MENUBAR_HEALTH_URL = `${MENUBAR_BASE}/health`;
  let offscreenCloseTimer = null;
  let lastPomoAlertTs = 0;
  let lastCountdownAlertTs = 0;

  function storageGet(keys) {
    if (typeof browser !== 'undefined' && browser.storage && browser.storage.local) {
      return browser.storage.local.get(keys).catch(() => ({}));
    }
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(keys, (res) => resolve(res || {}));
      } catch (_) {
        resolve({});
      }
    });
  }

  function storageSet(obj) {
    if (typeof browser !== 'undefined' && browser.storage && browser.storage.local) {
      return browser.storage.local.set(obj).catch(() => {});
    }
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set(obj, () => resolve());
      } catch (_) {
        resolve();
      }
    });
  }

  async function loadState() {
    const res = await storageGet(SST.STORAGE_KEY);
    return SST.mergeState(res && res[SST.STORAGE_KEY]);
  }

  async function saveState(state) {
    await storageSet({ [SST.STORAGE_KEY]: state });
  }

  async function archiveDay(archivedDay) {
    if (!archivedDay || !archivedDay.dateKey || archivedDay.totalMs <= 0) return;
    const res = await storageGet(SST.HISTORY_KEY);
    const updated = SST.mergeHistoryDay(res && res[SST.HISTORY_KEY], archivedDay);
    await storageSet({ [SST.HISTORY_KEY]: updated });
  }

  function scheduleMidnightAlarm() {
    if (!api.alarms) return;
    try {
      api.alarms.create(ALARM_MIDNIGHT, { when: SST.getNextMidnightMs(Date.now()) });
    } catch (_) {}
  }

  function syncPomoAlarm(state) {
    if (!api.alarms) return;
    const p = state && state.pomodoro;
    if (p && p.running && p.endAt) {
      const when = Math.max(Date.now() + 500, Number(p.endAt));
      try {
        api.alarms.create(ALARM_POMO, { when });
      } catch (_) {}
    } else {
      try {
        api.alarms.clear(ALARM_POMO);
      } catch (_) {}
    }
  }

  function syncCountdownAlarm(state) {
    if (!api.alarms) return;
    const cd = state && state.countdown;
    const now = Date.now();
    let targetWhen = null;
    if (cd) {
      if (cd.kind === 'date' && cd.targetAt && !cd.completed && cd.targetAt > now) {
        targetWhen = Number(cd.targetAt);
      } else if (cd.kind === 'duration' && cd.running && cd.endAt) {
        targetWhen = Number(cd.endAt);
      }
    }
    if (targetWhen && Number.isFinite(targetWhen)) {
      const when = Math.max(now + 500, targetWhen);
      try {
        api.alarms.create(ALARM_COUNTDOWN, { when });
      } catch (_) {}
    } else {
      try {
        api.alarms.clear(ALARM_COUNTDOWN);
      } catch (_) {}
    }
  }

  async function checkMenuBarHealth() {
    if (typeof fetch !== 'function') return false;
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 700) : null;
      const resp = await fetch(MENUBAR_HEALTH_URL, {
        method: 'GET',
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      return Boolean(resp && resp.ok);
    } catch (_) {
      return false;
    }
  }

  function pushToMenuBar(state) {
    if (!state || typeof fetch !== 'function') return;
    try {
      fetch(MENUBAR_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, sentAt: Date.now() })
      }).catch(() => {});
    } catch (_) {}
  }

  function updateActionBadge(state) {
    if (!api.action || !state) return;
    const info = SST.formatBadge(state, Date.now());
    try { api.action.setBadgeText({ text: info.text }); } catch (_) {}
    try { api.action.setBadgeBackgroundColor({ color: info.color }); } catch (_) {}
    if (typeof api.action.setBadgeTextColor === 'function') {
      try { api.action.setBadgeTextColor({ color: '#ffffff' }); } catch (_) {}
    }
    try { api.action.setTitle({ title: info.title }); } catch (_) {}
  }

  function syncBadgeAlarm(state) {
    if (!api.alarms) return;
    const now = Date.now();
    const isCdRunning = Boolean(
      state && state.mode === 'countdown' && state.countdown && (
        (state.countdown.kind === 'duration' && state.countdown.running) ||
        (state.countdown.kind === 'date' && state.countdown.targetAt && state.countdown.targetAt > now)
      )
    );
    const isRunning = Boolean(
      state && (
        (state.mode === 'pomodoro' && state.pomodoro && state.pomodoro.running) ||
        isCdRunning ||
        (state.mode === 'stopwatch' && state.stopwatch && state.stopwatch.running)
      )
    );
    if (isRunning) {
      try {
        api.alarms.create(ALARM_BADGE, { periodInMinutes: 1 });
      } catch (_) {}
    } else {
      try {
        api.alarms.clear(ALARM_BADGE);
      } catch (_) {}
    }
  }

  function syncExternalUI(state) {
    updateActionBadge(state);
    syncBadgeAlarm(state);
    pushToMenuBar(state);
  }

  function syncAllAlarms(state) {
    syncPomoAlarm(state);
    syncCountdownAlarm(state);
    scheduleMidnightAlarm();
    syncExternalUI(state);
  }

  async function playChime(phase) {
    if (!api.offscreen || typeof api.offscreen.createDocument !== 'function') return;
    try {
      let exists = false;
      if (api.runtime && typeof api.runtime.getContexts === 'function') {
        const contexts = await api.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
        exists = Array.isArray(contexts) && contexts.length > 0;
      }
      if (!exists) {
        try {
          await api.offscreen.createDocument({
            url: 'offscreen.html',
            reasons: ['AUDIO_PLAYBACK'],
            justification: 'Play a brief 2-tone chime when a Pomodoro phase finishes'
          });
        } catch (_) {
          // Document may already exist
        }
      }
      await new Promise((resolve) => {
        try {
          api.runtime.sendMessage({ target: 'offscreen', type: 'PLAY_CHIME', phase }, () => {
            void api.runtime.lastError;
            resolve();
          });
        } catch (_) {
          resolve();
        }
      });

      if (offscreenCloseTimer) clearTimeout(offscreenCloseTimer);
      offscreenCloseTimer = setTimeout(() => {
        offscreenCloseTimer = null;
        if (api.offscreen && typeof api.offscreen.closeDocument === 'function') {
          api.offscreen.closeDocument().catch(() => {});
        }
      }, 1800);
    } catch (_) {}
  }

  function showDesktopNotification(idPrefix, title, message) {
    if (!api.notifications || typeof api.notifications.create !== 'function') return;
    try {
      api.notifications.create(`${idPrefix}-${Date.now()}`, {
        type: 'basic',
        iconUrl: api.runtime.getURL('images/icon-128.png'),
        title,
        message,
        priority: 2,
        silent: true
      }, () => {
        void api.runtime.lastError;
      });
    } catch (_) {}
  }

  function notifyPomodoro(state, ev) {
    if (!state.notify || !state.notify.enabled) return;

    const p = state.pomodoro;
    const sess = state.session;
    let title = 'Pomodoro Update';
    let message = '';

    if (ev.cycleCompleted) {
      title = 'All Cycles Complete!';
      message = `Finished all ${sess.target}/${sess.target} sessions! Start again whenever you're ready.`;
    } else if (ev.finishedPhase === 'focus') {
      const sessPrefix = sess && sess.enabled ? `Session ${sess.current}/${sess.target} done. ` : '';
      if (ev.nextPhase === 'longbreak') {
        title = 'Focus Complete — Long Break!';
        message = `${sessPrefix}Enjoy a ${p.longBreakMinutes}m long break.`;
      } else {
        title = 'Focus Complete!';
        message = `${sessPrefix}Take a ${p.breakMinutes}m break.`;
      }
    } else {
      const sessTag = sess && sess.enabled ? ` (Session ${sess.current}/${sess.target})` : '';
      title = 'Break Over!';
      message = ev.running
        ? `Back to focus${sessTag} — ${p.focusMinutes}m started.`
        : `Ready for ${p.focusMinutes}m of focus${sessTag}.`;
    }

    showDesktopNotification('sst-pomo', title, message);
  }

  function notifyCountdown(state, ev) {
    if (!state.notify || !state.notify.enabled) return;
    const label = (ev && ev.title) ? ev.title.trim() : '';
    const title = label ? `${label} — Time's Up!` : 'Countdown Complete!';
    const message = ev && ev.kind === 'date'
      ? (label ? `Target time reached for ${label}.` : 'Your target countdown date & time has arrived.')
      : `Finished your ${SST.formatCountdown((ev && ev.durationMs) || (state.countdown && state.countdown.durationMs) || 0, true)} countdown.`;
    showDesktopNotification('sst-cd', title, message);
  }

  function triggerPomoAlert(state, ev) {
    const now = Date.now();
    if (now - lastPomoAlertTs < 2000) return;
    lastPomoAlertTs = now;
    notifyPomodoro(state, ev);
    if (state.notify && state.notify.sound) {
      playChime(ev.finishedPhase);
    }
  }

  function triggerCountdownAlert(state, ev) {
    const now = Date.now();
    if (now - lastCountdownAlertTs < 2000) return;
    lastCountdownAlertTs = now;
    notifyCountdown(state, ev);
    if (state.notify && state.notify.sound) {
      playChime('focus');
    }
  }

  const SUPPORTED_TAB_PATTERNS = [
    'https://*.studystream.live/*',
    'https://studystream.live/*',
    'https://*.studystream.com/*',
    'https://*.studystream.app/*',
    'http://localhost/*',
    'http://127.0.0.1/*'
  ];

  async function reconnectOpenTabs() {
    if (!api.tabs || !api.scripting || typeof api.scripting.executeScript !== 'function') return;
    try {
      const tabs = await new Promise((resolve) => {
        api.tabs.query({ url: SUPPORTED_TAB_PATTERNS }, (res) => {
          void api.runtime.lastError;
          resolve(res || []);
        });
      });
      for (const tab of tabs) {
        if (!tab || !tab.id) continue;
        api.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ['content_bridge.js'],
          world: 'ISOLATED'
        }).catch(() => {});
      }
    } catch (_) {}
  }

  async function bootAndSync() {
    const res = await storageGet(SST.STORAGE_KEY);
    const hasExisting = Boolean(res && res[SST.STORAGE_KEY]);
    const state = SST.mergeState(res && res[SST.STORAGE_KEY]);
    const rec = SST.reconcile(state, Date.now());
    if (rec.archivedDay) {
      await archiveDay(rec.archivedDay);
    }
    if (!hasExisting || rec.dirty) {
      await saveState(state);
    }
    syncAllAlarms(state);
    reconnectOpenTabs();
  }

  if (api.runtime && api.runtime.onInstalled) {
    api.runtime.onInstalled.addListener(() => {
      bootAndSync();
    });
  }

  if (api.runtime && api.runtime.onStartup) {
    api.runtime.onStartup.addListener(() => {
      bootAndSync();
    });
  }

  // Keep Pomodoro/Countdown alarms, Chrome badge, and macOS Menu Bar app in sync whenever state changes
  if (api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[SST.STORAGE_KEY]) return;
      const oldVal = changes[SST.STORAGE_KEY].oldValue;
      const oldP = oldVal && oldVal.pomodoro;
      const oldCd = oldVal && oldVal.countdown;
      const newVal = changes[SST.STORAGE_KEY].newValue;
      if (!newVal) return;
      const merged = SST.mergeState(newVal);
      const newP = merged.pomodoro;
      const newCd = merged.countdown;

      const prevRunning = Boolean(oldP && oldP.running);
      const prevEndAt = oldP ? oldP.endAt : null;
      if (prevRunning !== Boolean(newP.running) || prevEndAt !== newP.endAt) {
        syncPomoAlarm(merged);
      }

      const prevCdSig = oldCd
        ? `${oldCd.kind}|${Boolean(oldCd.running)}|${oldCd.endAt || ''}|${oldCd.targetAt || ''}|${Boolean(oldCd.completed)}`
        : '';
      const newCdSig = `${newCd.kind}|${Boolean(newCd.running)}|${newCd.endAt || ''}|${newCd.targetAt || ''}|${Boolean(newCd.completed)}`;
      if (prevCdSig !== newCdSig) {
        syncCountdownAlarm(merged);
      }

      syncExternalUI(merged);
    });
  }

  if (api.alarms && api.alarms.onAlarm) {
    api.alarms.onAlarm.addListener(async (alarm) => {
      if (!alarm) return;
      if (alarm.name === ALARM_POMO) {
        const state = await loadState();
        const now = Date.now();
        const p = state.pomodoro;
        // Guard against alarms firing a fraction of a second early
        const effectiveNow = (p.running && p.endAt && p.endAt - now <= 600) ? p.endAt : now;
        const rec = SST.reconcile(state, effectiveNow);
        if (rec.archivedDay) {
          await archiveDay(rec.archivedDay);
        }
        if (rec.dirty) {
          await saveState(state);
        }
        syncPomoAlarm(state);
        syncCountdownAlarm(state);
        syncExternalUI(state);
        if (rec.pomodoroEvent) {
          triggerPomoAlert(state, rec.pomodoroEvent);
        }
        if (rec.countdownEvent) {
          triggerCountdownAlert(state, rec.countdownEvent);
        }
      } else if (alarm.name === ALARM_COUNTDOWN) {
        const state = await loadState();
        const now = Date.now();
        const cd = state.countdown;
        let effectiveNow = now;
        if (cd && cd.kind === 'duration' && cd.running && cd.endAt && cd.endAt - now <= 600) {
          effectiveNow = cd.endAt;
        } else if (cd && cd.kind === 'date' && cd.targetAt && !cd.completed && cd.targetAt - now <= 600) {
          effectiveNow = cd.targetAt;
        }
        const rec = SST.reconcile(state, effectiveNow);
        if (rec.archivedDay) {
          await archiveDay(rec.archivedDay);
        }
        if (rec.dirty) {
          await saveState(state);
        }
        syncCountdownAlarm(state);
        syncExternalUI(state);
        if (rec.countdownEvent) {
          triggerCountdownAlert(state, rec.countdownEvent);
        }
      } else if (alarm.name === ALARM_BADGE) {
        const state = await loadState();
        syncExternalUI(state);
      } else if (alarm.name === ALARM_MIDNIGHT) {
        const state = await loadState();
        const rec = SST.reconcile(state, Date.now());
        if (rec.archivedDay) {
          await archiveDay(rec.archivedDay);
        }
        if (rec.dirty) {
          await saveState(state);
        }
        syncExternalUI(state);
        scheduleMidnightAlarm();
      }
    });
  }

  if (api.commands && api.commands.onCommand) {
    api.commands.onCommand.addListener(async (command) => {
      const state = await loadState();
      const now = Date.now();

      if (command === 'toggle-timer') {
        const rec = SST.toggleStartPauseState(state, now);
        if (rec.archivedDay) await archiveDay(rec.archivedDay);
        await saveState(state);
        syncPomoAlarm(state);
        syncCountdownAlarm(state);
      } else if (command === 'reset-timer') {
        const rec = SST.reconcile(state, now);
        if (rec.archivedDay) await archiveDay(rec.archivedDay);
        const snapshot = SST.resetActiveTimer(state, now);
        await storageSet({
          [SST.STORAGE_KEY]: state,
          [SST.UNDO_KEY]: snapshot
        });
        syncPomoAlarm(state);
        syncCountdownAlarm(state);
      } else if (command === 'toggle-overlay') {
        state.overlay.enabled = !state.overlay.enabled;
        await saveState(state);
      }
    });
  }

  if (api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.type === 'TEST_CHIME') {
        playChime('focus');
        loadState().then((st) => {
          if (st && st.notify && st.notify.enabled) {
            showDesktopNotification('sst-test', 'StudyStream Timer', 'Desktop notifications and chime are working!');
          }
        });
        if (typeof sendResponse === 'function') sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'POMO_EVENT' && msg.event) {
        loadState().then((st) => triggerPomoAlert(st, msg.event));
        if (typeof sendResponse === 'function') sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'COUNTDOWN_EVENT' && msg.event) {
        loadState().then((st) => triggerCountdownAlert(st, msg.event));
        if (typeof sendResponse === 'function') sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'SYNC_MENUBAR') {
        loadState().then((st) => syncExternalUI(st));
        if (typeof sendResponse === 'function') sendResponse({ ok: true });
        return false;
      }
      if (msg && msg.type === 'GET_MENUBAR_STATUS') {
        checkMenuBarHealth().then((connected) => {
          if (typeof sendResponse === 'function') sendResponse({ connected });
        });
        return true;
      }
    });
  }
})();
