# AGENTS.md — Lunar Apricot 3D Lucky Money (`lunar-apricot-3d`)

## 0. Mandatory Skills, MCPs & Plugins (DO NOT SKIP)
Before modifying any code, styling, or 3D geometry, you MUST load and actively use the relevant tools already installed in this Codex environment:

- **Local Skills (`~/.codex/skills`)**:
  - `ui-ux-pro-max`: Apply refined Vietnamese Tet typography, smoked-lacquer glassmorphism, spacing, visual hierarchy, and responsive polish.
  - `motion-design`: Apply natural spring/cubic-bezier easing and choreography for envelope morphing, modal reveals, and drawer transitions.
  - `web-ui-seo`: Ensure semantic HTML5, Open Graph metadata, JSON-LD, and accessible controls.
  - `graphify` (`$graphify .`): Use when mapping module dependencies before refactoring.
- **Shared MCPs (via `mcp-tool-search`)**:
  - `web-search`: Research realistic Vietnamese Mai Vàng bonsai structure, 5-petal apricot blossom anatomy, and traditional Tet ceramic pot proportions before rebuilding `MaiTreeBuilder.ts`.
  - `context7`: Verify exact Three.js (`CatmullRomCurve3`, `TubeGeometry`, `LatheGeometry`, `InstancedMesh`, `morphAttributes`, `UnrealBloomPass`), Vite, and Playwright APIs.
  - `playwright`: Run full Desktop + Mobile E2E tests and capture real screenshots for visual self-QA.
  - `firebase`: Cross-check `firebase/database.rules.json` compatibility with `/lunarApricot` when needed.
- **Codex Active Plugins**:
  - `browser` / `chrome`: Visually inspect the live running app and every captured screenshot during QA.

## 1. Mission & Visual Standard
Rebuild **Lunar Apricot 3D (`lunar-apricot-3d`)** into a visually authentic, luxury-grade **Vietnamese Golden Apricot Blossom Tree (Cây Mai Vàng Nam Bộ)** with hanging red envelopes (Bao Lì Xì), backed by Firebase Realtime Database and deployed to GitHub Pages (`/lunar-apricot-3d/`).

- **Author Credit**: Exclusively `DEV-LeHuuLuan36` (never add AI co-author credits).
- **Mandatory Visual Self-QA Loop (NO BLIND SHIPPING)**:
  Never rely solely on `expect(canvas).toBeVisible()`. Capture and visually inspect real screenshots of:
  1. Desktop Creator View (1 envelope hanging on the realistic potted Vietnamese Apricot tree),
  2. Creator Drawer open after adding 5 envelopes (verifying 1-to-1 sync on the 3D tree + polished UI),
  3. After entering AND exiting Fullscreen (`fullscreenchange` + `ResizeObserver` verified with zero distortion),
  4. Shared Mode with an envelope morph-opened showing the golden luck card and receipt code,
  5. Mobile viewport.
  Iterate until the tree genuinely looks like a Vietnamese Apricot Blossom tree and the UI looks refined.

## 2. Hard Engineering & Product Constraints
1. **Realistic Vietnamese Mai Vàng Tree (NEVER yellow spheres on straight sticks)**:
   - Potted in a lathe-turned ceramic Tet planter pot with metallic gold rim bands and exposed gnarled root flare.
   - Organic S-curved bonsai trunk and 3 recursive levels of curving, tapering branches (`CatmullRomCurve3` + tapered `TubeGeometry`).
   - Real **5-petal golden apricot blossoms** (custom curved 5-petal geometry `#ffcf24` + orange-red stamen center `#e65100`, 350-500 instances via `InstancedMesh` clustered along real branches), plus instanced green buds and tender green spring leaves (`lộc non`).
   - Fluttering curved petal flakes in `PetalSystem.ts` (not square pixels).
   - Thin Vietnamese red-lacquer envelopes (`EnvelopeMesh.ts`) with gold filigree & calligraphy `CanvasTexture`, hanging from real branch tip anchors with silk cord + tassel, smooth morph-target curved flap opening, sliding golden card, radial spark burst, and slow graceful reverse closing.
2. **Strict 1-to-1 Envelope Sync (Default = 1, Max = 20)**:
   - Start with **exact 1 envelope** by default.
   - Users add/remove envelopes freely up to **20** via `"+ Thêm bao lì xì"` / remove buttons. Every add, remove, edit, or shuffle MUST synchronously update both UI and the exact number of 3D envelopes on the tree.
3. **Clean UI & No Confusing Topbar Clutter**:
   - Remove the standalone `"Cây đã tạo"` button from the topbar. Place published links as a secondary tab (`"Link đã tạo"`) inside the Creator Drawer with a calm empty state (never show an error banner on the canvas when empty).
   - Zero AI-style emojis (use crisp inline SVG icons only). Zero technical jargon visible to users.
4. **Bulletproof Fullscreen Sync**:
   - Attach `ResizeObserver` to `.canvas-wrap` and listen to `document` `'fullscreenchange'` so entering or exiting fullscreen (button, `Esc`, or browser `X`) always syncs UI state, renderer size, composer size, and camera aspect without breaking or distorting the tree.
5. **Non-Intrusive Audio**:
   - Keep `./audio/tet-song.mp3` support ready with mute/unmute SVG toggle and Web Audio envelope open/reveal/close SFX, without blocking the canvas with a mandatory overlay when the MP3 is absent.
6. **Anti-Hack Firebase REST & Security**:
   - Pure REST `fetch` against `VITE_FIREBASE_RTDB_URL` (`/lunarApricot`), server timestamps `{ ".sv": "timestamp" }` on publish and claim, commit-only local draft persistence (zero idle/keystroke Firebase writes), Strict Shared Mode (zero Creator DOM mounted), and zero `innerHTML` with dynamic data.

## 3. Verification Gate & Vietnamese Reporting Rule
Run and pass ALL checks before emitting `[TASK_COMPLETE]`:
`npm run lint && npm run typecheck && npm run test:unit && npm run build && npm run test:e2e && npm audit --audit-level=high` plus real visual screenshot inspection.
Do NOT push to git remote.

- **Reporting Language (MANDATORY)**: Write ALL progress summaries, blocker explanations, visual QA notes, and the final completion report to the user in natural **Vietnamese**.
