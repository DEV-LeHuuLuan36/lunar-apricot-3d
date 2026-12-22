# TASKS_CHECKLIST.md — Milestone Execution Plan

Track progress sequentially. Complete every verification gate before moving to the next milestone.

## Milestone 1: Project Scaffold, Tooling & Clean Folder Structure
- [x] Initialize Vite + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) project.
- [x] Configure ESLint flat config, Vitest, Playwright (local Microsoft Edge channel with WebGL flags), and Prettier-compatible formatting conventions. A separate Prettier config is not required by the checks.
- [x] Create clean folder hierarchy (`src/types`, `src/state`, `src/services`, `src/scene`, `src/ui`, `src/audio`, `src/styles`, `tests/unit`, `tests/e2e`, `public/audio`).
- [x] Add semantic HTML5, Open Graph/Twitter/JSON-LD metadata, `public/robots.txt`, and modular CSS (`tokens.css`, `layout.css`, `components.css`).
- [x] Verify `npm run lint`, `npm run typecheck`, and `npm run build` pass.

## Milestone 2: Core State, Device Identity & Anti-Cheat Firebase REST Layer
- [x] Implement `src/types/tree.ts`, validators/sanitizers, and Firebase payload parsing.
- [x] Implement tri-storage `DeviceIdentity` (`localStorage` + `IndexedDB` + `Cookie`) with 24-char URL-safe IDs.
- [x] Implement commit-only local draft store (`localStorage` + `IndexedDB`), with no keystroke/idle save loop.
- [x] Implement `TreeRepository`, `FirebaseTreeRepository` (pure REST `fetch`, atomic claims, `{ ".sv": "timestamp" }`, 401 conflict result), and `MockTreeRepository`.
- [x] Unit tests cover validators, payload parsing, identity IDs, repository claim locking, draft persistence, VND helpers, shuffle, and animation state machine.

## Milestone 3: 3D Apricot Blossom Tree, Envelopes & Smooth Morph Animation
- [x] Build `TreeScene` with WebGL renderer, pixel ratio cap, OrbitControls, warm lighting, restrained `UnrealBloomPass`, responsive resize, and disposal.
- [x] Build gnarled trunk/branches, `InstancedMesh` 5-petal apricot blossom clusters, and 1–30 envelope anchor distribution.
- [x] Build `PetalSystem` with two drifting petal layers and warm floating motes.
- [x] Build `EnvelopeMesh` with red lacquer body, gold trim/string/tassel, wind sway, claimed visual state, `morphAttributes.position` curved flap target, inner golden card, and reveal spark burst.
- [x] Wire `AnimationController` open/close sequence (`idle -> focusing -> opening -> opened -> closing -> returning`) with damped/cubic easing, reverse close, camera focus/restore, and reduced-motion support.
- [x] Unit tests cover animation state transitions and unique anchors for the full 1–30 range.

## Milestone 4: Audio Manager & Vietnamese Tet Soundscape
- [x] Build `AudioManager` with default ON (`isMuted = false`), build-aware `./audio/tet-song.mp3` loading, zero-console-error Web Audio pentatonic spring fallback, browser autoplay "Khai Xuân" unlock overlay, persistent SVG mute/unmute toggle, and open/reveal/close Web Audio SFX.
- [x] Verify audio behavior has zero page/console errors in Playwright on Desktop and Mobile.

## Milestone 5: Creator UI, Strict Shared Mode & My Trees Management
- [x] Build minimal SVG HUD controls (Creator Setup/My Trees; Shared Creator CTA; receipt/history; audio; Cinema Mode).
- [x] Build Creator Drawer with count 1–30, per-envelope label/amount/wish editors, commit-only `change` saves, random VND denominations/split, shuffle positions, live total budget, hidden-amount option, and Publish CTA.
- [x] Build My Trees manager with on-demand device tree fetch, opened progress, copy link, and clone to a fresh draft.
- [x] Build Share Modal with copy link, Web Share API fallback, and client-side QR PNG download (lazy-loaded `qrcode`).
- [x] Build Envelope Reveal Modal, slow-close trigger, Receipt Panel with 6-character verification code, completion banner with total receipt list, and Shared Mode Creator CTA.
- [x] Verify Strict Shared Mode never mounts Creator Drawer/Creator controls in the DOM.

## Milestone 6: E2E Testing, OG Preview, Security Audit & CI/CD
- [x] Playwright E2E suite uses mocked Firebase REST routes and verifies WebGL zero-console-error render, Creator commit-only persistence/publish, Shared strict DOM isolation, claim lock across reload, completion, 401 conflict resync, My Trees progress/clone, and Creator CTA on Desktop and Mobile.
- [x] Generate real WebGL `public/og-preview.png` (1200×630) via the Playwright desktop project.
- [x] Create `.github/workflows/ci-deploy.yml` (Node.js 24: `verify` + GitHub Pages `deploy`) with the Firebase URL in build env.
- [x] Write concise `README.md` with setup, `public/audio/tet-song.mp3`, Firebase rules application, and author `DEV-LeHuuLuan36`.
- [x] Full gate passes: `npm run lint` -> `npm run typecheck` -> `npm run test:unit` -> `npm run build` -> `npm run test:e2e` -> `npm audit --audit-level=high` (Playwright: 11 passed, 1 desktop-only OG test intentionally skipped on mobile).
- [x] Complete every item in `docs/SECURITY_QA_CHECKLIST.md`.
