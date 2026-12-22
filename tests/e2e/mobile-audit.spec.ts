import { expect, test, type Page } from '@playwright/test';

const treeId = 'abcdefghijklmnop';
type Rect = { tag: string; label: string; left: number; top: number; right: number; bottom: number; height: number };
type Claim = { openedAt: number; claimedByDevice: string };

function fixture(claimed: boolean): { meta: Record<string, unknown>; envelopes: Record<string, unknown>; claims: Record<string, Claim> } {
  const claims: Record<string, Claim> = claimed
    ? { env_0: { openedAt: 1700000000100, claimedByDevice: 'abcdefghijklmnopqrstuvwx' } }
    : {};
  return {
    meta: {
      title: 'Mừng xuân',
      senderName: 'Luan',
      ownerDeviceId: 'abcdefghijklmnopqrstuvwx',
      createdAt: 1700000000000,
      envelopeCount: 2,
      totalAmount: 30000,
      hideAmountsBeforeOpen: false,
    },
    envelopes: {
      env_0: { id: 'env_0', label: 'Bao đỏ', amount: 10000, wish: 'Bình an', order: 0 },
      env_1: { id: 'env_1', label: 'Bao vàng', amount: 20000, wish: 'May mắn', order: 1 },
    },
    claims,
  };
}

async function mock(page: Page, claimed: boolean): Promise<void> {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
  const state = fixture(claimed);
  await page.route('**/lunarApricot/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (/\/trees\/[^/]+\.json$/.test(path) && method === 'PUT') return route.fulfill({ json: { ok: true } });
    if (/\/trees\/[^/]+\.json$/.test(path) && method === 'GET') return route.fulfill({ json: state });
    if (/\/claims\/env_\d+\.json$/.test(path) && method === 'PUT') {
      const envId = path.match(/claims\/(env_\d+)/)?.[1] ?? '';
      state.claims[envId] = { openedAt: 1700000000123, claimedByDevice: 'abcdefghijklmnopqrstuvwx' };
      return route.fulfill({ json: state.claims[envId] });
    }
    if (/\/devices\/[^/]+\/trees(?:\/[^/]+)?\.json$/.test(path)) {
      return route.fulfill({ json: method === 'GET' ? {} : { ok: true } });
    }
    return route.fulfill({ json: null });
  });
}

async function enter(page: Page): Promise<void> {
  const start = page.getByRole('button', { name: 'Khai Xuân' });
  const shown = await start.waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false);
  if (shown) await start.click();
}

