# Solenne

A digital scrapbook & memory-calendar app. Currently implemented: the **client** (React + TS + Tailwind + Fabric.js + Zustand + React Router).

```bash
cd client && npm install && npm run dev
```

## Done
- Dashboard: templates (blank, monthly memory calendar, journal, travel, collage, mood board), My Creations (rename, favorite, duplicate, archive, delete)
- Editor: photos, photo→sticker (white outline), text/date, shapes, washi tape, emoji stickers, pen/highlighter/eraser, backgrounds, opacity/shadow/border/round-crop, layers (rename/hide/lock/reorder/delete), multi-page (add/duplicate/move/delete), undo/redo, autosave to localStorage
- Monthly calendar generator for any month/year (fully editable)
- Export PNG / JPG / PDF (page or album); preview tab

## Not yet built
Node/Express/MongoDB backend (auth, cloud projects), Cloudinary uploads, share links, true AI background removal. Projects currently live in browser localStorage.
