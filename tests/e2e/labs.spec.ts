import { test, expect } from '@playwright/test';
import { LAB_PUZZLES } from '../../src/content';
import { LAB_META, LAB_ORDER } from '../../src/core/types';
import { beginGame, openGame, progress, solvePuzzle, standNear, waitState } from './helpers';

/** Her laboratuvar: Öğrenme Modu'nda bölüme girip beş bulmacayı gerçek etkileşimlerle çözer. */
for (const lab of LAB_ORDER) {
  test(`${LAB_META[lab].name}: 5 bulmaca baştan sona çözülür ve kart kazanılır`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openGame(page);
    await beginGame(page, 'learning', lab);
    expect(await page.evaluate(() => (window as any).__SL.room)).toBe(lab);
    const puzzles = LAB_PUZZLES.filter((p) => p.lab === lab).sort((a, b) => a.order - b.order);
    for (const p of puzzles) {
      const last = p.order === puzzles.length;
      await solvePuzzle(page, p.id, { after: last ? 'results' : 'playing' });
      const pr = await progress(page);
      expect(pr.stats[p.id].done, `${p.id} tamamlanmış olmalı`).toBe(true);
    }
    const pr = await progress(page);
    expect(pr.items).toContain(LAB_META[lab].cardId);
    // Öğrenme Modu'nda bölüm bitince özet ekranı açılır
    await expect(page.getByTestId('results-panel')).toBeVisible();
    await expect(page.getByTestId('perf')).toContainText(LAB_META[lab].short);
    expect(errors).toEqual([]);
  });
}

test('ana koridordan kapı açma: laboratuvar kapısı etkileşimle açılır', async ({ page }) => {
  await openGame(page);
  await beginGame(page, 'escape');
  await standNear(page, 'door_math');
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
  await waitState(page, 'playing');
});
