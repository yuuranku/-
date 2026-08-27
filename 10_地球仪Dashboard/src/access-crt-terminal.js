/*
 * CRT shader portions are adapted from ThreeUI's CrtBackground.
 * Copyright (c) 2026 Meng To.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Source: https://github.com/MengTo/threeui/tree/main/src/shaders/crt
 */

const CRT_VERTEX_SHADER = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const CRT_FRAGMENT_SHADER = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uMotion;
uniform float uCurve;
uniform float uEffects;

float hash(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 curve(vec2 uv){
  uv = uv * 2.0 - 1.0;
  vec2 offset = uv.yx * uv.yx;
  uv += uv * offset * vec2(0.115, 0.165);
  return uv * 0.5 + 0.5;
}

void main(){
  vec2 frameUv = gl_FragCoord.xy / uRes;
  vec2 uv = mix(frameUv, curve(frameUv), uCurve);
  vec2 bounds = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  float inside = bounds.x * bounds.y;
  vec2 edge = min(uv, 1.0 - uv);
  inside *= smoothstep(0.0, 0.020, min(edge.x, edge.y));

  vec2 direction = uv - 0.5;
  float distanceSquared = dot(direction, direction);
  vec3 rawColor = texture2D(uTex, uv).rgb;
  vec2 chromaOffset = direction * (0.0016 + 0.012 * distanceSquared);
  vec3 color;
  color.r = texture2D(uTex, uv + chromaOffset).r;
  color.g = texture2D(uTex, uv).g;
  color.b = texture2D(uTex, uv - chromaOffset).b;

  float lines = uRes.y * 0.92;
  float scanline = sin(uv.y * 3.14159265 * lines + uTime * 4.0 * uMotion);
  color *= mix(0.70, 1.0, scanline * scanline);

  float grilleX = gl_FragCoord.x * (6.2831853 / 3.0);
  vec3 grille = 0.66 + 0.34 * cos(grilleX + vec3(0.0, 2.094, 4.188));
  color *= grille;
  color *= 1.34;

  float rollingBar = fract(uv.y * 0.5 - uTime * 0.07 * uMotion);
  rollingBar = smoothstep(0.0, 0.05, rollingBar) * (1.0 - smoothstep(0.05, 0.18, rollingBar));
  color += rollingBar * 0.045 * uMotion;

  float sheen = 1.0 - smoothstep(0.0, 0.55, distance(uv, vec2(0.50, 0.15)));
  color += sheen * 0.026 * vec3(0.92, 0.94, 0.90);

  float vignette = 1.0 - smoothstep(0.30, 0.98, length((uv - 0.5) * vec2(1.05, 1.0)));
  color *= mix(0.42, 1.0, vignette);
  color *= 1.0 - 0.028 * uMotion * sin(uTime * 8.0);
  color += (hash(frameUv + fract(uTime * 0.37)) - 0.5) * 0.018;

  float spill = (1.0 - smoothstep(0.18, 0.85, length(frameUv - 0.5))) * 0.045;
  vec3 room = vec3(0.018, 0.019, 0.018) + vec3(spill * 0.34);
  color = mix(room, color, inside);
  color = max(color, vec3(0.006, 0.007, 0.006));
  color = mix(rawColor, color, uEffects);
  gl_FragColor = vec4(color, 1.0);
}
`;

const FONT_STACK = '"Fusion Pixel 12 Monospaced SC", ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const STATUS_WIDTH = 58;
const TYPE_RATE = 264;
const COLORS = {
  p: { fill: '#c8c7c1', glow: 'rgba(226, 224, 214, 0.72)' },
  d: { fill: '#777671', glow: 'rgba(198, 196, 187, 0.34)' },
  a: { fill: '#e2ddd2', glow: 'rgba(242, 235, 218, 0.74)' },
  h: { fill: '#f2f0e9', glow: 'rgba(255, 252, 241, 0.82)' },
};

const segment = (text, color = 'p') => ({ text, color });
const characters = (value) => Array.from(String(value));
const lineLength = (line) => line.reduce((total, item) => total + characters(item.text).length, 0);

function statusLine(step) {
  const label = String(step.text);
  const result = String(step.result);
  const dotCount = Math.max(3, STATUS_WIDTH - characters(label).length - characters(result).length - 2);
  const emphasized = step.tone === 'anomaly';
  return [
    segment(label, emphasized ? 'h' : 'p'),
    segment(` ${'·'.repeat(dotCount)} `, 'd'),
    segment(result, emphasized ? 'h' : 'a'),
  ];
}

function createLog(steps) {
  const lines = [
    [segment('PALIS INDEX MAINFRAME  v6.4.09A'), segment('   NODE PRLO-09A', 'd')],
    [segment('ARCHIVE CONSTRUCT  Rev 09A  S/N HZ-6-031', 'd')],
    [],
  ];
  const stepRows = [];

  steps.forEach((step, index) => {
    lines.push(statusLine(step));
    stepRows.push({ index, row: lines.length - 1 });
  });

  lines.push(
    [],
    [segment('SYSTEM ANOMALY  '), segment('detected.', 'h')],
    [segment('subject WHITE ABYSS / sector HZ-6   status ', 'd'), segment('ACTIVE', 'h')],
    [],
    [segment('operator clearance: ', 'h')],
  );

  let total = 0;
  const thresholds = [];
  lines.forEach((line, row) => {
    total += lineLength(line);
    const step = stepRows.find((item) => item.row === row);
    if (step) thresholds[step.index] = total;
  });

  return { lines, thresholds, total };
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create the access CRT shader.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || 'Access CRT shader compilation failed.';
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createRenderer({
  host,
  canvas,
  steps,
  reducedMotion,
  curve = true,
  effects = true,
  onStep,
  onUnavailable,
}) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    premultipliedAlpha: false,
  });
  if (!gl) throw new Error('WebGL is unavailable for the access CRT.');

  const textCanvas = document.createElement('canvas');
  const textContext = textCanvas.getContext('2d');
  if (!textContext) throw new Error('Canvas 2D is unavailable for the access CRT.');

  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, CRT_VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, CRT_FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error('Unable to create the access CRT program.');
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'Access CRT program linking failed.');
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const textureUniform = gl.getUniformLocation(program, 'uTex');
  const resolutionUniform = gl.getUniformLocation(program, 'uRes');
  const timeUniform = gl.getUniformLocation(program, 'uTime');
  const motionUniform = gl.getUniformLocation(program, 'uMotion');
  const curveUniform = gl.getUniformLocation(program, 'uCurve');
  const effectsUniform = gl.getUniformLocation(program, 'uEffects');
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(textureUniform, 0);
  gl.uniform1f(curveUniform, curve ? 1 : 0);
  gl.uniform1f(effectsUniform, effects ? 1 : 0);

  const log = createLog(steps);
  let width = 1;
  let height = 1;
  let fontSize = 12;
  let lineHeight = 16;
  let startX = 0;
  let startY = 0;
  let caretX = 0;
  let caretY = 0;
  let typed = 0;
  let nextStep = 0;
  let playing = false;
  let speedMultiplier = 1;
  let lastTypeAt = performance.now();
  let lastReveal = -1;
  let lastBlink = -1;
  let textDirty = true;
  let frame = 0;
  let active = false;
  let intersecting = true;
  let disposed = false;
  let contextLost = false;
  let observersConnected = false;
  let resolvePlay = null;
  const shaderStartedAt = performance.now();

  const setFont = (size) => {
    textContext.font = `600 ${size.toFixed(2)}px ${FONT_STACK}`;
  };

  const measureLine = (line) => line.reduce(
    (total, item) => total + textContext.measureText(item.text).width,
    0,
  );

  const layout = () => {
    startY = height * 0.135;
    lineHeight = height * 0.74 / log.lines.length;
    setFont(100);
    const widestAt100 = Math.max(1, ...log.lines.map(measureLine));
    const widthLimitedSize = (width * 0.86 / widestAt100) * 100;
    fontSize = Math.max(5, Math.min(lineHeight * 0.7, widthLimitedSize));
    setFont(fontSize);
    const widestLine = Math.max(1, ...log.lines.map(measureLine));
    startX = Math.floor((width - widestLine) / 2);
  };

  const setStyle = (key) => {
    const color = COLORS[key];
    textContext.fillStyle = color.fill;
    textContext.shadowColor = color.glow;
    textContext.shadowBlur = fontSize * 0.5;
  };

  const drawScreen = (reveal) => {
    textContext.setTransform(1, 0, 0, 1, 0, 0);
    textContext.fillStyle = '#080908';
    textContext.fillRect(0, 0, width, height);
    textContext.textBaseline = 'top';
    setFont(fontSize);

    let remaining = reveal;
    let y = startY;
    caretX = startX;
    caretY = startY;

    for (const line of log.lines) {
      const length = lineLength(line);
      const visible = reveal === Infinity ? Infinity : Math.min(remaining, length);
      let x = startX;
      let drawn = 0;

      for (const item of line) {
        let text = item.text;
        if (visible !== Infinity) {
          const charactersLeft = visible - drawn;
          if (charactersLeft <= 0) break;
          if (charactersLeft < characters(text).length) {
            text = characters(text).slice(0, charactersLeft).join('');
          }
        }
        if (text) {
          setStyle(item.color);
          textContext.fillText(text, x, y);
          x += textContext.measureText(text).width;
        }
        drawn += characters(item.text).length;
        if (visible !== Infinity && drawn >= visible) break;
      }

      caretX = x;
      caretY = y;
      if (visible !== Infinity) remaining -= visible;
      y += lineHeight;
      if (visible !== Infinity && remaining <= 0) break;
    }
  };

  const drawCursor = () => {
    textContext.shadowColor = COLORS.h.glow;
    textContext.shadowBlur = fontSize * 0.55;
    textContext.fillStyle = '#e8e6de';
    textContext.fillRect(
      caretX,
      caretY + fontSize * 0.06,
      Math.max(fontSize * 0.58, 4),
      fontSize * 0.96,
    );
  };

  const uploadTexture = () => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    textDirty = false;
  };

  const resize = () => {
    if (disposed || contextLost) return;
    const bounds = host.getBoundingClientRect();
    const viewportWidth = Math.max(1, bounds.width);
    const viewportHeight = Math.max(1, bounds.height);
    const scale = viewportWidth < 700 ? 0.82 : 0.55;
    const bufferWidth = Math.min(Math.round(viewportWidth * scale), 920);
    const bufferHeight = Math.max(1, Math.round(bufferWidth * viewportHeight / viewportWidth));

    if (canvas.width !== bufferWidth || canvas.height !== bufferHeight) {
      canvas.width = bufferWidth;
      canvas.height = bufferHeight;
      textCanvas.width = bufferWidth;
      textCanvas.height = bufferHeight;
      width = bufferWidth;
      height = bufferHeight;
      layout();
      lastReveal = -1;
      lastBlink = -1;
      textDirty = true;
    }

    gl.viewport(0, 0, bufferWidth, bufferHeight);
    gl.uniform2f(resolutionUniform, bufferWidth, bufferHeight);
  };

  const announceSteps = () => {
    while (nextStep < log.thresholds.length && typed >= log.thresholds[nextStep]) {
      onStep?.(nextStep);
      nextStep += 1;
    }
  };

  const finishPlay = () => {
    typed = log.total;
    playing = false;
    announceSteps();
    resolvePlay?.(true);
    resolvePlay = null;
  };

  const redrawText = (now) => {
    const reveal = typed >= log.total ? Infinity : Math.floor(typed);
    const blink = reducedMotion ? 1 : (Math.floor((now - shaderStartedAt) / 420) % 2 === 0 ? 1 : 0);
    if (reveal === lastReveal && blink === lastBlink) return;
    drawScreen(reveal);
    if (blink) drawCursor();
    lastReveal = reveal;
    lastBlink = blink;
    textDirty = true;
  };

  const render = (now) => {
    if (disposed || contextLost) return;
    if (playing) {
      const deltaSeconds = Math.min(0.1, Math.max(0, now - lastTypeAt) / 1000);
      lastTypeAt = now;
      typed = Math.min(log.total, typed + deltaSeconds * TYPE_RATE * speedMultiplier);
      announceSteps();
      if (typed >= log.total) finishPlay();
    }

    redrawText(now);
    if (textDirty) uploadTexture();
    gl.useProgram(program);
    gl.uniform1f(timeUniform, reducedMotion ? 0 : (now - shaderStartedAt) * 0.001);
    gl.uniform1f(motionUniform, reducedMotion ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const shouldAnimate = () => active && intersecting && !document.hidden && !disposed && !contextLost;
  const tick = (now) => {
    render(now);
    frame = shouldAnimate() ? requestAnimationFrame(tick) : 0;
  };
  const requestTick = () => {
    if (!frame && shouldAnimate()) {
      lastTypeAt = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const resizeObserver = new ResizeObserver(() => {
    resize();
    render(performance.now());
  });
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    intersecting = entry?.isIntersecting ?? true;
    if (!intersecting && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    requestTick();
  });
  const handleVisibility = () => {
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    requestTick();
  };

  const disconnectObservers = () => {
    if (!observersConnected) return;
    observersConnected = false;
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    document.removeEventListener('visibilitychange', handleVisibility);
  };
  const handleContextLost = () => {
    if (disposed || contextLost) return;
    contextLost = true;
    playing = false;
    active = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    disconnectObservers();
    onUnavailable?.();
    resolvePlay?.(false);
    resolvePlay = null;
  };

  resizeObserver.observe(host);
  intersectionObserver.observe(host);
  document.addEventListener('visibilitychange', handleVisibility);
  observersConnected = true;
  canvas.addEventListener('webglcontextlost', handleContextLost);
  resize();
  render(performance.now());
  document.fonts?.ready.then(() => {
    if (disposed || contextLost) return;
    layout();
    lastReveal = -1;
    render(performance.now());
  });

  return {
    play() {
      if (disposed || contextLost) return Promise.resolve(false);
      typed = reducedMotion ? log.total : 0;
      nextStep = 0;
      playing = !reducedMotion;
      active = true;
      lastTypeAt = performance.now();
      lastReveal = -1;
      if (reducedMotion) {
        announceSteps();
        render(lastTypeAt);
        return Promise.resolve(true);
      }
      render(lastTypeAt);
      requestTick();
      return new Promise((resolve) => { resolvePlay = resolve; });
    },
    accelerate() {
      if (disposed || contextLost) return;
      speedMultiplier = 8;
      requestTick();
    },
    setActive(nextActive) {
      if (disposed || contextLost) return;
      active = Boolean(nextActive);
      if (!active && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      requestTick();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      resolvePlay?.(false);
      resolvePlay = null;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      disconnectObservers();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      if (!contextLost) {
        gl.deleteBuffer(buffer);
        gl.deleteTexture(texture);
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
      }
    },
  };
}

export function initializeAccessCrtTerminal(options) {
  try {
    return createRenderer(options);
  } catch {
    return null;
  }
}
