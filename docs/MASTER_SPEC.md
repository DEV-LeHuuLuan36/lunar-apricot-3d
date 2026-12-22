# MASTER_SPEC.md — Lunar Apricot 3D v2 (Realistic Vietnamese Mai Vàng & Polished UI)

## 1. Visual & 3D Art Direction — Realistic Vietnamese Apricot Tree (Cây Mai Vàng)
Reference real Vietnamese Southern Tet Mai Vàng bonsai trees (cây mai vàng dáng bonsai chậu gốm):

- **Environment & Mood**:
  - Rich, atmospheric deep midnight-burgundy studio backdrop (`#120912` radial gradient to `#08050a`, warm subtle floor reflection/pedestal, soft volumetric-feel warm glow behind the canopy).
  - Soft studio 3-point lighting: warm golden key light, soft rose-amber fill, crisp warm rim light to catch petals and red-gold envelopes, restrained `UnrealBloomPass` (high threshold `0.88`, gentle strength `0.25`) so blossoms glow warmly without washing out.
- **Ceramic Tet Planter Pot**:
  - Lathe-turned traditional Vietnamese ceramic pot (`THREE.LatheGeometry`) in deep lacquer red or glazed emerald/obsidian with subtle metallic gold rim bands, dark soil surface, and exposed gnarled root flare (`bộ đế rễ mai`).
- **Organic Multi-Level Tree Structure (`MaiTreeBuilder.ts`)**:
  - **NEVER** use straight cylinders or yellow spheres!
  - Build a sinuous, S-curved bonsai trunk using `THREE.CatmullRomCurve3` and custom tapered tube geometry (thick textured dark-brown bark at base tapering smoothly upward).
  - Generate **3 recursive levels of organic curved branches** (primary boughs spreading gracefully outward -> secondary twigs -> fine terminal shoots) with natural upward-curving tips.
  - Record realistic **branch tip anchor points** (`Vector3[]`) directly on the actual branch geometry so every hanging red envelope attaches to a real twig (never floating in mid-air!).
- **Authentic 5-Petal Apricot Blossoms (`InstancedMesh`)**:
  - Build a genuine **5-petal blossom mesh** (5 overlapping rounded obovate petals arranged at 72° intervals around a central warm orange-red stamen cluster `#e65100` / `#ff6f00`, with slight natural cup curvature and petal color variation between `#ffd54f`, `#ffca28`, and `#ffb300`).
  - Place **350–500 instanced blossoms** clustered naturally along the secondary and tertiary branches (not in a random spherical cloud!).
  - Add **instanced green flower buds** (`#7cb342`) and **fresh tender green spring leaves (`lộc non`)** (`#558b2f` / `#8bc34a`) interspersed at branch tips for unmistakable Vietnamese Mai Vàng realism.
  - Maintain smooth 60fps (`devicePixelRatio <= 2`, instanced rendering).
- **2-Layer Falling Petals (`PetalSystem.ts`)**:
  - Actual curved petal-shaped flakes (not tiny square dots!) gently fluttering and spinning downward, plus subtle warm bokeh dust motes.
- **Detailed 3D Red Envelopes (`EnvelopeMesh.ts`)**:
  - Realistic flat Vietnamese red envelope proportions (`width ~ 0.34, height ~ 0.54, depth ~ 0.032`), deep satin crimson lacquer, crisp `CanvasTexture` front with traditional gold filigree frame and refined calligraphy motif (`Lộc` / `Xuân`), hanging vertically from a real branch tip by a thin gold-red silk cord and bottom tassel.
  - **Smooth Morphing Open/Close**:
    - Curved flap using `morphAttributes.position` (smoothly peeling upward with cubic-bezier / spring easing).
    - Inner golden luck card smoothly sliding out on reveal with radial golden spark burst.
    - Slow, graceful reverse closing (`card retracts -> flap morph-closes slowly -> glides back to its exact branch tip -> resumes gentle wind sway`).
  - Claimed envelopes stay subtly marked on the tree (soft warm glow + slightly parted/muted satin sheen).

