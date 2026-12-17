import { drawCrosshair } from '../shared/draw.js';
import { createTween } from '../shared/tween.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const tween = createTween();
let last = null;

// El canvas mide exactamente los píxeles físicos de la ventana: sin reescalado no hay borrosidad.
function fit() {
  const ratio = window.devicePixelRatio;
  const w = Math.ceil(window.innerWidth * ratio);
  const h = Math.ceil(window.innerHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = `${w / ratio}px`;
  canvas.style.height = `${h / ratio}px`;
}

function paint() {
  if (!last) return;
  fit();
  const { spec, amount, moving } = tween.value();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!spec || amount <= 0) return;
  if (amount < 1) {
    // Al aparecer se cierra sobre el centro; al ocultarse se abre y se desvanece.
    const open = { ...spec, gap: spec.gap + (1 - amount) * 10, opacity: spec.opacity * amount, outOpacity: spec.outOpacity * amount };
    drawCrosshair(ctx, open, last.x, last.y, 1, { snap: false });
  } else {
    drawCrosshair(ctx, spec, last.x, last.y, 1, { snap: !moving });
  }
}

window.overlay.onRender((data) => {
  last = data;
  tween.go(data.spec, data.show, data.animate, paint);
});
window.addEventListener('resize', paint);
