(() => {
  'use strict';

  let audioCtx = null;

  function playSoftChime(phase) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      const now = audioCtx.currentTime;
      // Ascending gentle chime when Focus completes; softer descending chime when Break ends
      const notes = phase === 'focus' ? [523.25, 659.25] : [587.33, 440.0];

      notes.forEach((freq, idx) => {
        const start = now + idx * 0.16;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    } catch (_) {}
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.target === 'offscreen' && msg.type === 'PLAY_CHIME') {
      playSoftChime(msg.phase || 'focus');
      if (typeof sendResponse === 'function') sendResponse({ ok: true });
      return false;
    }
  });
})();
