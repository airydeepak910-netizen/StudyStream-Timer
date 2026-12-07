(() => {
  'use strict';

  if (window.__SST_BRIDGE_INSTALLED__) return;
  window.__SST_BRIDGE_INSTALLED__ = true;

  const STORAGE_KEY = 'sst_state_v1';
  const BG_PHOTO_KEY = 'sst_bg_photo_v1';
  const BRIDGE_SOURCE = 'sst-bridge';
  const HOOK_SOURCE = 'sst-hook';
  const isTopFrame = window === window.top;

  let lastCameraStatus = {
    active: false,
    count: 0,
    width: 0,
    height: 0,
    sourceMode: 'camera',
    hookVersion: null
  };
  let pendingResponders = [];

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

  function pushStateToPage(state) {
    try {
      window.postMessage({
        source: BRIDGE_SOURCE,
        type: 'STATE',
        payload: state || null
      }, '*');
    } catch (_) {}
  }

  function pushBgPhotoToPage(photo) {
    try {
      window.postMessage({
        source: BRIDGE_SOURCE,
        type: 'BG_PHOTO',
        payload: photo || null
      }, '*');
    } catch (_) {}
  }

  function loadAndPushAll() {
    storageGet([STORAGE_KEY, BG_PHOTO_KEY]).then((result) => {
      const res = result || {};
      pushBgPhotoToPage(res[BG_PHOTO_KEY] || null);
      pushStateToPage(res[STORAGE_KEY] || null);
    });
  }

  function flushPendingIfActive() {
    if (!lastCameraStatus.active || pendingResponders.length === 0) return;
    const list = pendingResponders;
    pendingResponders = [];
    for (const finish of list) {
      finish(lastCameraStatus);
    }
  }

  // Push saved photo + state immediately and query any already-active page_hook
  loadAndPushAll();
  try {
    window.postMessage({ source: BRIDGE_SOURCE, type: 'QUERY_CAMERA' }, '*');
  } catch (_) {}

  const api = typeof browser !== 'undefined' ? browser : chrome;

  // Live-sync any updates from popup, photo picker, or background
  if (api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes[BG_PHOTO_KEY]) {
        pushBgPhotoToPage(changes[BG_PHOTO_KEY].newValue || null);
      }
      if (changes[STORAGE_KEY] && changes[STORAGE_KEY].newValue) {
        pushStateToPage(changes[STORAGE_KEY].newValue);
      }
    });
  }

  // Listen to messages from page_hook.js
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== HOOK_SOURCE) return;
    if (event.data.type === 'REQUEST_STATE') {
      loadAndPushAll();
    } else if (event.data.type === 'CAMERA_STATUS') {
      lastCameraStatus = {
        active: Boolean(event.data.active),
        count: Number(event.data.count) || 0,
        width: Number(event.data.width) || 0,
        height: Number(event.data.height) || 0,
        sourceMode: event.data.sourceMode === 'photo' ? 'photo' : 'camera',
        hookVersion: event.data.hookVersion || '1.0'
      };
      flushPendingIfActive();
    }
  });

  // Respond to popup camera status queries without inactive child iframes
  // racing ahead of whichever frame owns the live stream.
  if (api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (!msg || msg.type !== 'GET_CAMERA_STATUS') return;

      try {
        window.postMessage({ source: BRIDGE_SOURCE, type: 'QUERY_CAMERA' }, '*');
      } catch (_) {}

      if (lastCameraStatus.active) {
        if (typeof sendResponse === 'function') sendResponse(lastCameraStatus);
        return false;
      }

      let settled = false;
      const finish = (status) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (typeof sendResponse === 'function') sendResponse(status);
      };

      pendingResponders.push(finish);
      const timer = setTimeout(() => {
        const idx = pendingResponders.indexOf(finish);
        if (idx !== -1) pendingResponders.splice(idx, 1);
        // Only the top frame replies with inactive status; inactive child iframes stay quiet
        if (isTopFrame) {
          finish(lastCameraStatus);
        }
      }, 65);

      return true;
    });
  }
})();
