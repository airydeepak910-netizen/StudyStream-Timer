(() => {
  'use strict';

  function getFontSpec(fontFamily, pxSize) {
    switch (fontFamily) {
      case 'din-condensed':
        return `700 ${Math.round(pxSize * 1.18)}px "DIN Condensed", "Avenir Next Condensed", sans-serif`;
      case 'din-alternate':
        return `700 ${pxSize}px "DIN Alternate", "InterDisplay", "Avenir Next", sans-serif`;
      case 'inter':
        return `800 ${pxSize}px "InterDisplay", "Inter", -apple-system, BlinkMacSystemFont, sans-serif`;
      case 'futura':
        return `700 ${pxSize}px Futura, "Avenir Next", sans-serif`;
      case 'avenir':
      case 'rounded':
      case 'sans':
        return `700 ${pxSize}px "Avenir Next", -apple-system, BlinkMacSystemFont, sans-serif`;
      case 'mono':
        return `700 ${pxSize}px "SF Mono", Menlo, Monaco, ui-monospace, monospace`;
      case 'serif':
        return `700 ${pxSize}px Georgia, Didot, serif`;
      case 'condensed':
        return `800 ${pxSize}px "Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif`;
      case 'impact':
      default:
        return `900 ${pxSize}px Impact, "Haettenschweiler", "Arial Narrow Bold", "Avenir Next Condensed", sans-serif`;
    }
  }

  function getCustomTextFontSpec(fontFamily, pxSize) {
    if (fontFamily === 'serif') {
      return `600 ${pxSize}px Georgia, Didot, serif`;
    }
    if (fontFamily === 'mono') {
      return `600 ${pxSize}px "SF Mono", Menlo, ui-monospace, monospace`;
    }
    return `600 ${pxSize}px "Inter", "Avenir Next", -apple-system, BlinkMacSystemFont, sans-serif`;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function lineColor(kind, fallbackColor) {
    if (kind === 'break') return '#7EE787';
    if (kind === 'longbreak') return '#5EEAD4';
    return fallbackColor;
  }

  /**
   * Computes fixed tabular glyph slots for a timer string so every digit (0-9)
   * occupies identical width (`maxDigitW`). This locks the pill/block width and
   * prevents any horizontal resize or wobble as seconds/minutes change.
   */
  function measureTabularText(ctx, text) {
    let maxDigitW = 0;
    for (let d = 0; d <= 9; d++) {
      const w = ctx.measureText(String(d)).width;
      if (w > maxDigitW) maxDigitW = w;
    }

    const slots = [];
    let totalW = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const isDigit = ch >= '0' && ch <= '9';
      const w = isDigit ? maxDigitW : ctx.measureText(ch).width;
      slots.push({ ch, cx: totalW + w / 2 });
      totalW += w;
    }
    return { totalW, slots };
  }

  function drawTabularText(ctx, layout, centerX, y, doStroke) {
    const startX = centerX - layout.totalW / 2;
    if (doStroke) {
      for (let i = 0; i < layout.slots.length; i++) {
        const s = layout.slots[i];
        ctx.strokeText(s.ch, startX + s.cx, y);
      }
      // Clear shadow before filling over the stroked outline for crisp edges
      const prevShadow = ctx.shadowColor;
      const prevBlur = ctx.shadowBlur;
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      for (let i = 0; i < layout.slots.length; i++) {
        const s = layout.slots[i];
        ctx.fillText(s.ch, startX + s.cx, y);
      }
      ctx.shadowColor = prevShadow;
      ctx.shadowBlur = prevBlur;
    } else {
      for (let i = 0; i < layout.slots.length; i++) {
        const s = layout.slots[i];
        ctx.fillText(s.ch, startX + s.cx, y);
      }
    }
  }

  /**
   * Creates a sprite-cached overlay renderer.
   * Expensive text measurement, shadowBlur, and path drawing only run when the
   * visible text/style/resolution changes (~1/sec or 1/min in H:M mode). Every
   * video frame only blits the cached small sprite via a single ctx.drawImage().
   */
  function createOverlayRenderer(options) {
    const opts = options || {};
    const minPx = Number(opts.minPx) || 16;
    const minCustomPx = Number(opts.minCustomPx) || 12;
    const minMetaPx = Number(opts.minMetaPx) || 11;

    let sprite = null;
    let sctx = null;
    let lastKey = '';
    let cachedBlockW = 0;
    let cachedBlockH = 0;
    let cachedSpriteW = 0;
    let cachedSpriteH = 0;

    function ensureSprite() {
      if (!sprite) {
        sprite = document.createElement('canvas');
        sctx = sprite.getContext('2d');
      }
      return sctx;
    }

    function paintSprite(model, width, height) {
      const ctx = ensureSprite();
      if (!ctx) return;

      const pxSize = Math.max(minPx, Math.round((height * model.fontSize) / 100));
      const customPx = Math.max(minCustomPx, Math.round(pxSize * 0.34));
      const metaPx = Math.max(minMetaPx, Math.round(pxSize * 0.26));

      ctx.font = getFontSpec(model.fontFamily, pxSize);
      const mainLayout = measureTabularText(ctx, model.mainText);
      let maxW = mainLayout.totalW;

      const measureLine = (line) => {
        const fs = line.kind === 'custom' ? customPx : metaPx;
        ctx.font = line.kind === 'custom'
          ? getCustomTextFontSpec(model.fontFamily, fs)
          : `800 ${fs}px "Inter", -apple-system, BlinkMacSystemFont, sans-serif`;
        // Normalize digits when measuring numeric sub-lines (e.g. TODAY 0:40:51)
        // so the pill/block never changes width as digits tick.
        const measureStr = line.kind === 'sub' ? line.text.replace(/[0-9]/g, '8') : line.text;
        const lw = ctx.measureText(measureStr).width;
        if (lw > maxW) maxW = lw;
        return { text: line.text, kind: line.kind, fs, h: Math.round(fs * 1.32) };
      };

      const topMeta = model.topLines.map(measureLine);
      const bottomMeta = model.bottomLines.map(measureLine);

      const textH = pxSize;
      const padX = Math.round(pxSize * 0.36);
      const padY = Math.round(pxSize * 0.22);
      const gap = Math.round(pxSize * 0.08);
      const topTotalH = topMeta.reduce((acc, l) => acc + l.h, 0) + (topMeta.length ? gap : 0);
      const bottomTotalH = bottomMeta.reduce((acc, l) => acc + l.h, 0) + (bottomMeta.length ? gap : 0);

      const barH = model.showGoalBar ? Math.max(3, Math.round(pxSize * 0.1)) : 0;
      const barBlockH = model.showGoalBar ? barH + Math.max(4, Math.round(pxSize * 0.14)) : 0;

      const blockW = Math.ceil(maxW + padX * 2);
      const blockH = Math.ceil(textH + topTotalH + bottomTotalH + barBlockH + padY * 2);

      const style = model.style;
      const shadowBlur = (style === 'shadow' || style === 'outline')
        ? Math.max(3, Math.round(pxSize * 0.16))
        : 0;
      const shadowOffY = (style === 'shadow' || style === 'outline')
        ? Math.max(1, Math.round(pxSize * 0.04))
        : 0;
      const outlineExtra = style === 'outline' ? Math.max(3, Math.round(pxSize * 0.12)) : 0;
      const bleed = Math.ceil(shadowBlur * 1.6 + shadowOffY + outlineExtra + 4);

      const spriteW = blockW + bleed * 2;
      const spriteH = blockH + bleed * 2;

      if (sprite.width !== spriteW || sprite.height !== spriteH) {
        sprite.width = spriteW;
        sprite.height = spriteH;
      } else {
        ctx.clearRect(0, 0, spriteW, spriteH);
      }

      cachedBlockW = blockW;
      cachedBlockH = blockH;
      cachedSpriteW = spriteW;
      cachedSpriteH = spriteH;

      ctx.save();
      ctx.translate(spriteW / 2, spriteH / 2);
      if (model.mirrorText) {
        ctx.scale(-1, 1);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (style === 'pill') {
        ctx.save();
        ctx.fillStyle = 'rgba(10, 12, 16, 0.62)';
        drawRoundedRect(ctx, -blockW / 2, -blockH / 2, blockW, blockH, Math.round(pxSize * 0.24));
        ctx.fill();
        ctx.restore();
      }

      if (shadowBlur > 0) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = shadowOffY;
      }

      const drawSecondaryLine = (line, yCenter) => {
        ctx.font = line.kind === 'custom'
          ? getCustomTextFontSpec(model.fontFamily, line.fs)
          : `800 ${line.fs}px "Inter", -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.fillStyle = lineColor(line.kind, model.color);
        if (style === 'outline') {
          ctx.lineWidth = Math.max(1.5, Math.round(line.fs * 0.16));
          ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
          ctx.lineJoin = 'round';
          ctx.strokeText(line.text, 0, yCenter);
        }
        ctx.fillText(line.text, 0, yCenter);
      };

      let cursorY = -blockH / 2 + padY;

      for (const line of topMeta) {
        drawSecondaryLine(line, cursorY + line.h / 2);
        cursorY += line.h;
      }
      if (topMeta.length) cursorY += gap;

      // Main timer digits (drawn in fixed-width tabular slots)
      const mainY = cursorY + textH / 2;
      ctx.font = getFontSpec(model.fontFamily, pxSize);
      ctx.fillStyle = model.color;
      if (style === 'outline') {
        ctx.lineWidth = Math.max(2, Math.round(pxSize * 0.1));
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
        ctx.lineJoin = 'round';
      }
      drawTabularText(ctx, mainLayout, 0, mainY, style === 'outline');
      cursorY += textH;

      // Optional daily goal progress bar (locked to fixed mainLayout.totalW)
      if (model.showGoalBar) {
        const barW = Math.max(40, Math.round(mainLayout.totalW));
        const barX = -barW / 2;
        const barY = cursorY + Math.max(3, Math.round(pxSize * 0.08));
        const r = barH / 2;

        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        drawRoundedRect(ctx, barX, barY, barW, barH, r);
        ctx.fill();

        const fillW = Math.max(model.goalRatio > 0 ? barH : 0, Math.round(barW * model.goalRatio));
        if (fillW > 0) {
          ctx.fillStyle = model.goalRatio >= 1 ? '#34D399' : model.color;
          drawRoundedRect(ctx, barX, barY, Math.min(barW, fillW), barH, r);
          ctx.fill();
        }
        ctx.restore();
        cursorY += barBlockH;
      }

      if (bottomMeta.length) cursorY += gap;
      for (const line of bottomMeta) {
        drawSecondaryLine(line, cursorY + line.h / 2);
        cursorY += line.h;
      }

      ctx.restore();
    }

    function draw(ctx, width, height, state, now, coreRef) {
      const core = coreRef || globalThis.__SST_CORE__;
      if (!core) return;
      const model = core.buildOverlayModel(state, now);
      if (!model) return;

      const cacheKey = `${model.key}|${width}x${height}`;
      if (cacheKey !== lastKey || !sprite) {
        paintSprite(model, width, height);
        lastKey = cacheKey;
      }

      if (!sprite || cachedSpriteW === 0 || cachedSpriteH === 0) return;

      const margin = Math.round(Math.min(width, height) * 0.02);
      const desiredCx = model.x * width;
      const desiredCy = model.y * height;
      const cx = Math.min(width - cachedBlockW / 2 - margin, Math.max(cachedBlockW / 2 + margin, desiredCx));
      const cy = Math.min(height - cachedBlockH / 2 - margin, Math.max(cachedBlockH / 2 + margin, desiredCy));

      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = model.opacity;
      ctx.drawImage(sprite, Math.round(cx - cachedSpriteW / 2), Math.round(cy - cachedSpriteH / 2));
      ctx.globalAlpha = prevAlpha;
    }

    function invalidate() {
      lastKey = '';
    }

    function dispose() {
      lastKey = '';
      if (sprite) {
        sprite.width = 0;
        sprite.height = 0;
        sprite = null;
        sctx = null;
      }
      cachedBlockW = 0;
      cachedBlockH = 0;
      cachedSpriteW = 0;
      cachedSpriteH = 0;
    }

    return { draw, invalidate, dispose };
  }

  function drawImageCover(ctx, img, width, height) {
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (iw <= 0 || ih <= 0 || width <= 0 || height <= 0) return false;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  function drawPresetBackground(ctx, width, height, presetKey) {
    const key = presetKey || 'midnight';
    const base = ctx.createLinearGradient(0, 0, width, height);

    if (key === 'warm') {
      base.addColorStop(0, '#18110c');
      base.addColorStop(0.55, '#281c14');
      base.addColorStop(1, '#120d0a');
    } else if (key === 'forest') {
      base.addColorStop(0, '#081613');
      base.addColorStop(0.55, '#122922');
      base.addColorStop(1, '#091519');
    } else if (key === 'sunset') {
      base.addColorStop(0, '#160e24');
      base.addColorStop(0.52, '#2d1836');
      base.addColorStop(1, '#1f121e');
    } else {
      // midnight
      base.addColorStop(0, '#0a0f1e');
      base.addColorStop(0.52, '#131d36');
      base.addColorStop(1, '#18132d');
    }
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    const drawGlow = (cx, cy, r, color) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    };

    const diag = Math.hypot(width, height);
    if (key === 'warm') {
      drawGlow(width * 0.78, height * 0.24, diag * 0.52, 'rgba(245, 166, 75, 0.24)');
      drawGlow(width * 0.2, height * 0.82, diag * 0.44, 'rgba(180, 96, 52, 0.16)');
    } else if (key === 'forest') {
      drawGlow(width * 0.76, height * 0.26, diag * 0.5, 'rgba(52, 211, 153, 0.20)');
      drawGlow(width * 0.22, height * 0.78, diag * 0.45, 'rgba(45, 212, 191, 0.14)');
    } else if (key === 'sunset') {
      drawGlow(width * 0.74, height * 0.78, diag * 0.54, 'rgba(251, 113, 133, 0.24)');
      drawGlow(width * 0.24, height * 0.22, diag * 0.48, 'rgba(167, 139, 250, 0.20)');
    } else {
      drawGlow(width * 0.78, height * 0.22, diag * 0.5, 'rgba(79, 140, 255, 0.22)');
      drawGlow(width * 0.22, height * 0.82, diag * 0.46, 'rgba(139, 92, 246, 0.18)');
      // Subtle deterministic starlight speckles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      const dotCount = 26;
      const baseR = Math.max(0.8, Math.min(width, height) * 0.0018);
      for (let i = 0; i < dotCount; i++) {
        const sx = ((i * 73 + 19) % 97) / 97;
        const sy = ((i * 41 + 11) % 89) / 89;
        const sr = baseR * (0.65 + (i % 3) * 0.35);
        ctx.beginPath();
        ctx.arc(sx * width, sy * height, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Gentle edge vignette so timer text reads crisply in any corner
    const vig = ctx.createRadialGradient(
      width * 0.5, height * 0.5, diag * 0.22,
      width * 0.5, height * 0.5, diag * 0.68
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  function drawPhotoBackground(ctx, width, height, overlay, photoImg) {
    const ov = overlay || {};
    const preset = ov.bgPreset || 'midnight';
    let drewPhoto = false;
    if (preset === 'custom' && photoImg) {
      const ready = photoImg.complete === undefined ? true : Boolean(photoImg.complete);
      if (ready) {
        drewPhoto = drawImageCover(ctx, photoImg, width, height);
      }
    }
    if (!drewPhoto) {
      drawPresetBackground(ctx, width, height, preset === 'custom' ? 'midnight' : preset);
    }
    if (ov.bgDim) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(0, 0, width, height);
    }
  }

  /**
   * Sprite-cached static background canvas so Photo mode does only a single
   * fast drawImage blit per frame (0 gradient/scaling work per frame).
   */
  function createBackgroundRenderer() {
    let bgCanvas = null;
    let bctx = null;
    let lastKey = '';

    function draw(ctx, width, height, overlay, photoImg, photoToken) {
      if (!ctx || width <= 0 || height <= 0) return;
      const ov = overlay || {};
      const hasReadyImg = Boolean(
        ov.bgPreset === 'custom' &&
        photoImg &&
        (photoImg.complete === undefined || photoImg.complete) &&
        (photoImg.naturalWidth || photoImg.width || 0) > 0
      );
      const key = `${ov.bgPreset || 'midnight'}|${ov.bgDim ? '1' : '0'}|${hasReadyImg ? (photoToken || 'img') : 'none'}|${width}x${height}`;

      if (key !== lastKey || !bgCanvas) {
        if (!bgCanvas) {
          bgCanvas = document.createElement('canvas');
          bctx = bgCanvas.getContext('2d', { alpha: false }) || bgCanvas.getContext('2d');
        }
        if (bgCanvas.width !== width || bgCanvas.height !== height) {
          bgCanvas.width = width;
          bgCanvas.height = height;
        }
        if (bctx) {
          drawPhotoBackground(bctx, width, height, ov, hasReadyImg ? photoImg : null);
          lastKey = key;
        }
      }

      if (bgCanvas && bgCanvas.width > 0 && bgCanvas.height > 0) {
        ctx.drawImage(bgCanvas, 0, 0);
      }
    }

    function invalidate() {
      lastKey = '';
    }

    function dispose() {
      lastKey = '';
      if (bgCanvas) {
        bgCanvas.width = 0;
        bgCanvas.height = 0;
        bgCanvas = null;
        bctx = null;
      }
    }

    return { draw, invalidate, dispose };
  }

  /**
   * Decodes an image File/Blob and downscales it to a crisp 720p JPEG data URL
   * suitable for chrome.storage.local (~80-200 KB) without bloating memory.
   */
  function encodePhotoFile(file, options) {
    const opts = options || {};
    const maxW = Number(opts.maxWidth) || 1280;
    const maxH = Number(opts.maxHeight) || 720;
    const quality = Number(opts.quality) || 0.85;

    return new Promise((resolve, reject) => {
      if (!file || (file.type && !file.type.startsWith('image/'))) {
        reject(new Error('Please select a valid image file.'));
        return;
      }

      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          if (!iw || !ih) {
            throw new Error('Could not read image dimensions.');
          }
          const scale = Math.min(1, maxW / iw, maxH / ih);
          const outW = Math.max(1, Math.round(iw * scale));
          const outH = Math.max(1, Math.round(ih * scale));

          const c = document.createElement('canvas');
          c.width = outW;
          c.height = outH;
          const ctx = c.getContext('2d', { alpha: false }) || c.getContext('2d');
          ctx.fillStyle = '#0c0f15';
          ctx.fillRect(0, 0, outW, outH);
          ctx.drawImage(img, 0, 0, outW, outH);

          const dataUrl = c.toDataURL('image/jpeg', quality);
          c.width = 0;
          c.height = 0;
          URL.revokeObjectURL(url);
          resolve({
            dataUrl,
            name: String(file.name || 'photo.jpg').slice(0, 80),
            width: outW,
            height: outH,
            updatedAt: Date.now()
          });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Unsupported or corrupted image file.'));
      };
      img.src = url;
    });
  }

  const SSTRender = {
    getFontSpec,
    getCustomTextFontSpec,
    drawRoundedRect,
    measureTabularText,
    drawImageCover,
    drawPresetBackground,
    drawPhotoBackground,
    createBackgroundRenderer,
    encodePhotoFile,
    createOverlayRenderer
  };

  if (typeof window === 'undefined' && typeof module !== 'undefined' && module.exports) {
    module.exports = SSTRender;
  } else {
    Object.defineProperty(globalThis, '__SST_RENDER__', {
      value: SSTRender,
      configurable: true,
      writable: false,
      enumerable: false
    });
  }
})();
