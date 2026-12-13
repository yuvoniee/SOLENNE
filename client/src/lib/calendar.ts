import { Rect, Textbox, Line, Path, type FabricObject } from 'fabric';

export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export interface Theme { name: string; bg: string; slot: string; slotLine: string; text: string; muted: string; line: string; dim: string; accent: string }
export const THEMES: Record<string, Theme> = {
  cocoa: { name: 'Cocoa', bg: '#d9c5a0', slot: '#e6d7ba', slotLine: '#bda57b', text: '#5a3e2b', muted: '#a58f6a', line: '#c4ab80', dim: 'rgba(90,62,43,0.10)', accent: '#e07a8a' },
  blush: { name: 'Blush', bg: '#f4dcd8', slot: '#fbeceb', slotLine: '#e3b4b2', text: '#7a4650', muted: '#c58f94', line: '#e8c0bd', dim: 'rgba(122,70,80,0.08)', accent: '#d9667a' },
  sage: { name: 'Sage', bg: '#d6e0cb', slot: '#e8efde', slotLine: '#a9bd9a', text: '#3f5a3f', muted: '#86a07f', line: '#b4c7a6', dim: 'rgba(63,90,63,0.09)', accent: '#e8a15f' },
  night: { name: 'Night', bg: '#2d2a3a', slot: '#3b3750', slotLine: '#6b6690', text: '#f0e6d6', muted: '#9d97bd', line: '#4d4968', dim: 'rgba(255,255,255,0.05)', accent: '#f2c94c' },
};
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

/** Builds editable Fabric objects for a month grid (Sunday-first) with a photo area on top. */
export function buildCalendar(year: number, month: number, W: number, H: number, themeKey = 'cocoa'): FabricObject[] {
  const T = THEMES[themeKey] ?? THEMES.cocoa;
  const out: FabricObject[] = [];
  const m = 24, top = Math.round(H * 0.33), headerH = 36;
  const gridTop = top + 135 + headerH, rows = 6;
  const cw = (W - m * 2) / 7, ch = (H - gridTop - m - 20) / rows;
  const lock = { selectable: false, evented: false, originX: 'left', originY: 'top' } as const;
  const o0 = { originX: 'left', originY: 'top' } as const;

  const gap = 10, pw = (W - m * 2 - gap) / 2, ph = top - m;
  [0, 1].forEach(i => {
    out.push(new Rect({ left: m + i * (pw + gap), top: m, width: pw, height: ph, rx: 22, ry: 22, fill: T.slot, stroke: T.slotLine, strokeDashArray: [10, 8], strokeWidth: 2, ...lock, name: 'Photo slot ' + (i + 1) }));
    out.push(new Textbox('add a photo\n& drag stickers here', { left: m + i * (pw + gap), top: m + ph / 2 - 30, width: pw, textAlign: 'center', fontFamily: 'Caveat', fontSize: 30, lineHeight: 1.05, fill: T.muted, ...lock, name: 'Hint ' + (i + 1) }));
  });
  out.push(new Path('M12 21s-7.5-4.6-9.5-9.2C1 8 3.4 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.3C19.5 16.4 12 21 12 21z', { left: W - 70, top: top - 36, scaleX: 2.2, scaleY: 2.2, fill: '', stroke: T.accent, strokeWidth: 1.3, originX: 'center', originY: 'center', name: 'Doodle heart' }));
  out.push(new Textbox(MONTHS[month].toUpperCase(), { left: 0, top: top + 20, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 76, charSpacing: 0, fill: T.text, ...o0, name: 'Month title' }));
  out.push(new Textbox(String(year), { left: 0, top: top + 100, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 18, charSpacing: 300, fill: T.text, ...o0, name: 'Year' }));

  DAYS.forEach((d, i) => {
    out.push(new Textbox(d, { left: m + i * cw, top: gridTop - headerH + 8, width: cw, textAlign: 'center', fontFamily: 'Inter', fontWeight: '600', fontSize: 15, fill: T.text, ...lock, name: 'Weekday ' + d }));
  });
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  for (let r = 0; r < rows; r++) for (let c = 0; c < 7; c++) {
    const idx = r * 7 + c, n = idx - first + 1, inMonth = n >= 1 && n <= days;
    const x = m + c * cw, y = gridTop + r * ch;
    out.push(new Rect({ left: x + 2, top: y + 2, width: cw - 4, height: ch - 4, rx: 8, ry: 8, fill: inMonth ? 'rgba(0,0,0,0)' : T.dim, stroke: T.line, strokeWidth: 1, ...lock, name: 'Cell' }));
    const label = inMonth ? n : n < 1 ? prevDays + n : n - days;
    out.push(new Textbox(String(label).padStart(2, '0'), { left: x + 8, top: y + 6, width: 40, fontFamily: 'Inter', fontSize: 17, fill: inMonth ? T.text : T.muted, ...lock, name: `Day ${label}` }));
  }
  out.push(new Line([m, gridTop - headerH, W - m, gridTop - headerH], { stroke: T.line, strokeWidth: 2, ...lock }));
  return out;
}
