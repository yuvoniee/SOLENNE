import { create } from 'zustand';
import { api } from './lib/api';

export interface Page { id: string; json: object | null; bg: string }
export interface Project {
  id: string; name: string; kind: string; width: number; height: number;
  pages: Page[]; favorite: boolean; archived: boolean; updatedAt: number; thumb?: string;
  pageCount?: number; shared?: boolean; full?: boolean;     // `full` = canvas JSON has been loaded
  calendar?: { year: number; month: number; theme?: string; paper?: string; ink?: string; colW?: number[]; rowH?: number[] };
}
export const uid = () => Math.random().toString(36).slice(2, 10);

// ---- local recovery: the editor mirrors every save here, so work survives a failed sync or a closed tab
const BK = (id: string) => `solenne.backup.${id}`;
export const writeBackup = (id: string, pages: Page[]) => { try { localStorage.setItem(BK(id), JSON.stringify({ ts: Date.now(), pages })); } catch { /* quota */ } };
export const readBackup = (id: string): { ts: number; pages: Page[] } | null => { try { return JSON.parse(localStorage.getItem(BK(id)) || 'null'); } catch { return null; } };
export const clearBackup = (id: string) => localStorage.removeItem(BK(id));

type SyncState = 'idle' | 'saving' | 'error';
interface State {
  projects: Project[]; loaded: boolean; sync: SyncState;
  load: () => Promise<void>;
  open: (id: string) => Promise<Project>;
  create: (p: Partial<Project> & { name: string }) => Promise<Project>;
  update: (id: string, patch: Partial<Project>) => void;
  flush: () => Promise<void>;
  duplicate: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
}

const pending = new Map<string, Partial<Project>>();
let timer: number | undefined;

export const useStore = create<State>((set, get) => ({
  projects: [], loaded: false, sync: 'idle',
  reset: () => { pending.clear(); set({ projects: [], loaded: false }); },
  load: async () => { set({ projects: (await api('GET', '/projects')).projects, loaded: true }); },
  open: async (id) => {
    await get().flush();
    const { project } = await api('GET', `/projects/${id}`);
    const bk = readBackup(id);                                    // unsynced local work newer than the server copy wins
    if (bk && bk.ts > project.updatedAt) { project.pages = bk.pages; pending.set(id, { pages: bk.pages }); schedule(); }
    const p = { ...project, full: true };
    set({ projects: get().projects.some(x => x.id === id) ? get().projects.map(x => x.id === id ? p : x) : [p, ...get().projects] });
    return p;
  },
  create: async (p) => {
    const body = { kind: 'blank', width: 900, height: 1200, favorite: false, archived: false, pages: [{ id: uid(), json: null, bg: '#f3e9d6' }], ...p };
    const { project } = await api('POST', '/projects', body);
    const full = { ...project, full: true }; set({ projects: [full, ...get().projects] }); return full;
  },
  update: (id, patch) => {
    set({ projects: get().projects.map(p => p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p) });
    pending.set(id, { ...pending.get(id), ...patch }); schedule();
  },
  flush: async () => {
    clearTimeout(timer); timer = undefined;
    const batch = [...pending.entries()]; pending.clear(); if (!batch.length) return;
    set({ sync: 'saving' });
    try {
      for (const [id, patch] of batch) { const { pageCount, shared, full, updatedAt, id: _i, ...body } = patch as any; await api('PATCH', `/projects/${id}`, body); }
      set({ sync: 'idle' });
      for (const [id, patch] of batch) if (patch.pages) clearBackup(id);
    } catch (e) {
      for (const [id, patch] of batch) pending.set(id, { ...patch, ...pending.get(id) });   // retry later
      set({ sync: 'error' }); timer = window.setTimeout(() => get().flush(), 8000);
    }
  },
  duplicate: async (id) => { await get().flush(); const { project } = await api('POST', `/projects/${id}/duplicate`); set({ projects: [project, ...get().projects] }); },
  remove: async (id) => { await api('DELETE', `/projects/${id}`); pending.delete(id); clearBackup(id); set({ projects: get().projects.filter(p => p.id !== id) }); },
}));
function schedule() { clearTimeout(timer); timer = window.setTimeout(() => useStore.getState().flush(), 1200); }
window.addEventListener('beforeunload', () => { if (pending.size) useStore.getState().flush(); });
