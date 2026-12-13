import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import path from 'node:path';
import { z, ZodError } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { config } from './config.js';
import type { ProjectDoc, Store, UserDoc } from './store/types.js';

class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
type AuthReq = Request & { userId: string };
const wrap = (fn: (req: any, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

const publicUser = (u: UserDoc) => ({ id: u.id, email: u.email, name: u.name });
const sign = (u: UserDoc) => jwt.sign({ sub: u.id }, config.jwtSecret, { expiresIn: '30d' });

// ---- validation schemas
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const pageSchema = z.object({ id: z.string().max(64), json: z.unknown().nullable(), bg: z.string().max(40) });
const projectBody = z.object({
  name: z.string().trim().min(1).max(120), kind: z.string().max(30), width: z.number().int().min(100).max(6000), height: z.number().int().min(100).max(8000),
  pages: z.array(pageSchema).min(1).max(100), favorite: z.boolean(), archived: z.boolean(), thumb: z.string().max(400_000).optional(),
  calendar: z.object({ year: z.number().int(), month: z.number().int().min(0).max(11), theme: z.string().max(20).optional(), paper: hex.optional(), ink: hex.optional(),
    colW: z.array(z.number().positive()).length(7).optional(), rowH: z.array(z.number().positive()).length(6).optional() }).optional(),
});
const registerBody = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8).max(100), name: z.string().trim().min(1).max(60) });
const loginBody = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(100) });

