import { BrowserGameSession } from './game-engine';
import type { GameState } from './game-engine';
type Action = { path: string; body: Record<string, unknown> };
type Save = { version: 1; seed: number; actions: Action[] };
const KEY = 'five-by-five-match-v1';
export class SavedGameSession {
  private engine = new BrowserGameSession();
  private save: Save | null = null;
  saveWarning = '';
  private fresh(seed = Math.floor(Math.random() * 0x100000000)): GameState {
    const state = this.engine.dispatch('/new-game', { seed });
    this.save = { version: 1, seed, actions: [] };
    return state;
  }
  private initialize() {
    if (this.save) return;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Save;
        if (saved.version !== 1 || !Number.isInteger(saved.seed) || !Array.isArray(saved.actions)) throw new Error('Invalid save');
        this.fresh(saved.seed);
        for (const action of saved.actions) {
          if (!['/open','/play-magic','/begin-step','/activate-figure','/continue-turn'].includes(action.path) || !action.body || typeof action.body !== 'object') throw new Error('Invalid action');
          this.engine.dispatch(action.path, action.body);
        }
        this.save = saved;
        return;
      }
    } catch { this.saveWarning = 'Previous match could not be restored. A new match is ready.'; }
    this.fresh();
  }
  dispatch(path: string, body: Record<string, unknown> = {}): GameState {
    this.initialize();
    const state = path === '/new-game' ? this.fresh(typeof body.seed === 'number' ? body.seed : undefined) : this.engine.dispatch(path, body);
    if (path !== '/state' && path !== '/new-game') this.save!.actions.push({ path, body: structuredClone(body) });
    try { localStorage.setItem(KEY, JSON.stringify(this.save)); }
    catch { this.saveWarning = 'Saving unavailable. Keep this tab open to retain your match.'; }
    return state;
  }
}
