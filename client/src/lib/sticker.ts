/** Turns an image (ideally with transparency) into a sticker: draws a white outline + soft shadow by stamping the alpha mask around a circle. */
export async function makeSticker(src: string, outline = 10): Promise<string> {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = src; await img.decode();
  const max = 600, s = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * s), h = Math.round(img.height * s), pad = outline + 4;
  const mask = document.createElement('canvas'); mask.width = w; mask.height = h;
  mask.getContext('2d')!.drawImage(img, 0, 0, w, h);
  // white silhouette of the mask
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h;
  const sc = sil.getContext('2d')!; sc.drawImage(mask, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = '#fff'; sc.fillRect(0, 0, w, h);
  const out = document.createElement('canvas'); out.width = w + pad * 2; out.height = h + pad * 2;
  const c = out.getContext('2d')!;
  c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) c.drawImage(sil, pad + Math.cos(a) * outline, pad + Math.sin(a) * outline);
  c.shadowColor = 'transparent'; c.drawImage(mask, pad, pad);
  return out.toDataURL('image/png');
}
