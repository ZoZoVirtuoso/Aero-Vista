import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Computes a crisp tangent-space RGB Normal Map from a grayscale height canvas using a Sobel filter.
 * Eliminates flat "N64 sticker" surfaces by giving real per-pixel 3D surface shading under sunlight!
 */
function heightToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const W = heightCanvas.width;
  const H = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, W, H).data;
  const [nCanvas, nCtx] = makeCanvas(W, H);
  const dst = nCtx.createImageData(W, H);
  const out = dst.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + W) % W;
    const cy = (y + H) % H;
    return src[(cy * W + cx) * 4] / 255;
  };

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);
      const nx = -dX * strength;
      const ny = -dY * strength;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);

      const idx = (y * W + x) * 4;
      out[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);
  return configureTexture(nCanvas, false, anisotropy, repeatX, repeatY);
}

/**
 * Rich, crisp Frutiger Aero equirectangular sky & cloud panorama (1024x512).
 */
export function createAeroSkyPanorama(
  zenith = '#002e94',
  midSky = '#0872d8',
  horizon = '#88d2f2',
  cloudTint = '#eef7ff',
  sunUvX = 0.72,
  sunUvY = 0.25
): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.26, midSky);
  grad.addColorStop(0.45, '#3aaef0');
  grad.addColorStop(0.51, horizon);
  grad.addColorStop(0.56, '#6bc5e6');
  grad.addColorStop(0.7, '#0b78bd');
  grad.addColorStop(0.86, '#07568c');
  grad.addColorStop(1.0, '#094369');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const drawCloudCluster = (cx: number, cy: number, scale: number, alpha: number) => {
    const puffs = [
      [-1.3, 0.22, 0.52],
      [-0.75, 0.02, 0.72],
      [-0.1, -0.25, 0.88],
      [0.55, -0.05, 0.76],
      [1.15, 0.2, 0.55],
      [0.15, 0.26, 0.65],
    ];
    ctx.save();
    for (const [px, py, pr] of puffs) {
      const x = cx + px * scale * 28;
      const y = cy + (py + 0.14) * scale * 24;
      const r = pr * scale * 28;
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, `rgba(142, 194, 236, ${alpha * 0.68})`);
      g.addColorStop(1, 'rgba(142, 194, 236, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [px, py, pr] of puffs) {
      const x = cx + px * scale * 28;
      const y = cy + py * scale * 24;
      const r = pr * scale * 28;
      const g = ctx.createRadialGradient(x - r * 0.12, y - r * 0.18, r * 0.08, x, y, r);
      g.addColorStop(0, cloudTint);
      g.addColorStop(0.58, 'rgba(226, 242, 255, 0.78)');
      g.addColorStop(1, 'rgba(226, 242, 255, 0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  let s = 42;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 36; i++) {
    const cx = rand() * W;
    const cy = H * (0.35 + rand() * 0.16);
    const sc = 0.7 + rand() * 1.4;
    drawCloudCluster(cx, cy, sc, 0.52 + rand() * 0.32);
    if (cx < 140) drawCloudCluster(cx + W, cy, sc, 0.52);
    if (cx > W - 140) drawCloudCluster(cx - W, cy, sc, 0.52);
  }
  ctx.fillStyle = 'rgba(20, 108, 190, 0.35)';
  for (let i = 0; i < 72; i++) {
    const bx = (i / 72) * W + (rand() - 0.5) * 14;
    const bw = 6 + rand() * 18;
    const bh = 16 + rand() * 54;
    ctx.fillRect(bx, H * 0.5 - bh * 0.65, bw, bh);
  }

  const sx = sunUvX * W;
  const sy = sunUvY * H;
  const sunGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 120);
  sunGlow.addColorStop(0, 'rgba(255,253,242,0.95)');
  sunGlow.addColorStop(0.1, 'rgba(255,244,205,0.78)');
  sunGlow.addColorStop(0.28, 'rgba(175,228,255,0.34)');
  sunGlow.addColorStop(1, 'rgba(95,190,245,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1024x1024 PS3-grade curtain-wall skyscraper glass PBR set (albedo + Sobel normalMap + roughnessMap).
 */
export function createFacadeTextureSet(
  style: 'cerulean' | 'aqua' | 'pearl' | 'cobalt',
  anisotropy: number
): PBRTextureSet {
  const W = 512;
  const H = 1024;
  const [cColor, ctx] = makeCanvas(W, H);
  const [cRough, rCtx] = makeCanvas(W, H);
  const [cHeight, hCtx] = makeCanvas(W, H);

  const palettes = {
    cerulean: { top: '#0648a0', mid: '#177ed0', bot: '#084b94', frame: '#bfdcf2', spandrel: '#92bede', cols: 8, rows: 24 },
    aqua: { top: '#046599', mid: '#1fa6c7', bot: '#09739c', frame: '#caeef5', spandrel: '#9ad3e0', cols: 6, rows: 20 },
    pearl: { top: '#0c6cb8', mid: '#46a8de', bot: '#1472b5', frame: '#dce8f2', spandrel: '#bfd2e3', cols: 6, rows: 18 },
    cobalt: { top: '#00328a', mid: '#0d70d4', bot: '#053f96', frame: '#a6cef0', spandrel: '#75b0e0', cols: 10, rows: 28 },
  };
  const p = palettes[style];

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, p.top);
  bg.addColorStop(0.45, p.mid);
  bg.addColorStop(1, p.bot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  rCtx.fillStyle = '#141414';
  rCtx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#383838';
  hCtx.fillRect(0, 0, W, H);

  const cellW = W / p.cols;
  const cellH = H / p.rows;
  let seed = style.charCodeAt(0) * 1741;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < p.rows; row++) {
    const isMech = row === 0 || row === Math.floor(p.rows * 0.52);
    const y = row * cellH;
    for (let col = 0; col < p.cols; col++) {
      const x = col * cellW;
      const t = rand();

      // Subtle interior floor depth + desk silhouettes + sky reflection tint
      const pg = ctx.createLinearGradient(x, y, x, y + cellH);
      if (isMech) {
        pg.addColorStop(0, p.spandrel);
        pg.addColorStop(1, '#587898');
      } else if (t > 0.7) {
        pg.addColorStop(0, 'rgba(190, 232, 255, 0.68)');
        pg.addColorStop(0.45, 'rgba(72, 174, 232, 0.36)');
        pg.addColorStop(1, 'rgba(12, 78, 152, 0.56)');
      } else if (t < 0.3) {
        pg.addColorStop(0, 'rgba(4, 28, 76, 0.72)');
        pg.addColorStop(0.6, 'rgba(10, 74, 146, 0.54)');
        pg.addColorStop(1, 'rgba(4, 40, 96, 0.76)');
      } else {
        pg.addColorStop(0, 'rgba(116, 198, 242, 0.36)');
        pg.addColorStop(0.55, 'rgba(20, 114, 192, 0.16)');
        pg.addColorStop(1, 'rgba(6, 56, 128, 0.44)');
      }
      ctx.fillStyle = pg;
      ctx.fillRect(x + 2.5, y + 2.5, cellW - 5, cellH - 5);

      // Louver blinds & warm interior ceiling strip
      if (!isMech && rand() > 0.5) {
        ctx.fillStyle = 'rgba(235, 248, 255, 0.14)';
        for (let b = 0; b < 4; b++) {
          ctx.fillRect(x + 4, y + 5 + b * 3, cellW - 8, 1.4);
        }
      }
      if (!isMech && rand() > 0.78) {
        ctx.fillStyle = 'rgba(255, 236, 188, 0.36)';
        ctx.fillRect(x + cellW * 0.18, y + cellH * 0.56, cellW * 0.64, cellH * 0.18);
      }
      // Subtle interior vertical column shadow inside glass
      if (!isMech) {
        ctx.fillStyle = 'rgba(0, 22, 58, 0.16)';
        ctx.fillRect(x + cellW * 0.48, y + 3, 2, cellH - 6);
      }
      // Crisp beveled glass edge micro-normal
      hCtx.fillStyle = '#484848';
      hCtx.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);
    }

    // Horizontal aluminum spandrel with raised normal lip & brushed roughness
    const ribH = isMech ? cellH * 0.56 : style === 'pearl' ? cellH * 0.28 : cellH * 0.19;
    ctx.fillStyle = p.spandrel;
    ctx.fillRect(0, y, W, ribH);
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fillRect(0, y, W, 2);
    ctx.fillStyle = 'rgba(0,32,76,0.36)';
    ctx.fillRect(0, y + ribH - 2.5, W, 2.5);

    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, y, W, ribH);
    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(0, y, W, ribH);
  }

  for (let col = 0; col <= p.cols; col++) {
    const x = col * cellW;
    const mw = col % 2 === 0 ? 6 : 3.5;
    ctx.fillStyle = p.frame;
    ctx.fillRect(x - mw * 0.5, 0, mw, H);
    ctx.fillStyle = 'rgba(0,28,68,0.28)';
    ctx.fillRect(x + mw * 0.5 - 1.5, 0, 1.5, H);

    rCtx.fillStyle = '#686868';
    rCtx.fillRect(x - mw * 0.5, 0, mw, H);
    hCtx.fillStyle = '#f8f8f8';
    hCtx.fillRect(x - mw * 0.5, 0, mw, H);
  }

  return {
    map: configureTexture(cColor, true, anisotropy),
    normalMap: heightToNormalMap(cHeight, 3.2, anisotropy),
    roughnessMap: configureTexture(cRough, false, anisotropy),
  };
}

