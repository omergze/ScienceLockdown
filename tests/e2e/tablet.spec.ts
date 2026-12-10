import { test, expect, type Page } from '@playwright/test';
import { SOLVERS, openGame, progress, standNear, waitState } from './helpers';

/** CDP üzerinden gerçek dokunma olayları (pointer olaylarına dönüşür). */
async function touchDrag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, holdMs = 700): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps, id: 1 }] });
    await page.waitForTimeout(holdMs / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test.describe('Tablet (iPad boyutu, dokunmatik)', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } });

  test('dokunmatik kontroller: joystick, bakış, EYLEM düğmesi ve bulmaca arayüzü', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openGame(page);
    await page.waitForTimeout(1000); // menü açılış geçişi
    await page.screenshot({ path: 'docs/screenshots/10-menu-tablet.png' });
    await page.getByTestId('menu-learning').tap();
    await page.getByTestId('learn-all').tap();
    await expect(page.getByTestId('intro')).toBeVisible();
    await page.getByTestId('intro').tap();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    await expect(page.getByTestId('touch-controls')).toBeVisible();
    await expect(page.getByTestId('touch-joystick')).toBeVisible();
    await expect(page.getByTestId('touch-interact')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/11-hub-tablet.png' });

    // joystick yukarı → ileri yürü
    const j = await page.getByTestId('touch-joystick').boundingBox();
    const c = { x: j!.x + j!.width / 2, y: j!.y + j!.height / 2 };
    const p0 = await page.evaluate(() => (window as any).__SL.pos());
    await touchDrag(page, c, { x: c.x, y: c.y - 55 }, 900);
    const p1 = await page.evaluate(() => (window as any).__SL.pos());
    expect(Math.hypot(p1.x - p0.x, p1.z - p0.z)).toBeGreaterThan(0.8);

    // sağ tarafı sürükle → yaw değişir
    const yaw0 = (await page.evaluate(() => (window as any).__SL.pos())).yaw;
    await touchDrag(page, { x: 800, y: 380 }, { x: 640, y: 380 }, 400);
    const yaw1 = (await page.evaluate(() => (window as any).__SL.pos())).yaw;
    expect(Math.abs(yaw1 - yaw0)).toBeGreaterThan(0.05);

    // EYLEM düğmesi ile kapı açma
    await standNear(page, 'door_math');
    await page.getByTestId('touch-interact').dispatchEvent('pointerdown');
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');

    // bulmaca: EYLEM ile istasyon, dokunmatik dostu arayüz
    await page.evaluate(() => (window as any).__SL.spawn('math'));
    await standNear(page, 'station_m1');
    await page.getByTestId('touch-interact').dispatchEvent('pointerdown');
    await expect(page.getByTestId('puzzle-modal')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/14-puzzle-tablet.png' });
    for (const ch of '654') await page.getByTestId(`kp-${ch}`).tap();
    await page.getByTestId('kp-ok').tap();
    await expect(page.getByTestId('pz-done')).toBeVisible();
    await page.getByTestId('pz-continue').tap();
    await waitState(page, 'playing');
    // üst bar ve düğmeler ekran dışına taşmıyor
    const hud = await page.getByTestId('hud').boundingBox();
    expect(hud!.width).toBeLessThanOrEqual(1024);
    expect(errors).toEqual([]);
  });

  test('Servis Kanadı tablette: çömelme düğmesi, dokunarak etkileşim, envanter ve gizlilik arayüzü', async ({ page }) => {
    await openGame(page);
    await page.getByTestId('menu-new').tap();
    await page.getByTestId('start-escape').tap();
    await expect(page.getByTestId('intro')).toBeVisible();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    await page.evaluate(() => {
      const sl = (window as any).__SL;
      sl.progress.openDoor('door_service');
      sl.game.world.refresh();
      sl.spawn('maintenance');
      sl.setGrace(1e9);
    });
    await page.waitForTimeout(800);
    await page.getByTestId('touch-crouch').dispatchEvent('pointerdown');
    await expect(page.getByTestId('stance')).toContainText('ÇÖMELMİŞ');
    await page.getByTestId('touch-crouch').dispatchEvent('pointerdown');
    await expect(page.getByTestId('stance')).toBeHidden();
    await page.evaluate(() => (window as any).__SL.setGrace(1e9));
    await standNear(page, 'power_panel');
    await page.screenshot({ path: 'docs/screenshots/v11/tablet-maintenance.png' });
    // nesnenin üzerine doğrudan dokun
    const at = await page.evaluate(() => (window as any).__SL.screenPos('power_panel'));
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator('.toast', { hasText: 'sigortasının yuvası boş' })).toBeVisible();
    await page.evaluate(() => {
      const sl = (window as any).__SL;
      sl.progress.addItem('item_uv_body');
      sl.progress.addItem('item_battery');
    });
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('inventory')).toBeVisible();
    await page.getByTestId('combine-item_uv_body').tap();
    await page.getByTestId('combine-item_battery').tap();
    await expect(page.getByTestId('inv-item_uv_lamp')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/v11/tablet-inventory.png' });
  });

  test('bulmaca penceresi tablette taşmaz (tüm bulmaca türleri için yerleşim denetimi)', async ({ page }) => {
    await openGame(page);
    await page.getByTestId('menu-learning').tap();
    await page.getByTestId('learn-math').tap();
    await page.getByTestId('intro').tap();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    const ids = ['m1', 'm3', 'p1', 'p4', 'b4', 'b5', 'c3', 'c4'];
    for (const id of ids) {
      await page.evaluate((i) => (window as any).__SL.game.openPuzzle((window as any).__SL.puzzle(i), true), id);
      await expect(page.getByTestId('puzzle-modal')).toBeVisible();
      const card = await page.locator('.pz-card').boundingBox();
      expect(card!.width, `${id} genişlik`).toBeLessThanOrEqual(1024);
      const overflowX = await page.locator('.pz-card').evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflowX, `${id} yatay taşma`).toBeLessThanOrEqual(2);
      await page.keyboard.press('Escape');
      await waitState(page, 'playing');
    }
    void SOLVERS;
  });
});
