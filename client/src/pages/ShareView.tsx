import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { StaticCanvas } from 'fabric';
import { api } from '../lib/api';

interface Shared { name: string; width: number; height: number; author?: string; pages: { id: string; json: any; bg: string }[] }

function PageView({ page, w, h, scale }: { page: Shared['pages'][number]; w: number; h: number; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = new StaticCanvas(ref.current!, { width: w * scale, height: h * scale });
    c.setZoom(scale);
    (async () => { await Promise.all(['"Special Elite"', 'Caveat', 'Inter', '"Playfair Display"'].map(f => document.fonts.load(`20px ${f}`))).catch(() => {}); if (page.json) await c.loadFromJSON(page.json); c.backgroundColor = page.bg; c.renderAll(); })();
    return () => { c.dispose(); };
  }, [page, scale]);
  return <canvas ref={ref} className="shadow-xl rounded-sm" />;
}

export default function ShareView() {
  const { token } = useParams(); const [p, setP] = useState<Shared | null>(null); const [err, setErr] = useState('');
  useEffect(() => { api('GET', `/share/${token}`).then(r => setP(r.project)).catch(e => setErr(e.message)); }, [token]);
  if (err) return <div className="min-h-screen grid place-items-center text-center"><div><h1 className="font-display text-3xl mb-2">Solenne</h1><p className="font-hand text-2xl">{err}</p></div></div>;
  if (!p) return <div className="min-h-screen grid place-items-center font-hand text-2xl">loading…</div>;
  const scale = Math.min(1, (Math.min(window.innerWidth, 900) - 32) / p.width);
  return (
    <div className="min-h-screen dots py-10 px-4 flex flex-col items-center gap-8">
      <header className="text-center"><h1 className="font-display text-3xl">{p.name}</h1>{p.author && <p className="font-hand text-xl text-cocoa/60">by {p.author}</p>}</header>
      {p.pages.map(pg => <PageView key={pg.id} page={pg} w={p.width} h={p.height} scale={scale} />)}
      <footer className="font-hand text-xl text-cocoa/50 pb-6">made with Solenne</footer>
    </div>
  );
}