/**
 * High-resolution travertine / pearl-aqua promenade architectural stone PBR set with true normal map.
 */
export function createPlazaTileSet(anisotropy: number, repeat = 20): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#9bb2c2';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, S, S);

  const tiles = 4;
  const ts = S / tiles;
  let seed = 99;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const base = 196 + Math.floor(rand() * 22);
      ctx.fillStyle = `rgb(${base}, ${base + 8}, ${Math.min(255, base + 15)})`;
      ctx.fillRect(x * ts + 3, y * ts + 3, ts - 6, ts - 6);

      // Subtle travertine mineral streaks & terrazzo flecks
      for (let i = 0; i < 65; i++) {
        const fx = x * ts + 5 + rand() * (ts - 10);
        const fy = y * ts + 5 + rand() * (ts - 10);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(90,148,184,0.22)' : 'rgba(245,252,255,0.34)';
        ctx.fillRect(fx, fy, 1.5 + rand() * 3.5, 1 + rand() * 2);
      }
      // Subtle bevel shading
      hCtx.fillStyle = '#dcdcdc';
      hCtx.fillRect(x * ts + 5, y * ts + 5, ts - 10, ts - 10);
      hCtx.strokeStyle = '#909090';
      hCtx.lineWidth = 4;
      hCtx.strokeRect(x * ts + 4, y * ts + 4, ts - 8, ts - 8);

      const rv = 72 + Math.floor(rand() * 38);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x * ts + 3, y * ts + 3, ts - 6, ts - 6);
    }
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeat, repeat),
    normalMap: heightToNormalMap(cHeight, 2.8, anisotropy, repeat, repeat),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeat, repeat),
  };
}

