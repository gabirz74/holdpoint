// Cálculo del centro exacto de la pantalla en píxeles físicos.

const REAL_SIZES = [
  720, 768, 800, 900, 1024, 1050, 1080, 1152, 1200, 1280, 1360, 1366, 1440, 1600, 1680,
  1800, 1920, 2048, 2160, 2256, 2400, 2560, 2736, 2880, 3000, 3072, 3200, 3440, 3840, 5120,
];

// Con escalados como 125 % o 175 % Windows redondea y el tamaño puede bailar 1 o 2 px.
// Se corrige a la medida real del monitor más cercana.
export function realSize(pixels) {
  const rounded = Math.round(pixels);
  if (REAL_SIZES.includes(rounded)) return rounded;
  const near = REAL_SIZES.find((size) => Math.abs(size - pixels) <= 2);
  if (near) return near;
  return rounded % 2 ? rounded - 1 : rounded;
}

export function centerOf(physicalBounds) {
  return {
    x: physicalBounds.x + realSize(physicalBounds.width) / 2,
    y: physicalBounds.y + realSize(physicalBounds.height) / 2,
  };
}

export function clampOffset(offset, size) {
  const limit = Math.floor(size / 2);
  return Math.max(-limit, Math.min(limit, Math.round(Number(offset) || 0)));
}

// Tamaño de la ventana: potencias de dos, para no redimensionarla con cada ajuste.
export function windowSize(reach) {
  let size = 128;
  while (size < reach * 2 + 8) size *= 2;
  return size;
}
