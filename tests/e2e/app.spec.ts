import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const treeId = 'abcdefghijklmnop';

type FixtureTree = {
  meta: {
    title: string;
    senderName: string;
    ownerDeviceId: string;
    createdAt: number;
    envelopeCount: number;
    totalAmount: number;
    hideAmountsBeforeOpen: boolean;
  };
  envelopes: Record<string, { id: string; label: string; amount: number; wish: string; order: number }>;
  claims: Record<string, { openedAt: number; claimedByDevice: string }>;
};

function fixture(): FixtureTree {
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
    claims: {},
  };
}

async function blockExternalFonts(page: Page): Promise<void> {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
}

async function mockFirebase(page: Page): Promise<string[]> {
  await blockExternalFonts(page);
  const state = fixture();
  const writes: string[] = [];
  await page.route('**/lunarApricot/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();
    const headers = { 'cache-control': 'no-store' };
    if (/\/trees\/[^/]+\.json$/.test(path) && method === 'PUT') {
      const body = JSON.parse(route.request().postData() ?? '{}') as Partial<FixtureTree>;
      if (body.meta) state.meta = body.meta;
      writes.push(path);
      return route.fulfill({ headers, json: { ok: true } });
    }
    if (/\/trees\/[^/]+\.json$/.test(path) && method === 'GET') {
      return route.fulfill({ headers, json: state });
    }
    if (/\/claims\/env_\d+\.json$/.test(path) && method === 'PUT') {
      writes.push(path);
      const envId = path.match(/claims\/(env_\d+)/)?.[1] ?? '';
      if (state.claims[envId]) return route.fulfill({ status: 401, body: 'Permission denied' });
      state.claims[envId] = { openedAt: 1700000000123 + Object.keys(state.claims).length, claimedByDevice: 'abcdefghijklmnopqrstuvwx' };
      return route.fulfill({ headers, json: state.claims[envId] });
    }
    if (/\/devices\/[^/]+\/trees(?:\/[^/]+)?\.json$/.test(path)) {
      if (method === 'PUT') writes.push(path);
      return route.fulfill({
        headers,
        json:
          method === 'GET'
            ? { [treeId]: { treeId, title: 'Mừng xuân', envelopeCount: 2, totalAmount: 30000, createdAt: 1700000000000 } }
            : { ok: true },
      });
    }
    return route.fulfill({ headers, json: null });
  });
  return writes;
}

test('WebGL canvas has no console/page errors on desktop and mobile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await mockFirebase(page);
  await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thiết lập' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('canvas selection ignores empty clicks and orbit drags', async ({ page }) => {
  test.setTimeout(60000);
  await mockFirebase(page);
  await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  await page.evaluate(() => {
    (window as unknown as { envelopeSelections: number }).envelopeSelections = 0;
    document.querySelector('.canvas-wrap')?.addEventListener('envelope-select', () => {
      (window as unknown as { envelopeSelections: number }).envelopeSelections += 1;
    });
  });
  if (!box) return;

  await page.evaluate(({ left, top, width, height }) => {
    const canvas = document.querySelector('canvas');
    if (!canvas) throw new Error('Canvas is missing');
    const emit = (type: string, clientX: number, clientY: number): void => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        button: 0,
        clientX,
        clientY,
        isPrimary: true,
        pointerId: 1,
        pointerType: 'mouse',
      }));
    };
    emit('pointerdown', left + 6, top + 6);
    emit('pointerup', left + 6, top + 6);
    emit('pointerdown', left + width * 0.5, top + height * 0.52);
    emit('pointermove', left + width * 0.72, top + height * 0.66);
    emit('pointerup', left + width * 0.72, top + height * 0.66);
  }, { left: box.x, top: box.y, width: box.width, height: box.height });

  expect(await page.evaluate(() => (window as unknown as { envelopeSelections: number }).envelopeSelections)).toBe(0);
  await page.getByRole('button', { name: 'Bao đỏ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bao đỏ' })).toBeVisible({ timeout: 10000 });
});

