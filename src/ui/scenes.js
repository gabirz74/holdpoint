// Paisajes sencillos para comprobar cómo se ve la mira sobre distintos fondos.
// Cada capa se mueve a una velocidad distinta, como al girar la cámara en un juego.

function random(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const poly = (points, fill) => `<polygon fill="${fill}" points="${points.map((p) => p.join()).join(' ')}"/>`;
const rect = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

function ridge(seed, base, height, step, fill, cap) {
  const rnd = random(seed);
  const points = [[-400, 1300]];
  let out = '';
  for (let x = -400, up = false; x <= 2400; x += step, up = !up) {
    const y = base - (up ? height * (0.55 + rnd() * 0.45) : height * rnd() * 0.25);
    points.push([x, Math.round(y)]);
    if (cap && up) out += poly([[x, y - 1], [x - step * 0.24, y + height * 0.2], [x - step * 0.05, y + height * 0.14], [x + step * 0.08, y + height * 0.24], [x + step * 0.25, y + height * 0.2]], cap);
  }
  points.push([2400, 1300]);
  return poly(points, fill) + out;
}

function pines(seed, base, count, size, fill, shade) {
  const rnd = random(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = -380 + (i + rnd() * 0.8) * (2760 / count);
    const h = size * (0.7 + rnd() * 0.5), w = h * 0.36, y = base + rnd() * 30;
    for (let k = 0; k < 3; k++) {
      const top = y - h + k * h * 0.24, half = w * (0.5 + k * 0.25), bottom = top + h * 0.45;
      out += poly([[x, top], [x - half, bottom], [x + half, bottom]], fill) + poly([[x, top], [x, bottom], [x + half, bottom]], shade);
    }
  }
  return out;
}

function crate(x, y, s, a, b, c) {
  return rect(x, y - s, s, s, a) + poly([[x + s, y - s], [x + s * 1.35, y - s * 1.2], [x + s * 1.35, y - s * 0.2], [x + s, y]], b)
    + poly([[x, y - s], [x + s * 0.35, y - s * 1.2], [x + s * 1.35, y - s * 1.2], [x + s, y - s]], c);
}

function target(x, y, r) {
  return `<g>${rect(x - 5, y, 10, 400, '#3a3c48')}<g class="plate" data-r="${r}">`
    + `<circle cx="${x}" cy="${y - r}" r="${r}" fill="#f4f3f7"/><circle cx="${x}" cy="${y - r}" r="${r * 0.68}" fill="#d6303b"/>`
    + `<circle cx="${x}" cy="${y - r}" r="${r * 0.34}" fill="#f4f3f7"/></g></g>`;
}

function skyline(seed, base, count, height, fill, light, chance) {
  const rnd = random(seed);
  let out = '';
  const w = 2800 / count;
  for (let i = 0; i < count; i++) {
    const x = -400 + i * w, h = height * (0.4 + rnd() * 0.6), bw = w * (0.78 + rnd() * 0.3);
    out += rect(x, base - h, bw, 1300, fill);
    for (let wy = base - h + 24; wy < base - 10; wy += 34) {
      for (let wx = x + 16; wx < x + bw - 22; wx += 30) if (rnd() < chance) out += rect(wx, wy, 12, 16, light);
    }
  }
  return out;
}

const ground = (y, fill) => rect(-400, y, 2800, 700, fill);

export const SCENES = {
  nieve: {
    label: 'Nieve', a: '#d3e2f0', b: '#f7fafd',
    layers: () => [
      rect(-400, -200, 2800, 1500, '#cfe0ef'),
      ridge(11, 610, 330, 170, '#9fb9d3', '#f7fafd'),
      pines(5, 660, 34, 170, '#6f8fae', '#5f7f9f') + ground(640, '#e3ecf5'),
      ground(730, '#f7fafd') + pines(21, 800, 9, 430, '#4d6d8c', '#40607f') + crate(1130, 800, 110, '#b07a4f', '#8d5d39', '#f7fafd')
        + target(985, 640, 46) + target(560, 690, 60) + target(1440, 670, 52),
    ],
  },
  desierto: {
    label: 'Desierto', a: '#f1c789', b: '#d79a58',
    layers: () => [
      rect(-400, -200, 2800, 1500, '#f3cf98') + '<circle cx="1360" cy="250" r="78" fill="#fbe8c4"/>',
      [[-200, 260, 380], [420, 330, 300], [1120, 280, 460], [1830, 340, 320]].map(([x, h, w]) => poly([[x - 12, 780], [x + 40, 680 - h], [x + w - 50, 680 - h], [x + w + 14, 780]], '#cf8850') + poly([[x + w * 0.6, 680 - h], [x + w - 50, 680 - h], [x + w + 14, 780], [x + w * 0.7, 780]], '#b97543')).join(''),
      ridge(31, 730, 90, 260, '#e0ab69'),
      ground(780, '#d79a58') + rect(120, 430, 420, 400, '#c8884d') + rect(120, 410, 420, 36, '#b27540') + `<path d="M250 830V620a80 80 0 0 1 160 0v210Z" fill="#6e4527"/>`
        + rect(1330, 520, 540, 310, '#c8884d') + rect(1330, 500, 540, 32, '#b27540') + rect(1440, 610, 90, 110, '#6e4527') + rect(1640, 610, 90, 110, '#6e4527')
        + crate(1120, 850, 120, '#a3703f', '#83562d', '#bb8550') + target(985, 660, 46) + target(700, 740, 58) + target(1250, 620, 42),
    ],
  },
  bosque: {
    label: 'Bosque', a: '#a8ccb6', b: '#3f6b55',
    layers: () => [
      rect(-400, -200, 2800, 1500, '#b5d6c2'),
      ridge(7, 600, 240, 230, '#8ab59c'),
      pines(9, 690, 40, 260, '#5f9077', '#517f68') + ground(670, '#55846c'),
      ground(760, '#3f6b55') + pines(17, 840, 10, 560, '#2f5645', '#26493a') + crate(1120, 830, 116, '#a3703f', '#83562d', '#bb8550')
        + target(985, 650, 46) + target(610, 710, 60) + target(1430, 680, 52),
    ],
  },
  noche: {
    label: 'Noche', a: '#1d2342', b: '#0f1226',
    layers: () => {
      const rnd = random(3);
      const stars = Array.from({ length: 70 }, () => `<circle cx="${Math.round(rnd() * 2800 - 400)}" cy="${Math.round(rnd() * 480)}" r="${(1 + rnd() * 1.8).toFixed(1)}" fill="#c9d2ff"/>`).join('');
      return [
        rect(-400, -200, 2800, 1500, '#1a2040') + stars + '<circle cx="520" cy="200" r="54" fill="#e9ecff"/>',
        skyline(13, 700, 22, 420, '#262e57', '#5c6aa8', 0.3),
        skyline(29, 780, 14, 400, '#161b38', '#ffce73', 0.16),
        ground(780, '#0f1226') + rect(1500, 600, 260, 260, '#1c2140') + rect(1540, 640, 180, 14, '#333b69') + rect(1540, 670, 180, 14, '#333b69')
          + crate(1120, 840, 116, '#2b3260', '#20264c', '#39417a') + target(985, 650, 46) + target(620, 700, 58) + target(1400, 690, 50),
      ];
    },
  },
};

const SPEED = [0, 0.3, 0.6, 1];

export function buildScene(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 2000 1000');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.innerHTML = SCENES[name].layers().map((layer, i) => `<g data-speed="${SPEED[i]}">${layer}</g>`).join('');
  return svg;
}
