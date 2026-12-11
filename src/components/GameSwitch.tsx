'use client'
import { Game } from '@/lib/game';

interface GameSwitchProps {
  game: Game;
  onSwitch: (game: Game) => void;
  className?: string; // e.g. 'game-switch-bottom' for the mobile copy
}

// The Conquest / Birthright button. It names, and is coloured like, the game
// it switches to. The checkbox inside is hidden: clicking the label toggles it.
export default function GameSwitch({ game, onSwitch, className = '' }: GameSwitchProps) {
  return (
    <label className={`game-switch ${className}`}>
      <input type="checkbox"
        checked={game === 'birthright'}
        onChange={e => onSwitch(e.target.checked ? 'birthright' : 'conquest')}
      />
      {game === 'birthright' ? 'Conquest' : 'Birthright'}
    </label>
  );
}
