import { test, expect } from '@playwright/test';
import { beginGame, openGame, progress, waitState } from './helpers';

const shot = (name: string) => `docs/screenshots/v11/${name}.png`;

test('grafik ayarları motora gerçekten uygulanır, kalıcıdır; performans göstergesi ve FPS sınırı çalışır', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openGame(page, 'test=1');
  await page.getByTestId('menu-settings').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot('settings-control') });
  await page.getByTestId('tab-graphics').click();
  const gfx = () =>
    page.evaluate(() => {
      const g = (window as any).__SL.game.gfx;
      return { shadows: g.renderer.shadowMap.enabled, exposure: g.renderer.toneMappingExposure, width: g.renderer.domElement.width, normals: (() => {
        let n = 0;
        g.scene.traverse((o: any) => o.material?.normalMap && n++);
        return n;
      })() };
    });
  const before = await gfx();
  await page.getByTestId('set-shadows').selectOption('off');
  await page.getByTestId('set-textures').selectOption('low');
  await page.getByTestId('set-brightness').fill('1.3');
  await page.getByTestId('set-scale').fill('0.5');
  await page.getByTestId('set-fps').selectOption('30');
  await page.getByTestId('set-perf').check();
  const after = await gfx();
  expect(after.shadows).toBe(false);
  expect(after.exposure).toBeGreaterThan(before.exposure);
  expect(after.width).toBeLessThan(before.width);
  expect(before.normals).toBeGreaterThan(0);
  expect(after.normals).toBe(0);
  await page.screenshot({ path: shot('settings-graphics') });

  await openGame(page, 'test=1');
  expect(await page.evaluate(() => (window as any).__SL.game.settings)).toMatchObject({ shadows: 'off', textures: 'low', fpsLimit: 30, perfOverlay: true, renderScale: 0.5 });
  await beginGame(page, 'learning');
  await expect(page.getByTestId('perf-overlay')).toBeVisible();
  await expect(page.getByTestId('perf-overlay')).toContainText('sınır 30');
  await expect(page.getByTestId('perf-overlay')).toContainText('Çizim');
  await page.waitForTimeout(2000);
  const fps = await page.evaluate(() => (window as any).__SL.fps);
  expect(fps).toBeGreaterThan(20);
  expect(fps).toBeLessThan(34);
  await page.screenshot({ path: shot('perf-overlay') });
  expect(errors).toEqual([]);
});

test('v1.0 kaydı gerçek uygulamada açılır: ilerleme, eşyalar ve kapılar korunur', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'sciencelockdown.save.v1',
      JSON.stringify({ version: 1, mode: 'escape', scope: 'all', elapsed: 600, stats: { m1: { wrong: 0, correct: 1, hints: 0, done: true } }, items: ['item_coord_chip'], used: [], notes: [], hintLevels: {}, hintsSpent: 1, unlocked: [], doors: ['door_math'], cardsInserted: [], finalOpen: false, escaped: false, escapedAt: 0, checkpoint: { room: 'math', x: -20, z: 0, yaw: 1.57 }, introSeen: true, savedAt: 1 }),
    );
  });
  await openGame(page);
  await page.getByTestId('menu-continue').click();
  await waitState(page, 'playing');
  const pr = await progress(page);
  expect(pr.items).toContain('item_coord_chip');
  expect(pr.doors).toContain('door_math');
  expect(pr.stats.m1.done).toBe(true);
  expect(await page.evaluate(() => (window as any).__SL.room)).toBe('math');
  await expect(page.getByTestId('hud-timer')).toContainText('49:');
});
