import { create } from 'zustand';
import { api, getToken, setToken } from './lib/api';

export interface User { id: string; email: string; name: string }
interface AuthState {
  user: User | null; ready: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}
export const useAuth = create<AuthState>((set) => ({
  user: null, ready: false,
  init: async () => {
    if (!getToken()) return set({ ready: true });
    try { set({ user: (await api('GET', '/auth/me')).user, ready: true }); } catch { set({ user: null, ready: true }); }
  },
  login: async (email, password) => { const r = await api('POST', '/auth/login', { email, password }); setToken(r.token); set({ user: r.user }); },
  register: async (name, email, password) => { const r = await api('POST', '/auth/register', { name, email, password }); setToken(r.token); set({ user: r.user }); },
  logout: () => { setToken(null); set({ user: null }); },
}));
window.addEventListener('solenne:signed-out', () => useAuth.setState({ user: null }));
