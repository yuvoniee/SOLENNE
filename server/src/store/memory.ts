import { randomUUID } from 'node:crypto';
import type { ProjectDoc, Store, UserDoc } from './types.js';

export class MemoryStore implements Store {
  users = new Map<string, UserDoc>(); projects = new Map<string, ProjectDoc>();
  async createUser(u: Omit<UserDoc, 'id' | 'createdAt'>) {
    if (await this.findUserByEmail(u.email)) return null;
    const doc = { ...u, id: randomUUID(), createdAt: Date.now() }; this.users.set(doc.id, doc); return doc;
  }
  async findUserByEmail(email: string) { return [...this.users.values()].find(u => u.email === email) ?? null; }
  async findUserById(id: string) { return this.users.get(id) ?? null; }
  async updateUser(id: string, patch: { name?: string }) { const u = this.users.get(id); if (!u) return null; Object.assign(u, patch); return u; }
  async listProjects(userId: string) { return [...this.projects.values()].filter(p => p.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt); }
  async getProject(id: string, userId: string) { const p = this.projects.get(id); return p && p.userId === userId ? p : null; }
  async createProject(p: Omit<ProjectDoc, 'id' | 'createdAt' | 'updatedAt'>) {
    const now = Date.now(), doc = { ...p, id: randomUUID(), createdAt: now, updatedAt: now }; this.projects.set(doc.id, doc); return doc;
  }
  async updateProject(id: string, userId: string, patch: Partial<ProjectDoc>) {
    const p = await this.getProject(id, userId); if (!p) return null; Object.assign(p, patch, { updatedAt: Date.now() }); return p;
  }
  async deleteProject(id: string, userId: string) { return !!(await this.getProject(id, userId)) && this.projects.delete(id); }
  async findByShareToken(token: string) { return [...this.projects.values()].find(p => p.shareToken === token) ?? null; }
}
