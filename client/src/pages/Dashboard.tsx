import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { useAuth } from '../auth';
import { MONTHS, THEMES, themeFor } from '../lib/calendar';

const TEMPLATES = [
  { kind: 'blank', name: 'Blank canvas', w: 900, h: 1200, emoji: '▢' },
  { kind: 'calendar', name: 'Monthly memory calendar', w: 900, h: 1800, emoji: '📅' },
  { kind: 'journal', name: 'Daily journal', w: 900, h: 1200, emoji: '✎' },
  { kind: 'travel', name: 'Travel diary', w: 1200, h: 900, emoji: '✈' },
  { kind: 'collage', name: 'Photo collage', w: 1000, h: 1000, emoji: '❖' },
  { kind: 'story', name: 'Story (9:16)', w: 1080, h: 1920, emoji: '📱' },
  { kind: 'mood', name: 'Mood board', w: 1200, h: 800, emoji: '☁' },
];

export default function Dashboard() {
  const nav = useNavigate();
  const { projects, create, update, duplicate, remove, load, loaded, flush, sync } = useStore();
  const { user, logout } = useAuth();
  const [err, setErr] = useState('');
  const guard = (fn: () => Promise<unknown>) => fn().catch((e: Error) => setErr(e.message));
  useEffect(() => { flush().then(load).catch(e => setErr(e.message)); }, []);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [storySize, setStorySize] = useState(false);
  const [theme, setTheme] = useState('cocoa');
  const [paper, setPaper] = useState('#faf7f0');
  const [ink, setInk] = useState('#4a4036');
  const [tab, setTab] = useState<'all' | 'fav' | 'archived'>('all');

  const start = (t: typeof TEMPLATES[number]) => guard(async () => {
    const p = await create({
      name: t.kind === 'calendar' ? `${MONTHS[month]} ${year}` : t.name,
      kind: t.kind, width: t.kind === 'calendar' && storySize ? 1080 : t.w, height: t.kind === 'calendar' && storySize ? 1920 : t.h,
      calendar: t.kind === 'calendar' ? { year, month, theme, paper, ink } : undefined,
      pages: [{ id: crypto.randomUUID(), json: null, bg: t.kind === 'calendar' ? themeFor({ theme, paper, ink }).bg : t.kind === 'journal' ? '#f6efe0' : '#f3e9d6' }],
    });
    nav(`/editor/${p.id}`);
  });
  const shown = projects.filter(p => tab === 'archived' ? p.archived : !p.archived && (tab === 'all' || p.favorite))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="max-w-6xl mx-auto px-8 pb-16">
      <header className="relative pt-14 pb-12 text-center">
        <div className="absolute right-0 top-4 flex items-center gap-2 text-sm"><span className="font-hand text-xl">hi, {user?.name}</span>{sync === 'error' && <span className="text-xs text-red-700">unsynced changes — retrying</span>}<button className="btn" onClick={logout}>Sign out</button></div>
        <span className="absolute left-[12%] top-10 text-4xl rotate-[-14deg]">🌸</span>
        <span className="absolute right-[14%] top-16 text-4xl rotate-[12deg]">☕</span>
        <span className="absolute right-[26%] top-6 text-2xl rotate-6">🦋</span>
        <span className="absolute left-[24%] top-24 text-2xl -rotate-6">🎀</span>
        <p className="font-hand text-2xl text-cocoa/60 mb-1">your little moments, kept</p>
        <h1 className="font-display text-7xl tracking-[0.12em]">SOLENNE</h1>
        <p className="mt-3 text-sm text-cocoa/60 tracking-widest uppercase">digital scrapbook · memory calendar</p>
      </header>

      {err && <p className="mb-4 text-sm text-red-700" role="alert">{err}</p>}
      <div className="flex items-end justify-between mb-4">
        <h2 className="font-display text-2xl">Start something new</h2>
        <div className="flex items-center gap-2 text-sm">
          <span className="font-hand text-xl">calendar for</span>
          <select className="btn" value={month} onChange={e => setMonth(+e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
          <input className="btn w-20" type="number" value={year} onChange={e => setYear(+e.target.value)} />
          <label className="flex items-center gap-1 ml-2 text-xs"><input type="checkbox" checked={storySize} onChange={e => setStorySize(e.target.checked)} />Story size (9:16)</label>
          <div className="flex gap-1 ml-2">{Object.entries(THEMES).map(([k, t]) => <button key={k} title={t.name} onClick={() => setTheme(k)} className="w-6 h-6 rounded-full border-2" style={{ background: t.bg, borderColor: theme === k ? t.text : 'transparent', boxShadow: '0 0 0 1px #c9b48f' }} />)}
            <button title="Custom colours" onClick={() => setTheme('custom')} className="w-6 h-6 rounded-full border-2" style={{ background: `conic-gradient(red,yellow,lime,cyan,blue,magenta,red)`, borderColor: theme === 'custom' ? '#5a3e2b' : 'transparent', boxShadow: '0 0 0 1px #c9b48f' }} /></div>
          {theme === 'custom' && <div className="flex items-center gap-1 text-xs">paper <input type="color" value={paper} onChange={e => setPaper(e.target.value)} /> ink <input type="color" value={ink} onChange={e => setInk(e.target.value)} /></div>}
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4 mb-14">
        {TEMPLATES.map((t, i) => (
          <button key={t.kind} onClick={() => start(t)} className={`card group relative p-5 pt-8 text-left hover:-translate-y-1 transition ${t.kind === 'calendar' ? 'ring-2 ring-blush/70' : ''}`}>
            <i className="tape" style={{ top: -8, left: 18, transform: `rotate(${i % 2 ? 5 : -6}deg)` }} />
            <div className="text-4xl mb-8 group-hover:scale-110 transition">{t.emoji}</div>
            <div className="font-medium text-sm leading-tight">{t.name}</div>
            {t.kind === 'calendar' && <div className="font-hand text-lg text-cocoa/60 -mb-1">signature ✦</div>}
          </button>))}
      </div>

      <div className="flex items-center gap-5 mb-4">
        <h2 className="font-display text-2xl">My creations</h2>
        <div className="flex gap-1 rounded-full bg-white/50 p-1 border border-latte/40">
          {(['all', 'fav', 'archived'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded-full text-xs transition ${tab === t ? 'bg-cocoa text-cream' : 'opacity-70 hover:opacity-100'}`}>{t === 'fav' ? 'Favorites' : t === 'all' ? 'All' : 'Archived'}</button>))}
        </div>
      </div>
      {!loaded && <p className="font-hand text-2xl opacity-60">loading your creations…</p>}
      {loaded && shown.length === 0 && <div className="card p-10 text-center"><p className="font-hand text-3xl text-cocoa/60">nothing here yet…</p><p className="text-sm opacity-60">pick a template above to begin your first page</p></div>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        {shown.map((p, i) => (
          <div key={p.id} className="card p-3 hover:-translate-y-1 transition">
            <button onClick={() => nav(`/editor/${p.id}`)} className="block w-full text-left">
              <div className="relative h-44 rounded-2xl overflow-hidden mb-3 shadow-inner flex items-center justify-center" style={{ background: p.pages[0]?.bg }}>
                {p.thumb ? <img src={p.thumb} className="h-full object-cover object-top" style={{ transform: `rotate(${(i % 3 - 1) * 1.2}deg)` }} /> : <span className="font-hand text-2xl opacity-40">empty</span>}
                {p.favorite && <span className="absolute top-2 right-2 text-lg">★</span>}
              </div>
              <div className="font-display truncate px-1">{p.name}</div>
              <div className="text-xs opacity-60 px-1">{(p.pageCount ?? p.pages.length)} page{(p.pageCount ?? p.pages.length) > 1 ? 's' : ''} · {new Date(p.updatedAt).toLocaleDateString()}</div>
            </button>
            <div className="flex flex-wrap gap-1 mt-3">
              <button className="btn" onClick={() => { const n = prompt('Rename', p.name); if (n) update(p.id, { name: n }); }}>Rename</button>
              <button className="btn" onClick={() => update(p.id, { favorite: !p.favorite })}>{p.favorite ? '★' : '☆'}</button>
              <button className="btn" onClick={() => guard(() => duplicate(p.id))}>Copy</button>
              <button className="btn" onClick={() => update(p.id, { archived: !p.archived })}>{p.archived ? 'Restore' : 'Archive'}</button>
              <button className="btn" onClick={() => confirm('Delete this project?') && guard(() => remove(p.id))}>Delete</button>
            </div>
          </div>))}
      </div>
    </div>
  );
}
