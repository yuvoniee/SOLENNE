import { MongoClient, type Collection } from 'mongodb';
import { randomUUID } from 'node:crypto';
import type { ProjectDoc, ProjectPatch, Store, UserDoc } from './types.js';

/** MongoDB-backed store. Documents use our own string `id` (stored as _id) so the API never leaks ObjectIds. */
export async function createMongoStore(uri: string): Promise<Store> {
  const client = await new MongoClient(uri).connect();
  const db = client.db();
  const users = db.collection<UserDoc & { _id: string }>('users') as unknown as Collection<any>;
  const projects = db.collection<ProjectDoc & { _id: string }>('projects') as unknown as Collection<any>;
  await users.createIndex({ email: 1 }, { unique: true });
  await projects.createIndex({ userId: 1, updatedAt: -1 });
  await projects.createIndex({ shareToken: 1 }, { sparse: true });
  const out = <T extends { _id?: string }>(d: T | null) => { if (!d) return null; const { _id, ...rest } = d as any; return { id: _id, ...rest }; };

  return {
    async createUser(u) {
      const doc = { _id: randomUUID(), ...u, createdAt: Date.now() };
      try { await users.insertOne(doc); } catch (e: any) { if (e.code === 11000) return null; throw e; }
      return out(doc) as UserDoc;
    },
    async findUserByEmail(email) { return out(await users.findOne({ email })) as UserDoc | null; },
    async findUserById(id) { return out(await users.findOne({ _id: id })) as UserDoc | null; },
    async updateUser(id, patch) { return out(await users.findOneAndUpdate({ _id: id }, { $set: patch }, { returnDocument: 'after' })) as UserDoc | null; },
    async listProjects(userId) { return (await projects.find({ userId }).sort({ updatedAt: -1 }).toArray()).map(d => out(d)) as ProjectDoc[]; },
    async getProject(id, userId) { return out(await projects.findOne({ _id: id, userId })) as ProjectDoc | null; },
    async createProject(p) { const now = Date.now(), doc = { _id: randomUUID(), ...p, createdAt: now, updatedAt: now }; await projects.insertOne(doc); return out(doc) as ProjectDoc; },
    async updateProject(id, userId, patch: ProjectPatch) {
      return out(await projects.findOneAndUpdate({ _id: id, userId }, { $set: { ...patch, updatedAt: Date.now() } }, { returnDocument: 'after' })) as ProjectDoc | null;
    },
    async deleteProject(id, userId) { return (await projects.deleteOne({ _id: id, userId })).deletedCount === 1; },
    async findByShareToken(token) { return out(await projects.findOne({ shareToken: token })) as ProjectDoc | null; },
  };
}
