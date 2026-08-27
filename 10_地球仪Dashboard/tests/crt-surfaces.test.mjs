import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('shared CRT optics stay scoped to the referenced animated compositions', async () => {
  const [optics, styles, terminal, auth] = await Promise.all([
    readFile(new URL('../src/crt-surfaces.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/crt-surfaces.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/access-crt-terminal.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/auth.js', import.meta.url), 'utf8'),
  ]);

  assert.match(optics, /const AUTHORED_CURVE_X = 0\.115/);
  assert.match(optics, /const AUTHORED_CURVE_Y = 0\.165/);
  assert.match(optics, /id: 'palis-crt-access',[\s\S]*?curveStrength: 0\.48,/);
  assert.match(optics, /id: 'palis-crt-flat',[\s\S]*?curveStrength: 0,/);
  assert.match(optics, /id: 'palis-crt-workspace-loader',[\s\S]*?curveStrength: 0\.32,/);
  assert.match(optics, /createElementNS\(SVG_NAMESPACE, 'feDisplacementMap'\)/);
  assert.match(optics, /createElementNS\(SVG_NAMESPACE, 'feColorMatrix'\)/);
  assert.match(optics, /createElementNS\(SVG_NAMESPACE, 'feBlend'\)/);
  assert.match(optics, /createElementNS\(SVG_NAMESPACE, 'feComposite'\)/);
  assert.match(optics, /composite\.setAttribute\('operator', 'in'\)/);
  assert.match(optics, /createBlend\(`\$\{prefix\}-rgb`, `\$\{prefix\}-material`, `\$\{prefix\}-textured`, 'multiply'\)/);
  assert.match(optics, /createAlphaMask\(`\$\{prefix\}-textured`, `\$\{prefix\}-rgb`\)/);
  assert.match(optics, /filter\.setAttribute\('primitiveUnits', 'objectBoundingBox'\)/);
  assert.match(styles, /url\('#palis-crt-flat'\)/);
  assert.match(styles, /url\('#palis-crt-workspace-loader'\)/);
  assert.match(styles, /:is\(\s*\.capsule-copy,[\s\S]*\.polar-figma-014[\s\S]*url\('#palis-crt-flat'\)/);
  assert.match(styles, /\.clerk-workspace-loader:not\(\[hidden\]\) \.clerk-loader-kinetic/);
  assert.doesNotMatch(styles, /::(?:before|after)/);
  assert.doesNotMatch(styles, /\bbackground(?:-image)?\s*:/);
  assert.doesNotMatch(styles, /#experience :is\(\.space-noise, \.scanlines\)/);
  assert.doesNotMatch(styles, /\.clerk-desktop\.is-open/);

  assert.match(terminal, /uniform float uCurve/);
  assert.match(terminal, /uniform float uEffects/);
  assert.match(terminal, /mix\(frameUv, curve\(frameUv\), uCurve\)/);
  assert.match(auth, /curve:\s*!accessCrtSurface\?\.active/);
  assert.match(auth, /effects:\s*!accessCrtSurface\?\.active/);
  assert.match(auth, /accessCrtSurface\?\.dispose\(\)/);
});
