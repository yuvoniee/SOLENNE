import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ApiError } from '../lib/api';

export default function Login() {
  const nav = useNavigate(); const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { mode === 'login' ? await login(email, password) : await register(name, email, password); nav('/'); }
    catch (x) { setErr(x instanceof ApiError ? (x.details?.[0] ?? x.message) : 'Something went wrong'); }
    finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="card relative w-full max-w-sm p-8 space-y-4">
        <i className="tape" style={{ top: -8, left: '40%', transform: 'rotate(-3deg)' }} />
        <div className="text-center"><h1 className="font-display text-4xl tracking-[0.12em]">SOLENNE</h1><p className="font-hand text-xl text-cocoa/60">{mode === 'login' ? 'welcome back' : 'start your scrapbook'}</p></div>
        {mode === 'register' && <input className="btn w-full !rounded-xl" placeholder="Your name" value={name} onChange={e => setName(e.target.value)} required maxLength={60} />}
        <input className="btn w-full !rounded-xl" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
        <input className="btn w-full !rounded-xl" type="password" placeholder="Password (8+ characters)" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="text-sm underline w-full opacity-70" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}</button>
      </form>
    </div>
  );
}
