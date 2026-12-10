import { test, expect } from '@playwright/test';
import { SOLVERS, beginGame, finishPuzzle, interact, openStation, progress, readClues, standNear, startNewGame, state, waitState } from './helpers';

test.describe('Hareket, çarpışma ve erişim kontrolü', () => {
  test('WASD ile yürünür; kapalı kapı duvar gibi geçilemez', async ({ page }) => {
    await startNewGame(page);
    const p0 = await page.evaluate(() => (window as any).__SL.pos());
    // Yazılım (SwiftShader) çizimi yavaş olduğundan sabit süre yerine konum ilerleyene kadar tuşu basılı tut
    await page.keyboard.down('KeyW');
    await expect.poll(() => page.evaluate(() => (window as any).__SL.pos().z), { timeout: 30_000 }).toBeLessThan(p0.z - 0.8); // kuzeye (−Z) yürüdü
    await page.keyboard.up('KeyW');
    // kapalı Kontrol Odası kapısına doğru yürü
    await page.evaluate(() => (window as any).__SL.teleport(0, -3.5, 0));
    await page.keyboard.down('KeyW');
    await page.keyboard.down('ShiftLeft');
    await expect.poll(() => page.evaluate(() => (window as any).__SL.pos().z), { timeout: 30_000 }).toBeLessThan(-4.8);
    await page.waitForTimeout(2500); // kapıya dayanıp zorla
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.up('KeyW');
    const p2 = await page.evaluate(() => (window as any).__SL.pos());
    expect(p2.z).toBeGreaterThan(-5.7);
    expect(await page.evaluate(() => (window as any).__SL.room)).toBe('hub');
  });

  test('duvarlar oyuncuyu dışarıda tutar', async ({ page }) => {
    await startNewGame(page);
    await page.evaluate(() => (window as any).__SL.teleport(0, 4, Math.PI / 2)); // batıya bak
    await page.keyboard.down('KeyA'); // sola kay: güneye
    await page.waitForTimeout(1800);
    await page.keyboard.up('KeyA');
    const p = await page.evaluate(() => (window as any).__SL.pos());
    expect(p.z).toBeLessThan(6);
  });

  test('kontrol odası kapısı dört kart olmadan açılmaz', async ({ page }) => {
    await startNewGame(page);
    await interact(page, 'door_control');
    await expect(page.getByTestId('door-locked')).toBeVisible();
    await expect(page.getByTestId('door-locked')).toContainText('0 / 4');
    await page.getByTestId('msg-ok').click();
    await waitState(page, 'playing');
    expect((await progress(page)).doors).not.toContain('door_control');
  });

  test('kilitli istasyon, önceki bulmacanın parçasını ister', async ({ page }) => {
    await startNewGame(page);
    await interact(page, 'door_math');
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
    await page.evaluate(() => (window as any).__SL.spawn('math'));
    await interact(page, 'station_m2');
    await expect(page.getByTestId('locked-station')).toBeVisible();
    await page.getByTestId('msg-ok').click();
    await waitState(page, 'playing');
    expect((await progress(page)).stats['m2']?.done ?? false).toBe(false);
  });
});

