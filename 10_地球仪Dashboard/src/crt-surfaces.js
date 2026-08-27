/*
 * Shared CRT optics adapted from ThreeUI's authored CrtBackground shader.
 * Source: https://github.com/MengTo/threeui/tree/main/src/shaders/crt
 */

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const DEFINITIONS_ID = 'palis-crt-definitions';
const MAP_SIZE = 512;
const MATERIAL_SIZE = 256;
const DISPLACEMENT_SCALE = 0.18;
const AUTHORED_CURVE_X = 0.115;
const AUTHORED_CURVE_Y = 0.165;
const CHROMA_BASE = 0.0016;
const CHROMA_EDGE = 0.012;

const OPTIC_PROFILES = [
  {
    id: 'palis-crt-access',
    curveStrength: 0.48,
    chromaStrength: 1,
  },
  {
    id: 'palis-crt-flat',
    curveStrength: 0,
    chromaStrength: 1,
  },
  {
    id: 'palis-crt-workspace-loader',
    curveStrength: 0.32,
    chromaStrength: 0.82,
  },
];

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

function createDisplacementMap({ curveStrength, chromaStrength }, chromaDirection) {
  const canvas = document.createElement('canvas');
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable for PALIS CRT optics.');

  const image = context.createImageData(MAP_SIZE, MAP_SIZE);
  for (let y = 0; y < MAP_SIZE; y += 1) {
    const v = (y + 0.5) / MAP_SIZE;
    const py = v * 2 - 1;

    for (let x = 0; x < MAP_SIZE; x += 1) {
      const u = (x + 0.5) / MAP_SIZE;
      const px = u * 2 - 1;
      const curveOffsetX = px * py * py * AUTHORED_CURVE_X * curveStrength * 0.5;
      const curveOffsetY = py * px * px * AUTHORED_CURVE_Y * curveStrength * 0.5;
      const curvedU = u + curveOffsetX;
      const curvedV = v + curveOffsetY;
      const directionX = curvedU - 0.5;
      const directionY = curvedV - 0.5;
      const distanceSquared = directionX * directionX + directionY * directionY;
      const chromaAmount = (
        CHROMA_BASE + CHROMA_EDGE * distanceSquared
      ) * chromaStrength * chromaDirection;
      const offsetX = curveOffsetX + directionX * chromaAmount;
      const offsetY = curveOffsetY + directionY * chromaAmount;
      const index = (y * MAP_SIZE + x) * 4;

      image.data[index] = Math.round(clamp(0.5 + offsetX / DISPLACEMENT_SCALE, 0, 1) * 255);
      image.data[index + 1] = Math.round(clamp(0.5 + offsetY / DISPLACEMENT_SCALE, 0, 1) * 255);
      image.data[index + 2] = 128;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function createMaterialMap() {
  const canvas = document.createElement('canvas');
  canvas.width = MATERIAL_SIZE;
  canvas.height = MATERIAL_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable for PALIS CRT material.');

  const image = context.createImageData(MATERIAL_SIZE, MATERIAL_SIZE);
  let noiseState = 0x1962090a;
  const nextNoise = () => {
    noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
    return noiseState / 0xffffffff;
  };

  for (let y = 0; y < MATERIAL_SIZE; y += 1) {
    const scanline = y % 2 === 0 ? 1 : 0.88;

    for (let x = 0; x < MATERIAL_SIZE; x += 1) {
      const grille = x % 3;
      const grain = 0.975 + nextNoise() * 0.025;
      const base = 255 * scanline * grain;
      const index = (y * MATERIAL_SIZE + x) * 4;

      image.data[index] = Math.round(base * (grille === 0 ? 1 : 0.965));
      image.data[index + 1] = Math.round(base * (grille === 1 ? 1 : 0.965));
      image.data[index + 2] = Math.round(base * (grille === 2 ? 1 : 0.965));
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

function createFilterImage(source, result) {
  const image = document.createElementNS(SVG_NAMESPACE, 'feImage');
  image.setAttribute('x', '0');
  image.setAttribute('y', '0');
  image.setAttribute('width', '1');
  image.setAttribute('height', '1');
  image.setAttribute('preserveAspectRatio', 'none');
  image.setAttribute('crossorigin', 'anonymous');
  image.setAttribute('href', source);
  image.setAttribute('result', result);
  return image;
}

function createDisplacement(source, map, result) {
  const displacement = document.createElementNS(SVG_NAMESPACE, 'feDisplacementMap');
  displacement.setAttribute('in', source);
  displacement.setAttribute('in2', map);
  displacement.setAttribute('scale', String(DISPLACEMENT_SCALE));
  displacement.setAttribute('xChannelSelector', 'R');
  displacement.setAttribute('yChannelSelector', 'G');
  displacement.setAttribute('result', result);
  return displacement;
}

function createChannel(source, channel, result) {
  const channels = {
    red: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
    green: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
    blue: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
  };
  const matrix = document.createElementNS(SVG_NAMESPACE, 'feColorMatrix');
  matrix.setAttribute('in', source);
  matrix.setAttribute('type', 'matrix');
  matrix.setAttribute('values', channels[channel]);
  matrix.setAttribute('result', result);
  return matrix;
}

function createBlend(first, second, result = '', mode = 'screen') {
  const blend = document.createElementNS(SVG_NAMESPACE, 'feBlend');
  blend.setAttribute('in', first);
  blend.setAttribute('in2', second);
  blend.setAttribute('mode', mode);
  if (result) blend.setAttribute('result', result);
  return blend;
}

function createAlphaMask(source, mask) {
  const composite = document.createElementNS(SVG_NAMESPACE, 'feComposite');
  composite.setAttribute('in', source);
  composite.setAttribute('in2', mask);
  composite.setAttribute('operator', 'in');
  return composite;
}

function createOpticFilter(profile, materialMap) {
  const filter = document.createElementNS(SVG_NAMESPACE, 'filter');
  filter.id = profile.id;
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', '1');
  filter.setAttribute('height', '1');
  filter.setAttribute('filterUnits', 'objectBoundingBox');
  filter.setAttribute('primitiveUnits', 'objectBoundingBox');
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  const maps = {
    red: createDisplacementMap(profile, 1),
    green: createDisplacementMap(profile, 0),
    blue: createDisplacementMap(profile, -1),
  };
  const prefix = profile.id;
  filter.append(
    createFilterImage(maps.red, `${prefix}-red-map`),
    createFilterImage(maps.green, `${prefix}-green-map`),
    createFilterImage(maps.blue, `${prefix}-blue-map`),
    createDisplacement('SourceGraphic', `${prefix}-red-map`, `${prefix}-red-warp`),
    createDisplacement('SourceGraphic', `${prefix}-green-map`, `${prefix}-green-warp`),
    createDisplacement('SourceGraphic', `${prefix}-blue-map`, `${prefix}-blue-warp`),
    createChannel(`${prefix}-red-warp`, 'red', `${prefix}-red-channel`),
    createChannel(`${prefix}-green-warp`, 'green', `${prefix}-green-channel`),
    createChannel(`${prefix}-blue-warp`, 'blue', `${prefix}-blue-channel`),
    createBlend(`${prefix}-red-channel`, `${prefix}-green-channel`, `${prefix}-red-green`),
    createBlend(`${prefix}-red-green`, `${prefix}-blue-channel`, `${prefix}-rgb`),
    createFilterImage(materialMap, `${prefix}-material`),
    createBlend(`${prefix}-rgb`, `${prefix}-material`, `${prefix}-textured`, 'multiply'),
    createAlphaMask(`${prefix}-textured`, `${prefix}-rgb`),
  );
  return filter;
}

function mountDefinitions() {
  const existing = document.querySelector(`#${DEFINITIONS_ID}`);
  if (existing) return true;
  if (!globalThis.CSS?.supports?.('filter', 'url("#palis-crt-flat")')) return false;
  if (!globalThis.SVGFEDisplacementMapElement) return false;

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.id = DEFINITIONS_ID;
  svg.classList.add('palis-crt-definitions');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const definitions = document.createElementNS(SVG_NAMESPACE, 'defs');
  const materialMap = createMaterialMap();
  OPTIC_PROFILES.forEach((profile) => definitions.append(createOpticFilter(profile, materialMap)));
  svg.append(definitions);
  document.body.append(svg);
  return true;
}

export function initializeAccessCrtSurface({ gate } = {}) {
  if (!gate) return null;

  let opticsActive = false;
  try {
    opticsActive = mountDefinitions();
  } catch {
    opticsActive = false;
  }

  document.documentElement.classList.add('has-palis-crt');
  document.documentElement.classList.toggle('has-palis-crt-optics', opticsActive);

  gate.classList.add('has-access-crt-frame');

  return {
    active: true,
    opticsActive,
    dispose() {
      gate.classList.remove('has-access-crt-frame');
    },
  };
}
