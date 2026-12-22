import './styles/components.css';
import { TreeScene } from './scene/TreeScene';
import { getDeviceId } from './state/deviceIdentity';
import { draftStore } from './state/draftStore';
import { AppStore } from './state/AppStore';
import { createDraft } from './state/draftFactory';
import { randomBase64Url } from './state/ids';
import { FirebaseTreeRepository, type DeviceTreeIndex } from './services/treeRepository';
import { AudioManager } from './audio/AudioManager';
import { ConfigDrawer } from './ui/ConfigDrawer';
import { showShareModal } from './ui/ShareModal';
import { showEnvelopeModal } from './ui/EnvelopeModal';
import { buildCompletionBanner, showReceiptHistory, type ReceiptLine } from './ui/ReceiptPanel';
import type { TreeProgress } from './ui/treeProgress';
import { button } from './ui/dom';
import { icon, type IconName } from './ui/icons';
import { formatVnd, isTreeId, receiptCode, sanitizeText, validateDraft } from './state/validators';
import type { Draft, Envelope, TreePayload } from './types/tree';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('App container is missing');
const params = new URLSearchParams(location.search);
const rawTreeId = params.get('t');
const shared = rawTreeId !== null;
const repository = new FirebaseTreeRepository();
const audio = new AudioManager();
const store = new AppStore(draftStore.load() ?? createDraft());
const modeActions = shared
  ? '<button id="receipt" class="text-action" type="button">Lịch sử hái lộc</button><button id="own" class="text-action" type="button">Tạo cây của bạn</button>'
  : '<button id="setup" class="text-action" type="button"><span data-icon="Settings2"></span>Thiết lập</button>';
app.innerHTML = `<a class="skip-link" href="#main">Bỏ qua điều hướng</a><main id="main" class="scene-shell"><div class="ambient-glow" aria-hidden="true"></div><div class="canvas-wrap" aria-label="Cây mai vàng bonsai"></div><div class="accessible-envelopes envelope-dock" aria-label="Bao lì xì"></div><header class="topbar"><a class="brand" href="/lunar-apricot-3d/" aria-label="Mai Vàng, về trang chủ"><span class="brand-mark" data-icon="Sprout"></span><span>Mai Vàng <i>·</i> Lộc Xuân</span></a><nav class="actions" aria-label="Điều khiển">${modeActions}<button id="audio" class="icon-button" type="button" aria-label="Bật âm thanh" title="Bật âm thanh"></button><button id="cinema" class="icon-button" type="button" aria-label="Vào toàn màn hình" title="Toàn màn hình"></button></nav></header><div class="scene-caption"><span class="caption-line"></span><span id="scene-caption">Tổng lộc xuân · 50.000 đ</span><span class="caption-line"></span></div><p class="message" id="message" role="status" aria-live="polite">Một cành mai, một lời chúc lành</p><div id="drawer-scrim" class="drawer-scrim"></div></main>`;

const main = app.querySelector<HTMLElement>('#main');
const canvasHost = app.querySelector<HTMLElement>('.canvas-wrap');
const envelopeDock = app.querySelector<HTMLElement>('.envelope-dock');
const message = app.querySelector<HTMLElement>('#message');
const caption = app.querySelector<HTMLElement>('#scene-caption');
const audioButton = app.querySelector<HTMLButtonElement>('#audio');
const cinemaButton = app.querySelector<HTMLButtonElement>('#cinema');
const setupButton = app.querySelector<HTMLButtonElement>('#setup');
const receiptButton = app.querySelector<HTMLButtonElement>('#receipt');
const ownButton = app.querySelector<HTMLButtonElement>('#own');
const scrim = app.querySelector<HTMLElement>('#drawer-scrim');

function decorateIcons(root: ParentNode): void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-icon]')) {
    const name = node.dataset.icon;
    if (!name) continue;
    node.replaceChildren(icon(name as IconName));
  }
}
decorateIcons(app);

let currentTree: TreePayload | null = null;
let currentDeviceId = '';
let drawer: ConfigDrawer | null = null;
let openingLock = false;
let renderedSceneSignature = '';
let scene: TreeScene | null = null;