/**
 * Detailed asphalt/boulevard road PBR set with aggregate grain normal map, tire-track sheen & aqua edge stripe.
 */
export function createRoadTextureSet(anisotropy: number, repeatY = 16): PBRTextureSet {
  const W = 512;
  const H = 512;
  const [cColor, ctx] = makeCanvas(W, H);
  const [cRough, rCtx] = makeCanvas(W, H);
  const [cHeight, hCtx] = makeCanvas(W, H);

  ctx.fillStyle = '#2d3b4d';
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, W, H);

  let seed = 88;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 16000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const v = 36 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgba(${v},${v + 12},${v + 24},0.55)`;
    ctx.fillRect(x, y, 2, 2);
    const hv = 95 + Math.floor(rand() * 90);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }
  // Subtle polished tire wear tracks (more specular/lower roughness)
  for (const tx of [125, 200, 312, 387]) {
    const tg = rCtx.createLinearGradient(tx - 24, 0, tx + 24, 0);
    tg.addColorStop(0, 'rgba(160,160,160,0)');
    tg.addColorStop(0.5, 'rgba(72,72,72,0.65)');
    tg.addColorStop(1, 'rgba(160,160,160,0)');
    rCtx.fillStyle = tg;
    rCtx.fillRect(tx - 24, 0, 48, H);
  }

  // Crisp curb aqua accent lines + dashed white lane markings
  ctx.fillStyle = '#4ad0f0';
  ctx.fillRect(10, 0, 8, H);
  ctx.fillRect(W - 18, 0, 8, H);

  ctx.fillStyle = '#e6f4fc';
  for (let y = 16; y < H; y += 96) {
    ctx.fillRect(W / 2 - 5, y, 10, 52);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, 1, repeatY),
    normalMap: heightToNormalMap(cHeight, 2.2, anisotropy, 1, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, 1, repeatY),
  };
}

/**
 * Rich sunlit beach sand PBR set with wind-carved wave ripples and normal map.
 */
export function createSandTextureSet(anisotropy: number, repeat = 26): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#e3d0a4';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);

  // Sculpted gentle wind ripples
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x += 2) {
      const ripple = Math.sin((y / S) * Math.PI * 16 + Math.sin((x / S) * Math.PI * 4) * 1.4) * 0.5 + 0.5;
      const hv = Math.round(90 + ripple * 90);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, y, 2, 1);
      if (ripple > 0.7) {
        ctx.fillStyle = 'rgba(255,248,225,0.12)';
        ctx.fillRect(x, y, 2, 1);
      }
    }
  }
  let seed = 202;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,249,232,0.42)' : 'rgba(182,158,108,0.34)';
    ctx.fillRect(x, y, 1.5 + rand() * 2, 1.5);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeat, repeat),
    normalMap: heightToNormalMap(cHeight, 2.1, anisotropy, repeat, repeat),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeat, repeat),
  };
}

/**
 * Rich lush coastal park grass PBR set with blade normal map & natural tonal variation.
 */
export function createGrassTextureSet(anisotropy: number, repeat = 42): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#388a2e';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#555555';
  hCtx.fillRect(0, 0, S, S);

  let seed = 777;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 80; i++) {
    const px = rand() * S;
    const py = rand() * S;
    const r = 24 + rand() * 58;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    const bright = rand() > 0.45;
    g.addColorStop(0, bright ? 'rgba(98, 178, 44, 0.32)' : 'rgba(24, 102, 34, 0.34)');
    g.addColorStop(1, 'rgba(56, 138, 46, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 4200; i++) {
    const bx = rand() * S;
    const by = rand() * S;
    const h = 7 + rand() * 14;
    const lean = (rand() - 0.5) * 6;
    const hue = 86 + rand() * 34;
    const sat = 54 + rand() * 26;
    const lit = 22 + rand() * 28;
    ctx.strokeStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
    ctx.lineWidth = 1.1 + rand() * 1.3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean * 0.5, by - h * 0.5, bx + lean, by - h);
    ctx.stroke();

    const bv = 90 + Math.floor(rand() * 150);
    hCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    hCtx.lineWidth = 1.4;
    hCtx.beginPath();
    hCtx.moveTo(bx, by);
    hCtx.lineTo(bx + lean, by - h);
    hCtx.stroke();
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeat, repeat),
    normalMap: heightToNormalMap(cHeight, 2.5, anisotropy, repeat, repeat),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeat, repeat),
  };
}

/**
 * Ringed tropical palm bark PBR set so trunks look genuinely textured and organic up close.
 */
export function createPalmBarkTextureSet(anisotropy: number): PBRTextureSet {
  const W = 256;
  const H = 512;
  const [cColor, ctx] = makeCanvas(W, H);
  const [cRough, rCtx] = makeCanvas(W, H);
  const [cHeight, hCtx] = makeCanvas(W, H);

  ctx.fillStyle = '#8b6d50';
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 22) {
    ctx.fillStyle = '#634a34';
    ctx.fillRect(0, y, W, 5);
    ctx.fillStyle = '#a38566';
    ctx.fillRect(0, y + 5, W, 11);
    hCtx.fillStyle = '#383838';
    hCtx.fillRect(0, y, W, 5);
    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(0, y + 5, W, 11);
  }

  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(62,44,28,0.28)' : 'rgba(182,154,124,0.24)';
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 1 + rand() * 3);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, 1, 2),
    normalMap: heightToNormalMap(cHeight, 3.6, anisotropy, 1, 2),
    roughnessMap: configureTexture(cRough, false, anisotropy, 1, 2),
  };
}

export function createCloudSpriteTexture(): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  const puffs = [
    [128, 138, 68, 0.88, '#c2dff5'],
    [76, 146, 48, 0.82, '#bcdbf2'],
    [182, 146, 50, 0.82, '#bfdcf3'],
    [98, 114, 54, 0.9, '#eef7ff'],
    [154, 112, 56, 0.9, '#eef7ff'],
    [128, 92, 52, 0.94, '#f5fbff'],
  ] as const;
  for (const [x, y, r, a, c] of puffs) {
    const g = ctx.createRadialGradient(x - r * 0.14, y - r * 0.22, r * 0.08, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(0.55, `rgba(235,246,255,${a * 0.82})`);
    g.addColorStop(1, 'rgba(235,246,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSignTexture(title: string, subtitle: string, accentHex = '#0ea5e9'): THREE.CanvasTexture {
  const W = 512;
  const H = 160;
  const [canvas, ctx] = makeCanvas(W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f4fbff');
  bg.addColorStop(0.48, '#d6eefc');
  bg.addColorStop(0.52, '#b9e2fa');
  bg.addColorStop(1, '#dcf3ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, accentHex);
  bar.addColorStop(1, '#20c997');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 16);

  ctx.strokeStyle = 'rgba(14, 120, 200, 0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  ctx.fillStyle = '#064478';
  ctx.font = '700 48px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, H * 0.48);

  ctx.fillStyle = '#0a74ad';
  ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(subtitle, W / 2, H * 0.77);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBillboardTexture(variant: 'aqua' | 'music' | 'nature' | 'transit'): THREE.CanvasTexture {
  const W = 640;
  const H = 360;
  const [canvas, ctx] = makeCanvas(W, H);
  const themes = {
    aqua: { top: '#0056b3', bot: '#00c6e0', orb: '#54e8ff', title: 'PURE AQUA BAY', sub: 'Crystal Shores · Living Water · 2006' },
    music: { top: '#0c7a5c', bot: '#48e59a', orb: '#a8ff78', title: 'SONIC BREEZE FM', sub: 'Chilled Chords & Horizon Beats' },
    nature: { top: '#0284c7', bot: '#78d957', orb: '#e8ff99', title: 'SOLSTICE GARDENS', sub: 'Botanical Glass Dome · Open Daily' },
    transit: { top: '#003c96', bot: '#22a6f2', orb: '#9be7ff', title: 'AERO MONORAIL', sub: 'Bay Loop · Downtown · Marina · Oasis' },
  };
  const th = themes[variant];
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, th.top);
  grad.addColorStop(1, th.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(W * 0.25, H * 0.1, W * 0.7, H * 0.55, -0.2, 0, Math.PI * 2);
  ctx.fill();

  const orbGrad = ctx.createRadialGradient(W * 0.76, H * 0.42, 12, W * 0.78, H * 0.48, 108);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.35, th.orb);
  orbGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.48, 108, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px Outfit, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 32, 86, 0.45)';
  ctx.shadowBlur = 12;
  ctx.fillText(th.title, 42, H * 0.42);
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(235, 250, 255, 0.95)';
  ctx.font = '600 22px Plus Jakarta Sans, sans-serif';
  ctx.fillText(th.sub, 44, H * 0.58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSunFlareTexture(): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255, 252, 238, 0.85)');
  g.addColorStop(0.16, 'rgba(255, 244, 210, 0.55)');
  g.addColorStop(0.4, 'rgba(148, 220, 255, 0.18)');
  g.addColorStop(1, 'rgba(80, 185, 245, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 128;
  const [canvas, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(6, 30, 62, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 30, 62, 0.22)');
  g.addColorStop(1, 'rgba(6, 30, 62, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedChromeTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#c8dce8';
  ctx.fillRect(0, 0, S, S);
  let seed = 21;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < S; y++) {
    const v = 186 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${v},${Math.min(255, v + 6)},${Math.min(255, v + 14)})`;
    ctx.fillRect(0, y, S, 1);
  }
  return configureTexture(canvas, true, anisotropy, 2, 2);
}

