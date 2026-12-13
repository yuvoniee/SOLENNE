import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Canvas, FabricImage, Textbox, Rect, Circle, Triangle, Polygon, Path, PencilBrush, type FabricObject } from 'fabric';
import { jsPDF } from 'jspdf';
import { uid, useStore, writeBackup, type Page } from '../store';
import { api, dataUrlToBlob, uploadImage } from '../lib/api';
import { buildTemplate } from '../lib/templates';
import { buildCalendar, themeFor, deriveTheme, recolorCalendar, layoutGrid, gridGeometry, edges, DEFAULT_COLS, DEFAULT_ROWS } from '../lib/calendar';
import { makeSticker } from '../lib/sticker';
import { STICKER_PACK, svgUrl } from '../lib/stickers';

const BGS = ['#f3e9d6', '#d9c5a0', '#fffdf7', '#f7d9d9', '#dce8d5', '#d8e3f0', '#2b2118'];
const FONTS = ['Inter', 'Special Elite', 'Caveat', 'Playfair Display', 'serif', 'monospace'];
const STICKERS = ['☕', '🧁', '🌸', '🦋', '🎀', '⭐', '💌', '🍓', '🌷', '🧸', '🍪', '☁️'];
const COLORS = ['#5a3e2b', '#e7a0a0', '#c0392b', '#e0b84c', '#7aa874', '#5b7fa6', '#ffffff', '#000000'];
const PROPS = ['name', 'selectable', 'evented', 'gridRow', 'gridCol'];

const heart = 'M12 21s-7.5-4.6-9.5-9.2C1 8 3.4 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.3C19.500 16.400 12 21 12 21z';
const star = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; return { x: r + rr * Math.cos(a), y: r + rr * Math.sin(a) }; });

export default function Editor() {
  const { id } = useParams(); const nav = useNavigate(); const open = useStore(s => s.open);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading'); const [msg, setMsg] = useState('');
  useEffect(() => { setState('loading'); open(id!).then(() => setState('ready')).catch(e => { setMsg(e.message); setState('missing'); }); }, [id]);
  if (state === 'loading') return <div className="h-screen grid place-items-center font-hand text-3xl">opening your page…</div>;
  if (state === 'missing') return <div className="p-8">Couldn't open this project{msg ? ` (${msg})` : ''}. <button className="btn" onClick={() => nav('/')}>Back</button></div>;
  return <EditorInner key={id} />;
}

