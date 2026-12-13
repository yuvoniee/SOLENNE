import { create } from 'zustand';

export interface Page { id: string; json: object | null; bg: string }
export interface Project {
  id: string; name: string; kind: string; width: number; height: number;
  pages: Page[]; favorite: boolean; archived: boolean; updatedAt: number;
  thumb?: string;
  calendar?: { year: number; month: number; theme?: string; paper?: string; ink?: string; colW?: number[]; rowH?: number[] };
}
const KEY = 'solenne.projects.v1';
export const uid = () => Math.random().toString(36).slice(2, 10);
const load = (): Project[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

interface State {
  projects: Project[];
  create: (p: Partial<Project> & { name: string }) => Project;
  update: (id: string, patch: Partial<Project>) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
}
export const useStore = create<State>((set, get) => {
  const save = (projects: Project[]) => { localStorage.setItem(KEY, JSON.stringify(projects)); set({ projects }); };
  return {
    projects: load(),
    create: (p) => {
      const proj: Project = {
        kind: 'blank', width: 900, height: 1200, favorite: false, archived: false,
        pages: [{ id: uid(), json: null, bg: '#f3e9d6' }], ...p, id: uid(), updatedAt: Date.now(),
      };
      save([proj, ...get().projects]); return proj;
    },
    update: (id, patch) => save(get().projects.map(p => p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)),
    duplicate: (id) => {
      const p = get().projects.find(x => x.id === id); if (!p) return;
      save([{ ...structuredClone(p), id: uid(), name: p.name + ' copy', updatedAt: Date.now() }, ...get().projects]);
    },
    remove: (id) => save(get().projects.filter(p => p.id !== id)),
  };
});
