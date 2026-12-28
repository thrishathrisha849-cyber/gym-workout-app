/**
 * Client-side image compression and thumbnail generation for fast offline photo storage in IndexedDB.
 */
export async function compressProgressPhoto(file: File): Promise<{
  blob: Blob;
  thumbnailBlob: Blob;
  width: number;
  height: number;
  mimeType: string;
  sizeBytes: number;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file'));
    el.src = dataUrl;
  });

  const maxDim = 1400;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  const mimeType = 'image/jpeg';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image compression failed'))),
      mimeType,
      0.84
    );
  });

  // Thumbnail (max 420px)
  const thumbMax = 420;
  const tRatio = Math.min(thumbMax / width, thumbMax / height, 1);
  const tw = Math.round(width * tRatio);
  const th = Math.round(height * tRatio);
  const tCanvas = document.createElement('canvas');
  tCanvas.width = tw;
  tCanvas.height = th;
  const tCtx = tCanvas.getContext('2d');
  if (!tCtx) throw new Error('Canvas unavailable');
  tCtx.drawImage(canvas, 0, 0, tw, th);
  const thumbnailBlob = await new Promise<Blob>((resolve, reject) => {
    tCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Thumbnail generation failed'))),
      mimeType,
      0.75
    );
  });

  return {
    blob,
    thumbnailBlob,
    width,
    height,
    mimeType,
    sizeBytes: blob.size,
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to encode photo'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Generates crisp athletic placeholder check-in cards via Canvas so users can immediately
 * explore the Before/After comparison slider without uploading private photos.
 */
export async function generateSampleProgressBlob(options: {
  label: string;
  weekText: string;
  weightText: string;
  bfText: string;
  pose: 'front' | 'side' | 'back';
  accent: string;
  shoulderScale: number;
  waistScale: number;
}): Promise<{ blob: Blob; thumbnailBlob: Blob; width: number; height: number }> {
  const width = 640;
  const height = 840;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Gradient studio background
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#141418');
  grad.addColorStop(0.55, '#0e0e11');
  grad.addColorStop(1, '#09090b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle calibration grid
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Spotlight glow behind silhouette
  const glow = ctx.createRadialGradient(width / 2, height * 0.44, 40, width / 2, height * 0.44, 290);
  glow.addColorStop(0, `${options.accent}2e`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Clean geometric athletic figure silhouette
  ctx.save();
  ctx.translate(width / 2, height * 0.19);
  ctx.fillStyle = '#27272d';
  ctx.strokeStyle = `${options.accent}99`;
  ctx.lineWidth = 2.5;

  const sW = 108 * options.shoulderScale;
  const wW = 68 * options.waistScale;
  const hW = 82;

  // Head
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (options.pose === 'side') {
    // Side athletic profile torso
    ctx.beginPath();
    ctx.moveTo(-22, 42);
    ctx.quadraticCurveTo(42 * options.shoulderScale, 75, 48 * options.shoulderScale, 145);
    ctx.quadraticCurveTo(40 * options.waistScale, 225, 36 * options.waistScale, 285);
    ctx.lineTo(44, 470);
    ctx.lineTo(-26, 470);
    ctx.lineTo(-34, 285);
    ctx.quadraticCurveTo(-48, 170, -34, 65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Front / Back symmetrical V-taper silhouette
    ctx.beginPath();
    ctx.moveTo(-28, 42);
    ctx.lineTo(-sW, 74);
    ctx.quadraticCurveTo(-sW - 18, 155, -sW - 22, 265);
    ctx.lineTo(-sW + 8, 272);
    ctx.lineTo(-sW + 18, 150);
    ctx.lineTo(-wW, 255);
    ctx.lineTo(-hW, 330);
    ctx.lineTo(-hW + 16, 515);
    ctx.lineTo(-16, 515);
    ctx.lineTo(0, 360);
    ctx.lineTo(16, 515);
    ctx.lineTo(hW - 16, 515);
    ctx.lineTo(hW, 330);
    ctx.lineTo(wW, 255);
    ctx.lineTo(sW - 18, 150);
    ctx.lineTo(sW - 8, 272);
    ctx.lineTo(sW + 22, 265);
    ctx.quadraticCurveTo(sW + 18, 155, sW, 74);
    ctx.lineTo(28, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle measurement guide lines
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = `${options.accent}66`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-sW - 35, 95);
    ctx.lineTo(sW + 35, 95);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-wW - 35, 255);
    ctx.lineTo(wW + 35, 255);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Top badge
  ctx.fillStyle = `${options.accent}22`;
  ctx.strokeStyle = `${options.accent}77`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(32, 32, 210, 42, 21);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = options.accent;
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText(`SAMPLE • ${options.label.toUpperCase()}`, 52, 59);

  // Bottom HUD bar
  ctx.fillStyle = 'rgba(17,17,20,0.9)';
  ctx.beginPath();
  ctx.roundRect(28, height - 134, width - 56, 106, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.stroke();

  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(options.weekText, 56, height - 86);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 19px Inter, system-ui, sans-serif';
  ctx.fillText(`${options.pose.toUpperCase()} CHECK-IN`, 56, height - 52);

  ctx.textAlign = 'right';
  ctx.fillStyle = options.accent;
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText(options.weightText, width - 56, height - 86);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(options.bfText, width - 56, height - 52);

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.88)
  );
  const tCanvas = document.createElement('canvas');
  tCanvas.width = 320;
  tCanvas.height = 420;
  tCanvas.getContext('2d')!.drawImage(canvas, 0, 0, 320, 420);
  const thumbnailBlob = await new Promise<Blob>((resolve) =>
    tCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.8)
  );

  return { blob, thumbnailBlob, width, height };
}
