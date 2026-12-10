import { test, expect } from '@playwright/test';
import { openGame } from './helpers';

test.describe('Ana menü', () => {
  test('tüm menü düğmeleri çalışır (ölü düğme yok)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openGame(page);
    // kayıt yokken "Devam Et" devre dışı
    await expect(page.getByTestId('menu-continue')).toBeDisabled();
    await page.screenshot({ path: 'docs/screenshots/01-menu-desktop.png' });

    await page.getByTestId('menu-new').click();
    await expect(page.getByTestId('new-game')).toBeVisible();
    await expect(page.getByTestId('start-escape')).toBeVisible();
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('new-game')).toHaveCount(0);

    await page.getByTestId('menu-learning').click();
    await expect(page.getByTestId('learning-select')).toBeVisible();
    for (const s of ['all', 'math', 'physics', 'biology', 'chemistry']) await expect(page.getByTestId(`learn-${s}`)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('learning-select')).toHaveCount(0);

    await page.getByTestId('menu-howto').click();
    await expect(page.getByTestId('howto')).toBeVisible();
    await expect(page.getByTestId('controls-table')).toContainText('Etkileşim');
    await page.screenshot({ path: 'docs/screenshots/02-how-to-play.png' });
    await page.getByTestId('panel-close').click();

    await page.getByTestId('menu-settings').click();
    await expect(page.getByTestId('settings')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/03-settings.png' });
    await page.getByTestId('panel-close').click();

    await page.getByTestId('menu-about').click();
    await expect(page.getByTestId('about')).toBeVisible();
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('WebGL canvas oluşur ve sahne çizilir', async ({ page }) => {
    await openGame(page);
    const info = await page.evaluate(() => (window as any).__SL.perf());
    expect(info.calls).toBeGreaterThan(5);
    expect(info.triangles).toBeGreaterThan(1000);
    const size = await page.locator('canvas.game-canvas').boundingBox();
    expect(size!.width).toBeGreaterThan(600);
  });
});