test.describe('Bulmaca davranışı', () => {
  test('yanlış cevap bağlamsal geri bildirim verir ve sayılır; ipuçları kademelidir', async ({ page }) => {
    await startNewGame(page, 'escape');
    await interact(page, 'door_math');
    await page.evaluate(() => (window as any).__SL.spawn('math'));
    await openStation(page, 'm1');
    for (const ch of '000') await page.getByTestId(`kp-${ch}`).click();
    await page.getByTestId('kp-ok').click();
    await expect(page.getByTestId('pz-feedback')).toContainText(/hane|not/i);
    expect((await progress(page)).stats['m1'].wrong).toBe(1);
    // üç kademeli ipucu
    for (let i = 1; i <= 3; i++) {
      await page.getByTestId('pz-hint-btn').click();
      await expect(page.getByTestId(`hint-${i}`)).toBeVisible();
    }
    await expect(page.getByTestId('pz-hint-btn')).toBeDisabled();
    const pr = await progress(page);
    expect(pr.hintsSpent).toBe(3);
    expect(pr.stats['m1'].hints).toBe(3);
    // doğru çözüm ve açıklama
    await SOLVERS.m1(page);
    await expect(page.getByTestId('pz-done')).toContainText('Neden böyle');
    await page.screenshot({ path: 'docs/screenshots/20-puzzle-explanation.png' });
    await finishPuzzle(page);
    expect((await progress(page)).items).toContain('item_coord_chip');
  });

  test('tamamlanmış bulmacayı tekrar oynamak istatistiği değiştirmez', async ({ page }) => {
    await startNewGame(page, 'learning', 'math');
    await openStation(page, 'm1');
    await SOLVERS.m1(page);
    await finishPuzzle(page);
    const before = (await progress(page)).stats['m1'];
    await openStation(page, 'm1');
    await expect(page.getByTestId('puzzle-modal')).toContainText('TEKRAR');
    for (const ch of '111') await page.getByTestId(`kp-${ch}`).click();
    await page.getByTestId('kp-ok').click();
    await page.getByTestId('pz-hint-btn').click();
    const after = (await progress(page)).stats['m1'];
    expect(after.wrong).toBe(before.wrong);
    expect(after.hints).toBe(before.hints);
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
  });

  test('Esc bulmaca penceresini kapatır, ilerleme korunur', async ({ page }) => {
    await startNewGame(page, 'learning', 'math');
    await openStation(page, 'm1');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('puzzle-modal')).toBeHidden();
    await waitState(page, 'playing');
  });
});

test.describe('Envanter, notlar, duraklatma', () => {
  test('notlar okunur, envanterde saklanır (Tab)', async ({ page }) => {
    await startNewGame(page, 'learning', 'math');
    await readClues(page, ['m_c_rad1']);
    expect((await progress(page)).notes).toContain('m_c_rad1');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('inventory')).toBeVisible();
    await expect(page.getByTestId('inv-notes')).toContainText('Not');
    await page.screenshot({ path: 'docs/screenshots/12-inventory.png' });
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('inventory')).toHaveCount(0);
    await waitState(page, 'playing');
  });

  test('Esc ile duraklat, ayarları aç, devam et; yeniden başlat ve ana menü', async ({ page }) => {
    await startNewGame(page);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause')).toBeVisible();
    await waitState(page, 'paused');
    const t0 = (await progress(page)).elapsed;
    await page.waitForTimeout(800);
    expect((await progress(page)).elapsed).toBeCloseTo(t0, 1); // süre durur
    await page.screenshot({ path: 'docs/screenshots/13-pause.png' });
    await page.getByTestId('pause-settings').click();
    await expect(page.getByTestId('settings')).toBeVisible();
    await page.keyboard.press('Escape'); // yalnız ayarları kapatır
    await expect(page.getByTestId('pause')).toBeVisible();
    await page.getByTestId('pause-controls').click();
    await expect(page.getByTestId('controls')).toBeVisible();
    await page.getByTestId('panel-close').last().click();
    await page.getByTestId('pause-resume').click();
    await waitState(page, 'playing');
    // yeniden başlat
    await interact(page, 'door_math');
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-restart').click();
    await page.getByTestId('restart-yes').click();
    await page.getByTestId('intro').waitFor();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    expect((await progress(page)).doors).toEqual([]);
    // ana menü
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-menu').click();
    await page.getByTestId('menu-yes').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('menu-continue')).toBeEnabled();
  });
});

