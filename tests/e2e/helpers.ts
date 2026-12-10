import { expect, type Page } from '@playwright/test';
import { getPuzzle } from '../../src/content';
import type { SortData } from '../../src/content/physics';
import type { SortRoundsData } from '../../src/content/biology';
import type { AbsLineData, ExponentsData, GraphFnData, KeypadData, VennData } from '../../src/content/math';
import type { AssemblerData, MicroscopeData, SequenceData, SpecimenData } from '../../src/content/biology';
import type { AtomBuilderData, ElectronConfigData, IdentifyData, OrbitalData, PeriodicQuizData } from '../../src/content/chemistry';
import type { ClassifyData } from '../../src/content/physics';
import { FINAL_CHALLENGES } from '../../src/content/final';
import { elementBySymbol } from '../../src/puzzles/logic/elements';
import { SUBSHELL_ORDER, canPlace, emptyOrbitals, groundStateConfig, place, SUBSHELL_BOXES } from '../../src/puzzles/logic/electrons';
import { vennRegion } from '../../src/puzzles/logic/math';

export type SLState = { state: string; room: string };

/** Sayfayı test kancalarıyla açar. */
export async function openGame(page: Page, query = 'test=1&q=low&ctl=fps'): Promise<void> {
  await page.goto(`/?${query}`);
  await expect(page.getByTestId('main-menu')).toBeVisible({ timeout: 60_000 });
}

export async function startNewGame(page: Page, mode: 'escape' | 'learning' = 'escape', scope = 'all'): Promise<void> {
  await openGame(page);
  await beginGame(page, mode, scope);
}

export async function beginGame(page: Page, mode: 'escape' | 'learning' = 'escape', scope = 'all'): Promise<void> {
  if (mode === 'escape') {
    await page.getByTestId('menu-new').click();
    await page.getByTestId('start-escape').click();
  } else {
    await page.getByTestId('menu-learning').click();
    await page.getByTestId(`learn-${scope}`).click();
  }
  if (await page.getByTestId('confirm-new').isVisible().catch(() => false)) await page.getByTestId('confirm-yes').click();
  await expect(page.getByTestId('intro')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('hud')).toBeVisible();
  await waitState(page, 'playing');
}

export async function waitState(page: Page, state: string): Promise<void> {
  await expect.poll(() => page.evaluate(() => (window as any).__SL.state), { timeout: 20_000 }).toBe(state);
}

export const state = (page: Page): Promise<string> => page.evaluate(() => (window as any).__SL.state);

/** Etkileşilebilir nesnenin önüne gidip ekran merkezine alır; hedef doğrulanır. */
export async function standNear(page: Page, id: string): Promise<void> {
  const ok = await page.evaluate((i) => (window as any).__SL.standNear(i), id);
  expect(ok, `${id} için erişilebilir duruş noktası bulunamadı`).toBe(true);
  // bir kare bekle ki HUD istemini güncellesin
  await expect.poll(() => page.evaluate(() => (window as any).__SL.targetId())).toBe(id);
}

/** Yaklaş + E tuşu (gerçek klavye girdisi). */
export async function interact(page: Page, id: string): Promise<void> {
  await standNear(page, id);
  await page.keyboard.press('KeyE');
}

export async function closePanel(page: Page, testid = 'panel-close'): Promise<void> {
  await page.getByTestId(testid).last().click();
}

export const progress = (page: Page) => page.evaluate(() => {
  const p = (window as any).__SL.progress.data;
  return { items: [...p.items], notes: [...p.notes], doors: [...p.doors], cards: [...p.cardsInserted], stats: JSON.parse(JSON.stringify(p.stats)), finalOpen: p.finalOpen, escaped: p.escaped, elapsed: p.elapsed, mode: p.mode, hintsSpent: p.hintsSpent };
});

export async function readClues(page: Page, clueIds: string[]): Promise<void> {
  for (const c of clueIds) {
    await interact(page, `clue_${c}`);
    await expect(page.getByTestId('clue')).toBeVisible();
    await page.getByTestId('clue-ok').click();
    await waitState(page, 'playing');
  }
}

/** Bir istasyonu açar (gerekiyorsa eşyayı kullanarak) ve bulmaca penceresinin açılmasını bekler. */
export async function openStation(page: Page, puzzleId: string): Promise<void> {
  await interact(page, `station_${puzzleId}`);
  await expect(page.getByTestId('puzzle-modal')).toBeVisible();
  await expect(page.getByTestId('pz-body')).toBeVisible();
  await waitState(page, 'puzzle');
}

export async function finishPuzzle(page: Page, after: 'playing' | 'results' = 'playing'): Promise<void> {
  await expect(page.getByTestId('pz-done')).toBeVisible();
  await page.getByTestId('pz-continue').click();
  await waitState(page, after);
}

