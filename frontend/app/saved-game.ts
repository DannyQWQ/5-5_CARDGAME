import { BrowserGameSession } from './game-engine';
import type { GameState, BoardDistribution, GameMode } from './game-engine';
type Action = { path: string; body: Record<string, unknown> };
type Save = { version: 2; seed: number; mode: GameMode; distribution: BoardDistribution; actions: Action[] };
const KEY = 'five-by-five-match-v1';
export class SavedGameSession {
  private engine = new BrowserGameSession();
  private save: Save | null = null;
  saveWarning = '';
  hasSavedMatch = false;
  private fresh(seed = Math.floor(Math.random() * 0x100000000), config: Record<string, unknown> = {}): GameState {
    const state = this.engine.dispatch('/new-game', { ...config, seed });
    this.save = { version: 2, seed, mode: state.mode, distribution: state.base_distribution, actions: [] };
    return state;
  }
  private initialize() {
    if (this.save) return;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Save;
        if (saved.version !== 2 || !Number.isInteger(saved.seed) || !Array.isArray(saved.actions)) throw new Error('Invalid save');
        this.fresh(saved.seed, { mode: saved.mode, distribution: saved.distribution });
        for (const action of saved.actions) {
          if (!['/open','/play-magic','/begin-step','/activate-figure','/continue-turn'].includes(action.path) || !action.body || typeof action.body !== 'object') throw new Error('Invalid action');
          this.engine.dispatch(action.path, action.body);
        }
        this.save = saved;
        this.hasSavedMatch = true;
        return;
      }
    } catch { this.saveWarning = 'Previous match uses older rules or could not be restored. Choose a mode to start a new match.'; }
    this.fresh();
  }
  dispatch(path: string, body: Record<string, unknown> = {}): GameState {
    this.initialize();
    const state = path === '/new-game' ? this.fresh(typeof body.seed === 'number' ? body.seed : undefined, body) : this.engine.dispatch(path, body);
    if (path === '/new-game') { this.hasSavedMatch = true; this.saveWarning = ''; }
    if (path !== '/state' && path !== '/new-game') this.save!.actions.push({ path, body: structuredClone(body) });
    try { const storage = localStorage; if (this.hasSavedMatch) storage.setItem(KEY, JSON.stringify(this.save)); }
    catch { this.saveWarning = 'Saving unavailable. Keep this tab open to retain your match.'; }
    return state;
  }
}