## 2. Synchronized State & Envelope UX (Default = 1, Max = 20)
- **Default Draft**: Starts with **1 single envelope** (`Bao lì xì 1`, default `50.000 đ`).
- **Dynamic Add / Remove (1 to 20 envelopes)**:
  - Creator Drawer has a clean **"+ Thêm bao lì xì"** button and per-card **Xóa** icon button (disabled when count = 1) + count badge (`1 / 20 bao`).
  - **Single Source of Truth (`AppStore`)**: Every state mutation (add, remove, edit label/amount/wish, shuffle, random split) updates state synchronously and immediately updates **both** the Creator Drawer DOM and the 3D `TreeScene` envelope count/anchors (1-to-1 sync: 1 envelope in UI = 1 envelope on tree; 15 in UI = 15 on tree; max 20).
  - Commit-only local draft persistence (`localStorage` + `IndexedDB`): save on field `blur`/`change` and discrete actions (add/remove/shuffle/randomize). Zero Firebase requests while editing.
- **No Confusing Topbar `"Cây đã tạo"` Button**:
  - Move published trees list into a clean segmented tab inside Creator Drawer: **`Thiết lập cây`** | **`Link đã tạo`**.
  - Inside `Link đã tạo`, fetch `/lunarApricot/devices/{deviceId}/trees` only when the tab is opened. If empty or unreachable, display a calm, friendly empty state ("Bạn chưa xuất bản link cây mai nào") — never an alarming error banner on the main canvas!

## 3. Premium UI Design (Apply `ui-ux-pro-max` & `motion-design`)
- **Typography**: Load refined Vietnamese-supporting Google Fonts (`Playfair Display` or `Cormorant Garamond` for ceremonial Tet display titles + `Be Vietnam Pro` for ultra-clean body/numbers) with graceful system font fallback.
- **Glassmorphism & Palette**: Deep smoked obsidian-burgundy translucent panels (`backdrop-filter: blur(18px)`), hairline antique-gold borders (`rgba(230, 184, 76, 0.24)`), crisp ivory text (`#fbf6ec`), generous padding, clear visual hierarchy, smooth slide-in drawer and scale-fade modals.
- **Minimal Topbar**:
  - Left: Refined title `Mai Vàng · Lộc Xuân` (links to root).
  - Right: Compact cohesive pill group with crisp inline SVG icons:
    - Audio toggle (mute/unmute).
    - Creator Mode: `Thiết lập` button.
    - Shared Mode: `Lịch sử hái lộc` button + `Tạo cây của bạn` button (zero Creator DOM mounted!).
    - `Toàn màn hình` toggle.
- **Bulletproof Fullscreen Sync**:
  - Use `ResizeObserver` on `.canvas-wrap` + `document.addEventListener('fullscreenchange', syncFullscreenState)`.
  - Entering fullscreen hides non-essential clutter or keeps a subtle floating exit pill; exiting via `Esc`, browser `X`, or button ALWAYS restores exact layout, button label, WebGL canvas dimensions, composer size, and camera aspect without breaking or clipping the tree.

## 4. Audio (Keep Ready, Non-Intrusive)
- Keep `AudioManager` ready for `./audio/tet-song.mp3` with top-right mute/unmute SVG toggle and soft Web Audio SFX on envelope open/reveal/close.
- When `tet-song.mp3` is not yet present, do NOT block the user with a mandatory intro modal—let them see the 3D Apricot Tree immediately and start ambient spring SFX/melody gracefully on first interaction or speaker toggle.

## 5. Backend Anti-Cheat & CI/CD (Preserve & Tighten)
- Preserve `FirebaseTreeRepository` (pure REST `fetch`, `{ '.sv': 'timestamp' }` for both `createdAt` and `openedAt`, isolated `/lunarApricot` namespace, atomic write-once claims, Strict Shared Mode, completion banner when all envelopes are opened).
- Update `firebase/database.rules.json` max envelope cap to `20` (matching the 1–20 spec) or keep `<= 30` compatible.
- Maintain Node.js 24 GitHub Actions CI/CD (`.github/workflows/ci-deploy.yml`) and regenerate a truly gorgeous 1200×630 `public/og-preview.png` from the rebuilt 3D tree.
