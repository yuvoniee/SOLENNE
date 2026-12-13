import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { MONTHS } from '../lib/calendar';

const TEMPLATES = [
  { kind: 'blank', name: 'Blank canvas', w: 900, h: 1200, emoji: '▢' },
  { kind: 'calendar', name: 'Monthly memory calendar', w: 900, h: 1800, emoji: '📅' },
  { kind: 'journal', name: 'Daily journal', w: 900, h: 1200, emoji: '✎' },
  { kind: 'travel', name: 'Travel diary', w: 1200, h: 900, emoji: '✈' },
  { kind: 'collage', name: 'Photo collage', w: 1000, h: 1000, emoji: '❖' },
  { kind: 'mood', name: 'Mood board', w: 1200, h: 800, emoji: '☁' },
];

export default function Dashboard() {
  const nav = useNavigate();
  const { projects, create, update, duplicate, remove } = useStore();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [tab, setTab] = useState<'all' | 'fav' | 'archived'>('all');

  const start = (t: typeof TEMPLATES[number]) => {
    const p = create({
      name: t.kind === 'calendar' ? `${MONTHS[month]} ${year}` : t.name,
      kind: t.kind, width: t.w, height: t.h,
      calendar: t.kind === 'calendar' ? { year, month } : undefined,
      pages: [{ id: crypto.randomUUID(), json: null, bg: t.kind === 'calendar' ? '#d9c5a0' : t.kind === 'journal' ? '#f6efe0' : '#f3e9d6' }],
    });
    nav(`/editor/${p.id}`);
  };
  const shown = projects.filter(p => tab === 'archived' ? p.archived : !p.archived && (tab === 'all' || p.favorite))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="max-w-6xl mx-auto p-8">
      <header className="flex items-end justify-between mb-8">
        <div><h1 className="font-display text-5xl">Solenne</h1><p className="font-hand text-2xl text-cocoa/70">keep your little moments</p></div>
      </header>

      <h2 className="font-display text-2xl mb-3">Start something new</h2>
      <div className="flex items-center gap-2 mb-4 text-sm">
        Calendar month:
        <select className="btn" value={month} onChange={e => setMonth(+e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
        <input className="btn w-24" type="number" value={year} onChange={e => setYear(+e.target.value)} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-12">
        {TEMPLATES.map(t => (
          <button key={t.kind} onClick={() => start(t)} className="rounded-2xl bg-paper/60 hover:bg-paper border border-latte p-5 text-left transition">
            <div className="text-4xl mb-6">{t.emoji}</div><div className="font-medium text-sm">{t.name}</div>
          </button>))}
      </div>

      <div className="flex items-center gap-4 mb-3">
        <h2 className="font-display text-2xl">My creations</h2>
        {(['all', 'fav', 'archived'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`text-sm ${tab === t ? 'underline font-semibold' : 'opacity-60'}`}>{t === 'fav' ? 'Favorites' : t === 'all' ? 'All' : 'Archived'}</button>))}
      </div>
      {shown.length === 0 && <p className="opacity-60">Nothing here yet — pick a template above.</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {shown.map(p => (
          <div key={p.id} className="rounded-2xl border border-latte bg-white/50 p-4">
            <button onClick={() => nav(`/editor/${p.id}`)} className="block w-full text-left">
              <div className="h-24 rounded-lg mb-3" style={{ background: p.pages[0]?.bg }} />
              <div className="font-medium truncate">{p.name}</div>
              <div className="text-xs opacity-60">{p.pages.length} page(s) · {new Date(p.updatedAt).toLocaleDateString()}</div>
            </button>
            <div className="flex flex-wrap gap-1 mt-3 text-xs">
              <button className="btn" onClick={() => { const n = prompt('Rename', p.name); if (n) update(p.id, { name: n }); }}>Rename</button>
              <button className="btn" onClick={() => update(p.id, { favorite: !p.favorite })}>{p.favorite ? '★' : '☆'}</button>
              <button className="btn" onClick={() => duplicate(p.id)}>Copy</button>
              <button className="btn" onClick={() => update(p.id, { archived: !p.archived })}>{p.archived ? 'Restore' : 'Archive'}</button>
              <button className="btn" onClick={() => confirm('Delete this project?') && remove(p.id)}>Delete</button>
            </div>
          </div>))}
      </div>
    </div>
  );
}