const click = async (page: Page, tid: string, n = 1) => {
  for (let i = 0; i < n; i++) await page.getByTestId(tid).click();
};
const stepClick = async (page: Page, tid: string, delta: number) => {
  const btn = page.getByTestId(tid).locator(delta > 0 ? '.stp-btn:last-child' : '.stp-btn:first-child');
  for (let i = 0; i < Math.abs(delta); i++) await btn.click();
};

// ---------------------------------------------------------------- çözücüler (gerçek DOM tıklamalarıyla)
export const SOLVERS: Record<string, (page: Page) => Promise<void>> = {
  async m1(page) {
    const d = getPuzzle('m1').data as KeypadData;
    for (const ch of d.code) await click(page, `kp-${ch}`);
    await click(page, 'kp-ok');
  },
  async m2(page) {
    const d = getPuzzle('m2').data as AbsLineData;
    for (let s = 0; s < d.stages.length; s++) {
      for (const x of d.stages[s].answer) await click(page, `nl-${x}`);
      await click(page, 'abs-check');
    }
  },
  async m3(page) {
    const d = getPuzzle('m3').data as VennData;
    for (const n of d.universe) {
      await click(page, `chip-${n}`);
      await click(page, `venn-${vennRegion(d.a.includes(n), d.b.includes(n))}`);
    }
    await click(page, 'venn-check');
  },
  async m4(page) {
    const d = getPuzzle('m4').data as ExponentsData;
    for (const f of d.fuses) await stepClick(page, `fuse-step-${f.id}`, f.answer - 1);
    await click(page, 'exp-check');
  },
  async m5(page) {
    const d = getPuzzle('m5').data as GraphFnData;
    await stepClick(page, 'gfn-m', d.target.m - 1);
    await stepClick(page, 'gfn-n', d.target.n - 0);
    await click(page, 'gfn-check0');
    await page.getByTestId('gfn-eval').fill(String(d.evalAnswer));
    await click(page, 'gfn-check1');
    await page.getByTestId('gfn-eq').fill(String(d.eq.answer));
    await click(page, 'gfn-check2');
  },
  async p1(page) {
    // v1: 6 birim, 0°; v2: 6,5 birim, 70° (başlangıç: 3 / 0° ve 0 / 90°)
    await stepClick(page, 'mv-mag-0', 6);
    await stepClick(page, 'mv-mag-1', 13);
    await stepClick(page, 'mv-ang-1', -4);
    await click(page, 'robot-run');
  },
  async p2(page) {
    await stepClick(page, 'force-F2', 6);
    await stepClick(page, 'force-F3', 11);
    await click(page, 'force-check');
    await stepClick(page, 'force-G3', -8);
    await click(page, 'force-check');
    await stepClick(page, 'force-H2', 8);
    await click(page, 'force-check');
  },
  async p3(page) {
    await solveSort(page, getPuzzle('p3').data as SortData);
  },
  async p4(page) {
    const d = getPuzzle('p4').data as ClassifyData;
    for (let i = 0; i < d.items.length; i++) {
      const label = (await page.getByTestId('conv-item').textContent()) ?? '';
      const it = d.items.find((x) => x.label === label.trim())!;
      await click(page, `bin-${it.bucket}`);
    }
  },
  async p5(page) {
    await stepClick(page, 'mo-v-0', 4);
    await stepClick(page, 'mo-v-1', -5);
    await stepClick(page, 'mo-t-1', 2);
    await stepClick(page, 'mo-t-2', 3);
    await click(page, 'motion-run');
    await page.getByTestId('motion-avgspeed').fill('5');
    await page.getByTestId('motion-avgvel').fill('3');
    await click(page, 'motion-calc');
  },
  async b1(page) {
    const d = getPuzzle('b1').data as SequenceData;
    for (let i = 0; i < d.steps.length; i++) {
      const ids = await page.locator('[data-testid^=seq-s]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id));
      let cur = ids.indexOf(d.steps[i].id);
      while (cur > i) {
        await click(page, `up-${d.steps[i].id}`);
        cur--;
      }
    }
    await click(page, 'seq-check');
  },
  async b2(page) {
    const d = getPuzzle('b2').data as SpecimenData;
    for (const s of d.samples) {
      await click(page, `sp-${s.id}`);
      for (const t of d.tests.slice(0, d.minTests)) await click(page, `test-${s.id}-${t.id}`);
      await click(page, s.alive ? `alive-${s.id}` : `dead-${s.id}`);
    }
  },
  async b3(page) {
    const d = getPuzzle('b3').data as SortRoundsData;
    for (const r of d.rounds) await solveSort(page, r);
  },
  async b4(page) {
    const d = getPuzzle('b4').data as AssemblerData;
    for (const st of d.stages) {
      for (let i = 0; i < st.edges.length; i++) await click(page, `bond-${i}`);
      await page.getByTestId('asm-answer').fill(String(st.waterAnswer));
      await click(page, 'asm-check');
    }
  },
  async b5(page) {
    const d = getPuzzle('b5').data as MicroscopeData;
    const focus: Record<string, number> = { onion: 35, cheek: 70, bacteria: 55 };
    for (const s of d.slides) {
      const mag = Math.max(...s.features.map((f) => f.minMag));
      await click(page, `mag-${mag}`);
      await page.getByTestId('micro-focus').evaluate((el, v) => {
        (el as HTMLInputElement).value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, focus[s.id]);
      for (const f of s.features) await page.getByTestId(`hot-${f.id}`).dispatchEvent('click');
      await click(page, `verdict-${s.verdict.answer}`);
    }
    await page.getByTestId('micro-calc').fill(String(d.calcAnswer));
    await click(page, 'micro-calc-ok');
  },
  async c1(page) {
    const d = getPuzzle('c1').data as AtomBuilderData;
    for (const t of d.targets) {
      const z = elementBySymbol(t.symbol).z;
      await stepClick(page, 'atom-p', z - 1);
      await stepClick(page, 'atom-n', t.mass - z - 1);
      await stepClick(page, 'atom-e', z - t.charge - 1);
      await click(page, 'atom-check');
    }
  },
  async c2(page) {
    const d = getPuzzle('c2').data as ElectronConfigData;
    for (const t of d.targets) {
      const cfg = groundStateConfig(t.electrons);
      for (const [sub, n] of Object.entries(cfg)) if (n) await stepClick(page, `ec-${sub}`, n);
      await click(page, 'ec-check');
    }
  },
  async c3(page) {
    const d = getPuzzle('c3').data as OrbitalData;
    for (const t of d.targets) {
      const st = emptyOrbitals();
      const cfg = groundStateConfig(t.electrons);
      for (const sub of SUBSHELL_ORDER) {
        const n = cfg[sub] ?? 0;
        if (!n) continue;
        const boxes = SUBSHELL_BOXES[sub];
        const order: [number, 'up' | 'down'][] = [];
        for (let b = 0; b < boxes && order.length < n; b++) order.push([b, 'up']);
        for (let b = 0; b < boxes && order.length < n; b++) order.push([b, 'down']);
        for (const [b, spin] of order) {
          if (!canPlace(st, sub, b, spin).ok) throw new Error('test algoritması geçersiz');
          place(st, sub, b, spin);
          await click(page, spin === 'up' ? 'spin-up' : 'spin-down');
          await click(page, `orb-${sub}-${b}`);
        }
      }
      await click(page, 'orb-check');
    }
  },
  async c4(page) {
    const d = getPuzzle('c4').data as PeriodicQuizData;
    for (const r of d.riddles) await click(page, `pt-${r.answer}`);
  },
  async c5(page) {
    const d = getPuzzle('c5').data as IdentifyData;
    for (const s of d.samples) {
      await click(page, `id-${s.id}`);
      for (const sc of d.scans.slice(0, d.minScans)) await click(page, `scan-${s.id}-${sc.id}`);
      await click(page, `opt-${s.id}-${s.answer}`);
    }
    await click(page, 'id-check');
  },
  async f1(page) { await finalDigit(page, 'f1'); },
  async f2(page) { await finalDigit(page, 'f2'); },
  async f3(page) { await finalDigit(page, 'f3'); },
  async f4(page) { await finalDigit(page, 'f4'); },
  async f5(page) {
    const code = FINAL_CHALLENGES.map((c) => c.digit).join('');
    for (const ch of code) await click(page, `kp-${ch}`);
    await click(page, 'kp-ok');
  },
};

async function finalDigit(page: Page, id: 'f1' | 'f2' | 'f3' | 'f4'): Promise<void> {
  const ch = FINAL_CHALLENGES.find((c) => c.id === id)!;
  await page.getByTestId('final-input').fill(String(ch.digit));
  await click(page, 'final-check');
}

async function solveSort(page: Page, d: SortData): Promise<void> {
  for (const it of d.items) {
    await click(page, `card-${it.id}`);
    await click(page, `bucket-${it.bucket}`);
  }
  await click(page, 'sort-check');
}

/** Bir bulmacayı baştan sona çözer (istasyon + çözüm + açıklama). */
export async function solvePuzzle(page: Page, id: string, opts: { readClue?: boolean; after?: 'playing' | 'results' } = {}): Promise<void> {
  const def = getPuzzle(id);
  if (opts.readClue !== false) await readClues(page, def.clues.filter((c) => !c.startsWith('h_')).slice(0, 1));
  await openStation(page, id);
  await SOLVERS[id](page);
  await finishPuzzle(page, opts.after ?? 'playing');
}
