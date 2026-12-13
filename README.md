# Solenne

A digital scrapbook & memory-calendar app.

- `client/` — React + TypeScript + Tailwind + Fabric.js + Zustand + React Router (deploy to Vercel)
- `server/` — Node + Express + TypeScript API: auth (JWT), projects, uploads, share links (deploy to Render)

## Run locally
```bash
cd server && cp .env.example .env && npm install && npm run dev     # API on :4000
cd client && npm install && npm run dev                              # app on :5173 (proxies /api to :4000)
```
With `MONGODB_URI` empty the API uses an **in-memory store** (data is lost on restart). Set it to a MongoDB URL for real use.
With `CLOUDINARY_URL` empty, uploads are saved to `server/uploads/`; set it to use Cloudinary.

## Tests
`cd server && npm test` — API integration tests (auth, ownership isolation, validation, share links, uploads) run against the in-memory store.

## Deploying
- API (Render): build `npm install && npm run build`, start `npm start`. Env: `JWT_SECRET` (required in production), `MONGODB_URI`, `CLOUDINARY_URL`, `CLIENT_ORIGIN` (your Vercel URL), `PUBLIC_URL` (the API's own URL).
- Client (Vercel): set `VITE_API_URL` to `https://<your-api>/api`; add a rewrite of all paths to `index.html` so `/s/:token` and `/editor/:id` work.

## Features
Dashboard + templates, My Creations (rename/favorite/duplicate/archive/delete), scrapbook editor (photos, photo→sticker, text, shapes, sticker pack, drawing tools, layers, multi-page, undo/redo, autosave with local recovery), monthly calendar generator (themes, custom paper/ink colours, drag-to-resize rows & columns), export PNG/JPG/PDF, 9:16 Story export, read-only share links.

## Known gaps
- The MongoDB store (`server/src/store/mongo.ts`) has not been run against a real database yet; the in-memory store is what the tests cover.
- No AI background removal yet (photo→sticker adds the outline but doesn't cut out the subject).
- No email verification / password reset.
