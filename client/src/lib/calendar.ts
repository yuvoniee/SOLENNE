import { Rect, Textbox, Line, Path, type FabricObject } from 'fabric';

export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

/** Builds editable Fabric objects for a month grid (Sunday-first) with a photo area on top. */
export function buildCalendar(year: number, month: number, W: number, H: number): FabricObject[] {
  const out: FabricObject[] = [];
  const m = 24, top = Math.round(H * 0.33), headerH = 36;
  const gridTop = top + 135 + headerH, rows = 6;
  const cw = (W - m * 2) / 7, ch = (H - gridTop - m - 20) / rows;
  const lock = { selectable: false, evented: false, originX: 'left', originY: 'top' } as const;
  const o0 = { originX: 'left', originY: 'top' } as const;

  const gap = 10, pw = (W - m * 2 - gap) / 2, ph = top - m;
  [0, 1].forEach(i => {
    out.push(new Rect({ left: m + i * (pw + gap), top: m, width: pw, height: ph, rx: 22, ry: 22, fill: '#e6d7ba', stroke: '#bda57b', strokeDashArray: [10, 8], strokeWidth: 2, ...lock, name: 'Photo slot ' + (i + 1) }));
    out.push(new Textbox('add a photo\n& drag stickers here', { left: m + i * (pw + gap), top: m + ph / 2 - 30, width: pw, textAlign: 'center', fontFamily: 'Caveat', fontSize: 30, lineHeight: 1.05, fill: '#a58f6a', ...lock, name: 'Hint ' + (i + 1) }));
  });
  out.push(new Path('M12 21s-7.5-4.6-9.5-9.2C1 8 3.4 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.3C19.5 16.4 12 21 12 21z', { left: W - 70, top: top - 36, scaleX: 2.2, scaleY: 2.2, fill: '', stroke: '#e07a8a', strokeWidth: 1.3, originX: 'center', originY: 'center', name: 'Doodle heart' }));
  out.push(new Textbox(MONTHS[month].toUpperCase(), { left: 0, top: top + 20, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 76, charSpacing: 0, fill: '#5a3e2b', ...o0, name: 'Month title' }));
  out.push(new Textbox(String(year), { left: 0, top: top + 100, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 18, charSpacing: 300, fill: '#5a3e2b', ...o0, name: 'Year' }));

  DAYS.forEach((d, i) => {
    out.push(new Textbox(d, { left: m + i * cw, top: gridTop - headerH + 8, width: cw, textAlign: 'center', fontFamily: 'Inter', fontWeight: '600', fontSize: 15, fill: '#5a3e2b', ...lock, name: 'Weekday ' + d }));
  });
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  for (let r = 0; r < rows; r++) for (let c = 0; c < 7; c++) {
    const idx = r * 7 + c, n = idx - first + 1, inMonth = n >= 1 && n <= days;
    const x = m + c * cw, y = gridTop + r * ch;
    out.push(new Rect({ left: x, top: y, width: cw, height: ch, fill: inMonth ? 'rgba(0,0,0,0)' : 'rgba(90,62,43,0.08)', stroke: '#c9b48f', strokeWidth: 1, ...lock, name: 'Cell' }));
    const label = inMonth ? n : n < 1 ? prevDays + n : n - days;
    out.push(new Textbox(String(label).padStart(2, '0'), { left: x + 8, top: y + 6, width: 40, fontFamily: 'Inter', fontSize: 17, fill: inMonth ? '#5a3e2b' : '#a58f6a', ...lock, name: `Day ${label}` }));
  }
  out.push(new Line([m, gridTop - headerH, W - m, gridTop - headerH], { stroke: '#c9b48f', strokeWidth: 2, ...lock }));
  return out;
}