test('creator saves only committed changes, publishes, and shares QR', async ({ page }) => {
  test.setTimeout(60000);
  const writes = await mockFirebase(page);
  await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Thiết lập' }).click();
  const title = page.getByLabel('Tên cây');
  await title.fill('Lộc đầu năm');
  expect(await localStorageValue(page, 'la3d-draft')).toBeNull();
  await title.dispatchEvent('change');
  await expect.poll(() => localStorageValue(page, 'la3d-draft')).not.toBeNull();
  const before = writes.length;
  await page.getByRole('button', { name: 'Tạo đường dẫn quà tặng' }).click();
  await expect(page.getByRole('heading', { name: 'Đường dẫn cây mai của bạn' })).toBeVisible({ timeout: 20000 });
  await expect(page.getByAltText('Mã QR cây mai')).toBeVisible({ timeout: 20000 });
  expect(writes.length - before).toBe(2);
});

test('shared mode claims once, persists lock across reload, completes and offers creator CTA', async ({ page }) => {
  test.setTimeout(60000);
  await mockFirebase(page);
  await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#setup')).toHaveCount(0);
  await expect(page.locator('.creator-drawer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bao đỏ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bao đỏ' })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Gấp bao lì xì' }).click();
  await expect(page.getByRole('button', { name: 'Bao đỏ · Đã mở' })).toBeDisabled({ timeout: 5000 });
  await expect(page.getByRole('button', { name: 'Bao vàng', exact: true })).toBeEnabled({ timeout: 5000 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Bao đỏ · Đã mở' })).toBeDisabled({ timeout: 10000 });
  await page.getByRole('button', { name: 'Bao vàng', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bao vàng' })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Gấp bao lì xì' }).click();
  await expect(page.getByText('Tất cả bao lì xì trên đường dẫn này đã được mở.', { exact: true })).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.completion-banner').getByRole('button', { name: 'Tạo cây mai lì xì của riêng bạn' })).toBeVisible();
});

test('created links tab lists opened progress and clones into a fresh draft', async ({ page }) => {
  test.setTimeout(60000);
  await mockFirebase(page);
  await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Thiết lập' }).click();
  await page.getByRole('tab', { name: 'Link đã tạo' }).click();
  await expect(page.getByText(/\d+ \/ 2 bao đã mở/)).toBeVisible();
  await page.getByRole('button', { name: 'Tạo cây mới từ bản này' }).click();
  await expect(page.getByLabel('Tên cây')).toHaveValue(/Bản mới/);
});

test('a concurrent claim conflict re-syncs without crashing', async ({ page }) => {
  await blockExternalFonts(page);
  const state = fixture();
  await page.route('**/lunarApricot/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes('/trees/') && route.request().method() === 'GET') return route.fulfill({ json: state });
    if (path.includes('/claims/')) return route.fulfill({ status: 401, body: 'Permission denied' });
    return route.fulfill({ json: null });
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Bao đỏ', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Bao lì xì này vừa được mở ở nơi khác.');
  expect(errors).toEqual([]);
});

test('mobile layout stays within the viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Mobile layout assertion runs on the mobile project.');
  await mockFirebase(page);
  await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
  await enterScene(page);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thiết lập' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Thiết lập' }).click();
  await expect(page.locator('.creator-drawer.is-open')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo đường dẫn quà tặng' })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('generates the real WebGL Open Graph preview and visual QA snapshots', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  test.skip(testInfo.project.name === 'mobile', 'The desktop project generates the shared preview and QA snapshots.');
  mkdirSync('visual-qa', { recursive: true });
  await mockFirebase(page);

  await page.setViewportSize({ width: 1200, height: 630 });
  await page.goto('/lunar-apricot-3d/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'public/og-preview.png' });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'visual-qa/creator-default.jpg', type: 'jpeg', quality: 82 });

  await page.getByRole('button', { name: 'Thiết lập' }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Thêm bao lì xì' }).click();
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'visual-qa/drawer-six-envelopes.jpg', type: 'jpeg', quality: 82 });

  await page.getByRole('button', { name: 'Đóng phần thiết lập' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Vào toàn màn hình' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'visual-qa/fullscreen-entered.jpg', type: 'jpeg', quality: 82 });

  await page.goto(`/lunar-apricot-3d/?t=${treeId}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Bao đỏ', exact: true })).toBeVisible({ timeout: 10000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'visual-qa/shared-mode.jpg', type: 'jpeg', quality: 82 });
});

async function localStorageValue(page: Page, key: string): Promise<string | null> {
  return page.evaluate(storageKey => localStorage.getItem(storageKey), key);
}

async function enterScene(page: Page): Promise<void> {
  const start = page.getByRole('button', { name: 'Khai Xuân' });
  const shown = await start.waitFor({ state: 'visible', timeout: 4000 }).then(() => true).catch(() => false);
  if (shown) await start.click();
}
