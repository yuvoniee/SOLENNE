import { Rect, Textbox, Line, type FabricObject } from 'fabric';

const INK = '#5a3e2b', MUTED = '#a58f6a', SLOT = '#e6d7ba', EDGE = '#bda57b';
const lock = { selectable: false, evented: false, originX: 'left', originY: 'top' } as const;
const free = { originX: 'left', originY: 'top' } as const;

const slot = (x: number, y: number, w: number, h: number, n: number, hint = 'add a photo'): FabricObject[] => [
  new Rect({ left: x, top: y, width: w, height: h, rx: 18, ry: 18, fill: SLOT, stroke: EDGE, strokeDashArray: [10, 8], strokeWidth: 2, ...lock, name: `Photo slot ${n}` }),
  new Textbox(hint, { left: x, top: y + h / 2 - 16, width: w, textAlign: 'center', fontFamily: 'Caveat', fontSize: 28, fill: MUTED, ...lock, name: `Hint ${n}` }),
];
const title = (t: string, x: number, y: number, w: number, size = 56, align: 'left' | 'center' = 'center') =>
  new Textbox(t, { left: x, top: y, width: w, textAlign: align, fontFamily: 'Special Elite', fontSize: size, fill: INK, ...free, name: 'Title' });
const note = (t: string, x: number, y: number, w: number, size = 30, name = 'Note') =>
  new Textbox(t, { left: x, top: y, width: w, fontFamily: 'Caveat', fontSize: size, fill: MUTED, ...free, name });
const rule = (x: number, y: number, w: number) => new Line([x, y, x + w, y], { stroke: EDGE, strokeWidth: 1.5, ...lock, name: 'Ruled line' });
const polaroid = (x: number, y: number, w: number, h: number, n: number, angle: number): FabricObject[] => {
  const frame = new Rect({ left: x, top: y, width: w, height: h + 90, fill: '#fffdf7', shadow: { color: 'rgba(0,0,0,.25)', blur: 18, offsetX: 4, offsetY: 8 } as any, angle, ...lock, name: `Polaroid ${n}` });
  const ph = new Rect({ left: x + 18, top: y + 18, width: w - 36, height: h - 18, fill: SLOT, angle, originX: 'left', originY: 'top', selectable: false, evented: false, name: `Photo slot ${n}` });
  // rotate the inner slot around the frame's origin so they stay aligned
  const rad = angle * Math.PI / 180, dx = 18, dy = 18;
  ph.set({ left: x + dx * Math.cos(rad) - dy * Math.sin(rad), top: y + dx * Math.sin(rad) + dy * Math.cos(rad) });
  return [frame, ph];
};

export function buildTemplate(kind: string, W: number, H: number): FabricObject[] {
  const m = 60, out: FabricObject[] = [];
  if (kind === 'journal') {
    out.push(title(new Date().toLocaleDateString(undefined, { dateStyle: 'long' }), m, 60, W - m * 2, 44, 'left'));
    out.push(note('mood: ☁ ☀ ☕ ♡', m, 130, W - m * 2, 32, 'Mood'));
    out.push(...slot(W - m - 300, 190, 300, 300, 1));
    out.push(note("today's highlights", m, 190, 460, 34, 'Heading'));
    for (let i = 0; i < 8; i++) out.push(rule(m, 270 + i * 52, W - m * 2 - (i < 5 ? 340 : 0)));
    out.push(note('thoughts & feelings', m, 640, 460, 34, 'Heading'));
    for (let i = 0; i < 9; i++) out.push(rule(m, 720 + i * 52, W - m * 2));
    return out;
  }
  if (kind === 'travel') {
    out.push(title('Travel diary', m, 50, W - m * 2, 64));
    out.push(note('where · when · who', m, 135, W - m * 2, 34).set({ textAlign: 'center' }));
    const pw = 320, ph = 330, gap = (W - m * 2 - pw * 3) / 2;
    [-3, 2, -2].forEach((a, i) => out.push(...polaroid(m + i * (pw + gap), 230 + (i === 1 ? 30 : 0), pw, ph, i + 1, a)));
    out.push(note('the best part of the trip was…', m, 720, W - m * 2, 36, 'Caption'));
    out.push(rule(m, 790, W - m * 2), rule(m, 840, W - m * 2));
    return out;
  }
  if (kind === 'collage') {
    const gap = 16, cw = (W - m * 2 - gap) / 2, ch = (H - m * 2 - 90 - gap) / 2;
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([c, r], i) => out.push(...slot(m + c * (cw + gap), m + r * (ch + gap), cw, ch, i + 1)));
    out.push(note('a little caption for this collage', m, H - m - 56, W - m * 2, 36, 'Caption').set({ textAlign: 'center' }));
    return out;
  }
  if (kind === 'mood') {
    const g = 14, x0 = m, y0 = 130, cw = (W - m * 2 - g * 3) / 4, h = H - y0 - m;
    out.push(title('mood board', m, 40, W - m * 2, 48, 'left'));
    out.push(...slot(x0, y0, cw * 2 + g, h * 0.6, 1), ...slot(x0 + cw * 2 + g * 2, y0, cw, h * 0.4, 2), ...slot(x0 + cw * 3 + g * 3, y0, cw, h * 0.7, 3),
      ...slot(x0, y0 + h * 0.6 + g, cw, h * 0.4 - g, 4), ...slot(x0 + cw + g, y0 + h * 0.6 + g, cw, h * 0.4 - g, 5),
      ...slot(x0 + cw * 2 + g * 2, y0 + h * 0.4 + g, cw, h * 0.6 - g, 6), ...slot(x0 + cw * 3 + g * 3, y0 + h * 0.7 + g, cw, h * 0.3 - g, 7));
    return out;
  }
  return out;
}
