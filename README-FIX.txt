HAVOK WEBSITE - FIXED SOURCE
============================

This folder is the corrected Next.js website. Verified locally with a full
production build:

  ✓ Compiled successfully
  ✓ Generating static pages (23/23)
  ƒ /api/build  (dynamic)

WHAT WAS FIXED
--------------
1. lib/db.ts - restored/fixed; generates HAVOK-signed keys that HavokLoader
   validates offline (HAVOK-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX).
2. app/api/build/route.ts - new dynamic endpoint GET /api/build. The loader
   silently downloads the uploaded AIO from here.
3. app/api/admin/keys/route.ts - passes the selected duration into the key
   generator (1d / 3d / 7d / 30d / 365d / lifetime).
4. app/dashboard/upload/page.tsx - upload card renamed "HAVOK AIO EXE".
5. lib/db.ts - removed stale in-memory cache so keys/uploads actually persist
   to data/db.json instead of vanishing on refresh.

HOW TO PUT IT ON GITHUB
-----------------------
Option A - easiest:
  Extract this folder over your existing Havok repository clone, then
  double-click PUSH.bat. It runs git add / commit / push for you.

Option B - GitHub website:
  In your repository, upload/replace these files:
    lib/db.ts
    app/api/build/route.ts
    app/api/admin/keys/route.ts
    app/dashboard/upload/page.tsx
  Commit the changes. Vercel will rebuild automatically.

AFTER THE BUILD SUCCEEDS
------------------------
Put your deployed URL in C:\HavokLoader\server.txt and 1_run\server.txt:
  https://your-app.vercel.app/api/build

IMPORTANT - VERCEL STORAGE
--------------------------
Vercel writes keys and the uploaded AIO to /tmp, which is wiped on cold
starts. For permanent storage, run the site locally or connect a database /
blob store. Local hosting keeps everything in the data folder.
