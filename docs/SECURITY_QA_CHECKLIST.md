# SECURITY_QA_CHECKLIST.md — Pre-Push Audit Gate

Every item is verified and passing before pushing to remote.

## 1. Anti-Hack & Firebase RTDB Security
- [x] `firebase/database.rules.json` enforces `.read: false` and `.write: false` at root and `/lunarApricot/trees`.
- [x] Published trees (`/lunarApricot/trees/$treeId`) are create-only (`!data.exists()`) so amounts and envelope lists cannot be tampered with after publishing.
- [x] Claims (`/lunarApricot/trees/$treeId/claims/$envId`) are write-once (`!data.exists()`), validate that `envelopes/$envId` exists, and reject overwrites or deletes.
- [x] All nodes enforce `"$other": { ".validate": false }`, string length caps, 1–30 envelopes, and integer amount bounds (`0..100,000,000`).
- [x] Shared Mode (`?t=<treeId>`) physically omits Creator Drawer/Creator controls from the DOM (not just CSS `display: none`).
- [x] Client handles `401 Permission Denied` on concurrent/duplicate claim gracefully by re-syncing tree state without crashing.

## 2. Frontend Security & XSS Prevention
- [x] Zero `innerHTML`/`outerHTML`/`insertAdjacentHTML`/`document.write` used with dynamic or Firebase-fetched text. Static shell markup is the only `innerHTML`; all `title`, `senderName`, `label`, and `wish` values use `textContent`.
- [x] URL query parameter `t` is validated against `/^[A-Za-z0-9_-]{16,32}$/` before making any network request.
- [x] External links (if any) use `rel="noopener noreferrer"`; the app has no user-supplied external links.
- [x] No API keys, private tokens, or sensitive paths exposed in source code or build output; only the public RTDB URL is configured.
- [x] `npm audit --audit-level=high` reports 0 high/critical vulnerabilities.

## 3. Backend Efficiency & Performance
- [x] Zero Firebase writes during typing or idle time; drafts are saved locally only on commit.
- [x] Zero persistent WebSocket/SSE connections to Firebase; all networking is pure REST `fetch`.
- [x] Three.js uses `InstancedMesh` for apricot blossoms, caps `devicePixelRatio <= 2`, and disposes geometries/materials/controls/composer cleanly.
- [x] Envelope open and slow-close morph animations use the guarded state machine and reverse step sequence without overlap.

## 4. Clean Code, UI Hygiene & CI/CD
- [x] Zero `any`, zero `@ts-ignore`, zero `console.log` debug leftovers.
- [x] Zero AI-style emojis in visible UI; clean inline SVG icons are used.
- [x] Zero technical jargon (Firebase, JSON, DB, localStorage) shown to end users.
- [x] `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, and `npm run test:e2e` all pass with 0 errors.
- [x] `.github/workflows/ci-deploy.yml` configured for Node.js 24 and GitHub Pages deployment.
- [x] Author credit is exclusively `DEV-LeHuuLuan36`.
