import { test, expect } from '@playwright/test';
import { ALL_PUZZLES, LAB_PUZZLES } from '../../src/content';
import { LAB_META, LAB_ORDER } from '../../src/core/types';
import { completeFacility, expectFlag } from './facility-helpers';
import { SOLVERS, finishPuzzle, interact, openStation, progress, readClues, startNewGame, waitState } from './helpers';

/**
 * Baştan sona tam oyun: Kaçış Modu, gerçek etkileşimler (klavye E, tıklamalar).
 * Yardımcı olarak yalnızca oyuncuyu bir etkileşim nesnesinin önüne yerleştiren test kancası kullanılır
 * (bkz. QA_REPORT.md "Sınırlamalar").
 */
test('tam oyun: 4 laboratuvar, kartlar, final protokolleri, kaçış ve sonuç ekranı', async ({ page }) => {
  test.setTimeout(35 * 60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startNewGame(page, 'escape');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/screenshots/04-hub.png' });

  for (const lab of LAB_ORDER) {
    await interact(page, `door_${lab}`);
    await expect.poll(async () => (await progress(page)).doors).toContain(`door_${lab}`);
    await page.waitForTimeout(2600); // kapı animasyonu
    await page.evaluate((l) => (window as any).__SL.spawn(l), lab);
    await expect.poll(() => page.evaluate(() => (window as any).__SL.room)).toBe(lab);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `docs/screenshots/05-lab-${lab}.png` });
    for (const p of LAB_PUZZLES.filter((x) => x.lab === lab).sort((a, b) => a.order - b.order)) {
      await readClues(page, p.clues.filter((c) => !c.startsWith('h_')));
      await openStation(page, p.id);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `docs/screenshots/puzzles/${p.id}.png` });
      await SOLVERS[p.id](page);
      await finishPuzzle(page);
      expect((await progress(page)).stats[p.id].done).toBe(true);
    }
    expect((await progress(page)).items).toContain(LAB_META[lab].cardId);
    await page.evaluate(() => (window as any).__SL.spawn('hub'));
  }

  // Servis Kanadı: Yönetici Çipi zinciri
  await completeFacility(page, { shots: true });

  // Kontrol odası
  await interact(page, 'door_control');
  await expect.poll(async () => (await progress(page)).doors).toContain('door_control');
  await page.waitForTimeout(2600);
  await page.evaluate(() => (window as any).__SL.spawn('control'));
  await expect.poll(() => page.evaluate(() => (window as any).__SL.room)).toBe('control');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/screenshots/06-control-room-locked.png' });
  await expect(page.getByTestId('hud-objective')).toContainText('yuvalara');
  for (const lab of LAB_ORDER) await interact(page, `slot_${lab}`).then(() => page.waitForTimeout(200));
  expect((await progress(page)).cards.length).toBe(4);
  await expect(page.getByTestId('hud-objective')).toContainText('Yönetici Çipi');
  await interact(page, 'final_terminal');
  await expectFlag(page, 'chip_installed');
  await expect(page.getByTestId('hud-objective')).toContainText('protokolleri');

  for (const id of ['f1', 'f2', 'f3', 'f4', 'f5']) {
    await interact(page, 'final_terminal');
    await expect(page.getByTestId('puzzle-modal')).toBeVisible();
    await waitState(page, 'puzzle');
    await page.screenshot({ path: `docs/screenshots/puzzles/${id}.png` });
    await SOLVERS[id](page);
    if (id === 'f5') {
      // son bulmaca kinematiği başlatır
      await expect(page.getByTestId('pz-done')).toBeVisible();
      await page.getByTestId('pz-continue').click();
      await waitState(page, 'cinematic');
      expect((await progress(page)).stats[id].done).toBe(true);
    } else {
      await finishPuzzle(page);
      expect((await progress(page)).stats[id].done).toBe(true);
    }
  }
  expect((await progress(page)).finalOpen).toBe(true);
  // kinematik: kapı açılır, ışıklar normale döner
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/screenshots/07-control-room-open.png' });
  await waitState(page, 'playing');
  await expect(page.getByTestId('hud-objective')).toContainText('kapı');

  // kapıdan çık
  await page.evaluate(() => (window as any).__SL.teleport(0, -28, 0));
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  await expect(page.getByTestId('ending')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');
  await page.screenshot({ path: 'docs/screenshots/08-ending.png' });
  // her Boşluk bir satır ilerletir; son satırdan sonra sonuç ekranı gelir
  for (let i = 0; i < 12 && (await page.getByTestId('results-panel').count()) === 0; i++) await page.keyboard.press('Space');
  await expect(page.getByTestId('results-panel')).toBeVisible();
  await page.screenshot({ path: 'docs/screenshots/09-results.png' });
  await expect(page.getByTestId('stars')).toBeVisible();
  await expect(page.getByTestId('perf')).toContainText('Matematik');
  const pr = await progress(page);
  expect(pr.escaped).toBe(true);
  expect(Object.values(pr.stats).filter((s: any) => s.done).length).toBe(ALL_PUZZLES.length);
  // kayıt kaçıştan sonra temizlenir
  expect(await page.evaluate(() => localStorage.getItem('sciencelockdown.save.v1'))).toBeNull();
  expect(errors).toEqual([]);
});
