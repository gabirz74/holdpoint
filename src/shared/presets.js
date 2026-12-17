// Miras incluidas. Las marcadas como `top` parten de datos de profesionales de Valorant y CS2
// y de estilos clásicos; las fuentes están en docs/MIRAS.md.
import { normalize } from './spec.js';

const WHITE = '#ffffff', CYAN = '#00ffff', GREEN = '#00ff00', YELLOW = '#ffff00';
const RED = '#ff3b3b', MAGENTA = '#ff4dff', ORANGE = '#ff9a1f', MINT = '#4dffa6';

const plus = (len, thick, gap, more) => ({ lines: true, lenX: len, lenY: len, thick, gap, ...more });
const dot = (size, round, more) => ({ dot: true, dotSize: size, dotRound: round, ...more });
const ring = (radius, thick, more) => ({ ring: true, ringRadius: radius, ringThick: thick, ...more });
const chev = (size, thick, more) => ({ chev: true, chevSize: size, chevThick: thick, ...more });
const edge = (opacity = 0.8, thick = 1) => ({ outline: true, outOpacity: opacity, outThick: thick });

const list = [
  // ---- Cruces
  ['cruces', 'Tres dos uno', { color: WHITE, ...plus(3, 2, 1), ...edge(0.6) }, 'Largo 3, grosor 2, hueco 1 y blanca: los valores más repetidos entre 218 pros de Valorant.', true],
  ['cruces', 'Tres dos uno cian', { color: CYAN, ...plus(3, 2, 1), ...edge(0.6) }, 'La misma cruz en cian, el segundo color preferido en Valorant.', true],
  ['cruces', 'Mini estática', { color: CYAN, ...plus(4, 2, 2) }, 'Cruz diminuta sin punto ni contorno, inspirada en la que usa 1 de cada 4 pros de CS2.', true],
  ['cruces', 'Fina verde', { color: GREEN, ...plus(6, 1, 2) }, 'Brazos de un píxel, inspirada en la segunda forma más usada por pros de CS2.', true],
  ['cruces', 'Cuatro dos cero', { color: WHITE, ...plus(4, 2, 0) }, 'Un signo más cerrado y sin contorno. Pequeño y fácil de seguir.', true],
  ['cruces', 'Cuatro dos dos', { color: CYAN, ...plus(4, 2, 2), ...edge(0.7) }, 'Cruz corta con un hueco justo para ver la cabeza del rival.', true],
  ['cruces', 'Clásica', { color: GREEN, ...plus(8, 2, 4), ...edge(0.8) }, 'La cruz verde de toda la vida, visible en casi cualquier mapa.', true],
  ['cruces', 'Clásica con punto', { color: GREEN, ...plus(7, 2, 5), ...dot(2, false), ...edge(0.8) }, 'Cruz con punto central para apuntar con más precisión.'],
  ['cruces', 'Amarilla corta', { color: YELLOW, ...plus(5, 1, 2) }, 'Fina y amarilla, destaca en interiores oscuros.'],
  ['cruces', 'Grande abierta', { color: CYAN, ...plus(10, 3, 8), ...edge(0.9) }, 'Hueco amplio y contorno marcado, cómoda de cerca y al controlar el retroceso.'],
  ['cruces', 'Larga', { color: WHITE, ...plus(22, 1, 6), ...edge(0.5) }, 'Brazos largos que ayudan a mantener la altura.'],
  ['cruces', 'Ancha', { color: MINT, ...plus(0, 2, 4), lenX: 14, lenY: 5, ...edge(0.7) }, 'Más ancha que alta, útil para seguir objetivos de lado a lado.'],
  ['cruces', 'Bloque', { color: WHITE, ...plus(5, 5, 4), ...edge(0.9) }, 'Cuatro cuadrados gruesos. Se ve incluso en pantallas pequeñas.'],
  ['cruces', 'Suave', { color: MAGENTA, ...plus(8, 4, 5), rounded: true, ...edge(0.6) }, 'Brazos de puntas redondeadas en magenta.'],

  // ---- Puntos
  ['puntos', 'Punto', { color: WHITE, ...dot(4, false), ...edge(0.8) }, 'El punto con contorno, habitual entre quienes buscan tiros a la cabeza.', true],
  ['puntos', 'Punto cian', { color: CYAN, ...dot(4, true), ...edge(0.8) }, 'Punto redondo en cian.', true],
  ['puntos', 'Punto mínimo', { color: GREEN, ...dot(2, false) }, 'Solo dos píxeles. Tapa lo mínimo.'],
  ['puntos', 'Punto rojo', { color: RED, ...dot(6, true), ...edge(0.35) }, 'Como un visor holográfico de punto rojo.', true],
  ['puntos', 'Punto marcado', { color: YELLOW, ...dot(7, true), ...edge(0.9, 2) }, 'Punto grande con contorno grueso, para no perderlo nunca.'],
  ['puntos', 'Punto translúcido', { color: WHITE, opacity: 0.55, ...dot(8, true) }, 'Deja ver lo que hay detrás.'],
  ['puntos', 'Cuatro puntos', { color: WHITE, ...plus(2, 2, 5), ...edge(0.7) }, 'Cuatro puntos alrededor de un centro despejado.'],
  ['puntos', 'Cinco puntos', { color: CYAN, ...plus(2, 2, 4), ...dot(2, false), ...edge(0.7) }, 'Cuatro puntos y uno más en el centro.'],

  // ---- Círculos
  ['circulos', 'Círculo con punto', { color: WHITE, ...ring(14, 2), ...dot(4, true), ...edge(0.5) }, 'Típica de shooters de héroes: el círculo rodea y el punto apunta.', true],
  ['circulos', 'Círculo', { color: CYAN, ...ring(12, 2), ...edge(0.5) }, 'Un aro limpio, pensado para proyectiles grandes.'],
  ['circulos', 'Aro pequeño', { color: GREEN, ...ring(5, 2), ...edge(0.6) }, 'Aro mínimo que encierra el objetivo.'],
  ['circulos', 'Aro de escopeta', { color: ORANGE, ...ring(38, 2), ...dot(3, true), ...edge(0.4) }, 'Aro ancho para calcular la dispersión de cerca.'],
  ['circulos', 'Cruz en círculo', { color: WHITE, ...ring(18, 1), ...plus(8, 2, 4), ...edge(0.5) }, 'Cruz dentro de un aro fino.'],
  ['circulos', 'Aro partido', { color: MINT, ...ring(15, 3), ringCuts: 4, ringCutSize: 40, ...dot(4, true), ...edge(0.5) }, 'Cuatro arcos y un punto.'],
  ['circulos', 'Paréntesis', { color: CYAN, ...ring(14, 2), ringCuts: 2, ringCutSize: 80, ...dot(3, true), ...edge(0.5) }, 'Dos arcos que enmarcan el centro.'],
  ['circulos', 'Visor holográfico', { color: RED, ...ring(24, 2), ...plus(5, 2, 24), ...dot(4, true), ...edge(0.25) }, 'Aro con cuatro marcas y punto, como los visores holográficos.', true],

  // ---- Formas
  ['formas', 'Forma de T', { color: GREEN, ...plus(7, 2, 3), up: false, ...edge(0.8) }, 'Sin brazo superior, para no tapar la cabeza.', true],
  ['formas', 'T con punto', { color: CYAN, ...plus(7, 2, 5), up: false, ...dot(2, false), ...edge(0.7) }, 'La T con un punto en el centro.'],
  ['formas', 'Aspa', { color: WHITE, ...plus(8, 2, 4), rotation: 45, ...edge(0.6) }, 'Cruz girada 45 grados: deja libres la vertical y la horizontal.', true],
  ['formas', 'Aspa con punto', { color: RED, ...plus(7, 2, 6), rotation: 45, ...dot(3, true), ...edge(0.6) }, 'Aspa abierta con punto rojo.'],
  ['formas', 'Flecha', { color: RED, ...chev(12, 3), ...edge(0.6) }, 'La punta marca el sitio exacto, como en las miras militares.', true],
  ['formas', 'Flecha con línea', { color: GREEN, ...chev(9, 2), ...plus(0, 2, 18), lenY: 16, lenX: 0, up: false, left: false, right: false, ...edge(0.6) }, 'Flecha con una guía vertical para calcular la caída.'],
  ['formas', 'Francotirador', { color: '#000000', ...plus(110, 2, 8), ...dot(2, false), outline: true, outColor: '#ffffff', outOpacity: 0.35 }, 'Líneas muy largas para disparar sin visor.', true],
  ['formas', 'Solo horizontal', { color: YELLOW, ...plus(12, 2, 4), up: false, down: false, ...edge(0.7) }, 'Dos guías laterales, útil en juegos de coches y naves.'],
  ['formas', 'Esquina', { color: MAGENTA, ...plus(9, 2, 3), up: false, left: false, ...edge(0.7) }, 'Solo dos brazos. Deja despejado todo lo de arriba.'],
  ['formas', 'Aro y flecha', { color: ORANGE, ...ring(20, 2), ringCuts: 1, ringCutSize: 80, ...chev(9, 2), ...edge(0.5) }, 'Herradura abierta con flecha en el centro.'],
];

const slug = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const PRESETS = list.map(([cat, name, fields, note, top = false]) => ({
  ...normalize({ ...fields, name, id: `p:${slug(name)}` }),
  cat, note, top,
}));