function setMessage(value: string): void { if (message) message.textContent = value; }
function linkFor(id: string): string { return new URL(`?t=${id}`, location.origin + import.meta.env.BASE_URL).toString(); }
function claimCount(tree: TreePayload): number { return Object.keys(tree.claims ?? {}).length; }
function receiptLines(tree: TreePayload): ReceiptLine[] {
  return Object.values(tree.envelopes)
    .filter(envelope => tree.claims?.[envelope.id])
    .sort((a, b) => a.order - b.order)
    .map(envelope => ({
      label: envelope.label,
      amount: envelope.amount,
      code: receiptCode(rawTreeId ?? '', envelope.id, tree.claims?.[envelope.id]?.openedAt ?? 0),
    }));
}
function totalReceived(tree: TreePayload): number { return receiptLines(tree).reduce((sum, line) => sum + line.amount, 0); }

function updateCaption(envelopes: Envelope[], tree: TreePayload | null): void {
  if (!caption) return;
  if (shared && tree) {
    const remaining = envelopes
      .filter(envelope => !tree.claims?.[envelope.id])
      .reduce((sum, envelope) => sum + envelope.amount, 0);
    caption.textContent = `Tổng lộc xuân · ${formatVnd(remaining)}`;
    return;
  }
  const total = envelopes.reduce((sum, envelope) => sum + envelope.amount, 0);
  caption.textContent = `Tổng lộc xuân · ${formatVnd(total)}`;
}

function syncScene(envelopes: Envelope[], tree: TreePayload | null, skipClaimedId?: string): void {
  if (!envelopeDock) return;
  envelopeDock.replaceChildren();
  const signature = envelopes.map(envelope => `${envelope.id}:${envelope.order}:${envelope.label}:${envelope.amount}`).join('|');
  if (scene && signature !== renderedSceneSignature) {
    scene.setEnvelopes(
      envelopes.map(envelope => ({
        id: envelope.id,
        order: envelope.order,
        label: envelope.label,
        amountText: formatVnd(envelope.amount),
      })),
    );
    renderedSceneSignature = signature;
  }
  if (shared) {
    for (const envelope of envelopes) {
      const claimed = Boolean(tree?.claims?.[envelope.id]);
      const chip = button(claimed ? `${envelope.label} · Đã mở` : envelope.label, 'envelope-chip');
      chip.disabled = claimed;
      chip.addEventListener('click', () => void openEnvelope(envelope));
      envelopeDock.append(chip);
    }
  }
  for (const id of Object.keys(tree?.claims ?? {})) {
    if (id !== skipClaimedId) scene?.setClaimed(id, true);
  }
  updateCaption(envelopes, tree);
}

function toggleDrawer(open: boolean): void {
  if (!main) return;
  main.classList.toggle('drawer-open', open);
  scrim?.classList.toggle('is-open', open);
  if (open) drawer?.open();
  else drawer?.close();
}

async function fetchLinkProgress(): Promise<TreeProgress[]> {
  const index = await repository.listDeviceTrees(currentDeviceId);
  return Promise.all(index.map(async (item: DeviceTreeIndex) => {
    const tree = await repository.get(item.treeId).catch(() => null);
    return { ...item, opened: tree ? claimCount(tree) : 0 };
  }));
}

async function cloneTree(id: string): Promise<void> {
  const source = await repository.get(id).catch(() => null);
  if (!source) { setMessage('Chưa thể mở lại link lúc này. Hãy kiểm tra kết nối rồi thử lại.'); return; }
  const envelopes = Object.values(source.envelopes).sort((a, b) => a.order - b.order).map((envelope, order) => ({ ...envelope, id: `env_${order}`, order }));
  store.replace({ title: `${source.meta.title} · Bản mới`, senderName: source.meta.senderName, hideAmountsBeforeOpen: true, envelopes });
  toggleDrawer(true);
}

async function loadLinkProgress(): Promise<TreeProgress[]> {
  try { return await fetchLinkProgress(); }
  catch { setMessage('Không thể tải danh sách link lúc này. Bạn có thể thử lại ở tab Link đã tạo.'); return []; }
}

async function previewEnvelope(envelope: Envelope): Promise<void> {
  if (shared || openingLock || scene?.animation.state !== 'idle') return;
  openingLock = true;
  try {
    toggleDrawer(false);
    audio.playOpen();
    await scene?.openEnvelope(envelope.id);
    audio.playReveal();
    showEnvelopeModal(
      envelope.label,
      envelope.wish,
      formatVnd(envelope.amount),
      () => {
        audio.playClose();
        void scene?.closeEnvelope(envelope.id).finally(() => {
          openingLock = false;
        });
      },
    );
  } catch {
    openingLock = false;
  }
}

