// Dibuja una mira en un canvas. Lo usan la mira real, la vista previa y las miniaturas.

const makeLayer = (() => {
  const pool = [];
  return (index, w, h) => {
    let layer = pool[index];
    if (!layer) {
      const canvas = document.createElement('canvas');
      layer = pool[index] = { canvas, ctx: canvas.getContext('2d') };
    }
    if (layer.canvas.width !== w || layer.canvas.height !== h) {
      layer.canvas.width = w;
      layer.canvas.height = h;
    } else {
      layer.ctx.setTransform(1, 0, 0, 1, 0, 0);
      layer.ctx.clearRect(0, 0, w, h);
    }
    return layer;
  };
})();

function bar(ctx, x, y, w, h, grow, rounded) {
  if (w <= 0 || h <= 0) return;
  const gx = x - grow, gy = y - grow, gw = w + grow * 2, gh = h + grow * 2;
  ctx.beginPath();
  if (rounded) ctx.roundRect(gx, gy, gw, gh, Math.min(gw, gh) / 2);
  else ctx.rect(gx, gy, gw, gh);
  ctx.fill();
}

// Pinta la silueta completa de la mira, ensanchada `grow` píxeles (para el contorno).
function silhouette(ctx, s, grow, color, snap) {
  const r = snap ? Math.round : (v) => v;
  ctx.fillStyle = ctx.strokeStyle = color;

  if (s.lines) {
    const half = r(s.thick) / 2;
    ctx.save();
    if (s.rotation) ctx.rotate((s.rotation * Math.PI) / 180);
    const g = s.gap + (snap ? (r(s.thick) % 2) / 2 : 0);
    const t = half * 2;
    if (s.left) bar(ctx, -g - s.lenX, -half, s.lenX, t, grow, s.rounded);
    if (s.right) bar(ctx, g, -half, s.lenX, t, grow, s.rounded);
    if (s.up) bar(ctx, -half, -g - s.lenY, t, s.lenY, grow, s.rounded);
    if (s.down) bar(ctx, -half, g, t, s.lenY, grow, s.rounded);
    ctx.restore();
  }

  if (s.ring && s.ringThick > 0) {
    ctx.lineWidth = s.ringThick + grow * 2;
    ctx.lineCap = 'butt';
    if (!s.ringCuts) {
      ctx.beginPath();
      ctx.arc(0, 0, s.ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const cuts = Math.round(s.ringCuts);
      const step = (Math.PI * 2) / cuts;
      const cut = Math.min((s.ringCutSize * Math.PI) / 180, step * 0.9);
      const extra = grow / s.ringRadius;
      const start = cuts === 1 ? Math.PI / 2 : cuts === 3 ? Math.PI / 2 : 0;
      for (let i = 0; i < cuts; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, s.ringRadius, start + i * step + cut / 2 - extra, start + (i + 1) * step - cut / 2 + extra);
        ctx.stroke();
      }
    }
  }

  if (s.chev && s.chevThick > 0) {
    // La punta de la flecha cae justo en el centro.
    const w = s.chevSize * 0.72, h = s.chevSize, t = s.chevThick;
    const tip = (t / 2) * Math.hypot(w, h) / w;
    ctx.save();
    ctx.lineWidth = t + grow * 2;
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 10;
    ctx.lineCap = 'butt';
    const ex = (grow * w) / Math.hypot(w, h), ey = (grow * h) / Math.hypot(w, h);
    ctx.beginPath();
    ctx.moveTo(-w - ex, tip + h + ey);
    ctx.lineTo(0, tip);
    ctx.lineTo(w + ex, tip + h + ey);
    ctx.stroke();
    ctx.restore();
  }

  if (s.dot && s.dotSize > 0) {
    const size = snap ? Math.round(s.dotSize) : s.dotSize;
    if (s.dotRound) {
      ctx.beginPath();
      ctx.arc(0, 0, size / 2 + grow, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Si el punto y las líneas no tienen la misma paridad se ajusta al píxel entero.
      const odd = s.lines ? Math.round(s.thick) % 2 : size % 2;
      const origin = snap ? Math.floor(-size / 2 + odd / 2) - odd / 2 : -size / 2;
      bar(ctx, origin, origin, size, size, grow, false);
    }
  }
}

// `cx`, `cy`: centro en píxeles del canvas. `scale`: aumento (1 = tamaño real).
export function drawCrosshair(ctx, spec, cx, cy, scale = 1, { snap = true, clear = true } = {}) {
  const { width, height } = ctx.canvas;
  if (clear) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
  }
  if (!width || !height) return;

  // Con grosores impares el centro es un píxel; con pares, la unión entre dos.
  const main = spec.lines ? spec.thick : spec.dot ? spec.dotSize : 0;
  const shift = snap && Math.round(main) % 2 === 1 ? 0.5 : 0;
  const x = Math.round(cx / scale) * scale + shift * scale;
  const y = Math.round(cy / scale) * scale + shift * scale;

  const paint = (index, grow, color) => {
    const layer = makeLayer(index, width, height);
    layer.ctx.setTransform(scale, 0, 0, scale, x, y);
    silhouette(layer.ctx, spec, grow, color, snap);
    return layer;
  };

  const shape = paint(0, 0, spec.color);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (spec.outline && spec.outOpacity > 0) {
    const out = paint(1, spec.outThick, spec.outColor);
    if (spec.opacity < 1) {
      out.ctx.setTransform(1, 0, 0, 1, 0, 0);
      out.ctx.globalCompositeOperation = 'destination-out';
      out.ctx.drawImage(shape.canvas, 0, 0);
      out.ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = spec.outOpacity;
    ctx.drawImage(out.canvas, 0, 0);
  }
  ctx.globalAlpha = spec.opacity;
  ctx.drawImage(shape.canvas, 0, 0);
  ctx.restore();
}
