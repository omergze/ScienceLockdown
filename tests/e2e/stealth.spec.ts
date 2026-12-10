import { test, expect, type Page } from '@playwright/test';
import { interact, openGame, progress, startNewGame, waitState } from './helpers';

const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/v11/${name}.png` });
const robots = (page: Page): Promise<{ x: number; z: number; state: string; alert: number; asleep: boolean }[]> => page.evaluate(() => (window as any).__SL.robots());

/** Servis Kanadı'nı açar, güvenli geçide girip kontrol noktasını kaydettirir. */
async function enterWing(page: Page): Promise<void> {
  await page.evaluate(() => {
    const sl = (window as any).__SL;
    sl.progress.openDoor('door_service');
    sl.game.world.refresh();
    sl.spawn('service');
  });
  await page.waitForTimeout(500);
}

/** Oyuncuyu ve robotu yerleştirir; robot oyuncuya bakar. */
async function faceOff(page: Page, player: [number, number], robot: [number, number], crouch = false): Promise<void> {
  await page.evaluate(
    ([p, r, c]) => {
      const sl = (window as any).__SL;
      const yaw = Math.atan2(-(r[0] - p[0]), -(r[1] - p[1]));
      sl.teleport(p[0], p[1], yaw);
      sl.game.player.crouching = c;
      sl.progress.setFlag('wing_entered');
      sl.placeRobot(0, r[0], r[1], Math.atan2(-(p[0] - r[0]), -(p[1] - r[1])));
      sl.setGrace(0);
    },
    [player, robot, crouch] as const,
  );
}

test.describe('Güvenlik robotu', () => {
  test('görür, şüphelenir, kovalar, yakalar; oyuncu eşyaları korunarak kontrol noktasına döner', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await startNewGame(page, 'escape');
    await page.evaluate(() => (window as any).__SL.progress.addItem('item_drawer_key'));
    await enterWing(page);
    expect(await robots(page)).toHaveLength(1);
    await faceOff(page, [-23.5, -16.6], [-18, -16.6]);

    const seen = new Set<string>();
    await expect
      .poll(async () => {
        const s = (await robots(page))[0].state;
        seen.add(s);
        return s;
      }, { intervals: [60], timeout: 10_000 })
      .toBe('chase');
    expect(seen.has('suspicious'), 'kovalamadan önce uyarı aşaması olmalı').toBe(true);
    await expect(page.getByTestId('threat')).toHaveAttribute('data-state', 'chase');
    await shot(page, 'robot-chase');

    // takipteyken panel açıp zamanı durdurmak engellenir
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('inventory')).toHaveCount(0);

    await expect(page.getByTestId('caught')).toBeVisible({ timeout: 10_000 });
    await shot(page, 'robot-caught');
    await waitState(page, 'playing');
    const pos = await page.evaluate(() => (window as any).__SL.pos());
    expect(pos.x).toBeCloseTo(-15, 0);
    expect(pos.z).toBeCloseTo(-8.2, 0);
    const pr = await progress(page);
    expect(pr.items).toContain('item_drawer_key');
    expect(pr.doors).toContain('door_service');
    expect(await page.evaluate(() => (window as any).__SL.progress.data.captures)).toBe(1);
    expect((await robots(page))[0].state).not.toBe('chase');
    await expect(page.getByTestId('caught')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('fark edilme göstergesi görünür ve robot sahnede çizilir', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    // önce sütunun arkasındayken görmediğini, açığa çıkınca gördüğünü doğrula
    await faceOff(page, [-23.5, -15.7], [-18.5, -15.7]);
    await page.waitForTimeout(700);
    expect((await robots(page))[0].alert).toBeLessThan(0.05);
    await faceOff(page, [-24.5, -16.6], [-18.5, -16.6]);
    await expect.poll(async () => (await robots(page))[0].state, { intervals: [50] }).toBe('suspicious');
    await expect(page.getByTestId('threat')).toBeVisible();
    await shot(page, 'robot-suspicious');
  });

  test('duvarın arkasındaki oyuncuyu göremez', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await faceOff(page, [-21.5, -20.6], [-21.5, -16.5]);
    await page.waitForTimeout(1500);
    const r = (await robots(page))[0];
    expect(['idle', 'patrol']).toContain(r.state);
    expect(r.alert).toBeLessThan(0.05);
  });

  test('güvenli bölgedeki oyuncu görülmez', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await faceOff(page, [-33.2, -15.5], [-30, -15.5]);
    await page.waitForTimeout(1500);
    expect((await robots(page))[0].alert).toBeLessThan(0.05);
    await expect(page.getByTestId('zone')).toContainText('GÜVENLİ');
  });

  test('sığınak dolabında saklanan oyuncu bulunmaz; E ile çıkılır', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await page.evaluate(() => (window as any).__SL.setGrace(1e9));
    await interact(page, 'hide_maint_1');
    await expect(page.getByTestId('locker-view')).toBeVisible();
    await page.evaluate(() => {
      const sl = (window as any).__SL;
      sl.placeRobot(0, -16.4, -31.6, -Math.PI / 2);
      sl.setGrace(0);
    });
    await page.waitForTimeout(1800);
    expect((await robots(page))[0].alert).toBeLessThan(0.05);
    await shot(page, 'hiding');
    await page.evaluate(() => (window as any).__SL.setGrace(1e9));
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('locker-view')).toBeHidden();
    const pos = await page.evaluate(() => (window as any).__SL.pos());
    expect(await page.evaluate((p) => !!(window as any).__SL.game.world.collision.overlaps(p.x, p.z, 0.3), pos)).toBe(false);
  });

  test('kovalanırken kanattan çıkan oyuncunun izi kaybedilir', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await faceOff(page, [-23.5, -16.6], [-18, -16.6]);
    await expect.poll(async () => (await robots(page))[0].state, { intervals: [60] }).toBe('chase');
    await page.evaluate(() => (window as any).__SL.spawn('hub'));
    expect((await robots(page))[0].state).not.toBe('chase');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('inventory')).toBeVisible();
  });

  test('devriye duraklatma düğmesi robotu uyutur', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await page.evaluate(() => (window as any).__SL.setGrace(1e9));
    await interact(page, 'btn_override');
    await expect.poll(async () => (await robots(page))[0].asleep).toBe(true);
  });

  test('devriye boyunca robot duvar veya eşyanın içine girmez', async ({ page }) => {
    await startNewGame(page, 'escape');
    await enterWing(page);
    await page.evaluate(() => (window as any).__SL.progress.setFlag('wing_entered'));
    // oyuncu güvenli odada; robot hızlandırılmış zamanda uzun süre devriye gezer
    const result = await page.evaluate(() => {
      const sl = (window as any).__SL;
      sl.teleport(-33.2, -15.5, 0);
      const g = sl.game;
      let bad = 0;
      const cells = new Set<string>();
      for (let i = 0; i < 20 * 150; i++) {
        g.enemies.update(0.05, { x: -33.2, z: -15.5, yaw: 0, crouching: false, hidden: null, noise: 'silent' }, false);
        const r = g.enemies.robots[0];
        if (g.world.collision.overlaps(r.pos.x, r.pos.z, 0.2)) bad++;
        cells.add(`${Math.round(r.pos.x / 3)},${Math.round(r.pos.z / 3)}`);
      }
      return { bad, cells: cells.size };
    });
    expect(result.bad).toBe(0);
    expect(result.cells, 'robot rotasını gerçekten dolaşmalı').toBeGreaterThan(10);
  });
});

test.describe('Modlar', () => {
  test('Öğrenme Modu: robot yok, tehlike göstergesi yok', async ({ page }) => {
    await startNewGame(page, 'learning');
    await enterWing(page);
    await page.evaluate(() => (window as any).__SL.teleport(-21.5, -15.5, 0));
    await page.waitForTimeout(600);
    expect(await robots(page)).toHaveLength(0);
    await expect(page.getByTestId('zone')).toBeHidden();
    await expect(page.getByTestId('hud-timer')).toContainText('∞');
  });

  test('Lockdown Modu: üç robot, 50 dakika, 8 ipucu; yakalanma süre cezası verir', async ({ page }) => {
    await openGame(page);
    await page.getByTestId('menu-new').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/screenshots/v11/mode-select.png' });
    await page.getByTestId('start-lockdown').click();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    await expect(page.getByTestId('hud-timer')).toContainText(/49:|50:/);
    await enterWing(page);
    expect(await robots(page)).toHaveLength(3);
    const before = (await progress(page)).elapsed;
    await page.evaluate(() => (window as any).__SL.game.capture());
    expect((await progress(page)).elapsed).toBeGreaterThanOrEqual(before + 90);
    await waitState(page, 'playing');
    // kayıt: sayfa yenilense de mod ve yakalanma sayısı korunur
    await page.reload();
    await page.getByTestId('menu-continue').click();
    await waitState(page, 'playing');
    expect((await progress(page)).mode).toBe('lockdown');
    expect(await page.evaluate(() => (window as any).__SL.progress.data.captures)).toBe(1);
    expect(await robots(page)).toHaveLength(3);
  });
});