export function createApp(store: Store) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.clientOrigin, credentials: false }));
  app.use(express.json({ limit: '12mb' }));

  // ---- uploads (Cloudinary when configured, otherwise local disk for development)
  const uploadDir = path.resolve('uploads'); fs.mkdirSync(uploadDir, { recursive: true });
  app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_r, f, cb) => cb(null, /^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(f.mimetype)) });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const h = req.headers.authorization; if (!h?.startsWith('Bearer ')) return next(new HttpError(401, 'Not signed in'));
    try { (req as AuthReq).userId = (jwt.verify(h.slice(7), config.jwtSecret) as { sub: string }).sub; next(); } catch { next(new HttpError(401, 'Session expired')); }
  };

  app.get('/api/health', (_q, r) => { r.json({ ok: true }); });

  // ---- auth
  const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 50, standardHeaders: true, legacyHeaders: false });
  app.post('/api/auth/register', authLimiter, wrap(async (req, res) => {
    const b = registerBody.parse(req.body);
    const user = await store.createUser({ email: b.email, name: b.name, passwordHash: await bcrypt.hash(b.password, 11) });
    if (!user) throw new HttpError(409, 'An account with this email already exists');
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  }));
  app.post('/api/auth/login', authLimiter, wrap(async (req, res) => {
    const b = loginBody.parse(req.body); const user = await store.findUserByEmail(b.email);
    if (!user || !(await bcrypt.compare(b.password, user.passwordHash))) throw new HttpError(401, 'Incorrect email or password');
    res.json({ token: sign(user), user: publicUser(user) });
  }));
  app.get('/api/auth/me', requireAuth, wrap(async (req: AuthReq, res) => {
    const u = await store.findUserById(req.userId); if (!u) throw new HttpError(401, 'Account not found'); res.json({ user: publicUser(u) });
  }));
  app.patch('/api/auth/me', requireAuth, wrap(async (req: AuthReq, res) => {
    const b = z.object({ name: z.string().trim().min(1).max(60) }).parse(req.body);
    const u = await store.updateUser(req.userId, b); if (!u) throw new HttpError(404, 'Account not found'); res.json({ user: publicUser(u) });
  }));

  // ---- projects
  const summary = (p: ProjectDoc) => ({ ...p, userId: undefined, pages: p.pages.map(pg => ({ id: pg.id, bg: pg.bg, json: undefined })), pageCount: p.pages.length, shared: !!p.shareToken, shareToken: undefined });
  const full = (p: ProjectDoc) => ({ ...p, userId: undefined, shared: !!p.shareToken });
  app.get('/api/projects', requireAuth, wrap(async (req: AuthReq, res) => { res.json({ projects: (await store.listProjects(req.userId)).map(summary) }); }));
  app.post('/api/projects', requireAuth, wrap(async (req: AuthReq, res) => {
    const b = projectBody.parse(req.body); res.status(201).json({ project: full(await store.createProject({ ...b, userId: req.userId, shareToken: null })) });
  }));
  app.get('/api/projects/:id', requireAuth, wrap(async (req: AuthReq, res) => {
    const p = await store.getProject(String(req.params.id), req.userId); if (!p) throw new HttpError(404, 'Project not found'); res.json({ project: full(p) });
  }));
  app.patch('/api/projects/:id', requireAuth, wrap(async (req: AuthReq, res) => {
    const patch = projectBody.partial().parse(req.body);
    const p = await store.updateProject(String(req.params.id), req.userId, patch); if (!p) throw new HttpError(404, 'Project not found'); res.json({ project: summary(p) });
  }));
  app.post('/api/projects/:id/duplicate', requireAuth, wrap(async (req: AuthReq, res) => {
    const p = await store.getProject(String(req.params.id), req.userId); if (!p) throw new HttpError(404, 'Project not found');
    const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = p;
    res.status(201).json({ project: summary(await store.createProject({ ...structuredClone(rest), name: p.name + ' copy', shareToken: null })) });
  }));
  app.delete('/api/projects/:id', requireAuth, wrap(async (req: AuthReq, res) => {
    if (!(await store.deleteProject(String(req.params.id), req.userId))) throw new HttpError(404, 'Project not found'); res.status(204).end();
  }));

  // ---- read-only share links
  app.post('/api/projects/:id/share', requireAuth, wrap(async (req: AuthReq, res) => {
    const cur = await store.getProject(String(req.params.id), req.userId); if (!cur) throw new HttpError(404, 'Project not found');
    const token = cur.shareToken ?? randomBytes(18).toString('base64url');
    await store.updateProject(cur.id, req.userId, { shareToken: token }); res.json({ token });
  }));
  app.delete('/api/projects/:id/share', requireAuth, wrap(async (req: AuthReq, res) => {
    if (!(await store.updateProject(String(req.params.id), req.userId, { shareToken: null }))) throw new HttpError(404, 'Project not found'); res.status(204).end();
  }));
  app.get('/api/share/:token', rateLimit({ windowMs: 60_000, limit: 120 }), wrap(async (req, res) => {
    const p = await store.findByShareToken(String(req.params.token)); if (!p) throw new HttpError(404, 'This link is no longer available');
    const owner = await store.findUserById(p.userId);
    res.json({ project: { name: p.name, width: p.width, height: p.height, pages: p.pages, author: owner?.name } });
  }));

  // ---- image uploads
  app.post('/api/uploads', requireAuth, rateLimit({ windowMs: 60_000, limit: 60 }), upload.single('file'), wrap(async (req, res) => {
    const f = (req as Request & { file?: Express.Multer.File }).file; if (!f) throw new HttpError(400, 'Attach an image (png, jpg, webp, gif, svg) up to 10 MB as "file"');
    if (config.cloudinary) {
      const r: { secure_url: string } = await new Promise((ok, no) => cloudinary.uploader.upload_stream({ folder: 'solenne', resource_type: 'image' }, (e, r) => e || !r ? no(e) : ok(r)).end(f.buffer));
      return res.status(201).json({ url: r.secure_url });
    }
    const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' } as Record<string, string>)[f.mimetype];
    const name = `${randomUUID()}.${ext}`; await fs.promises.writeFile(path.join(uploadDir, name), f.buffer);
    res.status(201).json({ url: `${config.publicUrl}/uploads/${name}` });
  }));

  // ---- errors
  app.use('/api', (_q, _r, next) => next(new HttpError(404, 'Not found')));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) return res.status(400).json({ error: 'Invalid input', details: err.issues.map(i => `${i.path.join('.') || 'body'}: ${i.message}`) });
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    if ((err as { type?: string }).type === 'entity.too.large') return res.status(413).json({ error: 'Project is too large to save' });
    console.error(err); res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}