/**
 * Weathered coastal teakwood boardwalk / pier / yacht deck planks with seams, grain, rivets & normal map.
 */
export function createWoodDeckTextureSet(anisotropy: number, repeatX = 4, repeatY = 8): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#181818';
  hCtx.fillRect(0, 0, S, S);

  const planks = 8;
  const pw = S / planks;
  let seed = 313;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const tone = 148 + Math.floor(rand() * 34);
    const r = Math.min(255, tone + 20);
    const g = Math.floor(tone * 0.78);
    const b = Math.floor(tone * 0.56);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x + 2, 0, pw - 4, S);

    hCtx.fillStyle = '#d4d4d4';
    hCtx.fillRect(x + 3, 0, pw - 6, S);

    const rv = 115 + Math.floor(rand() * 48);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x + 2, 0, pw - 4, S);

    // Fine longitudinal wood grain fibers
    for (let s = 0; s < 36; s++) {
      const gx = x + 3 + rand() * (pw - 6);
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(65,38,18,0.22)' : 'rgba(222,190,152,0.2)';
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + (rand() - 0.5) * 4, S * 0.33, gx + (rand() - 0.5) * 4, S * 0.66, gx, S);
      ctx.stroke();

      const hv = 165 + Math.floor(rand() * 45);
      hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.lineWidth = 1;
      hCtx.beginPath();
      hCtx.moveTo(gx, 0);
      hCtx.lineTo(gx, S);
      hCtx.stroke();
    }

    // Horizontal butt-joint seams & dual brass/chrome deck bolts
    const jointY = Math.floor(((i * 173 + 64) % S));
    ctx.fillStyle = '#382618';
    ctx.fillRect(x + 2, jointY, pw - 4, 3);
    hCtx.fillStyle = '#202020';
    hCtx.fillRect(x + 2, jointY, pw - 4, 3);

    for (const bx of [x + 11, x + pw - 11]) {
      for (const by of [jointY - 12, jointY + 15]) {
        const wy = (by + S) % S;
        ctx.fillStyle = '#524033';
        ctx.beginPath();
        ctx.arc(bx, wy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        hCtx.fillStyle = '#555555';
        hCtx.beginPath();
        hCtx.arc(bx, wy, 2.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 3.0, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}

/**
 * Architectural poured coastal concrete PBR set with formwork panels, tie-holes & salt weathering.
 */
export function createSeawallConcreteTextureSet(anisotropy: number, repeatX = 8, repeatY = 1): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#ced8e0';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#bcbcbc';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#a0a0a0';
  hCtx.fillRect(0, 0, S, S);

  let seed = 419;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Mineral aggregate speckle
  for (let i = 0; i < 11000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = 165 + Math.floor(rand() * 64);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 10},0.34)`;
    ctx.fillRect(x, y, 2, 2);
    const hv = 110 + Math.floor(rand() * 90);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // Subtle lower damp tide darkening
  const damp = ctx.createLinearGradient(0, S * 0.52, 0, S);
  damp.addColorStop(0, 'rgba(26, 72, 92, 0)');
  damp.addColorStop(1, 'rgba(26, 72, 92, 0.36)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, S * 0.52, S, S * 0.48);

  const rdamp = rCtx.createLinearGradient(0, S * 0.52, 0, S);
  rdamp.addColorStop(0, 'rgba(80,80,80,0)');
  rdamp.addColorStop(1, 'rgba(65,65,65,0.65)');
  rCtx.fillStyle = rdamp;
  rCtx.fillRect(0, S * 0.52, S, S * 0.48);

  // Panel seams + recessed tie-rod dimples
  for (let x = 0; x < S; x += 128) {
    ctx.fillStyle = 'rgba(72, 90, 108, 0.5)';
    ctx.fillRect(x, 0, 3, S);
    hCtx.fillStyle = '#383838';
    hCtx.fillRect(x, 0, 3, S);
    for (const ty of [96, 256, 400]) {
      for (const tx of [x + 28, x + 100]) {
        ctx.fillStyle = 'rgba(56, 72, 88, 0.5)';
        ctx.beginPath();
        ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
        ctx.fill();
        hCtx.fillStyle = '#242424';
        hCtx.beginPath();
        hCtx.arc(tx, ty, 3.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }
  ctx.fillStyle = 'rgba(72, 90, 108, 0.42)';
  ctx.fillRect(0, 256, S, 3);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 256, S, 3);

  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 2.8, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}

/**
 * Stratified sunlit coastal limestone cliff & boulder PBR set with strong normal relief.
 */
export function createRockCliffTextureSet(anisotropy: number, repeatX = 6, repeatY = 2): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#9aa09f';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);

  let seed = 601;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Horizontal sedimentary rock strata bands
  for (let y = 0; y < S; y += 8) {
    const band = Math.sin(y * 0.055) * 20 + Math.cos(y * 0.14) * 14 + (rand() - 0.5) * 22;
    const base = Math.max(92, Math.min(205, Math.round(148 + band)));
    ctx.fillStyle = `rgb(${base + 8}, ${base + 4}, ${base - 6})`;
    ctx.fillRect(0, y, S, 10);
    const hv = Math.max(30, Math.min(235, Math.round(128 + band * 1.9)));
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, S, 10);
  }
  // Fractures and crevices
  for (let i = 0; i < 48; i++) {
    let cx = rand() * S;
    let cy = rand() * S;
    ctx.strokeStyle = 'rgba(42, 46, 48, 0.5)';
    ctx.lineWidth = 1 + rand() * 2.5;
    hCtx.strokeStyle = '#181818';
    hCtx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    hCtx.beginPath();
    ctx.moveTo(cx, cy);
    hCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 65;
      cy += 12 + rand() * 32;
      ctx.lineTo(cx, cy);
      hCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    hCtx.stroke();
  }
  for (let i = 0; i < 6500; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(235,228,210,0.22)' : 'rgba(65,68,62,0.28)';
    ctx.fillRect(x, y, 2 + rand() * 3, 2);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 4.0, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}

/**
 * Alpha-cutout painted feathered tropical palm frond texture for natural sunlit foliage silhouettes.
 */
export function createPalmFrondTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);

  // Tapered central woody midrib stem
  const stemGrad = ctx.createLinearGradient(0, H, 0, 0);
  stemGrad.addColorStop(0, '#6c8c2a');
  stemGrad.addColorStop(0.5, '#59a628');
  stemGrad.addColorStop(1, '#72bf2e');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 6, H);
  ctx.lineTo(W * 0.5 + 6, H);
  ctx.lineTo(W * 0.5 + 1.5, 16);
  ctx.lineTo(W * 0.5 - 1.5, 16);
  ctx.closePath();
  ctx.fill();

  const pairs = 26;
  let seed = 88;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = H - 24 - t * (H - 46);
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const len = 18 + envelope * (W * 0.45);
    const w = 6 + envelope * 7.5;

    for (const side of [-1, 1]) {
      const tipX = W * 0.5 + side * len * (0.94 + rand() * 0.08);
      const tipY = y - (18 + (1 - t) * 28 + rand() * 8);
      const midX = W * 0.5 + side * len * 0.52;
      const midY = y - 8;

      const g = ctx.createLinearGradient(W * 0.5, y, tipX, tipY);
      const dark = rand() > 0.5 ? '#1b6d1e' : '#237e24';
      const bright = rand() > 0.5 ? '#5ec22e' : '#4ab529';
      g.addColorStop(0, dark);
      g.addColorStop(0.55, '#339c25');
      g.addColorStop(1, bright);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, y + w * 0.35);
      ctx.quadraticCurveTo(midX, midY - w * 0.9, tipX, tipY);
      ctx.quadraticCurveTo(midX, midY + w * 0.75, W * 0.5, y - w * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Woven canvas awning texture for beach umbrellas & cabanas.
 */
export function createStripedCanvasTexture(primaryHex: string, secondaryHex: string, anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  const stripes = 8;
  const sw = S / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? primaryHex : secondaryHex;
    ctx.fillRect(i * sw, 0, sw, S);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.045)';
  for (let y = 0; y < S; y += 3) {
    ctx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 3) {
    ctx.fillRect(x, 0, 1, S);
  }
  return configureTexture(canvas, true, anisotropy, 1, 1);
}

/**
 * Bright turquoise caustic-mottled seabed texture beneath the crystal shallow beach water.
 */
export function createSeabedTexture(anisotropy: number, repeat = 18): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#33b5c4';
  ctx.fillRect(0, 0, S, S);
  let seed = 909;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 65; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 18 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(130, 238, 240, 0.34)');
    g.addColorStop(1, 'rgba(20, 128, 165, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(canvas, true, anisotropy, repeat, repeat);
}

/**
 * Crisp 4-lane asphalt boulevard highway PBR set with lane dividers, tire wear sheen, aggregate grain & edge curbs.
 */
export function createHighwayTextureSet(anisotropy: number, repeatX = 1, repeatY = 24): PBRTextureSet {
  const W = 512;
  const H = 512;
  const [cColor, ctx] = makeCanvas(W, H);
  const [cRough, rCtx] = makeCanvas(W, H);
  const [cHeight, hCtx] = makeCanvas(W, H);

  ctx.fillStyle = '#28313c';
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, W, H);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, W, H);

  let seed = 555;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 22000; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const v = 30 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${v},${v + 6},${v + 12},0.55)`;
    ctx.fillRect(x, y, 2, 2);
    const hv = 82 + Math.floor(rand() * 108);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }
  // Subtle oil & tire wear tracks along all 4 lanes
  for (const tx of [74, 186, 326, 438]) {
    const tg = rCtx.createLinearGradient(tx - 26, 0, tx + 26, 0);
    tg.addColorStop(0, 'rgba(165,165,165,0)');
    tg.addColorStop(0.5, 'rgba(52,52,52,0.72)');
    tg.addColorStop(1, 'rgba(165,165,165,0)');
    rCtx.fillStyle = tg;
    rCtx.fillRect(tx - 26, 0, 52, H);
  }
  // Concrete curb shoulders
  ctx.fillStyle = '#b8c4ce';
  ctx.fillRect(0, 0, 18, H);
  ctx.fillRect(W - 18, 0, 18, H);
  // Crisp sunlit coastal aqua edge stripes
  ctx.fillStyle = '#38d2f0';
  ctx.fillRect(22, 0, 7, H);
  ctx.fillRect(W - 29, 0, 7, H);
  // Double amber center divider line
  ctx.fillStyle = '#e5b84b';
  ctx.fillRect(W / 2 - 9, 0, 6, H);
  ctx.fillRect(W / 2 + 3, 0, 6, H);
  // Dashed crisp white lane lines
  ctx.fillStyle = '#edf5fb';
  for (let y = 18; y < H; y += 96) {
    ctx.fillRect(W * 0.25 - 4, y, 8, 52);
    ctx.fillRect(W * 0.75 - 4, y, 8, 52);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 2.7, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}

/**
 * Architectural interlocking concrete paver sidewalk PBR set for raised urban curbs & plazas.
 */
export function createSidewalkTextureSet(anisotropy: number, repeatX = 2, repeatY = 20): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#9aa8b4';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#c4c4c4';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 8;
  const cw = S / cols;
  const rh = S / rows;
  let seed = 432;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * (cw * 0.5);
    for (let x = -1; x <= cols; x++) {
      const px = x * cw + off;
      const py = y * rh;
      const v = 192 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${v},${v + 5},${v + 9})`;
      ctx.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
      hCtx.fillStyle = '#dcdcdc';
      hCtx.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      const rv = 112 + Math.floor(rand() * 44);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
    }
  }
  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 2.9, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}

/**
 * Painted leafy broad-leaf coastal shade tree canopy cluster alpha texture.
 */
export function createLeafClusterTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  let seed = 707;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 86;
    const x = S * 0.5 + Math.cos(a) * rad;
    const y = S * 0.5 + Math.sin(a) * rad;
    const len = 18 + rand() * 22;
    const w = 9 + rand() * 10;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    const hue = 92 + rand() * 34;
    const sat = 48 + rand() * 26;
    const lit = 24 + rand() * 28;
    ctx.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, w, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,245,140,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len * 0.7, 0);
    ctx.lineTo(len * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-contrast seamless micro-detail terrain texture (earthy soil, tiny pebbles, grass mottling)
 * multiplied over vertex-colored terrain biomes so the ground looks genuinely organic & detailed up close!
 */
export function createTerrainDetailTextureSet(anisotropy: number, repeat = 110): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);

  let seed = 919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Organic mottled patches (gives varied sunlit/shaded earth, sand & meadow depth!)
  for (let i = 0; i < 120; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 18 + rand() * 56;
    const bright = rand() > 0.48;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255,255,255,0.28)' : 'rgba(115,115,115,0.3)');
    g.addColorStop(1, 'rgba(205,205,205,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine grit, soil granules, wind ripples & blade micro-bumps
  for (let i = 0; i < 18000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = 138 + Math.floor(rand() * 112);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 2 + rand() * 2, 2);
    const hv = 55 + Math.floor(rand() * 165);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }
  // Tiny subtle mineral flecks
  for (let i = 0; i < 1600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rv = 150 + Math.floor(rand() * 88);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 3, 3);
  }

  return {
    map: configureTexture(cColor, true, anisotropy, repeat, repeat),
    normalMap: heightToNormalMap(cHeight, 3.6, anisotropy, repeat, repeat),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeat, repeat),
  };
}

/**
 * Natural alpha-cutout feathered grass blade clump texture so meadow grass reads soft & organic, never spiky cones!
 */
export function createGrassTuftTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.clearRect(0, 0, S, S);
  let seed = 404;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 28; i++) {
    const bx = 26 + rand() * (S - 52);
    const h = 95 + rand() * 135;
    const curve = (rand() - 0.5) * 68;
    const w = 5 + rand() * 7;
    const g = ctx.createLinearGradient(bx, S, bx + curve, S - h);
    g.addColorStop(0, '#22591e');
    g.addColorStop(0.55, '#469e2c');
    g.addColorStop(1, rand() > 0.4 ? '#8ed442' : '#74c236');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, S);
    ctx.quadraticCurveTo(bx + curve * 0.35 - w * 0.2, S - h * 0.55, bx + curve, S - h);
    ctx.quadraticCurveTo(bx + curve * 0.35 + w * 0.3, S - h * 0.55, bx + w * 0.5, S);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Coastal resort cobblestone / herringbone stone-paver promenade road PBR set for road variety!
 */
export function createCobbleRoadTextureSet(anisotropy: number, repeatX = 2, repeatY = 20): PBRTextureSet {
  const S = 512;
  const [cColor, ctx] = makeCanvas(S, S);
  const [cRough, rCtx] = makeCanvas(S, S);
  const [cHeight, hCtx] = makeCanvas(S, S);

  ctx.fillStyle = '#5a6066';
  ctx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 12;
  const cw = S / cols;
  const rh = S / rows;
  let seed = 678;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * (cw * 0.5);
    for (let x = -1; x <= cols; x++) {
      const px = x * cw + off;
      const py = y * rh;
      const warm = rand() > 0.55 ? 14 : 0;
      const v = 138 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v + warm},${v + Math.floor(warm * 0.65)},${v - 2})`;
      ctx.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
      hCtx.fillStyle = '#d2d2d2';
      hCtx.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      const rv = 95 + Math.floor(rand() * 52);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(px + 2.5, py + 2.5, cw - 5, rh - 5);
    }
  }
  // Subtle turquoise coastal edge strips
  ctx.fillStyle = '#38d2f0';
  ctx.fillRect(10, 0, 8, S);
  ctx.fillRect(S - 18, 0, 8, S);

  return {
    map: configureTexture(cColor, true, anisotropy, repeatX, repeatY),
    normalMap: heightToNormalMap(cHeight, 3.4, anisotropy, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, anisotropy, repeatX, repeatY),
  };
}



