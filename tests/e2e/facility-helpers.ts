import { expect, type Page } from '@playwright/test';
import { CABINET_CODE, PATTERN_ROUNDS, SYMBOL_ORDER, solveBreakers, BREAKER_START } from '../../src/facility/logic';
import { interact, progress, readClues, waitState } from './helpers';

export const flag = (page: Page, f: string): Promise<boolean> => page.evaluate((x) => (window as any).__SL.progress.has(x), f);

export async function expectFlag(page: Page, f: string): Promise<void> {
  await expect.poll(() => flag(page, f), { message: `bayrak: ${f}` }).toBe(true);
}

export async function expectItem(page: Page, id: string): Promise<void> {
  await expect.poll(async () => (await progress(page)).items, { message: `eşya: ${id}` }).toContain(id);
}

export async function openDoor(page: Page, id: string): Promise<void> {
  if ((await progress(page)).doors.includes(id)) return;
  await interact(page, id);
  await expect.poll(async () => (await progress(page)).doors).toContain(id);
  await page.waitForTimeout(2600); // kapı animasyonu
}

export async function combine(page: Page, a: string, b: string, result: string, shot?: string): Promise<void> {
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('inventory')).toBeVisible();
  await page.getByTestId(`combine-${a}`).click();
  await page.getByTestId(`combine-${b}`).click();
  await expectItem(page, result);
  if (shot) await page.screenshot({ path: shot });
  await page.keyboard.press('Tab');
  await waitState(page, 'playing');
}

const shotPath = (name: string) => `docs/screenshots/v11/${name}.png`;

/**
 * Servis Kanadı zincirinin tamamı, gerçek etkileşimlerle: anahtar → geçiş kartı → dolap şifresi →
 * sigorta → güç → UV fener → sembol kasası → desen kasası → Yönetici Çipi.
 * Robotlar bu yardımcıda duyarsızlaştırılır; gizlilik ayrı testlerde sınanır.
 */
export async function completeFacility(page: Page, opts: { shots?: boolean } = {}): Promise<void> {
  const shot = async (name: string) => {
    if (opts.shots) await page.screenshot({ path: shotPath(name) });
  };
  const spawn = async (room: string) => {
    await page.evaluate((r) => (window as any).__SL.spawn(r), room);
    await expect.poll(() => page.evaluate(() => (window as any).__SL.room)).toBe(room);
    await page.waitForTimeout(700);
    await page.evaluate(() => (window as any).__SL.setGrace(1e9));
  };
  await page.evaluate(() => (window as any).__SL.spawn('hub'));

  await readClues(page, ['x_kerem_note']);
  await interact(page, 'pot_east');
  await expectItem(page, 'item_drawer_key');
  await interact(page, 'drawer_hub');
  await expectFlag(page, 'drawer_unlocked');
  await interact(page, 'drawer_hub');
  await expectItem(page, 'item_service_pass');
  await openDoor(page, 'door_service');

  await spawn('service');
  await shot('service-corridor');
  await spawn('security');
  await shot('security-room');
  await readClues(page, ['x_kerem_code']);
  await interact(page, 'inspect_mug');
  await expect(page.getByTestId('inspector')).toBeVisible();
  const before = await page.evaluate(() => (window as any).__SL.inspectorRotation());
  // "yukarı çevir" kupanın altını gösterir: kod orada yazılı
  for (let i = 0; i < 2; i++) await page.getByTestId('insp-up').click();
  const after = await page.evaluate(() => (window as any).__SL.inspectorRotation());
  expect(after.x).toBeLessThan(before.x);
  await page.waitForTimeout(300);
  await shot('inspect-mug');
  await page.getByTestId('insp-close').click();
  await waitState(page, 'playing');

  await interact(page, 'cab_security');
  await expect(page.getByTestId('device')).toBeVisible();
  for (const d of CABINET_CODE) await page.getByTestId(`dev-key-${d}`).click();
  await shot('puzzle-keypad');
  await expectFlag(page, 'cabinet_open');
  await waitState(page, 'playing');
  await interact(page, 'cab_security');
  await expectItem(page, 'item_fuse');
  await expectItem(page, 'item_uv_body');

  await spawn('maintenance');
  await shot('maintenance');
  await interact(page, 'power_panel');
  await expectFlag(page, 'fuse_installed');
  await interact(page, 'power_panel');
  await expect(page.getByTestId('device')).toBeVisible();
  await shot('puzzle-breaker');
  for (const s of solveBreakers(BREAKER_START)!) await page.getByTestId(`bk-switch-${s}`).click();
  await expectFlag(page, 'power_restored');
  await waitState(page, 'playing');

  await page.evaluate(() => (window as any).__SL.spawn('hub'));
  await openDoor(page, 'door_physics');
  await spawn('physics');
  await interact(page, 'drawer_physics');
  await interact(page, 'drawer_physics');
  await expectItem(page, 'item_battery');
  await combine(page, 'item_uv_body', 'item_battery', 'item_uv_lamp', opts.shots ? shotPath('inventory-combine') : undefined);

  await spawn('maintenance');
  await readClues(page, ['x_sym_pump', 'x_sym_turbine', 'x_sym_filter', 'x_sym_generator']);
  await openDoor(page, 'door_archive');
  await spawn('archive');
  await shot('archive');
  await interact(page, 'uv_wall');
  await expect(page.getByTestId('clue')).toBeVisible();
  await page.getByTestId('clue-ok').click();
  await waitState(page, 'playing');
  await expectFlag(page, 'uv_read');

  await interact(page, 'safe_symbol');
  await expect(page.getByTestId('device')).toBeVisible();
  await shot('puzzle-symbols');
  for (const s of SYMBOL_ORDER) await page.getByTestId(`sym-${s}`).click();
  await expectFlag(page, 'symbol_open');
  await waitState(page, 'playing');
  await interact(page, 'safe_symbol');
  await expectItem(page, 'item_chip_a');

  await spawn('security');
  await interact(page, 'safe_floor');
  await expect(page.getByTestId('device')).toBeVisible();
  await shot('puzzle-pattern');
  for (const r of PATTERN_ROUNDS) await page.getByTestId(`pat-opt-${r.options.indexOf(r.answer)}`).click();
  await expectFlag(page, 'safe_open');
  await waitState(page, 'playing');
  await interact(page, 'safe_floor');
  await expectItem(page, 'item_chip_b');

  await combine(page, 'item_chip_a', 'item_chip_b', 'item_admin_chip');
  await page.evaluate(() => (window as any).__SL.spawn('hub'));
}
