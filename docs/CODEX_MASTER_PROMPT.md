# Master Rebuild Prompt for Codex (`lunar-apricot-3d` v2)

Copy and paste directly into Codex (working directory: `D:\Source\lunar-apricot-3d`):

```text
STOP and visually inspect the current app first — the current 3D tree looks like yellow balls on brown sticks, exiting fullscreen breaks the canvas/tree, the UI looks rough, state sync is inconsistent, and there is a confusing "Cây đã tạo" button throwing an error banner.

STEP 0: REQUIRED SKILLS, MCPs & PLUGINS (MANDATORY — DO NOT SKIP):
Before writing any code or CSS, explicitly load and use your installed tools:
- Local skills (~/.codex/skills): `ui-ux-pro-max`, `motion-design`, `web-ui-seo` (and `$graphify .` if helpful to map current modules).
- Shared MCPs (via `mcp-tool-search`):
  - `web-search`: Research realistic Vietnamese Mai Vàng bonsai structure, 5-petal apricot blossom anatomy, and Tet ceramic planter proportions.
  - `context7`: Verify exact Three.js, Vite, and Playwright APIs instead of guessing.
  - `playwright`: Run Desktop + Mobile E2E tests and capture real visual QA screenshots.
  - `firebase`: Verify `firebase/database.rules.json` compatibility with `/lunarApricot` if needed.
- Codex plugins: Use `browser` / `chrome` to visually inspect the running app and every captured screenshot.

Read the updated `AGENTS.md` and `docs/MASTER_SPEC.md` in full, then rebuild and polish the application end-to-end:

1. REALISTIC VIETNAMESE MAI VÀNG 3D TREE (`MaiTreeBuilder.ts`, `TreeScene.ts`, `PetalSystem.ts`, `EnvelopeMesh.ts`):
   - Completely replace the stick-and-balls placeholder.
   - Build a traditional ceramic Tet planter pot (`LatheGeometry` with gold rim bands + exposed gnarled root flare), a sinuous S-curved bonsai trunk, and 3 recursive levels of gracefully curving, tapering branches (`CatmullRomCurve3` + tapered `TubeGeometry`).
   - Build authentic 5-petal golden apricot blossoms (custom curved 5-petal geometry `#ffcf24` + orange-red stamen center `#e65100`) via `InstancedMesh` (350-500 blossoms clustered naturally along real branches), plus instanced green flower buds and tender green spring leaves (`lộc non`).
   - Upgrade `PetalSystem.ts` to fluttering curved petal flakes (not square dots).
   - Upgrade `EnvelopeMesh.ts` to authentic thin Vietnamese red envelopes with gold filigree & calligraphy `CanvasTexture`, hanging from actual branch tip anchors with silk cord + tassel, smooth morph-target curved flap opening, sliding golden card, radial spark burst, and slow graceful reverse closing.

2. FIX FULLSCREEN & RESIZE COMPLETELY:
   - Attach a `ResizeObserver` to `.canvas-wrap` AND listen to `document` `'fullscreenchange'`.
   - Entering or exiting fullscreen (via button, `Esc`, or browser `X`) MUST sync UI button state, renderer size, `EffectComposer` size, and camera aspect cleanly with zero tree distortion or broken layout.

3. CLEAN 1-TO-1 SYNCED STATE (DEFAULT 1 ENVELOPE, MAX 20):
   - Default draft starts with EXACTLY 1 envelope (not 7).
   - Users click `"+ Thêm bao lì xì"` (up to 20) or delete envelopes (down to 1). Adding, removing, editing, or shuffling MUST synchronously update both UI and the exact number of 3D envelopes on the tree (1-to-1 sync, zero stale state).
   - Keep commit-only local draft saving and zero Firebase writes during editing; preserve server timestamps `{ ".sv": "timestamp" }` on publish and claim.

4. REDESIGN UI USING `ui-ux-pro-max` + `motion-design`:
   - Remove the standalone `"Cây đã tạo"` button from the topbar. Move published-link management cleanly as a second tab (`"Link đã tạo"`) INSIDE the Creator Drawer with a calm, friendly empty state (never show an error banner on the main canvas when empty).
   - Apply refined Vietnamese typography (`Be Vietnam Pro` + `Playfair Display` with fallbacks), deep smoked-lacquer glassmorphism, hairline gold borders, generous spacing, smooth animated drawer/modals, and minimal SVG icons (zero emojis, zero technical jargon).
   - Keep audio ready for `public/audio/tet-song.mp3` without showing an intrusive blocking overlay when the MP3 is absent; keep the mute/unmute SVG toggle and envelope open/reveal/close SFX.
   - Preserve Strict Shared Mode (`?t=<treeId>`, zero Creator DOM mounted, atomic Firebase claim lock, completion banner, and `"Tạo cây mai lì xì của riêng bạn"` CTA).

5. MANDATORY VISUAL SELF-QA LOOP (`playwright` + `browser`/`chrome` SCREENSHOT INSPECTION):
   - Capture real Playwright screenshots of:
     (a) Desktop Creator View (1 envelope on realistic potted Mai Vàng tree),
     (b) Creator Drawer open after adding 5 envelopes (5 envelopes synced on tree + luxury UI),
     (c) After entering and exiting fullscreen (tree and layout intact),
     (d) Shared Mode with an envelope morph-opened (golden card + receipt code),
     (e) Mobile viewport.
   - Visually inspect EVERY screenshot yourself and iterate until the tree genuinely looks like a Vietnamese Apricot Blossom tree and the UI looks luxury-grade.
   - Regenerate `public/og-preview.png` (1200x630) from the rebuilt 3D tree.

Run the full gate: `npm run lint && npm run typecheck && npm run test:unit && npm run build && npm run test:e2e && npm audit --audit-level=high`.
Do NOT push to git remote. Emit `[TASK_COMPLETE]` only after all tests AND visual screenshot inspection pass.

REPORTING LANGUAGE (MANDATORY): Write all progress updates, visual QA findings, blocker notes, and your final completion report to the user in natural Vietnamese.
```
