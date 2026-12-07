(() => {
  'use strict';

  const SST = globalThis.__SST_CORE__;
  const SSTRender = globalThis.__SST_RENDER__;
  if (!SST || !SSTRender) return;

  const api = typeof browser !== 'undefined' ? browser : (typeof chrome !== 'undefined' ? chrome : null);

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

  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const canvas = document.getElementById('previewCanvas');
  const ctx = canvas.getContext('2d');
  const photoNameEl = document.getElementById('photoName');
  const dimCheck = document.getElementById('dimCheck');
  const statusMsg = document.getElementById('statusMsg');
  const chooseBtn = document.getElementById('chooseBtn');
  const removeBtn = document.getElementById('removeBtn');
  const doneBtn = document.getElementById('doneBtn');

  const overlayRenderer = SSTRender.createOverlayRenderer();
  let state = SST.createDefaultState();
  let photoMeta = null;
  let photoImg = null;

  function setStatus(text, kind) {
    statusMsg.textContent = text || '';
    statusMsg.className = 'status' + (kind ? ` ${kind}` : '');
  }

  function renderPreview() {
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const previewOverlay = Object.assign({}, state.overlay, {
      sourceMode: 'photo',
      bgPreset: photoImg ? 'custom' : (state.overlay.bgPreset === 'custom' ? 'midnight' : state.overlay.bgPreset)
    });
    const previewState = Object.assign({}, state, {
      overlay: Object.assign({}, previewOverlay, { enabled: true })
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (previewOverlay.mirrorText) {
      ctx.setTransform(-1, 0, 0, 1, w, 0);
    }
    SSTRender.drawPhotoBackground(ctx, w, h, previewOverlay, photoImg);
    overlayRenderer.draw(ctx, w, h, previewState, Date.now(), SST);
    ctx.restore();

    const hasPhoto = Boolean(photoMeta && photoMeta.dataUrl);
    dropzone.classList.toggle('has-photo', hasPhoto);
    removeBtn.classList.toggle('hidden', !hasPhoto);
    photoNameEl.textContent = hasPhoto
      ? `${photoMeta.name || 'Custom photo'} (${photoMeta.width}×${photoMeta.height})`
      : 'Using built-in background (pick a photo to customize)';
  }

  function loadImageFromMeta(meta) {
    photoMeta = meta && meta.dataUrl ? meta : null;
    if (!photoMeta) {
      photoImg = null;
      renderPreview();
      return;
    }
    const img = new Image();
    img.onload = () => {
      photoImg = img;
      renderPreview();
    };
    img.onerror = () => {
      photoImg = null;
      renderPreview();
    };
    img.src = photoMeta.dataUrl;
  }

  async function applyFile(file) {
    if (!file) return;
    setStatus('Processing photo…');
    try {
      const encoded = await SSTRender.encodePhotoFile(file, {
        maxWidth: 1280,
        maxHeight: 720,
        quality: 0.85
      });
      // Reload latest state so we never clobber a running timer
      const latest = await storageGet(SST.STORAGE_KEY);
      if (latest && latest[SST.STORAGE_KEY]) {
        state = SST.mergeState(latest[SST.STORAGE_KEY]);
      }
      state.overlay.sourceMode = 'photo';
      state.overlay.bgPreset = 'custom';
      state.overlay.hasCustomPhoto = true;
      state.overlay.bgDim = dimCheck.checked;

      await storageSet({ [SST.BG_PHOTO_KEY]: encoded });
      await storageSet({ [SST.STORAGE_KEY]: state });

      loadImageFromMeta(encoded);
      setStatus('Photo applied live! Turn on camera in StudyStream (no webcam video is sent).', 'ok');
    } catch (err) {
      setStatus(err && err.message ? err.message : 'Failed to load photo.', 'err');
    }
  }

  chooseBtn.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (file) applyFile(file);
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) applyFile(file);
  });

  document.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          applyFile(file);
          return;
        }
      }
    }
  });

  dimCheck.addEventListener('change', async () => {
    const latest = await storageGet(SST.STORAGE_KEY);
    if (latest && latest[SST.STORAGE_KEY]) {
      state = SST.mergeState(latest[SST.STORAGE_KEY]);
    }
    state.overlay.bgDim = dimCheck.checked;
    await storageSet({ [SST.STORAGE_KEY]: state });
    renderPreview();
  });

  removeBtn.addEventListener('click', async () => {
    const latest = await storageGet(SST.STORAGE_KEY);
    if (latest && latest[SST.STORAGE_KEY]) {
      state = SST.mergeState(latest[SST.STORAGE_KEY]);
    }
    state.overlay.hasCustomPhoto = false;
    if (state.overlay.bgPreset === 'custom') {
      state.overlay.bgPreset = 'midnight';
    }
    await storageRemove(SST.BG_PHOTO_KEY);
    await storageSet({ [SST.STORAGE_KEY]: state });
    loadImageFromMeta(null);
    setStatus('Custom photo removed — using Midnight background.');
  });

  doneBtn.addEventListener('click', () => window.close());

  storageGet([SST.STORAGE_KEY, SST.BG_PHOTO_KEY]).then((res) => {
    if (res && res[SST.STORAGE_KEY]) {
      state = SST.mergeState(res[SST.STORAGE_KEY]);
    }
    dimCheck.checked = Boolean(state.overlay.bgDim);
    loadImageFromMeta(res && res[SST.BG_PHOTO_KEY]);
  });
})();
