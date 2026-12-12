import { PiSparkleFill, PiBombFill, PiCoffeeFill, PiShuffleBold, PiUserFill, PiCircleFill } from 'react-icons/pi';
import { GiFrog } from 'react-icons/gi';
import type { BoardCell, CardKind } from './game-engine';

export function CardSymbol({ kind, id }: { kind: CardKind; id?: number | null }) {
  if (kind === 'unknown') return <span className="back-mark">55</span>;
  const Icon = kind === 'frog' ? GiFrog : kind === 'bomb' ? PiBombFill : kind === 'figure' ? PiUserFill : kind === 'empty' ? PiCircleFill : id === 1 ? PiCoffeeFill : id === 16 ? PiShuffleBold : PiSparkleFill;
  return <Icon className={`card-symbol symbol-${kind}`} aria-hidden="true" />;
}


export function BoardCard({ card, selected, target, wPattern, wUsed, onClick }: { wPattern: boolean; wUsed: boolean; card: BoardCell; selected: boolean; target: boolean; onClick: () => void }) {
  const hidden = card.visibility === 'face_down'; const kind = card.kind ?? 'unknown';
  return <button aria-label={`Card ${card.index + 1}, ${hidden ? 'face down' : card.name}, ${card.barrier ? 'blocked by X' : card.visibility.replace('_', ' ')}${wPattern ? ', W-pattern position' : ''}`} aria-pressed={selected || target} className={`card-frame board-card ${card.visibility.replace('_', '-')} kind-${kind} ${selected ? 'selected' : ''} ${target ? 'targeted' : ''} ${wPattern ? wUsed ? 'w-pattern used' : 'w-pattern' : ''}`} onClick={onClick}>
    <span className="card-index">{String(card.index + 1).padStart(2, '0')}</span>{card.barrier && <span className="barrier">X</span>}{wPattern && <span className="w-marker" aria-hidden="true">W</span>}
    <CardSymbol kind={hidden ? 'unknown' : kind} id={card.id} />{!hidden && <strong>{card.name}</strong>}<small>{hidden ? 'FACE DOWN' : card.visibility.toUpperCase()}</small>
  </button>;
}

