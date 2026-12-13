export interface Page { id: string; json: unknown; bg: string }
export interface UserDoc { id: string; email: string; name: string; passwordHash: string; createdAt: number }
export interface ProjectDoc {
  id: string; userId: string; name: string; kind: string; width: number; height: number;
  pages: Page[]; favorite: boolean; archived: boolean; thumb?: string; calendar?: Record<string, unknown>;
  shareToken?: string | null; createdAt: number; updatedAt: number;
}
export type ProjectPatch = Partial<Omit<ProjectDoc, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>;
export interface Store {
  createUser(u: Omit<UserDoc, 'id' | 'createdAt'>): Promise<UserDoc | null>; // null = email taken
  findUserByEmail(email: string): Promise<UserDoc | null>;
  findUserById(id: string): Promise<UserDoc | null>;
  updateUser(id: string, patch: { name?: string }): Promise<UserDoc | null>;
  listProjects(userId: string): Promise<ProjectDoc[]>;                 // pages' json stripped by the route
  getProject(id: string, userId: string): Promise<ProjectDoc | null>;
  createProject(p: Omit<ProjectDoc, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProjectDoc>;
  updateProject(id: string, userId: string, patch: ProjectPatch): Promise<ProjectDoc | null>;
  deleteProject(id: string, userId: string): Promise<boolean>;
  findByShareToken(token: string): Promise<ProjectDoc | null>;
}
