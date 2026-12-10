import { test, expect } from '@playwright/test';
import { progress, standNear, startNewGame, waitState } from './helpers';
import { completeFacility } from './facility-helpers';

test('Servis Kanadı zinciri baştan sona çözülür ve Yönetici Çipi elde edilir', async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startNewGame(page, 'escape');
  await completeFacility(page, { shots: true });
  const pr = await progress(page);
  expect(pr.items).toContain('item_admin_chip');
  // kullanılan parçalar envanterde kalmaz, ödüller iki kez verilmez
  expect(pr.items.filter((i: string) => i === 'item_admin_chip')).toHaveLength(1);
  for (const used of ['item_drawer_key', 'item_chip_a', 'item_chip_b', 'item_battery', 'item_uv_body']) expect(pr.items).not.toContain(used);
  // yeni oyunda açılmış dolap ve çekmeceler kapalı başlar
  await page.evaluate(() => (window as any).__SL.game.startGame('escape', 'all'));
  await page.keyboard.press('Escape');
  await waitState(page, 'playing');
  await page.evaluate(() => {
    const sl = (window as any).__SL;
    sl.progress.openDoor('door_physics');
    sl.game.world.refresh();
  });
  await standNear(page, 'drawer_physics');
  expect(await page.evaluate(() => (window as any).__SL.game.world.interact.get('drawer_physics').prompt())).toBe('E — Aç');
  expect(errors).toEqual([]);
});