function EditorInner() {
  const { id } = useParams(); const nav = useNavigate();
  const project = useStore(s => s.projects.find(p => p.id === id));
  const update = useStore(s => s.update); const syncState = useStore(s => s.sync);
  const el = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<Canvas | null>(null);
  const hist = useRef<{ stack: string[]; i: number; busy: boolean }>({ stack: [], i: -1, busy: false });
  const pagesRef = useRef<Page[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [, force] = useState(0);
  const [sel, setSel] = useState<FabricObject | null>(null);
  const [color, setColor] = useState('#5a3e2b');
  const [draw, setDraw] = useState<'off' | 'pen' | 'highlighter' | 'eraser'>('off');
  const [zoom, setZoom] = useState(0.6);
  const [saved, setSaved] = useState('');
  const idxRef = useRef(0); idxRef.current = pageIdx;
  const rerender = () => force(n => n + 1);

  const snapshot = () => (cv.current as any).toObject(PROPS);
  const persist = useCallback(() => {
    if (!cv.current || !project) return;
    pagesRef.current[idxRef.current] = { ...pagesRef.current[idxRef.current], json: snapshot() };
    writeBackup(project.id, pagesRef.current);
    update(project.id, { pages: pagesRef.current, thumb: pageIdx0Thumb() });
    setSaved('Saved ' + new Date().toLocaleTimeString());
  }, [project?.id]);

  const pageIdx0Thumb = () => {
    const c = cv.current!; if (idxRef.current !== 0) return project?.thumb;
    c.discardActiveObject(); c.renderAll();
    return c.toDataURL({ format: 'jpeg', quality: 0.6, multiplier: 260 / (project!.width * c.getZoom()) });
  };
  const pushHist = () => {
    const h = hist.current; if (h.busy || !cv.current) return;
    h.stack = h.stack.slice(0, h.i + 1); h.stack.push(JSON.stringify(snapshot())); h.i = h.stack.length - 1;
  };
  const restore = async (s: string) => {
    const h = hist.current; h.busy = true;
    await cv.current!.loadFromJSON(JSON.parse(s)); cv.current!.renderAll(); h.busy = false; rerender(); persist();
  };
  const undo = () => { const h = hist.current; if (h.i > 0) { h.i--; restore(h.stack[h.i]); } };
  const redo = () => { const h = hist.current; if (h.i < h.stack.length - 1) { h.i++; restore(h.stack[h.i]); } };

  // init canvas once
  useEffect(() => {
    if (!project || !el.current) return;
    pagesRef.current = structuredClone(project.pages);
    const c = new Canvas(el.current, { width: project.width, height: project.height, preserveObjectStacking: true });
    cv.current = c;
    let t: number;
    const changed = () => { if (hist.current.busy) return; pushHist(); rerender(); clearTimeout(t); t = window.setTimeout(persist, 800); };
    c.on('object:added', changed); c.on('object:modified', changed); c.on('object:removed', changed);
    c.on('selection:created', () => setSel(c.getActiveObject() ?? null));
    c.on('selection:updated', () => setSel(c.getActiveObject() ?? null));
    c.on('selection:cleared', () => setSel(null));
    loadPage(0, true);
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const ao = c.getActiveObject() as any; if (ao?.isEditing) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && ao) { e.preventDefault(); c.getActiveObjects().forEach(o => c.remove(o)); c.discardActiveObject(); c.requestRenderAll(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'y') { e.preventDefault(); redo(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 'd' && ao) { e.preventDefault(); duplicate(); }
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); clearTimeout(t); persist(); c.dispose(); };
  }, [project?.id]);

  useEffect(() => { const c = cv.current; if (c) { c.setDimensions({ width: project!.width * zoom, height: project!.height * zoom }); c.setZoom(zoom); c.calcOffset(); c.requestRenderAll(); } }, [zoom, project?.id]);

  async function loadPage(i: number, first = false) {
    const c = cv.current!, pg = pagesRef.current[i]; hist.current.busy = true;
    c.clear();
    if (pg.json) await c.loadFromJSON(pg.json);
    else if (first && project!.calendar) buildCalendar(project!.calendar.year, project!.calendar.month, project!.width, project!.height, themeFor(project!.calendar), project!.calendar.colW, project!.calendar.rowH).forEach(o => c.add(o));
    else if (first && !pg.json) buildTemplate(project!.kind, project!.width, project!.height).forEach(o => c.add(o));
    c.backgroundColor = pg.bg; c.renderAll();
    hist.current = { stack: [JSON.stringify(snapshot())], i: 0, busy: false };
    setSel(null); rerender();
  }
  const switchPage = (i: number) => { persist(); setPageIdx(i); idxRef.current = i; loadPage(i); };
  const addPage = () => { persist(); pagesRef.current.push({ id: uid(), json: null, bg: pagesRef.current[pageIdx].bg }); switchPage(pagesRef.current.length - 1); };
  const dupPage = () => { persist(); pagesRef.current.splice(pageIdx + 1, 0, { ...structuredClone(pagesRef.current[pageIdx]), id: uid() }); switchPage(pageIdx + 1); };
  const delPage = () => { if (pagesRef.current.length < 2) return; pagesRef.current.splice(pageIdx, 1); const n = Math.max(0, pageIdx - 1); setPageIdx(n); idxRef.current = n; loadPage(n); update(project!.id, { pages: pagesRef.current }); };
  const movePage = (d: number) => { const j = pageIdx + d; const p = pagesRef.current; if (j < 0 || j >= p.length) return; persist(); [p[pageIdx], p[j]] = [p[j], p[pageIdx]]; setPageIdx(j); idxRef.current = j; rerender(); update(project!.id, { pages: p }); };

  const place = (o: FabricObject) => { const c = cv.current!; o.set({ left: project!.width / 2, top: project!.height / 2, originX: 'center', originY: 'center' }); c.add(o); c.setActiveObject(o); c.requestRenderAll(); };
  const addText = (txt = 'Your caption', extra: any = {}) => place(new Textbox(txt, { width: 360, fontFamily: 'Caveat', fontSize: 44, fill: color, textAlign: 'center', ...extra }));
  const addShape = (k: string) => {
    const base = { fill: color, stroke: '#ffffff', strokeWidth: 0 } as any;
    const m: Record<string, () => FabricObject> = {
      rect: () => new Rect({ width: 200, height: 140, rx: 8, ry: 8, ...base }),
      circle: () => new Circle({ radius: 90, ...base }),
      triangle: () => new Triangle({ width: 180, height: 160, ...base }),
      heart: () => new Path(heart, { scaleX: 8, scaleY: 8, ...base }),
      star: () => new Polygon(star(90), base),
      arrow: () => new Path('M0 20 H80 V0 L120 30 L80 60 V40 H0 Z', { scaleX: 1.6, scaleY: 1.6, ...base }),
      bubble: () => new Path('M10 0 H150 Q160 0 160 10 V70 Q160 80 150 80 H60 L30 105 L35 80 H10 Q0 80 0 70 V10 Q0 0 10 0 Z', { scaleX: 1.6, scaleY: 1.6, ...base }),
      washi: () => new Rect({ width: 260, height: 44, fill: color + 'bb', angle: -6 }),
    };
    place(m[k]());
  };
  const readFile = (f: File) => new Promise<string>(r => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsDataURL(f); });
  // Images are uploaded so project JSON stays small; if the upload fails we fall back to embedding so nothing is lost.
  const hosted = async (dataUrl: string, name: string, file?: Blob) => {
    try { return await uploadImage(file ?? await dataUrlToBlob(dataUrl), name); } catch { setSaved('Upload failed — image embedded locally'); return dataUrl; }
  };
  const addImage = async (f: File, sticker = false) => {
    let src = await readFile(f); if (sticker) src = await makeSticker(src);
    src = await hosted(src, sticker ? f.name.replace(/\.\w+$/, '') + '.png' : f.name, sticker ? undefined : f);
    const img = await FabricImage.fromURL(src, { crossOrigin: 'anonymous' });
    img.scaleToWidth(Math.min(420, project!.width * 0.5));
    if (!sticker) img.set({ shadow: undefined } as any);
    place(img);
  };
  const addPackSticker = async (svg: string) => {
    const img = await FabricImage.fromURL(await hosted(await makeSticker(svgUrl(svg), 8), 'sticker.png'), { crossOrigin: 'anonymous' });
    img.scaleToWidth(220); place(img);
  };
  const emojiSticker = (e: string) => addText(e, { fontSize: 120, width: 140, fontFamily: 'serif' });

  const act = (fn: (o: FabricObject) => void) => { const o = cv.current?.getActiveObject(); if (!o) return; fn(o); cv.current!.fire('object:modified', { target: o } as any); cv.current!.requestRenderAll(); rerender(); };
  function duplicate() { const c = cv.current!, o = c.getActiveObject(); if (!o) return; o.clone().then((n: FabricObject) => { n.set({ left: (o.left ?? 0) + 30, top: (o.top ?? 0) + 30 }); c.add(n); c.setActiveObject(n); }); }
  const crop = () => act(o => { const w = o.width!, h = o.height!; o.set({ clipPath: new Circle({ radius: Math.min(w, h) / 2, originX: 'center', originY: 'center' }) } as any); });

  const setMode = (m: typeof draw) => {
    const c = cv.current!; setDraw(m); c.isDrawingMode = m !== 'off';
    if (m === 'off') return;
    const b = new PencilBrush(c);
    if (m === 'pen') { b.color = color; b.width = 4; }
    if (m === 'highlighter') { b.color = color + '66'; b.width = 24; }
    if (m === 'eraser') { b.color = pagesRef.current[pageIdx].bg; b.width = 30; }
    c.freeDrawingBrush = b;
  };
  const recolor = (paper: string, ink: string) => {
    const c = cv.current!; recolorCalendar(c.getObjects(), deriveTheme(paper, ink));
    c.backgroundColor = paper; pagesRef.current[pageIdx].bg = paper; c.requestRenderAll();
    update(project!.id, { calendar: { ...project!.calendar!, theme: 'custom', paper, ink } }); rerender();
  };
  // ---- resizable grid: drag the lines between columns / rows
  const colW = project?.calendar?.colW ?? DEFAULT_COLS, rowH = project?.calendar?.rowH ?? DEFAULT_ROWS;
  const gridRef = useRef({ colW, rowH }); const dragging = useRef(false); if (!dragging.current) gridRef.current = { colW, rowH };
  const [showHandles, setShowHandles] = useState(true);
  const applyGrid = (cw: number[], rh: number[], commit: boolean) => {
    layoutGrid(cv.current!.getObjects(), project!.width, project!.height, cw, rh); cv.current!.requestRenderAll();
    gridRef.current = { colW: cw, rowH: rh };
    if (commit) { update(project!.id, { calendar: { ...project!.calendar!, colW: cw, rowH: rh } }); pushHist(); persist(); } else rerender();
  };
  const dragLine = (kind: 'col' | 'row', i: number) => (ev: React.PointerEvent) => {
    ev.preventDefault(); dragging.current = true; const g = gridGeometry(project!.width, project!.height);
    const start = kind === 'col' ? ev.clientX : ev.clientY, base = kind === 'col' ? [...gridRef.current.colW] : [...gridRef.current.rowH];
    const total = base.reduce((a, b) => a + b, 0), span = kind === 'col' ? g.gw : g.gh;
    const move = (e: PointerEvent) => {
      const dw = (((kind === 'col' ? e.clientX : e.clientY) - start) / zoom) * total / span;
      const w = [...base], d = Math.max(-(base[i - 1] - 0.25), Math.min(base[i] - 0.25, dw));
      w[i - 1] = base[i - 1] + d; w[i] = base[i] - d;
      kind === 'col' ? applyGrid(w, gridRef.current.rowH, false) : applyGrid(gridRef.current.colW, w, false);
    };
    const up = () => { dragging.current = false; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); applyGrid(gridRef.current.colW, gridRef.current.rowH, true); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  const setBg = (bg: string) => { const c = cv.current!; c.backgroundColor = bg; pagesRef.current[pageIdx].bg = bg; c.renderAll(); pushHist(); persist(); };

  const dataUrl = (fmt: 'png' | 'jpeg') => { const c = cv.current!; c.discardActiveObject(); c.renderAll(); return c.toDataURL({ format: fmt, quality: 0.92, multiplier: 1 / zoom }); };
  const download = (href: string, name: string) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); };
  const exportImg = (fmt: 'png' | 'jpeg') => download(dataUrl(fmt), `${project!.name}-p${pageIdx + 1}.${fmt === 'png' ? 'png' : 'jpg'}`);
  const exportPdf = async (all: boolean) => {
    persist(); const cur = pageIdx; const w = project!.width, h = project!.height;
    const pdf = new jsPDF({ unit: 'px', format: [w, h], orientation: w > h ? 'l' : 'p', hotfixes: ['px_scaling'] });
    const list = all ? pagesRef.current.map((_, i) => i) : [cur];
    for (let n = 0; n < list.length; n++) {
      if (all) { await loadPage(list[n]); }
      if (n) pdf.addPage([w, h]);
      pdf.addImage(dataUrl('jpeg'), 'JPEG', 0, 0, w, h);
    }
    if (all) await loadPage(cur);
    pdf.save(`${project!.name}.pdf`);
  };
  // ---- Stories export (1080x1920). Web apps can't post to Instagram/WhatsApp directly, so we render the image and hand it to the OS share sheet.
  const [story, setStory] = useState<null | { url: string; blob: Blob }>(null);
  const [storyBg, setStoryBg] = useState<'paper' | 'blur' | 'dark'>('paper');
  const [storySafe, setStorySafe] = useState(true);
  const renderStory = async (bg: typeof storyBg, safe: boolean) => {
    const img = new Image(); img.src = dataUrl('png'); await img.decode();
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
    const paper = pagesRef.current[idxRef.current].bg;
    if (bg === 'blur') { g.filter = 'blur(40px) brightness(.95)'; const s = Math.max(W / img.width, H / img.height) * 1.15; g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); g.filter = 'none'; }
    else { g.fillStyle = bg === 'dark' ? '#241b15' : paper; g.fillRect(0, 0, W, H); }
    if (Math.abs(img.width / img.height - 9 / 16) < 0.01) { g.drawImage(img, 0, 0, W, H); }   // already Story-shaped: no scaling, no padding
    else {
    // Instagram covers ~250px top and bottom with its UI; keep the page inside the safe area
    const padX = safe ? 60 : 0, padT = safe ? 220 : 0, padB = safe ? 260 : 0;
    const s = Math.min((W - padX * 2) / img.width, (H - padT - padB) / img.height);
    const w = img.width * s, h = img.height * s, x = (W - w) / 2, y = padT + (H - padT - padB - h) / 2;
    g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.drawImage(img, x, y, w, h);
    }
    const blob: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png'));
    setStory(old => { if (old) URL.revokeObjectURL(old.url); return { url: URL.createObjectURL(blob), blob }; });
  };
  const openStory = () => { persist(); renderStory(storyBg, storySafe); };
  const shareStory = async () => {
    if (!story) return; const file = new File([story.blob], `${project!.name}-story.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: project!.name }); } catch { /* cancelled */ } }
    else { download(story.url, file.name); alert('Your browser can\'t open the share sheet, so the story image was downloaded. Open Instagram or WhatsApp, create a Story and pick it from your gallery.'); }
  };
  const [shareUrl, setShareUrl] = useState<string | null>(null); const [shareErr, setShareErr] = useState('');
  const openShare = async () => {
    setShareErr(''); persist(); await useStore.getState().flush();
    try { const { token } = await api('POST', `/projects/${project!.id}/share`); setShareUrl(`${location.origin}/s/${token}`); } catch (x) { setShareErr((x as Error).message); setShareUrl(''); }
  };
  const stopShare = async () => { await api('DELETE', `/projects/${project!.id}/share`); setShareUrl(null); };

  if (!project) return <div className="p-8">Project not found. <button className="btn" onClick={() => nav('/')}>Back</button></div>;
  const objs = cv.current ? [...cv.current.getObjects()].reverse() : [];
  const T = sel as any;

  return (
    <div className="h-screen flex flex-col">
      <div className="flex items-center gap-2 px-5 py-3 border-b border-latte/40 bg-white/40 backdrop-blur text-sm flex-wrap">
        <button className="btn" onClick={async () => { persist(); await useStore.getState().flush(); nav('/'); }}>← Home</button>
        <input className="btn w-52 font-display text-base !rounded-xl" value={project.name} onChange={e => update(project.id, { name: e.target.value })} />
        <button className="btn" onClick={undo}>Undo</button><button className="btn" onClick={redo}>Redo</button>
        <label className="flex items-center gap-1 ml-2">Zoom <input type="range" min={0.2} max={1} step={0.05} value={zoom} onChange={e => setZoom(+e.target.value)} /></label>
        <span className="opacity-60 text-xs ml-2">{syncState === 'error' ? '⚠ offline — saved on this device, will retry' : syncState === 'saving' ? 'Saving…' : saved}</span>
        <div className="ml-auto flex gap-1">
          <button className="btn" onClick={() => exportImg('png')}>PNG</button><button className="btn" onClick={() => exportImg('jpeg')}>JPG</button>
          <button className="btn" onClick={() => exportPdf(false)}>PDF page</button><button className="btn" onClick={() => exportPdf(true)}>PDF album</button>
          <button className="btn" onClick={openStory}>📱 Story</button>
          <button className="btn-primary" onClick={openShare}>🔗 Share link</button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        <aside className="w-64 border-r border-latte/40 p-3 overflow-y-auto space-y-3 text-sm bg-cream/60">
          {project.calendar && <Sec title="Calendar">
            <label className="flex items-center gap-2">Paper <input type="color" value={themeFor(project.calendar).bg} onChange={e => recolor(e.target.value, themeFor(project.calendar).text)} /></label>
            <label className="flex items-center gap-2">Ink <input type="color" value={themeFor(project.calendar).text} onChange={e => recolor(themeFor(project.calendar).bg, e.target.value)} /></label>
            <button className="btn" onClick={() => setShowHandles(v => !v)}>{showHandles ? 'Hide' : 'Show'} resize handles</button>
            <button className="btn" onClick={() => applyGrid(DEFAULT_COLS, DEFAULT_ROWS, true)}>Reset sizes</button>
          </Sec>}
          <Sec title="Add">
            <label className="btn cursor-pointer text-center">Photo<input hidden type="file" accept="image/*" multiple onChange={e => Array.from(e.target.files || []).forEach(f => addImage(f))} /></label>
            <label className="btn cursor-pointer text-center">Photo → Sticker<input hidden type="file" accept="image/*" onChange={e => e.target.files?.[0] && addImage(e.target.files[0], true)} /></label>
            <button className="btn" onClick={() => addText()}>Text</button>
            <button className="btn" onClick={() => addText(new Date().toLocaleDateString(undefined, { dateStyle: 'long' }), { fontFamily: 'Special Elite', fontSize: 32 })}>Date</button>
          </Sec>
          <Sec title="Colour"><div className="flex flex-wrap gap-1 col-span-2">
            {COLORS.map(c => <button key={c} onClick={() => { setColor(c); act(o => o.set(o.type === 'textbox' ? { fill: c } : { fill: c })); }} className="w-6 h-6 rounded-full border border-latte" style={{ background: c, outline: color === c ? '2px solid #5a3e2b' : '' }} />)}
            <input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-6 h-6" /></div></Sec>
          <Sec title="Shapes">{['rect', 'circle', 'triangle', 'heart', 'star', 'arrow', 'bubble', 'washi'].map(s => <button key={s} className="btn capitalize" onClick={() => addShape(s)}>{s === 'washi' ? 'washi tape' : s}</button>)}</Sec>
          <Sec title="Draw">{(['off', 'pen', 'highlighter', 'eraser'] as const).map(m => <button key={m} className={`btn capitalize ${draw === m ? '!bg-cocoa !text-cream' : ''}`} onClick={() => setMode(m)}>{m === 'off' ? 'Select' : m}</button>)}</Sec>
          <Sec title="Stickers"><div className="grid grid-cols-4 gap-1 col-span-2">{STICKER_PACK.map(s => <button key={s.name} title={s.name} className="btn !p-1 h-12 flex items-center justify-center" onClick={() => addPackSticker(s.svg)}><img src={svgUrl(s.svg)} className="h-9 w-9" /></button>)}</div>
            <div className="grid grid-cols-6 gap-1 col-span-2 mt-1">{STICKERS.map(s => <button key={s} className="btn !p-0.5 text-base" onClick={() => emojiSticker(s)}>{s}</button>)}</div></Sec>
          <Sec title="Background"><div className="flex flex-wrap gap-1 col-span-2">{BGS.map(b => <button key={b} onClick={() => setBg(b)} className="w-7 h-7 rounded border border-latte" style={{ background: b }} />)}</div>
            <button className="btn col-span-2" onClick={() => { const c = cv.current!; c.backgroundColor = ''; setBg('#fffdf7'); }}>Plain paper</button></Sec>
        </aside>

        <main ref={wrap} className="flex-1 overflow-auto dots bg-[#e4d4b6]/60 p-10 flex">
          <div className="m-auto relative shadow-[0_20px_50px_-15px_rgba(60,40,20,.5)] rounded-sm ring-1 ring-black/5"><canvas ref={el} />
            {project.calendar && showHandles && (() => { const g = gridGeometry(project.width, project.height), ce = edges(gridRef.current.colW), re = edges(gridRef.current.rowH); return <>
              {ce.slice(1, -1).map((p, k) => <div key={'c' + k} onPointerDown={dragLine('col', k + 1)} title="Drag to resize column" className="absolute group cursor-col-resize" style={{ left: (g.m + g.gw * p) * zoom - 6, top: (g.gridTop - g.headerH) * zoom, width: 12, height: (g.gh + g.headerH) * zoom, touchAction: 'none' }}><i className="absolute left-1/2 top-0 bottom-0 w-px bg-rose-400/0 group-hover:bg-rose-400" /><i className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-8 rounded-full bg-rose-400/25 group-hover:bg-rose-500" /></div>)}
              {re.slice(1, -1).map((p, k) => <div key={'r' + k} onPointerDown={dragLine('row', k + 1)} title="Drag to resize row" className="absolute group cursor-row-resize" style={{ top: (g.gridTop + g.gh * p) * zoom - 6, left: g.m * zoom, height: 12, width: g.gw * zoom, touchAction: 'none' }}><i className="absolute top-1/2 left-0 right-0 h-px bg-rose-400/0 group-hover:bg-rose-400" /><i className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-8 rounded-full bg-rose-400/25 group-hover:bg-rose-500" /></div>)}</>; })()}
          </div>
        </main>

        <aside className="w-64 border-l border-latte/40 p-3 overflow-y-auto text-sm bg-cream/60 space-y-3">
          {sel && <Sec title="Selected">
            <label className="col-span-2 flex items-center gap-2">Opacity <input className="flex-1" type="range" min={0.1} max={1} step={0.05} value={T.opacity ?? 1} onChange={e => act(o => o.set({ opacity: +e.target.value }))} /></label>
            <button className="btn" onClick={() => act(o => o.rotate(((o.angle ?? 0) + 15) % 360))}>Rotate 15°</button>
            <button className="btn" onClick={duplicate}>Duplicate</button>
            <button className="btn" onClick={() => act(o => cv.current!.bringObjectToFront(o))}>To front</button>
            <button className="btn" onClick={() => act(o => cv.current!.sendObjectToBack(o))}>To back</button>
            <button className="btn" onClick={() => act(o => o.set({ shadow: o.shadow ? null : { color: 'rgba(0,0,0,.3)', blur: 14, offsetX: 4, offsetY: 6 } } as any))}>Shadow</button>
            <button className="btn" onClick={() => act(o => o.set({ stroke: o.stroke ? null : '#fff', strokeWidth: o.stroke ? 0 : 12 } as any))}>Border</button>
            {T.type === 'image' && <button className="btn" onClick={crop}>Round crop</button>}
            {T.type === 'textbox' && <>
              <select className="btn col-span-2" value={T.fontFamily} onChange={e => act(o => o.set({ fontFamily: e.target.value } as any))}>{FONTS.map(f => <option key={f}>{f}</option>)}</select>
              <label className="col-span-2 flex items-center gap-2">Size <input className="flex-1" type="range" min={12} max={200} value={T.fontSize} onChange={e => act(o => o.set({ fontSize: +e.target.value } as any))} /></label>
              <button className="btn" onClick={() => act(o => o.set({ fontWeight: T.fontWeight === 'bold' ? 'normal' : 'bold' } as any))}>Bold</button>
              <button className="btn" onClick={() => act(o => o.set({ fontStyle: T.fontStyle === 'italic' ? 'normal' : 'italic' } as any))}>Italic</button>
              {(['left', 'center', 'right'] as const).map(a => <button key={a} className="btn" onClick={() => act(o => o.set({ textAlign: a } as any))}>{a}</button>)}
              <label className="col-span-2 flex items-center gap-2">Spacing <input className="flex-1" type="range" min={0} max={600} value={T.charSpacing ?? 0} onChange={e => act(o => o.set({ charSpacing: +e.target.value } as any))} /></label>
            </>}
            <button className="btn col-span-2" onClick={() => { const c = cv.current!; c.getActiveObjects().forEach(o => c.remove(o)); c.discardActiveObject(); }}>Delete</button>
          </Sec>}

          <Sec title="Layers">
            <div className="col-span-2 space-y-1">
              {objs.map((o, i) => (
                <div key={i} className={`flex items-center gap-1 rounded px-1 ${o === sel ? 'bg-paper' : ''}`}>
                  <button className="flex-1 text-left truncate" onClick={() => { if (o.selectable !== false) { cv.current!.setActiveObject(o); cv.current!.requestRenderAll(); } }}>
                    {(o as any).name || (o as any).text?.slice(0, 18) || o.type}</button>
                  <button title="Rename" onClick={() => { const n = prompt('Layer name', (o as any).name || ''); if (n) { o.set({ name: n } as any); pushHist(); rerender(); } }}>✎</button>
                  <button title="Hide" onClick={() => { o.set({ visible: !o.visible }); cv.current!.requestRenderAll(); rerender(); }}>{o.visible ? '👁' : '—'}</button>
                  <button title="Lock" onClick={() => { const l = o.selectable !== false; o.set({ selectable: !l, evented: !l } as any); cv.current!.discardActiveObject(); cv.current!.requestRenderAll(); rerender(); }}>{o.selectable === false ? '🔒' : '🔓'}</button>
                  <button title="Up" onClick={() => { cv.current!.bringObjectForward(o); rerender(); }}>↑</button>
                  <button title="Down" onClick={() => { cv.current!.sendObjectBackwards(o); rerender(); }}>↓</button>
                  <button title="Delete" onClick={() => { cv.current!.remove(o); }}>✕</button>
                </div>))}
            </div>
          </Sec>
        </aside>
      </div>

      {shareUrl !== null && <div className="fixed inset-0 z-50 bg-cocoa/50 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setShareUrl(null)}>
        <div className="card !bg-cream p-6 w-[28rem] space-y-3 text-sm" onClick={e => e.stopPropagation()}>
          <h3 className="font-display text-xl">Share a read-only link</h3>
          {shareErr ? <p className="text-red-700">{shareErr}</p> : <>
            <p className="opacity-70">Anyone with this link can view (not edit) every page. Stop sharing any time.</p>
            <input readOnly className="btn w-full !rounded-xl" value={shareUrl} onFocus={e => e.target.select()} />
            <div className="flex gap-2"><button className="btn-primary" onClick={() => navigator.clipboard?.writeText(shareUrl)}>Copy link</button><button className="btn" onClick={stopShare}>Stop sharing</button></div></>}
          <button className="btn" onClick={() => setShareUrl(null)}>Close</button>
        </div></div>}
      {story && <div className="fixed inset-0 z-50 bg-cocoa/50 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setStory(null)}>
        <div className="card !bg-cream p-5 flex gap-6 max-h-[92vh]" onClick={e => e.stopPropagation()}>
          <img src={story.url} className="h-[78vh] rounded-2xl shadow-lg" style={{ aspectRatio: '9/16' }} />
          <div className="w-64 flex flex-col gap-3 text-sm">
            <h3 className="font-display text-xl">Share as a Story</h3>
            <p className="opacity-70 text-xs">1080 × 1920 — works for Instagram and WhatsApp Stories.</p>
            <div className="panel"><div className="mb-2 font-medium">Background</div>
              <div className="flex gap-1">{(['paper', 'blur', 'dark'] as const).map(b => <button key={b} className={`btn capitalize ${storyBg === b ? '!bg-cocoa !text-cream' : ''}`} onClick={() => { setStoryBg(b); renderStory(b, storySafe); }}>{b}</button>)}</div>
              <label className="flex items-center gap-2 mt-3"><input type="checkbox" checked={storySafe} onChange={e => { setStorySafe(e.target.checked); renderStory(storyBg, e.target.checked); }} />Keep inside Instagram's safe area</label></div>
            <button className="btn-primary" onClick={shareStory}>Share to Instagram / WhatsApp…</button>
            <button className="btn" onClick={() => download(story.url, `${project!.name}-story.png`)}>Download image</button>
            <p className="text-xs opacity-60">Apps don't let websites post Stories directly. "Share" opens your phone's share sheet — choose Instagram Stories or WhatsApp Status. On desktop the image is downloaded so you can upload it from your phone.</p>
            <button className="btn mt-auto" onClick={() => setStory(null)}>Close</button>
          </div></div></div>}
      <footer className="border-t border-latte/40 bg-white/40 backdrop-blur px-5 py-3 flex items-center gap-2 text-sm overflow-x-auto">
        {pagesRef.current.map((p, i) => <button key={p.id} onClick={() => switchPage(i)} className={`btn ${i === pageIdx ? '!bg-cocoa !text-cream' : ''}`}>Page {i + 1}</button>)}
        <button className="btn" onClick={addPage}>+ Add</button><button className="btn" onClick={dupPage}>Duplicate</button>
        <button className="btn" onClick={() => movePage(-1)}>← Move</button><button className="btn" onClick={() => movePage(1)}>Move →</button>
        <button className="btn" onClick={delPage}>Delete page</button>
      </footer>
    </div>
  );
}

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel"><h3 className="font-display text-[15px] mb-2 tracking-wide">{title}</h3><div className="grid grid-cols-2 gap-1.5">{children}</div></section>;
}
