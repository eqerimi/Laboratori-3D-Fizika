import * as THREE from 'three';

export interface LabTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  dispose: () => void;
}

/** Simple deterministic pseudo-random generator for reproducible textures */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  {
    repeat = [1, 1],
    isColor = true,
  }: { repeat?: [number, number]; isColor?: boolean } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a seamless tileable warm-oak laboratory workbench PBR texture set
 * (albedo + bump + roughness) for Three.js MeshStandardMaterial.
 *
 * Designed as a drop-in match for a Nano Banana-generated oak albedo texture
 * saved to `/public/textures/oak-bench.png`.
 */
export function createOakBenchTextureSet({
  repeat = [2.4, 1.0],
  seed = 42,
}: {
  repeat?: [number, number];
  seed?: number;
} = {}): LabTextureSet {
  const size = 512;
  const rand = mulberry32(seed);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const planks = 6;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    // Slight plank-to-plank warmth variation
    const toneShift = (rand() - 0.5) * 18;
    const baseR = Math.round(176 + toneShift);
    const baseG = Math.round(145 + toneShift * 0.85);
    const baseB = Math.round(112 + toneShift * 0.65);

    cCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    cCtx.fillRect(0, y0, size, plankH);

    // Base roughness (matte satin lab varnish ~ 0.68-0.78)
    const roughBase = Math.round(176 + (rand() - 0.5) * 20);
    rCtx.fillStyle = `rgb(${roughBase}, ${roughBase}, ${roughBase})`;
    rCtx.fillRect(0, y0, size, plankH);

    bCtx.fillStyle = 'rgb(128, 128, 128)';
    bCtx.fillRect(0, y0, size, plankH);

    // Wood grain fibers (periodic horizontally so seams tile cleanly)
    const freq1 = 2 + Math.floor(rand() * 3);
    const phase = rand() * Math.PI * 2;
    const fiberCount = 46;

    for (let f = 0; f < fiberCount; f++) {
      const fy = y0 + 2 + rand() * (plankH - 4);
      const amp = 1.2 + rand() * 3.2;
      const dark = rand() > 0.35;
      const alpha = 0.06 + rand() * 0.14;

      cCtx.strokeStyle = dark
        ? `rgba(88, 62, 38, ${alpha})`
        : `rgba(218, 192, 158, ${alpha * 0.85})`;
      cCtx.lineWidth = 0.7 + rand() * 1.9;
      cCtx.beginPath();

      bCtx.strokeStyle = dark
        ? `rgba(92, 92, 92, ${alpha * 1.8})`
        : `rgba(165, 165, 165, ${alpha * 1.2})`;
      bCtx.lineWidth = cCtx.lineWidth;
      bCtx.beginPath();

      rCtx.strokeStyle = dark
        ? `rgba(212, 212, 212, ${alpha * 1.2})`
        : `rgba(148, 148, 148, ${alpha * 1.0})`;
      rCtx.lineWidth = cCtx.lineWidth;
      rCtx.beginPath();

      for (let x = 0; x <= size; x += 8) {
        const y =
          fy +
          Math.sin((x / size) * Math.PI * 2 * freq1 + phase + f * 0.25) * amp +
          Math.sin((x / size) * Math.PI * 2 * (freq1 * 2) + f) * (amp * 0.35);
        const clampedY = Math.max(y0 + 1, Math.min(y0 + plankH - 1, y));
        if (x === 0) {
          cCtx.moveTo(x, clampedY);
          bCtx.moveTo(x, clampedY);
          rCtx.moveTo(x, clampedY);
        } else {
          cCtx.lineTo(x, clampedY);
          bCtx.lineTo(x, clampedY);
          rCtx.lineTo(x, clampedY);
        }
      }
      cCtx.stroke();
      bCtx.stroke();
      rCtx.stroke();
    }

    // Subtle plank join seam
    cCtx.fillStyle = 'rgba(72, 50, 32, 0.36)';
    cCtx.fillRect(0, y0, size, 1.5);
    bCtx.fillStyle = 'rgba(42, 42, 42, 0.85)';
    bCtx.fillRect(0, y0, size, 2);
    rCtx.fillStyle = 'rgba(230, 230, 230, 0.9)';
    rCtx.fillRect(0, y0, size, 2);
  }

  const map = configureTexture(colorCanvas, { repeat, isColor: true });
  const bumpMap = configureTexture(bumpCanvas, { repeat, isColor: false });
  const roughnessMap = configureTexture(roughCanvas, { repeat, isColor: false });

  // Automatically upgrade to the Nano Banana oak butcher-block texture when available
  let disposed = false;
  const img = new Image();
  img.onload = () => {
    if (disposed) return;
    cCtx.drawImage(img, 0, 0, size, size);
    map.needsUpdate = true;

    // Derive matching subtle bump & roughness maps from the real photo luminance
    const src = cCtx.getImageData(0, 0, size, size);
    const bumpData = bCtx.createImageData(size, size);
    const roughData = rCtx.createImageData(size, size);
    for (let i = 0; i < src.data.length; i += 4) {
      const lum = src.data[i] * 0.299 + src.data[i + 1] * 0.587 + src.data[i + 2] * 0.114;
      const bVal = Math.max(0, Math.min(255, Math.round(128 + (lum - 140) * 0.85)));
      bumpData.data[i] = bVal;
      bumpData.data[i + 1] = bVal;
      bumpData.data[i + 2] = bVal;
      bumpData.data[i + 3] = 255;

      // Matte-satin lab varnish (~0.64-0.84) darker grain slightly rougher
      const rVal = Math.max(150, Math.min(228, Math.round(212 - (lum - 110) * 0.35)));
      roughData.data[i] = rVal;
      roughData.data[i + 1] = rVal;
      roughData.data[i + 2] = rVal;
      roughData.data[i + 3] = 255;
    }
    bCtx.putImageData(bumpData, 0, 0);
    rCtx.putImageData(roughData, 0, 0);
    bumpMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
  };
  img.src = '/textures/oak-bench.jpg';

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      disposed = true;
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates an orthographic 2D silkscreened brushed-aluminum faceplate texture
 * for BenchPowerSupply3D. Static artwork (ticks, labels, screw heads, hairlines)
 * lives on this texture while live LCD readouts & 3D knobs layer cleanly on top.
 */
export function createPowerSupplyFaceplateTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 738;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(99);

  const drawBackground = () => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#dbe2ea');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#bcc8d6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      const y = rand() * h;
      ctx.strokeStyle =
        rand() > 0.5
          ? `rgba(255,255,255,${0.06 + rand() * 0.1})`
          : `rgba(71,85,105,${0.04 + rand() * 0.08})`;
      ctx.lineWidth = 0.8 + rand() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  };

  const drawSilkscreen = () => {
  // Outer silkscreen border
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Top instrument model bar (thin header aligned above display & knobs)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(24, 10, w - 48, 28);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DC REGULATED POWER SUPPLY  ·  0–15 V / 5 A', 40, 24);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 14px "Consolas", monospace';
  ctx.fillText('LAB-PS 300', w - 40, 24);

  // Display bezel frame shadow (left upper quadrant matching mesh at [-0.18, 0.76], 0.88×0.5)
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(46, 46, 662, 378);

  // Rotary knob dial ticks on right side (Voltage & Current knobs)
  const drawKnobScale = (cx: number, cy: number, title: string) => {
    ctx.save();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.78 + (i / 10) * (Math.PI * 1.44);
      const r1 = 68;
      const r2 = i % 2 === 0 ? 82 : 76;
      ctx.strokeStyle = i === 0 || i === 10 ? '#0f172a' : '#475569';
      ctx.lineWidth = i % 2 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 18px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, cx, cy + 84);
    ctx.restore();
  };

  drawKnobScale(858, 143, 'VOLTAGE');
  drawKnobScale(858, 339, 'CURRENT');

  // Bottom control divider strip
  ctx.fillStyle = 'rgba(30, 41, 59, 0.08)';
  ctx.fillRect(28, 488, w - 56, 214);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 488);
  ctx.lineTo(w - 28, 488);
  ctx.stroke();

  // Switch labels
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 17px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POWER', 132, 514);
  ctx.fillText('POLARITY', 348, 514);
  ctx.fillStyle = '#64748b';
  ctx.font = 'bold 15px "Inter", system-ui, sans-serif';
  ctx.fillText('− / +', 348, 682);

  // Output terminals box & labels
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(496, 510, 470, 174);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px "Inter", system-ui, sans-serif';
  ctx.fillText('DC OUTPUT TERMINALS (4mm SAFETY)', 731, 534);

  const labels = [
    { x: 572, text: '+', color: '#dc2626' },
    { x: 726, text: 'GND', color: '#15803d' },
    { x: 880, text: '−', color: '#0f172a' },
  ];
  for (const lbl of labels) {
    ctx.fillStyle = lbl.color;
    ctx.font = 'bold 26px "Inter", system-ui, sans-serif';
    ctx.fillText(lbl.text, lbl.x, 662);
  }

  // Four corner Phillips screw heads
  const screws = [
    [38, 38],
    [w - 38, 38],
    [38, h - 38],
    [w - 38, h - 38],
  ];
  for (const [sx, sy] of screws) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 2);
    ctx.lineTo(sx + 5, sy + 2);
    ctx.stroke();
  }
  };

  drawBackground();
  drawSilkscreen();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  // Upgrade background with the Nano Banana brushed anodized aluminum photo when available
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 0, 0, w, h);
    // Slight cool tint veil so dark silkscreen lines keep strong contrast
    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.fillRect(0, 0, w, h);
    drawSilkscreen();
    tex.needsUpdate = true;
  };
  img.src = '/textures/brushed-metal.jpg';

  return tex;
}

/**
 * Generates a subtle matte physics laboratory wall backdrop texture,
 * automatically upgrading to `/textures/lab-wall.jpg` (Nano Banana asset) when loaded.
 */
export function createLabWallTexture({
  repeat = [1, 1],
}: {
  repeat?: [number, number];
} = {}): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e8edf5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = configureTexture(canvas, { repeat, isColor: true });
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    tex.needsUpdate = true;
  };
  img.src = '/textures/lab-wall.jpg';
  return tex;
}

/**
 * Loads an optional external image texture (e.g., from Nano Banana saved in
 * `/public/textures/...`) and swaps it onto `onLoad` without blocking initial
 * procedural rendering.
 */
export function tryLoadOverrideTexture(
  url: string,
  {
    repeat = [1, 1],
    onLoad,
  }: {
    repeat?: [number, number];
    onLoad: (texture: THREE.Texture) => void;
  }
): () => void {
  let cancelled = false;
  const loader = new THREE.TextureLoader();
  loader.load(
    url,
    (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat[0], repeat[1]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      onLoad(tex);
    },
    undefined,
    () => {
      // Silently keep procedural fallback texture when override file isn't present
    }
  );
  return () => {
    cancelled = true;
  };
}