async function openEnvelope(envelope: Envelope): Promise<void> {
  if (!shared || !currentTree || !rawTreeId || openingLock || scene?.animation.state !== 'idle' || currentTree.claims?.[envelope.id]) return;
  openingLock = true;
  try {
    const claim = await repository.claim(rawTreeId, envelope.id, currentDeviceId);
    if (claim.kind === 'conflict') {
      const refreshed = await repository.get(rawTreeId);
      if (refreshed) currentTree = refreshed;
      if (currentTree) syncScene(Object.values(currentTree.envelopes).sort((a, b) => a.order - b.order), currentTree);
      setMessage('Bao lì xì này vừa được mở ở nơi khác.');
      openingLock = false;
      return;
    }
    currentTree.claims = { ...currentTree.claims, [envelope.id]: { openedAt: claim.openedAt, claimedByDevice: currentDeviceId } };
    audio.playOpen();
    await scene?.openEnvelope(envelope.id);
    audio.playReveal();
    syncScene(Object.values(currentTree.envelopes).sort((a, b) => a.order - b.order), currentTree, envelope.id);
    showEnvelopeModal(
      envelope.label,
      envelope.wish,
      formatVnd(envelope.amount),
      () => {
        audio.playClose();
        void scene?.closeEnvelope(envelope.id).finally(() => {
          scene?.setClaimed(envelope.id, true);
          openingLock = false;
        });
        if (currentTree && claimCount(currentTree) >= currentTree.meta.envelopeCount) {
          const banner = buildCompletionBanner(currentTree.meta.title, totalReceived(currentTree), receiptLines(currentTree));
          banner.classList.add('completion-banner', 'completion-overlay');
          const cta = button('Tạo cây mai lì xì của riêng bạn', 'primary');
          cta.addEventListener('click', () => { location.href = import.meta.env.BASE_URL; });
          banner.append(cta);
          main?.append(banner);
          setMessage('Tất cả bao lì xì trên đường dẫn này đã được mở.');
        }
      },
    );
  } catch {
    setMessage('Chưa thể mở bao lì xì. Hãy thử lại khi kết nối ổn định.');
    openingLock = false;
  }
}

if (canvasHost) {
  scene = new TreeScene(canvasHost);
  canvasHost.addEventListener('envelope-select', event => {
    const id = (event as CustomEvent<{ id: string }>).detail.id;
    if (shared) {
      const envelope = currentTree?.envelopes[id];
      if (envelope) void openEnvelope(envelope);
    } else {
      const envelope = store.snapshot.envelopes.find(item => item.id === id);
      if (envelope) void previewEnvelope(envelope);
    }
  });
}

function renderAudioIcon(): void {
  if (!audioButton) return;
  const label = audio.isMuted ? 'Bật âm thanh' : 'Tắt âm thanh';
  audioButton.replaceChildren(icon(audio.isMuted ? 'VolumeX' : 'Volume2', label));
  audioButton.setAttribute('aria-label', label);
  audioButton.title = label;
}
renderAudioIcon();
void audio.startMusic().then(status => {
  if (status === 'blocked') {
    const resumeOnGesture = (): void => {
      if (!audio.isMuted) void audio.unlock();
    };
    document.addEventListener('pointerdown', resumeOnGesture, { once: true });
  }
});
audioButton?.addEventListener('click', () => {
  const wasMuted = audio.isMuted;
  audio.toggle();
  if (wasMuted) void audio.unlock();
  renderAudioIcon();
});