async function rects(page: Page, selector: string): Promise<Rect[]> {
  return page.$$eval(selector, nodes =>
    nodes.flatMap(node => {
      const el = node as HTMLElement;
      const style = window.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      if (style.display === 'none' || style.visibility === 'hidden' || box.width === 0 || box.height === 0) return [];
      const label = (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
      return [{ tag: el.tagName.toLowerCase(), label, left: box.left, top: box.top, right: box.right, bottom: box.bottom, height: box.height }];
    }),
  );
}

function overlap(a: Rect, b: Rect): boolean {
  return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
}

async function assertFits(page: Page, selector: string, step: string, checkBottom: boolean): Promise<Rect[]> {
  const viewport = page.viewportSize();
  const vw = viewport?.width ?? 0;
  const vh = viewport?.height ?? 0;
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect.soft(scrollWidth, `${step}: horizontal overflow`).toBeLessThanOrEqual(vw);
  const items = await rects(page, selector);
  expect(items.length, `${step}: visible items for ${selector}`).toBeGreaterThan(0);
  for (const item of items) {
    expect.soft(item.left, `${step}: ${item.label} left edge`).toBeGreaterThanOrEqual(-0.5);
    expect.soft(item.right, `${step}: ${item.label} right edge`).toBeLessThanOrEqual(vw + 0.5);
    if (checkBottom) expect.soft(item.bottom, `${step}: ${item.label} bottom edge`).toBeLessThanOrEqual(vh + 0.5);
  }
  return items;
}

function assertTapTargets(items: Rect[], step: string): void {
  for (const item of items.filter(i => i.tag === 'button')) {
    expect.soft(item.height, `${step}: ${item.label} tap height`).toBeGreaterThanOrEqual(38);
  }
}

async function assertNoCollision(page: Page, step: string): Promise<void> {
  const brand = (await rects(page, '.brand'))[0];
  const actions = (await rects(page, '.actions'))[0];
  const caption = (await rects(page, '.scene-caption'))[0];
  const message = (await rects(page, '.message'))[0];
  const chips = await rects(page, '.envelope-chip');
  if (brand && actions) expect.soft(overlap(brand, actions), `${step}: brand overlaps actions`).toBe(false);
  if (caption && message) expect.soft(overlap(caption, message), `${step}: caption overlaps message`).toBe(false);
  for (const chip of chips) {
    if (caption) expect.soft(overlap(chip, caption), `${step}: chip ${chip.label} overlaps caption`).toBe(false);
    if (message) expect.soft(overlap(chip, message), `${step}: chip ${chip.label} overlaps message`).toBe(false);
  }
}

const drawerLeft = (page: Page): Promise<number> =>
  page.evaluate(() => Math.round(document.querySelector('.creator-drawer')?.getBoundingClientRect().left ?? -999));

for (const [name, viewport] of [
  ['390x844', { width: 390, height: 844 }],
  ['360x800', { width: 360, height: 800 }],
] as const) {
  test.describe(`mobile ${name}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

    test('creator hero, drawer and share modal fit the viewport', async ({ page }) => {
      test.setTimeout(60000);
      await mock(page, false);
      await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
      await enter(page);
      await expect(page.getByRole('button', { name: 'Thiết lập' })).toBeVisible();
      await expect(page.locator('canvas')).toBeVisible();
      assertTapTargets(await assertFits(page, '.topbar, .topbar button, .topbar a', 'hero topbar', true), 'hero topbar');
      await assertNoCollision(page, 'hero');

      await page.getByRole('button', { name: 'Thiết lập' }).click();
      await expect(page.locator('.creator-drawer.is-open')).toBeVisible();
      await expect.poll(() => drawerLeft(page)).toBe(0);
      for (let i = 0; i < 5; i++) await page.getByRole('button', { name: /Thêm bao lì xì/ }).click();
      await expect(page.locator('.envelope-count')).toContainText('6');
      assertTapTargets(await assertFits(page, '.creator-drawer.is-open, .creator-drawer.is-open button, .creator-drawer.is-open input', 'drawer', false), 'drawer');
      await expect(page.getByRole('tab', { name: 'Link đã tạo' })).toBeInViewport();
      const publish = page.getByRole('button', { name: 'Tạo đường dẫn quà tặng' });
      await expect(publish).toBeInViewport();

      await publish.click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog).toBeVisible({ timeout: 15000 });
      assertTapTargets(await assertFits(page, 'dialog[open], dialog[open] button, dialog[open] input, dialog[open] img', 'share modal', true), 'share modal');
      for (const label of ['Sao chép đường dẫn', 'Gửi ngay', 'Tải mã QR', 'Đóng']) {
        await expect(dialog.getByRole('button', { name: label, exact: true })).toBeInViewport({ timeout: 15000 });
      }
    });

    test('shared mode envelope modal fits and chips clear the caption', async ({ page }) => {
      await mock(page, false);
      await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
      await enter(page);
      await expect(page.getByRole('button', { name: 'Bao đỏ', exact: true })).toBeVisible();
      assertTapTargets(await assertFits(page, '.topbar, .topbar button, .topbar a', 'shared topbar', true), 'shared topbar');
      await assertNoCollision(page, 'shared');

      await page.getByRole('button', { name: 'Bao đỏ', exact: true }).click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog).toBeVisible();
      assertTapTargets(await assertFits(page, 'dialog[open], dialog[open] button, dialog[open] h2', 'envelope modal', true), 'envelope modal');
      await page.getByRole('button', { name: 'Gấp bao lì xì' }).click({ force: true });
      await expect(page.getByRole('button', { name: 'Bao vàng', exact: true })).toBeEnabled({ timeout: 8000 });
    });

    test('completion banner fits the viewport', async ({ page }) => {
      await mock(page, true);
      await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
      await enter(page);
      await page.getByRole('button', { name: 'Bao vàng', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Bao vàng' })).toBeVisible({ timeout: 10000 });
      await page.getByRole('button', { name: 'Gấp bao lì xì' }).click({ force: true });
      await expect(page.locator('.completion-banner')).toBeVisible({ timeout: 10000 });
      assertTapTargets(await assertFits(page, '.completion-banner, .completion-banner button', 'completion', true), 'completion');
    });
  });
}
