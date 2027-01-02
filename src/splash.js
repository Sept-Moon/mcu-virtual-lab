function announceSceneReady(api) {
  try {
    if (api && api.sceneReady && api.active) api.sceneReady();
  } catch (err) {}
}

/* 启动画面纯 2D Canvas 渲染：沿用原本的 5 秒节奏与材质语言，
 * 主图形是项目图标（圆角深色底座 + 青色六边形立方体线标），
 * 不显示任何标题、进度条或版本号。
 * 周期 5 秒：线稿描出 → 图标沿斜线扫入 → 青色高光描边 → 静止实体帧。
 * 全部画在一张 2D 画布上，避免动态 SVG 图层反复重栅格造成几百毫秒的长帧。 */
function bootSplashScene() {
  const api = window.MCUSplash;
  const host = document.getElementById('mcu-splash');
  if (!api || !api.active || !host) return;

  if (api.reduceMotion) {
    host.classList.add('no-canvas');
    announceSceneReady(api);
    return;
  }

  const canvas = document.getElementById('mcu-splash-canvas');
  if (!canvas) {
    host.classList.add('no-canvas');
    announceSceneReady(api);
    return;
  }

  let ctx = null;
  try {
    /* 275×275 的小画布用 CPU 光栅化更快也更稳：GPU 2D 画布在这台机器上画线性渐变会周期性触发
       200–700ms 的合成/Gpu 回刷，改为 willReadFrequently 后每帧约 2–4ms，启动全程保持 144Hz。 */
    ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true });
  } catch (err) {
    ctx = null;
  }
  if (!ctx) {
    host.classList.add('no-canvas');
    announceSceneReady(api);
    return;
  }

  /* ---------- 周期时间线（秒） ---------- */
  const PERIOD = 5.0;
  const INTRO_PHASE = 3.30;   // 启动时从“线稿开始描边”切入
  const WIRE_START = 3.30;
  const FILL_START = 4.18;
  const FILL_END = 4.93;
  const RIM_START = 0.42;
  const RIM_END = 1.12;

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function smooth(a, b, x) {
    if (a === b) return x < a ? 0 : 1;
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) { const u = 1 - t; return 1 - u * u * u; }
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  /* ---------- 斜向扫入裁剪线：保留 Q(x,y) >= d 的区域（右上 → 左下） ---------- */
  const WIPE_BOX = [[-40, -40], [290, -40], [290, 290], [-40, 290]];
  function wipeQ(x, y) { return 0.45 * x - 0.893 * y + 55.375; }
  function buildWipePoints(d) {
    const out = [];
    for (let i = 0; i < WIPE_BOX.length; i += 1) {
      const a = WIPE_BOX[i];
      const b = WIPE_BOX[(i + 1) % WIPE_BOX.length];
      const qa = wipeQ(a[0], a[1]);
      const qb = wipeQ(b[0], b[1]);
      const ina = qa >= d;
      const inb = qb >= d;
      if (ina) out.push(a);
      if (ina !== inb) {
        const t = (d - qa) / (qb - qa);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  const SWEEP_BOX = [[-16, -16], [266, -16], [266, 266], [-16, 266]];
  function buildSweepLine(d) {
    const hits = [];
    for (let i = 0; i < SWEEP_BOX.length; i += 1) {
      const a = SWEEP_BOX[i];
      const b = SWEEP_BOX[(i + 1) % SWEEP_BOX.length];
      const qa = wipeQ(a[0], a[1]) - d;
      const qb = wipeQ(b[0], b[1]) - d;
      if ((qa >= 0) !== (qb >= 0)) {
        const t = qa / (qa - qb);
        hits.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    if (hits.length < 2) return null;
    return { x1: hits[0][0], y1: hits[0][1], x2: hits[1][0], y2: hits[1][1] };
  }

  /* ---------- 基础路径 ---------- */
  function roundRectPath(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.arcTo(x + w, y, x + w, y + rr, rr);
    c.lineTo(x + w, y + h - rr);
    c.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    c.lineTo(x + rr, y + h);
    c.arcTo(x, y + h, x, y + h - rr, rr);
    c.lineTo(x, y + rr);
    c.arcTo(x, y, x + rr, y, rr);
    c.closePath();
  }

  function traceHex(c) {
    c.beginPath();
    c.moveTo(125, 44.92);
    c.lineTo(192.97, 83.98);
    c.lineTo(192.97, 162.11);
    c.lineTo(125, 201.17);
    c.lineTo(57.03, 162.11);
    c.lineTo(57.03, 83.98);
    c.closePath();
  }

  function traceMark(c) {
    traceHex(c);
    c.moveTo(125, 123.05);
    c.lineTo(125, 44.92);
    c.moveTo(125, 123.05);
    c.lineTo(57.03, 162.11);
    c.moveTo(125, 123.05);
    c.lineTo(192.97, 162.11);
  }

  function traceY(c, order) {
    c.beginPath();
    c.moveTo(125, 123.05);
    if (order === 0) c.lineTo(125, 44.92);
    else if (order === 1) c.lineTo(57.03, 162.11);
    else c.lineTo(192.97, 162.11);
  }

  const HEX_SIDE = Math.sqrt(67.97 * 67.97 + 39.06 * 39.06);
  const LEN_TILE = 4 * (250 - 2 * 54.7) + 2 * Math.PI * 54.7;
  const LEN_INNER = 4 * (228 - 2 * 45.2) + 2 * Math.PI * 45.2;
  const LEN_HEX = HEX_SIDE * 6;
  const LEN_Y = [Math.abs(123.05 - 44.92), HEX_SIDE, HEX_SIDE];

  /* ---------- 线稿层 ---------- */
  function strokeWire(c, len, pr, width, alpha) {
    if (pr <= 0 || alpha <= 0.001) return;
    c.save();
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.setLineDash([len, len]);
    c.lineDashOffset = len * (1 - pr);
    c.stroke();
    c.restore();
  }

  function drawWires(c, local, fade) {
    if (local < 0 || fade <= 0.001) return;
    const grad = c.createLinearGradient(20, 16, 232, 236);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.48, '#e7f2f6');
    grad.addColorStop(1, '#b7c9d5');
    c.save();
    c.strokeStyle = grad;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = 'rgba(176,236,246,0.32)';
    c.shadowBlur = 4;

    const prTile = easeOutCubic(clamp01((local - 0.00) / 0.46));
    roundRectPath(c, 0, 0, 250, 250, 54.7);
    strokeWire(c, LEN_TILE, prTile, 0.72, 0.46 * fade);

    const prInner = easeOutCubic(clamp01((local - 0.05) / 0.42));
    roundRectPath(c, 11, 11, 228, 228, 45.2);
    strokeWire(c, LEN_INNER, prInner, 0.58, 0.22 * fade);

    const prHex = easeInOutCubic(clamp01((local - 0.10) / 0.46));
    traceHex(c);
    strokeWire(c, LEN_HEX, prHex, 1.04, 1.0 * fade);

    for (let order = 0; order < 3; order += 1) {
      const prY = easeOutCubic(clamp01((local - (0.34 + 0.045 * order)) / 0.38));
      traceY(c, order);
      strokeWire(c, LEN_Y[order], prY, 0.92, 1.0 * fade);
    }
    c.restore();
  }

  /* ---------- 实体底座（与转场飞行图块同一套绘制参数） ---------- */
  function drawTileFace(c, shine, sweepSx) {
    roundRectPath(c, 0, 0, 250, 250, 54.7);
    c.save();
    c.clip();
    const bg = c.createLinearGradient(0, 0, 0, 250);
    bg.addColorStop(0, '#303d4a');
    bg.addColorStop(0.46, '#28343f');
    bg.addColorStop(0.8, '#1b242f');
    bg.addColorStop(1, '#171d25');
    c.fillStyle = bg;
    c.fillRect(0, 0, 250, 250);
    const side = c.createLinearGradient(0, 0, 250, 0);
    side.addColorStop(0, 'rgba(112,146,172,0.07)');
    side.addColorStop(0.42, 'rgba(112,146,172,0.01)');
    side.addColorStop(0.58, 'rgba(0,0,0,0.04)');
    side.addColorStop(1, 'rgba(0,0,0,0.30)');
    c.fillStyle = side;
    c.fillRect(0, 0, 250, 250);
    const topLight = c.createRadialGradient(46, 34, 0, 46, 34, 155);
    topLight.addColorStop(0, 'rgba(138,166,190,0.06)');
    topLight.addColorStop(0.55, 'rgba(100,128,150,0.015)');
    topLight.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = topLight;
    c.fillRect(0, 0, 250, 250);
    const topBevel = c.createLinearGradient(0, 0, 0, 16);
    topBevel.addColorStop(0, 'rgba(174,202,224,0.30)');
    topBevel.addColorStop(0.45, 'rgba(150,178,200,0.12)');
    topBevel.addColorStop(1, 'rgba(150,178,200,0)');
    c.fillStyle = topBevel;
    c.fillRect(0, 0, 250, 16);
    if (shine > 0.001) {
      c.fillStyle = 'rgba(255,255,255,' + (shine * 0.055).toFixed(4) + ')';
      c.fillRect(0, 0, 250, 250);
    }
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(74, -30);
    c.lineTo(30, 280);
    c.lineTo(-44, 280);
    c.closePath();
    const sheen = c.createLinearGradient(0, 0, 74, 0);
    sheen.addColorStop(0, 'rgba(207,237,245,0)');
    sheen.addColorStop(0.35, 'rgba(207,237,245,0.016)');
    sheen.addColorStop(0.62, 'rgba(226,251,255,0.034)');
    sheen.addColorStop(0.86, 'rgba(207,237,245,0.012)');
    sheen.addColorStop(1, 'rgba(207,237,245,0)');
    c.fillStyle = sheen;
    c.fill();
    if (shine > 0.001) {
      c.save();
      c.translate(sweepSx, 0);
      c.beginPath();
      c.moveTo(0, -90);
      c.lineTo(96, -90);
      c.lineTo(46, 340);
      c.lineTo(-50, 340);
      c.closePath();
      const glow = c.createLinearGradient(0, 0, 96, 0);
      glow.addColorStop(0, 'rgba(169,237,242,0)');
      glow.addColorStop(0.18, 'rgba(169,237,242,0.015)');
      glow.addColorStop(0.38, 'rgba(197,246,250,0.095)');
      glow.addColorStop(0.54, 'rgba(226,253,255,0.27)');
      glow.addColorStop(0.62, 'rgba(236,254,255,0.32)');
      glow.addColorStop(0.72, 'rgba(197,246,250,0.12)');
      glow.addColorStop(0.9, 'rgba(169,237,242,0.025)');
      glow.addColorStop(1, 'rgba(169,237,242,0)');
      c.fillStyle = glow;
      c.globalAlpha = shine;
      c.fill();
      c.restore();
    }
    c.restore();

    c.save();
    roundRectPath(c, 0, 0, 250, 250, 54.7);
    c.clip();
    c.lineCap = 'round';
    c.lineWidth = 1.05;
    c.globalAlpha = 0.68 + shine * 0.32;
    const rimHigh = c.createLinearGradient(6, 6, 168, 112);
    rimHigh.addColorStop(0, 'rgba(234,248,255,0.55)');
    rimHigh.addColorStop(0.42, 'rgba(194,220,237,0.26)');
    rimHigh.addColorStop(1, 'rgba(155,185,204,0)');
    c.strokeStyle = rimHigh;
    c.beginPath();
    c.moveTo(4.6, 106);
    c.lineTo(4.6, 55.3);
    c.arc(55.3, 55.3, 50.7, Math.PI, Math.PI * 1.5, false);
    c.lineTo(168, 4.6);
    c.stroke();
    const rimLow = c.createLinearGradient(250, 250, 110, 164);
    rimLow.addColorStop(0, 'rgba(143,169,188,0.30)');
    rimLow.addColorStop(0.5, 'rgba(96,121,139,0.12)');
    rimLow.addColorStop(1, 'rgba(96,121,139,0)');
    c.strokeStyle = rimLow;
    c.beginPath();
    c.moveTo(245.4, 142);
    c.lineTo(245.4, 194.7);
    c.arc(194.7, 194.7, 50.7, 0, Math.PI * 0.5, false);
    c.lineTo(104, 245.4);
    c.stroke();
    c.globalAlpha = 0.8 + shine * 0.2;
    c.lineWidth = 1.0;
    const edge = c.createLinearGradient(0, 0, 250, 250);
    edge.addColorStop(0, 'rgba(216,234,245,0.86)');
    edge.addColorStop(0.16, 'rgba(169,193,211,0.72)');
    edge.addColorStop(0.34, 'rgba(112,135,154,0.58)');
    edge.addColorStop(0.56, 'rgba(66,81,94,0.50)');
    edge.addColorStop(0.78, 'rgba(41,50,59,0.54)');
    edge.addColorStop(1, 'rgba(25,32,39,0.64)');
    c.strokeStyle = edge;
    roundRectPath(c, 1, 1, 248, 248, 53.8);
    c.stroke();
    c.restore();
  }

  function drawMark(c, shine) {
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.lineWidth = 12.5;

    c.save();
    c.shadowColor = 'rgba(56,214,226,0.50)';
    c.shadowBlur = 15;
    c.strokeStyle = 'rgba(63,225,235,0.22)';
    traceMark(c);
    c.stroke();
    c.restore();

    c.save();
    c.shadowColor = 'rgba(72,238,238,0.55)';
    c.shadowBlur = 7;
    c.strokeStyle = 'rgba(63,225,235,0.28)';
    traceMark(c);
    c.stroke();
    c.restore();

    const grad = c.createLinearGradient(57, 45, 193, 201);
    grad.addColorStop(0, '#9dfbf8');
    grad.addColorStop(0.46, '#5ee7e7');
    grad.addColorStop(1, '#2ccbd9');
    c.save();
    c.shadowColor = 'rgba(94,231,231,0.32)';
    c.shadowBlur = 2.2;
    c.strokeStyle = grad;
    traceMark(c);
    c.stroke();
    c.restore();

    const bloomAlpha = 0.16 + shine * 0.44;
    if (bloomAlpha > 0.004) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = bloomAlpha;
      c.shadowColor = 'rgba(63,225,235,0.95)';
      c.shadowBlur = 11 + shine * 4;
      c.strokeStyle = '#3fe1eb';
      traceMark(c);
      c.stroke();
      c.restore();
    }

    if (shine > 0.004) {
      c.save();
      c.globalAlpha = shine * 0.9;
      c.shadowColor = 'rgba(222,253,253,0.75)';
      c.shadowBlur = 3;
      c.strokeStyle = '#defdfd';
      traceMark(c);
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  /* ---------- 斜向扫入分界高光 ---------- */
  function drawSweep(c, d, env) {
    if (env <= 0.002) return;
    const line = buildSweepLine(d);
    if (!line) return;
    c.save();
    roundRectPath(c, 1.5, 1.5, 247, 247, 53.8);
    c.clip();
    c.lineCap = 'round';
    const ox = 0.45 * 6;
    const oy = -0.893 * 6;
    c.save();
    c.strokeStyle = '#63e8ee';
    c.lineWidth = 13;
    c.globalAlpha = env * 0.36;
    c.shadowColor = 'rgba(99,232,238,0.85)';
    c.shadowBlur = 9;
    c.beginPath();
    c.moveTo(line.x1 + ox, line.y1 + oy);
    c.lineTo(line.x2 + ox, line.y2 + oy);
    c.stroke();
    c.restore();
    const sg = c.createLinearGradient(0, 0, 250, 250);
    sg.addColorStop(0, 'rgba(214,252,255,0.9)');
    sg.addColorStop(0.5, 'rgba(94,231,231,0.55)');
    sg.addColorStop(1, 'rgba(43,191,208,0.22)');
    c.save();
    c.strokeStyle = sg;
    c.lineWidth = 1.15;
    c.globalAlpha = env * 0.68;
    c.beginPath();
    c.moveTo(line.x1, line.y1);
    c.lineTo(line.x2, line.y2);
    c.stroke();
    c.restore();
    c.restore();
  }

  /* ---------- 外圈青色霓虹描边 ---------- */
  function drawRim(c, rimStrength) {
    if (rimStrength <= 0.002) return;
    const rimR = 61.7;
    const grad = c.createLinearGradient(0, 0, 250, 250);
    grad.addColorStop(0, '#a8fff6');
    grad.addColorStop(0.4, '#4ff3ea');
    grad.addColorStop(0.75, '#28dbe9');
    grad.addColorStop(1, '#1fb8d6');
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';

    const haloExpand = rimStrength * 2.6;
    const hx = -7 - haloExpand;
    const hw = 264 + 2 * haloExpand;
    c.save();
    c.strokeStyle = grad;
    c.lineWidth = 4.6;
    c.globalAlpha = rimStrength * 0.7;
    c.shadowColor = 'rgba(64,238,238,0.9)';
    c.shadowBlur = 11;
    roundRectPath(c, hx, hx, hw, hw, rimR + haloExpand);
    c.stroke();
    c.restore();

    const expand = rimStrength * 1.7;
    const rx = -7 - expand;
    const rw = 264 + 2 * expand;
    const rr = rimR + expand;
    c.save();
    c.strokeStyle = grad;
    c.lineWidth = 0.7 + 1.5 * rimStrength;
    c.globalAlpha = rimStrength;
    c.shadowColor = 'rgba(68,240,235,0.85)';
    c.shadowBlur = 6.4;
    roundRectPath(c, rx, rx, rw, rw, rr);
    c.stroke();
    c.restore();

    c.save();
    c.strokeStyle = grad;
    c.lineWidth = 0.7 + 1.5 * rimStrength;
    c.globalAlpha = rimStrength;
    c.shadowColor = 'rgba(80,244,238,0.6)';
    c.shadowBlur = 3;
    roundRectPath(c, rx, rx, rw, rw, rr);
    c.stroke();
    c.restore();

    c.restore();
  }

  /* ---------- 单帧渲染 ---------- */
  let lastCssW = 0;
  function syncCanvasSize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 275;
    if (cssW === lastCssW && canvas.width === Math.round(cssW * dpr)) return canvas.width;
    lastCssW = cssW;
    const px = Math.max(1, Math.round(cssW * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    return px;
  }

  function render(phase) {
    const px = syncCanvasSize();
    const s = px / 330;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    ctx.setTransform(s, 0, 0, s, 40 * s, 40 * s);

    let clipThreshold = -10;
    let fillRaw = -1;
    let fillProgress = -1;
    if (phase >= WIRE_START && phase < FILL_START) {
      clipThreshold = 2;
    } else if (phase >= FILL_START && phase <= FILL_END) {
      fillRaw = clamp01((phase - FILL_START) / (FILL_END - FILL_START));
      fillProgress = fillRaw < 0.5
        ? 4 * fillRaw * fillRaw * fillRaw
        : 1 - Math.pow(-2 * fillRaw + 2, 3) / 2;
      clipThreshold = 1.42 - 2.84 * fillProgress;
    }
    const showTile = phase >= FILL_START || phase < WIRE_START;
    const inFill = fillProgress >= 0;
    const wireLocal = phase - WIRE_START;
    const wireFade = 1 - smooth(1.4, 1.66, wireLocal);

    let rimStrength = 0;
    let shine = 0;
    if (phase >= RIM_START && phase <= RIM_END) {
      const t = clamp01((phase - RIM_START) / (RIM_END - RIM_START));
      rimStrength = smooth(0, 0.22, t) * (1 - smooth(0.64, 1, t));
      shine = smooth(0.02, 0.2, t) * (1 - smooth(0.68, 0.98, t));
    }
    const sweepSx = 300 - 372 * smooth(RIM_START, RIM_END - 0.06, phase);

    /* 实体底座 + 图标（扫入阶段按斜线裁剪） */
    if (showTile) {
      ctx.save();
      if (inFill) {
        roundRectPath(ctx, 0, 0, 250, 250, 54.7);
        ctx.clip();
        const pts = buildWipePoints(clipThreshold * 125);
        if (pts.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.closePath();
          ctx.clip();
        }
      }
      drawTileFace(ctx, shine, sweepSx);
      drawMark(ctx, shine);
      ctx.restore();
      if (inFill && fillProgress < 1) {
        const env = smooth(0, 0.07, fillRaw) * (1 - smooth(0.9, 1, fillRaw));
        drawSweep(ctx, clipThreshold * 125, env);
      }
    }

    /* 白色线稿：描出并在扫入末期淡出 */
    if (wireLocal >= 0 && wireFade > 0.001) {
      drawWires(ctx, wireLocal, wireFade);
    }

    drawRim(ctx, rimStrength);

    let fx = 'steady';
    if (phase >= WIRE_START && phase < FILL_START) fx = 'wire';
    else if (phase >= FILL_START && phase <= FILL_END) fx = 'fill';
    else if (phase >= RIM_START && phase <= RIM_END) fx = 'rim';
    if (host.dataset.fx !== fx) host.dataset.fx = fx;
    const shineTag = String(Math.round(shine * 10) / 10);
    if (host.dataset.shine !== shineTag) host.dataset.shine = shineTag;
  }

  let disposed = false;
  api.onFrame(function (state) {
    if (disposed) return;
    const elapsed = state && typeof state.elapsed === 'number' ? Math.max(0, state.elapsed) : 0;
    const phase = ((elapsed + INTRO_PHASE) % PERIOD + PERIOD) % PERIOD;
    try {
      render(phase);
    } catch (err) { /* 单帧绘制异常不阻塞启动 */ }
  });
  api.onDone(function () {
    disposed = true;
    ctx = null;
  });

  render(INTRO_PHASE);
  announceSceneReady(api);
}

function launchSplashScene() {
  window.requestAnimationFrame(function () {
    window.setTimeout(function () {
      try {
        bootSplashScene();
      } catch (err) {
        const splashHost = document.getElementById('mcu-splash');
        if (splashHost) splashHost.classList.add('no-canvas');
        announceSceneReady(window.MCUSplash);
      }
    }, 0);
  });
}

launchSplashScene();
