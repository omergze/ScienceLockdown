import { test, expect, type Page } from '@playwright/test';
import { beginGame, openGame, progress, standNear, waitState } from './helpers';

const pos = (page: Page) => page.evaluate(() => (window as any).__SL.pos() as { x: number; z: number; yaw: number; pitch: number });
const screenPos = (page: Page, id: string) => page.evaluate((i) => (window as any).__SL.screenPos(i) as { x: number; y: number }, id);
const angle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

async function start(page: Page, ctl: 'cursor' | 'fps'): Promise<void> {
  await openGame(page, `test=1&q=low&ctl=${ctl}`);
  await beginGame(page, 'learning', 'all');
}

/** Oyuncuyu kapının önüne, kapı ekran merkezinden uzakta kalacak şekilde yana bakarak yerleştirir. */
async function offCenterAtDoor(page: Page): Promise<{ x: number; y: number }> {
  await page.evaluate(() => {
    const sl = (window as any).__SL;
    sl.teleport(-8, 0, Math.PI / 2); // matematik kapısı batıda
    sl.look(Math.PI / 2 - 0.65, 0);
  });
  await page.waitForTimeout(150);
  return screenPos(page, 'door_math');
}

test.describe('Serbest İmleç modu (trackpad)', () => {
  test('ekran merkezinde olmayan nesne, üzerine tıklanarak kullanılır', async ({ page }) => {
    await start(page, 'cursor');
    const p = await offCenterAtDoor(page);
    expect(Math.abs(p.x - 640)).toBeGreaterThan(150); // merkezden belirgin uzakta
    await expect(page.getByTestId('crosshair')).toBeHidden();
    await page.mouse.move(p.x, p.y);
    await expect.poll(() => page.evaluate(() => (window as any).__SL.targetId())).toBe('door_math');
    await expect(page.getByTestId('prompt')).toContainText('Tıkla');
    const before = await pos(page);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
    // tıklama kamerayı oynatmaz, pointer lock istemez
    expect(Math.abs(angle((await pos(page)).yaw, before.yaw))).toBeLessThan(0.02);
    expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false);
  });

  test('sürükleme kamerayı döndürür ve nesneyi tetiklemez', async ({ page }) => {
    await start(page, 'cursor');
    const p = await offCenterAtDoor(page);
    const before = await pos(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 180, p.y + 10, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => Math.abs(angle((await pos(page)).yaw, before.yaw))).toBeGreaterThan(0.3);
    await page.waitForTimeout(200);
    expect((await progress(page)).doors).not.toContain('door_math');
  });

  test('küçük titreme (trackpad tıklaması) tıklama sayılır', async ({ page }) => {
    await start(page, 'cursor');
    const p = await offCenterAtDoor(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 3, p.y + 2);
    await page.mouse.up();
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
  });

  test('iki parmak kaydırma (wheel) kamerayı çevirir', async ({ page }) => {
    await start(page, 'cursor');
    const before = await pos(page);
    await page.mouse.move(640, 360);
    for (let i = 0; i < 5; i++) await page.mouse.wheel(80, 0);
    await expect.poll(async () => angle((await pos(page)).yaw, before.yaw)).toBeLessThan(-0.3);
  });

  test('duvarın arkasındaki nesne tıklanamaz', async ({ page }) => {
    await start(page, 'cursor');
    // koridor tarafından, matematik odasının duvarındaki postere doğru bak (arada hub duvarı var)
    await page.evaluate(() => (window as any).__SL.teleport(-10.5, -4.5, Math.PI / 2));
    const hit = await page.evaluate(() => {
      const g = (window as any).__SL.game;
      const it = g.world.interact.get('clue_h_c_log');
      // hedef nesnenin önüne sanal bir duvarın arkasından bak: kapalı kontrol kapısının ardı
      void it;
      g.player.teleport(0, -4.6, 0);
      g.player.lookAt(0, 1.1, -21.5);
      g.gfx.camera.updateMatrixWorld(true);
      const t = g.world.interact.pick(g.gfx.camera);
      return t ? t.item.id : null;
    });
    expect(hit).toBe('door_control'); // ışın kapıda durur, arkadaki terminale ulaşmaz
  });
});

test.describe('Klavye kamera kontrolleri', () => {
  test('Q ve R yumuşak 90° döner; ok tuşları döndürür', async ({ page }) => {
    await start(page, 'cursor');
    const y0 = (await pos(page)).yaw;
    await page.keyboard.press('KeyQ');
    await expect.poll(async () => angle((await pos(page)).yaw, y0)).toBeCloseTo(Math.PI / 2, 1);
    await page.keyboard.press('KeyR');
    await expect.poll(async () => angle((await pos(page)).yaw, y0)).toBeCloseTo(0, 1);
    await page.keyboard.down('ArrowRight');
    await expect.poll(async () => angle((await pos(page)).yaw, y0)).toBeLessThan(-0.3);
    await page.keyboard.up('ArrowRight');
    const p0 = (await pos(page)).pitch;
    await page.keyboard.down('ArrowUp');
    await expect.poll(async () => (await pos(page)).pitch).toBeGreaterThan(p0 + 0.2);
    await page.keyboard.up('ArrowUp');
  });
});

test.describe('Akıllı etkileşim', () => {
  test('nişan almadan yakındaki nesne önerilir ve E ile kullanılır', async ({ page }) => {
    await start(page, 'cursor');
    await offCenterAtDoor(page);
    await page.mouse.move(1200, 120); // imleç boşta
    await expect.poll(() => page.evaluate(() => (window as any).__SL.targetId())).toBe('door_math');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
  });

  test('yardım kapalıyken öneri yapılmaz; F yakındaki nesneler arasında gezer', async ({ page }) => {
    await start(page, 'fps');
    await page.evaluate(() => {
      const g = (window as any).__SL.game;
      g.applySettings({ ...g.settings, interactAssist: false });
    });
    await offCenterAtDoor(page);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => (window as any).__SL.targetId())).toBeNull();
    await page.keyboard.press('KeyF');
    await expect.poll(() => page.evaluate(() => (window as any).__SL.targetId())).toBe('door_math');
  });
});

test.describe('Klasik FPS modu', () => {
  test('nişangâh görünür ve E ekran merkezindeki nesneyi kullanır', async ({ page }) => {
    await start(page, 'fps');
    await expect(page.getByTestId('crosshair')).toBeVisible();
    await standNear(page, 'door_math');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await progress(page)).doors).toContain('door_math');
    await waitState(page, 'playing');
  });

  test('kontrol modu ana menüden değiştirilir ve hatırlanır', async ({ page }) => {
    await page.goto('/?test=1&q=low');
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('ctl-cursor')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('ctl-fps').click();
    await page.reload();
    await expect(page.getByTestId('ctl-fps')).toHaveAttribute('aria-checked', 'true');
  });
});
