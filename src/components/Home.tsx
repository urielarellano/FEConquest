'use client'

import Cards from "@/components/Cards";
import FullStats from "@/components/StatsModal";
import GameSwitch from "@/components/GameSwitch";
import BackToTop from "@/components/BackToTop";
import "@/app/css/globals.css";
import '@/app/css/mobile.css';
import '@/app/css/Modal.css';
import '@/app/css/ClassCards.css';
import '@/app/css/ClassDropdowns.css';
import '@/app/css/FullStats.css';
import { useEffect, useRef, useState } from "react";
import { getCards } from "@/services/getCards";
import { Card } from "@/types/Character";
import { Game, setGameInUrl } from "@/lib/game";
import { preloadCardSprites } from "@/lib/sprites";

interface HomeProps {
  // read from ?game= by page.tsx on the server, so the first draw is already
  // the right game (no flash of Conquest on a Birthright link)
  initialGame: Game;
}

export default function Home({ initialGame }: HomeProps) {
  const [currentCharacter, setCurrentCharacter] = useState('');
  // every character's card, fetched once for the card list and the stats modal
  const [cards, setCards] = useState<Card[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [game, setGame] = useState<Game>(initialGame);
  // true while the old cards fade out and the other game's cards load.
  // Starts true, so on the first load the cards fade in the same way.
  const [isSwitching, setIsSwitching] = useState(true);
  const hasLoadedCards = useRef(false);

  // fetch the cards whenever the game changes
  useEffect(() => {
    let ignore = false; // a slower, older request mustn't overwrite a newer one
    document.title = game === 'birthright' ? 'FE Birthright' : 'FE Conquest';
    async function fetchCards() {
      // when switching games, give the old cards time to fade out (0.25s in
      // globals.css) before they're replaced, however fast the fetch is
      const fadeOut = hasLoadedCards.current
        ? new Promise(resolve => setTimeout(resolve, 250))
        : null;
      const [new_cards] = await Promise.all([
        // download the sprites before showing the list, so they appear together
        getCards(game).then(async new_cards => {
          await preloadCardSprites(new_cards);
          return new_cards;
        }),
        fadeOut,
      ]);
      if (ignore) return;
      hasLoadedCards.current = true;
      setCards(new_cards);
      setIsLoading(false);
      setIsSwitching(false); // the new cards fade in
    }
    fetchCards();
    return () => { ignore = true; };
  }, [game]);

  function switchGame(new_game: Game) {
    setGameInUrl(new_game);
    setCurrentCharacter(''); // close the stats modal: the character may not be in the other game
    setIsSwitching(true); // keep the old cards on screen while they fade out
    setGame(new_game);
  }

  // useEffect(() => {
  //   async function warmup() {
  //     await fetch(`/api/characters/Corrin`);
  //     await fetch(`/api/characters/Corrin/next`);
  //     await fetch(`/api/characters/Corrin/prev`);
  //   }
  //   warmup();
  // }, []);

  useEffect(() => {
    console.log(currentCharacter);
  }, [currentCharacter])

  return (
    // 'birthright' here swaps the CSS colours (red header, warm backgrounds...)
    <div className={`site ${game === 'birthright' ? 'birthright' : ''}`}>
      <div className="header">
          {/* the key re-creates the title when the game changes, so it fades in again */}
          <h1 key={game}>
            FIRE EMBLEM: {game === 'birthright' ? 'BIRTHRIGHT' : 'CONQUEST'}
          </h1>
          <p>click a character card to see full character info</p>
          <GameSwitch game={game} onSwitch={switchGame} />
      </div>
      <FullStats cards={cards} game={game} character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
      <Cards cards={cards} isLoading={isLoading} isSwitching={isSwitching}
        character={currentCharacter} setCurrentCharacter={setCurrentCharacter}
        footer={<>
          {/* a second switch at the bottom of the page, only shown on mobile (mobile.css) */}
          <GameSwitch game={game} onSwitch={switchGame} className="game-switch-bottom" />
          {/* bottom right of the page, desktop only (globals.css / mobile.css) */}
          <BackToTop />
        </>}
      />
    </div>
  );
}
