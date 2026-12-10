import './ui/styles.css';
import { Game } from './core/Game';

const params = new URLSearchParams(location.search);
const host = document.getElementById('game-host');
const ui = document.getElementById('ui');
const boot = document.getElementById('boot');

function showFatal(msg: string): void {
  if (boot) {
    boot.classList.remove('hidden');
    boot.innerHTML = `<div class="boot-card"><h1>SCIENCE LOCKDOWN</h1><p>${msg}</p></div>`;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

if (!host || !ui) {
  showFatal('Sayfa kurulumu hatalı.');
} else if (!hasWebGL()) {
  showFatal('Bu tarayıcı WebGL desteklemiyor veya devre dışı. Güncel bir tarayıcı (Chrome, Edge, Firefox, Safari) ile deneyin.');
} else {
  try {
    const game = new Game(host, ui, { quality: params.get('q') ?? undefined, test: params.get('test') === '1', control: params.get('ctl') ?? undefined });
    boot?.classList.add('hidden');
    (window as unknown as { __game?: Game }).__game = params.get('test') === '1' ? game : undefined;
  } catch (e) {
    console.error(e);
    showFatal('Oyun başlatılamadı: ' + (e instanceof Error ? e.message : String(e)));
  }
}