test.describe('Kayıt ve devam', () => {
  test('ilerleme kaydedilir ve "Devam Et" ile aynen yüklenir', async ({ page }) => {
    await startNewGame(page, 'learning', 'math');
    await openStation(page, 'm1');
    await SOLVERS.m1(page);
    await finishPuzzle(page);
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-menu').click();
    await page.getByTestId('menu-yes').click();
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('menu-continue')).toBeEnabled();
    await page.getByTestId('menu-continue').click();
    await waitState(page, 'playing');
    const pr = await progress(page);
    expect(pr.stats['m1'].done).toBe(true);
    expect(pr.items).toContain('item_coord_chip');
    expect(pr.mode).toBe('learning');
    expect(await page.evaluate(() => (window as any).__SL.room)).toBe('math');
    // sıradaki istasyon artık kullanılabilir
    await openStation(page, 'm2');
    await expect(page.getByTestId('puzzle-modal')).toContainText('Mutlak Değer');
  });

  test('bozuk kayıt güvenle silinir ve oyun açılır', async ({ page }) => {
    await page.goto('/?test=1&q=low');
    await page.evaluate(() => localStorage.setItem('sciencelockdown.save.v1', '{"version":1,"mode":'));
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('menu-continue')).toBeDisabled();
    await expect(page.getByTestId('toasts')).toContainText('bozuk');
    expect(await page.evaluate(() => localStorage.getItem('sciencelockdown.save.v1'))).toBeNull();
    // yeni oyun yine de başlar
    await beginGame(page, 'escape');
  });

  test('eski sürümlü kayıt reddedilir', async ({ page }) => {
    await page.goto('/?test=1&q=low');
    await page.evaluate(() => localStorage.setItem('sciencelockdown.save.v1', JSON.stringify({ version: 0, mode: 'escape' })));
    await page.reload();
    await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('menu-continue')).toBeDisabled();
  });
});

test.describe('Oyun modları', () => {
  test('Kaçış: süre dolunca oyun biter; Öğrenme Moduna geçilebilir', async ({ page }) => {
    await startNewGame(page, 'escape');
    await expect(page.getByTestId('hud-timer')).toContainText('39:');
    await page.evaluate(() => (window as any).__SL.addTime(40 * 60));
    await expect(page.getByTestId('gameover')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/15-timeout.png' });
    await page.getByTestId('go-learn').click();
    await waitState(page, 'playing');
    expect((await progress(page)).mode).toBe('learning');
    await expect(page.getByTestId('hud-timer')).toContainText('ÖĞRENME');
    await expect(page.getByTestId('hud-hints')).toContainText('sınırsız');
  });

  test('Kaçış: ipucu hakkı sınırlıdır ve HUD\'da azalır', async ({ page }) => {
    await startNewGame(page, 'escape');
    await expect(page.getByTestId('hud-hints')).toContainText('12');
    await interact(page, 'door_math');
    await page.evaluate(() => (window as any).__SL.spawn('math'));
    await openStation(page, 'm1');
    await page.getByTestId('pz-hint-btn').click();
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    await expect(page.getByTestId('hud-hints')).toContainText('11');
    await openStation(page, 'm1');
    await expect(page.getByTestId('pz-hint-btn')).toContainText('2/3');
    await page.keyboard.press('Escape');
    await waitState(page, 'playing');
    // ipucu bütçesini bitir: düğme devre dışı kalır
    await page.evaluate(() => { (window as any).__SL.progress.data.hintsSpent = 12; });
    await openStation(page, 'm1');
    await expect(page.getByTestId('pz-hint-btn')).toContainText('bitti');
    await expect(page.getByTestId('pz-hint-btn')).toBeDisabled();
  });

  test('H tuşu açık hedefe kademeli ipucu verir', async ({ page }) => {
    await startNewGame(page, 'learning', 'math');
    expect(await state(page)).toBe('playing');
    await page.keyboard.press('KeyH');
    await expect(page.getByTestId('hint-modal')).toBeVisible();
    await page.getByTestId('hint-more').click();
    await expect(page.getByTestId('hint-panel')).toContainText('İpucu 1');
    await page.getByTestId('hint-close').click();
    await waitState(page, 'playing');
  });

  test('Öğrenme Modu: seçilen laboratuvarın içinde başlar', async ({ page }) => {
    await startNewGame(page, 'learning', 'chemistry');
    expect(await page.evaluate(() => (window as any).__SL.room)).toBe('chemistry');
    await expect(page.getByTestId('hud-timer')).toContainText('ÖĞRENME');
    await expect(page.getByTestId('hud-room')).toContainText('Kimya');
  });
});

test('performans: düşük kalitede kareler çizilir ve çizim çağrısı bütçesi makul', async ({ page }) => {
  await startNewGame(page);
  await standNear(page, 'door_math').catch(() => undefined);
  const perf = await page.evaluate(() => (window as any).__SL.perf());
  expect(perf.calls).toBeLessThan(900);
  expect(perf.triangles).toBeLessThan(900_000);
});
