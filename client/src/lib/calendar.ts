import { Rect, Textbox, Line, type FabricObject } from 'fabric';

export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS = ['SUN','MON','TUE','WED','THU','FRI','SAT'];

/** Builds editable Fabric objects for a month grid (Sunday-first) with a photo area on top. */
export function buildCalendar(year: number, month: number, W: number, H: number): FabricObject[] {
  const out: FabricObject[] = [];
  const m = 24, top = Math.round(H * 0.33), headerH = 36;
  const gridTop = top + 110 + headerH, rows = 6;
  const cw = (W - m * 2) / 7, ch = (H - gridTop - m - 20) / rows;
  const lock = { selectable: false, evented: false, originX: 'left', originY: 'top' } as const;
  const o0 = { originX: 'left', originY: 'top' } as const;

  out.push(new Rect({ left: m, top: m, width: W - m * 2, height: top - m, rx: 18, ry: 18, fill: '#e2d3b5', stroke: '#c9b48f', ...lock, name: 'Photo area' }));
  out.push(new Textbox('Add photos here', { left: m, top: top / 2, width: W - m * 2, textAlign: 'center', fontFamily: 'Caveat', fontSize: 28, fill: '#a58f6a', ...lock, name: 'Photo hint' }));
  out.push(new Textbox(MONTHS[month].toUpperCase(), { left: 0, top: top + 20, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 72, fill: '#5a3e2b', ...o0, name: 'Month title' }));
  out.push(new Textbox(String(year), { left: 0, top: top + 105, width: W, textAlign: 'center', fontFamily: 'Special Elite', fontSize: 18, charSpacing: 300, fill: '#5a3e2b', ...o0, name: 'Year' }));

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
