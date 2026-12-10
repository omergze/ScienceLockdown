import { test, expect } from '@playwright/test';
import { openGame } from './helpers';

test('ayarlar değiştirilir, anında uygulanır ve yeniden yüklemede kalıcıdır', async ({ page }) => {
  await openGame(page);
  await page.getByTestId('menu-settings').click();
  await page.getByTestId('set-reduced').check();
  await page.getByTestId('set-invert').check();
  await page.getByTestId('set-sens').fill('1.7');
  await page.getByTestId('set-smoothing').fill('0.6');
  await page.getByTestId('set-ctl-cursor').click();
  await page.getByTestId('set-touch').selectOption('on');
  await page.getByTestId('tab-graphics').click();
  await page.getByTestId('set-quality').selectOption('medium');
  await page.getByTestId('set-fps').selectOption('60');
  await page.getByTestId('set-shadows').selectOption('high');
  await page.getByTestId('set-perf').check();
  await page.getByTestId('set-brightness').fill('1.2');
  await page.getByTestId('tab-audio').click();
  await page.getByTestId('set-mute').check();
  await page.getByTestId('set-master').fill('0.3');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('sciencelockdown.settings.v1')!));
  expect(stored.quality).toBe('medium');
  expect(stored.muted).toBe(true);
  expect(stored.reducedMotion).toBe(true);
  expect(stored.invertY).toBe(true);
  expect(stored.master).toBeCloseTo(0.3, 2);
  expect(stored.sensitivity).toBeCloseTo(1.7, 1);
  expect(stored.touch).toBe('on');
  expect(stored.controlMode).toBe('cursor');
  expect(stored.smoothing).toBeCloseTo(0.6, 2);
  expect(stored.fpsLimit).toBe(60);
  expect(stored.shadows).toBe('high');
  expect(stored.perfOverlay).toBe(true);
  expect(stored.brightness).toBeCloseTo(1.2, 2);
  await expect(page.locator('html')).toHaveClass(/reduced-motion/);
  // yeniden yükle (q parametresi olmadan, kayıtlı ayar kullanılsın)
  await page.goto('/?test=1');
  await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('menu-settings').click();
  await expect(page.getByTestId('set-touch')).toHaveValue('on');
  await expect(page.getByTestId('set-ctl-cursor')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('tab-graphics').click();
  await expect(page.getByTestId('set-quality')).toHaveValue('medium');
  await expect(page.getByTestId('set-fps')).toHaveValue('60');
  await expect(page.getByTestId('set-shadows')).toHaveValue('high');
  await page.getByTestId('tab-audio').click();
  await expect(page.getByTestId('set-mute')).toBeChecked();
});

test('bozuk ayar kaydı varsayılanlara döner', async ({ page }) => {
  await page.goto('/?test=1&q=low');
  await page.evaluate(() => localStorage.setItem('sciencelockdown.settings.v1', '{bozuk json'));
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('menu-settings').click();
  await page.getByTestId('tab-audio').click();
  await expect(page.getByTestId('set-master')).toHaveValue('0.8');
});
