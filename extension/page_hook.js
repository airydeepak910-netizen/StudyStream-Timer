(() => {
  'use strict';

  const SST = globalThis.__SST_CORE__;
  const SSTRender = globalThis.__SST_RENDER__;
  if (!SST || !SSTRender) return;

  if (window.__SST_HOOK_INSTALLED__) return;
  window.__SST_HOOK_INSTALLED__ = true;
  window.__SST_HOOK_VERSION__ = SST.HOOK_VERSION;

  const BRIDGE_SOURCE = 'sst-bridge';
  const HOOK_SOURCE = 'sst-hook';

  let state = SST.createDefaultState();
  let bgPhotoImg = null;
  let bgPhotoToken = '';
  const activePipelines = new Set();

  let stateReady = false;
  let resolveStateReady = null;
  const stateReadyPromise = new Promise((resolve) => {
    resolveStateReady = resolve;
  });

  function markStateReady() {
    if (stateReady) return;
    stateReady = true;
    if (resolveStateReady) {
      resolveStateReady();
      resolveStateReady = null;
    }
  }

  function waitForInitialState() {
    if (stateReady) return Promise.resolve();
    return Promise.race([
      stateReadyPromise,
      new Promise((resolve) => window.setTimeout(resolve, 120))
    ]);
  }

  function createHeartbeat(callback, intervalMs) {
    // Blob Worker avoids Chrome background-tab timer throttling when tab is hidden
    try {
      const code = `setInterval(() => postMessage(0), ${intervalMs});`;
      const blob = new Blob([code], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.onmessage = callback;
      return () => {
        try { worker.terminate(); } catch (_) {}
        try { URL.revokeObjectURL(url); } catch (_) {}
      };
    } catch (_) {
      const id = window.setInterval(callback, intervalMs);
      return () => window.clearInterval(id);
    }
  }

  function loadBgPhoto(payload) {
    if (!payload || typeof payload !== 'object' || !payload.dataUrl) {
      bgPhotoImg = null;
      bgPhotoToken = '';
      for (const p of activePipelines) {
        p.invalidateBg();
        p.drawFrame();
      }
      return;
    }

    const token = `${payload.updatedAt || ''}:${payload.dataUrl.length}`;
    if (token === bgPhotoToken && bgPhotoImg) return;

    const img = new Image();
    img.onload = () => {
      bgPhotoImg = img;
      bgPhotoToken = token;
      for (const p of activePipelines) {
        p.invalidateBg();
        p.drawFrame();
      }
    };
    img.onerror = () => {
      bgPhotoImg = null;
      bgPhotoToken = '';
      for (const p of activePipelines) {
        p.invalidateBg();
        p.drawFrame();
      }
    };
    img.src = payload.dataUrl;
  }

  function parseDimension(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (val && typeof val === 'object') {
      for (const key of ['exact', 'ideal', 'max', 'min']) {
        if (typeof val[key] === 'number' && Number.isFinite(val[key])) {
          return val[key];
        }
      }
    }
    return 0;
  }

  function resolvePhotoDimensions(videoConstraints) {
    let w = 1280;
    let h = 720;
    if (videoConstraints && typeof videoConstraints === 'object') {
      const cw = parseDimension(videoConstraints.width);
      const ch = parseDimension(videoConstraints.height);
      if (cw > 0 && ch > 0) {
        w = cw;
        h = ch;
      } else if (cw > 0) {
        w = cw;
        h = Math.round((cw * 9) / 16);
      } else if (ch > 0) {
        h = ch;
        w = Math.round((ch * 16) / 9);
      }
    }
    w = Math.round(SST.clamp(w, 320, 1920, 1280));
    h = Math.round(SST.clamp(h, 180, 1080, 720));
    return { width: w, height: h };
  }

  function publishCameraStatus() {
    let width = 0;
    let height = 0;
    let sourceMode = (state.overlay && state.overlay.sourceMode === 'photo') ? 'photo' : 'camera';
    for (const p of activePipelines) {
      width = p.canvas.width;
      height = p.canvas.height;
      sourceMode = p.getMode();
      break;
    }
    try {
      window.postMessage({
        source: HOOK_SOURCE,
        type: 'CAMERA_STATUS',
        active: activePipelines.size > 0,
        count: activePipelines.size,
        width,
        height,
        sourceMode,
        hookVersion: window.__SST_HOOK_VERSION__ || SST.HOOK_VERSION
      }, '*');
    } catch (_) {}
  }

  function createStreamPipeline(opts) {
    const initialMode = opts.initialMode === 'photo' ? 'photo' : 'camera';
    const videoConstraints = opts.videoConstraints;
    const origGetUserMedia = opts.origGetUserMedia;
    const audioTracks = opts.audioTracks || [];

    let rawTrack = null;
    let onRawEnded = null;
    let video = null;
    let currentMode = initialMode;
    let acquiringCamera = false;
    let modeVersion = 0;

    let initialW = 1280;
    let initialH = 720;
    let fps = 24;

    if (opts.rawVideoTrack) {
      const rawSettings = typeof opts.rawVideoTrack.getSettings === 'function'
        ? opts.rawVideoTrack.getSettings()
        : {};
      initialW = rawSettings.width || 1280;
      initialH = rawSettings.height || 720;
      fps = Math.min(30, Math.max(15, Math.round(rawSettings.frameRate || 24)));
    } else {
      const dims = resolvePhotoDimensions(videoConstraints);
      initialW = dims.width;
      initialH = dims.height;
      fps = 24;
    }

    const canvas = document.createElement('canvas');
    canvas.width = initialW;
    canvas.height = initialH;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
    const overlayRenderer = SSTRender.createOverlayRenderer();
    const bgRenderer = SSTRender.createBackgroundRenderer();

    const cameraFrameInterval = Math.max(40, Math.round(1000 / fps));
    const photoVisibleInterval = 250; // 4fps light keepalive + instant on state changes
    const photoHiddenInterval = 500;  // 2fps background tab cadence

    let stopped = false;
    let lastDrawTs = 0;
    let rvfcId = null;
    let stopWorkerHeartbeat = null;
    let visibleWatchdogId = null;

    const mountVideo = (vid) => {
      const root = document.body || document.documentElement;
      if (root && !vid.isConnected) {
        root.appendChild(vid);
      }
    };

    const ensureVideoElement = () => {
      if (video) return video;
      const vid = document.createElement('video');
      vid.muted = true;
      vid.playsInline = true;
      vid.autoplay = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('muted', '');
      vid.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0.01;pointer-events:none;left:0;top:0;z-index:-2147483647;';
      mountVideo(vid);
      if (!vid.isConnected) {
        document.addEventListener('DOMContentLoaded', () => {
          if (!stopped && video === vid) mountVideo(vid);
        }, { once: true });
      }
      video = vid;
      return vid;
    };

    const cancelRvfc = () => {
      if (rvfcId !== null && video && typeof video.cancelVideoFrameCallback === 'function') {
        try { video.cancelVideoFrameCallback(rvfcId); } catch (_) {}
      }
      rvfcId = null;
    };

    const drawFrame = () => {
      if (stopped || !ctx || canvas.width <= 0 || canvas.height <= 0) return;

      if (currentMode === 'photo') {
        bgRenderer.draw(ctx, canvas.width, canvas.height, state.overlay, bgPhotoImg, bgPhotoToken);
        overlayRenderer.draw(ctx, canvas.width, canvas.height, state, Date.now(), SST);
        lastDrawTs = performance.now();
        return;
      }

      if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          bgRenderer.invalidate();
          publishCameraStatus();
        }
        if (state.overlay && state.overlay.mirrorCamera) {
          ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        }
        overlayRenderer.draw(ctx, canvas.width, canvas.height, state, Date.now(), SST);
        lastDrawTs = performance.now();
      } else if (acquiringCamera) {
        // Keep the photo background visible while transitioning Photo -> Live Camera
        bgRenderer.draw(ctx, canvas.width, canvas.height, state.overlay, bgPhotoImg, bgPhotoToken);
        overlayRenderer.draw(ctx, canvas.width, canvas.height, state, Date.now(), SST);
        lastDrawTs = performance.now();
      }
    };

    const scheduleVideoCallback = () => {
      if (stopped || currentMode !== 'camera' || !video || typeof video.requestVideoFrameCallback !== 'function') {
        return;
      }
      rvfcId = video.requestVideoFrameCallback(() => {
        if (stopped || currentMode !== 'camera') return;
        drawFrame();
        scheduleVideoCallback();
      });
    };

    const stopWorkerNow = () => {
      if (stopWorkerHeartbeat) {
        stopWorkerHeartbeat();
        stopWorkerHeartbeat = null;
      }
    };

    const stopVisibleWatchdog = () => {
      if (visibleWatchdogId !== null) {
        window.clearInterval(visibleWatchdogId);
        visibleWatchdogId = null;
      }
    };

    const watchdogTick = () => {
      if (stopped) return;
      if (currentMode === 'photo' || !rawTrack) {
        drawFrame();
        return;
      }
      const hasRvfc = Boolean(video && typeof video.requestVideoFrameCallback === 'function');
      if (!hasRvfc || performance.now() - lastDrawTs > cameraFrameInterval * 1.45) {
        drawFrame();
      }
    };

    // Visible tab: plain setInterval (zero Blob Worker RAM).
    // Hidden tab: swap to Blob Worker heartbeat so background throttling won't freeze timer/feed.
    const restartHeartbeat = () => {
      if (stopped) return;
      stopWorkerNow();
      stopVisibleWatchdog();
      const isPhoto = currentMode === 'photo' || !rawTrack;
      if (document.hidden) {
        const interval = isPhoto ? photoHiddenInterval : cameraFrameInterval;
        stopWorkerHeartbeat = createHeartbeat(watchdogTick, interval);
      } else {
        const interval = isPhoto ? photoVisibleInterval : cameraFrameInterval;
        visibleWatchdogId = window.setInterval(watchdogTick, interval);
        drawFrame();
      }
    };

    const onVisibilityChange = () => {
      restartHeartbeat();
    };

    const detachRawTrack = (stopHardware) => {
      cancelRvfc();
      if (rawTrack) {
        if (onRawEnded) {
          try { rawTrack.removeEventListener('ended', onRawEnded); } catch (_) {}
          onRawEnded = null;
        }
        if (stopHardware) {
          try { rawTrack.stop(); } catch (_) {}
        }
        rawTrack = null;
      }
      if (video) {
        try { video.pause(); } catch (_) {}
        video.srcObject = null;
        if (video.parentNode) {
          try { video.parentNode.removeChild(video); } catch (_) {}
        }
        video = null;
      }
    };

    const attachRawTrack = (track) => {
      if (!track || stopped) return;
      detachRawTrack(false);
      rawTrack = track;
      onRawEnded = () => {
        cleanup();
        try { outVideoTrack.stop(); } catch (_) {}
      };
      rawTrack.addEventListener('ended', onRawEnded);

      const vid = ensureVideoElement();
      vid.srcObject = new MediaStream([rawTrack]);
      vid.addEventListener('loadeddata', () => {
        drawFrame();
      }, { once: true });
      vid.play().catch(() => {});
      if (vid.readyState >= 2) {
        drawFrame();
      }
      scheduleVideoCallback();
    };

    const syncSourceMode = (desiredMode) => {
      if (stopped) return;
      const targetMode = desiredMode === 'photo' ? 'photo' : 'camera';
      if (targetMode === currentMode && (targetMode === 'photo' || rawTrack || acquiringCamera)) {
        drawFrame();
        return;
      }

      modeVersion += 1;
      const myVer = modeVersion;

      if (targetMode === 'photo') {
        currentMode = 'photo';
        acquiringCamera = false;
        // Release hardware webcam immediately so camera LED turns off & CPU drops
        detachRawTrack(true);
        bgRenderer.invalidate();
        restartHeartbeat();
        drawFrame();
        publishCameraStatus();
        return;
      }

      // Switching from Photo -> Live Camera seamlessly on the same WebRTC track
      currentMode = 'camera';
      if (rawTrack) {
        restartHeartbeat();
        scheduleVideoCallback();
        drawFrame();
        publishCameraStatus();
        return;
      }

      if (typeof origGetUserMedia !== 'function') {
        currentMode = 'photo';
        drawFrame();
        publishCameraStatus();
        return;
      }

      acquiringCamera = true;
      drawFrame();
      origGetUserMedia({ video: videoConstraints || true, audio: false })
        .then((camStream) => {
          acquiringCamera = false;
          const nextTrack = camStream && camStream.getVideoTracks()[0];
          if (stopped || modeVersion !== myVer || currentMode !== 'camera') {
            if (camStream) {
              camStream.getTracks().forEach((t) => {
                try { t.stop(); } catch (_) {}
              });
            }
            return;
          }
          if (!nextTrack) {
            currentMode = 'photo';
            restartHeartbeat();
            drawFrame();
            publishCameraStatus();
            return;
          }
          attachRawTrack(nextTrack);
          restartHeartbeat();
          drawFrame();
          publishCameraStatus();
        })
        .catch(() => {
          acquiringCamera = false;
          if (stopped || modeVersion !== myVer) return;
          // No physical camera available or blocked — stay gracefully on photo background
          currentMode = 'photo';
          restartHeartbeat();
          drawFrame();
          publishCameraStatus();
        });
    };

    if (opts.rawVideoTrack && initialMode === 'camera') {
      attachRawTrack(opts.rawVideoTrack);
    }

    // Paint initial frame before capturing stream so the very first frame is never black
    drawFrame();

    const capturedStream = canvas.captureStream(fps);
    const outVideoTrack = capturedStream.getVideoTracks()[0];

    // Re-draw right after captureStream so WebRTC / <video> receives an immediate frame
    drawFrame();
    window.setTimeout(() => {
      if (!stopped) drawFrame();
    }, 60);

    document.addEventListener('visibilitychange', onVisibilityChange);
    restartHeartbeat();

    const pipeline = {
      canvas,
      outVideoTrack,
      drawFrame,
      syncSourceMode,
      invalidateBg: () => bgRenderer.invalidate(),
      getMode: () => currentMode
    };
    activePipelines.add(pipeline);
    publishCameraStatus();

    const cleanup = () => {
      if (stopped) return;
      stopped = true;
      modeVersion += 1;
      activePipelines.delete(pipeline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stopWorkerNow();
      stopVisibleWatchdog();
      detachRawTrack(false);
      overlayRenderer.dispose();
      bgRenderer.dispose();
      canvas.width = 0;
      canvas.height = 0;
      publishCameraStatus();
    };

    let refCount = 0;

    function attachTrackWrappers(track) {
      refCount += 1;
      let trackStopped = false;

      const origStop = track.stop.bind(track);
      track.stop = () => {
        if (!trackStopped) {
          trackStopped = true;
          refCount = Math.max(0, refCount - 1);
          if (refCount === 0) {
            const trackToStop = rawTrack;
            cleanup();
            if (trackToStop) {
              try { trackToStop.stop(); } catch (_) {}
            }
          }
        }
        origStop();
      };

      const origClone = typeof track.clone === 'function' ? track.clone.bind(track) : null;
      if (origClone) {
        track.clone = () => attachTrackWrappers(origClone());
      }

      const origGetSettings = track.getSettings ? track.getSettings.bind(track) : () => ({});
      track.getSettings = () => {
        const base = origGetSettings();
        const raw = (rawTrack && typeof rawTrack.getSettings === 'function')
          ? rawTrack.getSettings()
          : {};
        return Object.assign({}, raw, base, {
          width: canvas.width,
          height: canvas.height,
          frameRate: fps,
          deviceId: raw.deviceId || 'sst-photo-cam',
          groupId: raw.groupId || 'sst-photo',
          facingMode: raw.facingMode || 'user'
        });
      };

      track.getCapabilities = () => {
        if (rawTrack && typeof rawTrack.getCapabilities === 'function') {
          return rawTrack.getCapabilities();
        }
        return {
          deviceId: 'sst-photo-cam',
          facingMode: ['user'],
          width: { min: 320, max: 1920 },
          height: { min: 180, max: 1080 },
          frameRate: { min: 1, max: 30 }
        };
      };

      track.getConstraints = () => {
        if (rawTrack && typeof rawTrack.getConstraints === 'function') {
          return rawTrack.getConstraints();
        }
        return (videoConstraints && typeof videoConstraints === 'object') ? Object.assign({}, videoConstraints) : {};
      };

      track.applyConstraints = (c) => {
        if (rawTrack && typeof rawTrack.applyConstraints === 'function') {
          return rawTrack.applyConstraints(c);
        }
        if (c && typeof c === 'object' && !stopped) {
          const cw = parseDimension(c.width);
          const ch = parseDimension(c.height);
          if (cw > 0 || ch > 0) {
            const dims = resolvePhotoDimensions(c);
            canvas.width = dims.width;
            canvas.height = dims.height;
            bgRenderer.invalidate();
            drawFrame();
            publishCameraStatus();
          }
        }
        return Promise.resolve();
      };

      return track;
    }

    attachTrackWrappers(outVideoTrack);

    const outStream = new MediaStream();
    outStream.addTrack(outVideoTrack);
    for (const audioTrack of audioTracks) {
      outStream.addTrack(audioTrack);
    }

    return outStream;
  }

  function installMediaPatch() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return;
    }

    const proto = typeof MediaDevices !== 'undefined' && MediaDevices.prototype
      ? MediaDevices.prototype
      : Object.getPrototypeOf(navigator.mediaDevices);

    const origFn = (proto && typeof proto.getUserMedia === 'function')
      ? proto.getUserMedia
      : navigator.mediaDevices.getUserMedia;

    async function patchedGetUserMedia(constraints) {
      const wantsVideo = Boolean(constraints && constraints.video);
      if (!wantsVideo) {
        return origFn.call(this || navigator.mediaDevices, constraints);
      }

      await waitForInitialState();

      const wantPhoto = Boolean(state.overlay && state.overlay.sourceMode === 'photo');
      if (wantPhoto) {
        let audioTracks = [];
        if (constraints && constraints.audio) {
          const audioStream = await origFn.call(this || navigator.mediaDevices, {
            audio: constraints.audio,
            video: false
          });
          audioTracks = audioStream ? audioStream.getAudioTracks() : [];
        }
        try {
          const synthetic = createStreamPipeline({
            rawVideoTrack: null,
            audioTracks,
            videoConstraints: constraints.video,
            origGetUserMedia: (c) => origFn.call(navigator.mediaDevices, c),
            initialMode: 'photo'
          });
          const wt = synthetic.getVideoTracks()[0];
          if (wt) wt.__sstWrapped = true;
          return synthetic;
        } catch (err) {
          console.warn('[StudyStream Timer] Photo background fallback to camera:', err);
        }
      }

      const stream = await origFn.call(this || navigator.mediaDevices, constraints);
      if (!stream || stream.getVideoTracks().length === 0) {
        return stream;
      }
      const firstTrack = stream.getVideoTracks()[0];
      if (firstTrack && firstTrack.__sstWrapped) {
        return stream;
      }
      try {
        const wrapped = createStreamPipeline({
          rawVideoTrack: firstTrack,
          audioTracks: stream.getAudioTracks(),
          videoConstraints: constraints.video,
          origGetUserMedia: (c) => origFn.call(navigator.mediaDevices, c),
          initialMode: 'camera'
        });
        const wt = wrapped.getVideoTracks()[0];
        if (wt) wt.__sstWrapped = true;
        return wrapped;
      } catch (err) {
        console.warn('[StudyStream Timer] Overlay fallback to raw camera:', err);
        return stream;
      }
    }

    if (proto && typeof proto.getUserMedia === 'function') {
      try { proto.getUserMedia = patchedGetUserMedia; } catch (_) {}
    }
    try {
      navigator.mediaDevices.getUserMedia = patchedGetUserMedia.bind(navigator.mediaDevices);
    } catch (_) {}

    // If the user has no physical webcam on their machine and turns on Photo Only mode,
    // expose a virtual camera device entry so StudyStream enables the camera toggle.
    const origEnum = (proto && typeof proto.enumerateDevices === 'function')
      ? proto.enumerateDevices
      : (typeof navigator.mediaDevices.enumerateDevices === 'function' ? navigator.mediaDevices.enumerateDevices : null);

    if (origEnum) {
      async function patchedEnumerateDevices() {
        await waitForInitialState();
        const devices = await origEnum.call(this || navigator.mediaDevices);
        if (state.overlay && state.overlay.sourceMode === 'photo') {
          const hasCam = Array.isArray(devices) && devices.some((d) => d && d.kind === 'videoinput');
          if (!hasCam) {
            const virtualCam = {
              deviceId: 'sst-photo-cam',
              kind: 'videoinput',
              label: 'StudyStream Photo Background',
              groupId: 'sst-photo',
              toJSON() {
                return {
                  deviceId: this.deviceId,
                  kind: this.kind,
                  label: this.label,
                  groupId: this.groupId
                };
              }
            };
            return Array.isArray(devices) ? devices.concat([virtualCam]) : [virtualCam];
          }
        }
        return devices;
      }

      if (proto && typeof proto.enumerateDevices === 'function') {
        try { proto.enumerateDevices = patchedEnumerateDevices; } catch (_) {}
      }
      try {
        navigator.mediaDevices.enumerateDevices = patchedEnumerateDevices.bind(navigator.mediaDevices);
      } catch (_) {}
    }
  }

  installMediaPatch();

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== BRIDGE_SOURCE) return;
    if (event.data.type === 'STATE') {
      if (event.data.payload) {
        state = SST.mergeState(event.data.payload);
      }
      markStateReady();
      const desiredMode = (state.overlay && state.overlay.sourceMode === 'photo') ? 'photo' : 'camera';
      for (const p of activePipelines) {
        p.syncSourceMode(desiredMode);
        p.drawFrame();
      }
    } else if (event.data.type === 'BG_PHOTO') {
      loadBgPhoto(event.data.payload);
    } else if (event.data.type === 'QUERY_CAMERA') {
      publishCameraStatus();
    }
  });

  try {
    window.postMessage({ source: HOOK_SOURCE, type: 'REQUEST_STATE' }, '*');
  } catch (_) {}
})();
