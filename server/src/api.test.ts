import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from './app.js';
import { MemoryStore } from './store/memory.js';

const server = createApp(new MemoryStore()).listen(0);
const base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
test.after(() => server.close());

const call = async (method: string, path: string, body?: unknown, token?: string) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: r.status === 204 ? null : await r.json() as any };
};
const proj = { name: 'Dec', kind: 'calendar', width: 900, height: 1800, favorite: false, archived: false, pages: [{ id: 'p1', json: { objects: [{ type: 'rect' }] }, bg: '#fff' }] };
let a = '', b = '', pid = '', share = '';

test('register, duplicate email, weak password, login', async () => {
  let r = await call('POST', '/auth/register', { email: 'A@x.com', password: 'secret123', name: 'Ann' }); assert.equal(r.status, 201); a = r.body.token;
  assert.equal(r.body.user.email, 'a@x.com'); assert.equal(r.body.user.passwordHash, undefined);
  assert.equal((await call('POST', '/auth/register', { email: 'a@x.com', password: 'secret123', name: 'Ann' })).status, 409);
  assert.equal((await call('POST', '/auth/register', { email: 'b@x.com', password: 'short', name: 'B' })).status, 400);
  assert.equal((await call('POST', '/auth/login', { email: 'a@x.com', password: 'wrong' })).status, 401);
  r = await call('POST', '/auth/register', { email: 'b@x.com', password: 'secret123', name: 'Bob' }); b = r.body.token;
  assert.equal((await call('GET', '/auth/me', undefined, a)).body.user.name, 'Ann');
  assert.equal((await call('GET', '/auth/me')).status, 401);
  assert.equal((await call('GET', '/auth/me', undefined, 'garbage')).status, 401);
});

test('project CRUD, summary strips canvas json, validation', async () => {
  let r = await call('POST', '/projects', proj, a); assert.equal(r.status, 201); pid = r.body.project.id; assert.equal(r.body.project.userId, undefined);
  r = await call('GET', '/projects', undefined, a); assert.equal(r.body.projects.length, 1); assert.equal(r.body.projects[0].pages[0].json, undefined); assert.equal(r.body.projects[0].pageCount, 1);
  r = await call('GET', `/projects/${pid}`, undefined, a); assert.deepEqual(r.body.project.pages[0].json, proj.pages[0].json);
  assert.equal((await call('PATCH', `/projects/${pid}`, { name: 'Renamed', favorite: true }, a)).body.project.name, 'Renamed');
  assert.equal((await call('PATCH', `/projects/${pid}`, { width: 5 }, a)).status, 400);
  assert.equal((await call('POST', '/projects', { ...proj, pages: [] }, a)).status, 400);
  assert.equal((await call('POST', '/projects', { ...proj, calendar: { year: 2026, month: 3, paper: 'red' } }, a)).status, 400);
  const d = await call('POST', `/projects/${pid}/duplicate`, undefined, a); assert.equal(d.status, 201); assert.equal(d.body.project.name, 'Renamed copy');
});

test('users cannot touch each other\'s projects', async () => {
  assert.equal((await call('GET', `/projects/${pid}`, undefined, b)).status, 404);
  assert.equal((await call('PATCH', `/projects/${pid}`, { name: 'hax' }, b)).status, 404);
  assert.equal((await call('DELETE', `/projects/${pid}`, undefined, b)).status, 404);
  assert.equal((await call('POST', `/projects/${pid}/share`, undefined, b)).status, 404);
  assert.equal((await call('GET', '/projects', undefined, b)).body.projects.length, 0);
});

test('share link is read-only, public, revocable', async () => {
  const r = await call('POST', `/projects/${pid}/share`, undefined, a); assert.equal(r.status, 200); share = r.body.token;
  assert.equal((await call('POST', `/projects/${pid}/share`, undefined, a)).body.token, share); // stable
  const g = await call('GET', `/share/${share}`); assert.equal(g.status, 200); assert.equal(g.body.project.author, 'Ann'); assert.equal(g.body.project.userId, undefined);
  assert.equal((await call('DELETE', `/projects/${pid}/share`, undefined, a)).status, 204);
  assert.equal((await call('GET', `/share/${share}`)).status, 404);
});

test('upload requires auth and an image; stores file', async () => {
  const send = async (token: string | undefined, type: string) => {
    const f = new FormData(); f.append('file', new Blob([Uint8Array.from([137, 80, 78, 71])], { type }), 'x.png');
    return fetch(base + '/uploads', { method: 'POST', body: f, headers: token ? { authorization: `Bearer ${token}` } : {} });
  };
  assert.equal((await send(undefined, 'image/png')).status, 401);
  assert.equal((await send(a, 'text/html')).status, 400);
  const ok = await send(a, 'image/png'); assert.equal(ok.status, 201);
  const url = (await ok.json() as any).url; assert.match(url, /\/uploads\/.+\.png$/);
  assert.equal((await fetch(url.replace(/^https?:\/\/[^/]+/, base.replace('/api', '')))).status, 200);
});

test('delete project, unknown route', async () => {
  assert.equal((await call('DELETE', `/projects/${pid}`, undefined, a)).status, 204);
  assert.equal((await call('GET', `/projects/${pid}`, undefined, a)).status, 404);
  assert.equal((await call('GET', '/nope')).status, 404);
});