function syncFullscreenState(): void {
  const fullscreen = document.fullscreenElement === main;
  app?.classList.toggle('is-fullscreen', fullscreen);
  if (!cinemaButton) return;
  const label = fullscreen ? 'Thoát toàn màn hình' : 'Vào toàn màn hình';
  cinemaButton.replaceChildren(icon(fullscreen ? 'Minimize2' : 'Maximize2', label));
  cinemaButton.setAttribute('aria-label', label);
  cinemaButton.title = label;
  scene?.setCinema(fullscreen);
}
document.addEventListener('fullscreenchange', syncFullscreenState);
cinemaButton?.append(icon('Maximize2', 'Vào toàn màn hình'));
cinemaButton?.addEventListener('click', () => {
  if (document.fullscreenElement === main) void document.exitFullscreen();
  else void main?.requestFullscreen?.().catch(() => undefined);
});
receiptButton?.addEventListener('click', () => {
  if (currentTree) showReceiptHistory(currentTree.meta.title, totalReceived(currentTree), receiptLines(currentTree));
});
ownButton?.addEventListener('click', () => { location.href = import.meta.env.BASE_URL; });
scrim?.addEventListener('click', () => toggleDrawer(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape') toggleDrawer(false); });

if (shared) {
  if (!rawTreeId || !isTreeId(rawTreeId)) setMessage('Đường dẫn lì xì này chưa hợp lệ.');
  else {
    void (async () => {
      try {
        currentDeviceId = await getDeviceId();
        currentTree = await repository.get(rawTreeId);
        if (!currentTree) throw new Error('missing');
        const envelopes = Object.values(currentTree.envelopes).sort((a, b) => a.order - b.order);
        syncScene(envelopes, currentTree);
        setMessage(claimCount(currentTree) >= currentTree.meta.envelopeCount ? 'Cây mai đã nở trọn mùa xuân.' : `${currentTree.meta.title} · ${envelopes.length - claimCount(currentTree)} bao lì xì còn chờ bạn`);
      } catch { setMessage('Món quà chưa mở được. Hãy kiểm tra kết nối rồi thử lại.'); }
    })();
  }
} else {
  void (async () => {
    currentDeviceId = await getDeviceId();
    drawer = new ConfigDrawer(store.snapshot, {
      commit: next => store.replace(next),
      publish: next => void publish(next),
      shuffle: () => store.shuffle(),
      randomize: () => store.randomize(),
      add: () => { store.addEnvelope(); },
      remove: index => { store.removeEnvelope(index); },
      loadLinks: loadLinkProgress,
      copyLink: id => { void navigator.clipboard.writeText(linkFor(id)); },
      clone: id => { void cloneTree(id); },
    });
    drawer.root.addEventListener('drawer-close', () => toggleDrawer(false));
    app.append(drawer.root);
    store.subscribe(next => {
      syncScene(next.envelopes, null);
      drawer?.update(next);
      setMessage('Bản nháp đã được lưu.');
    });
    setupButton?.addEventListener('click', () => toggleDrawer(!drawer?.root.classList.contains('is-open')));
    syncScene(store.snapshot.envelopes, null);
  })();
}

async function publish(next: Draft): Promise<void> {
  const normalizedEnvelopes = next.envelopes.map((envelope, index) => ({
    id: `env_${index}`,
    label: sanitizeText(envelope.label, 50) || `Bao lì xì ${index + 1}`,
    amount: Math.max(0, Math.min(100_000_000, Math.round(envelope.amount))),
    wish: sanitizeText(envelope.wish, 140),
    order: index,
  }));
  const clean: Draft = {
    title: sanitizeText(next.title, 80) || 'Xuân an lành',
    senderName: sanitizeText(next.senderName, 60),
    hideAmountsBeforeOpen: true,
    envelopes: normalizedEnvelopes,
  };
  if (validateDraft(clean).length) {
    setMessage('Vui lòng kiểm tra tên cây, lời chúc và số tiền trước khi tạo link.');
    return;
  }
  const id = randomBase64Url(16).slice(0, 22);
  const payload: TreePayload = {
    meta: {
      title: clean.title,
      senderName: clean.senderName,
      ownerDeviceId: currentDeviceId,
      createdAt: Date.now(),
      envelopeCount: clean.envelopes.length,
      totalAmount: clean.envelopes.reduce((sum, envelope) => sum + envelope.amount, 0),
      hideAmountsBeforeOpen: true,
    },
    envelopes: Object.fromEntries(clean.envelopes.map(envelope => [envelope.id, envelope])),
  };
  try {
    await repository.publish(id, payload, currentDeviceId);
    store.replace(clean);
    setMessage('Đường dẫn quà tặng đã sẵn sàng.');
    await showShareModal(linkFor(id));
  } catch (error) {
    if (error instanceof Error && error.message === 'PERMISSION_DENIED') {
      setMessage('Firebase chưa mở quyền ghi cho nhánh /lunarApricot — hãy cập nhật Rules trong Firebase Console.');
    } else {
      setMessage('Chưa thể tạo link lúc này. Vui lòng thử lại khi kết nối ổn định.');
    }
  }
}
