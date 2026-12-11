'use client'

import Cards from "@/components/Cards";
import FullStats from "@/components/StatsModal";
import "./css/globals.css";
import './css/mobile.css';
import './css/Modal.css';
import './css/ClassCards.css';
import './css/ClassDropdowns.css';
import './css/FullStats.css';
import { useEffect, useState } from "react";
import { getCards } from "@/services/getCards";
import { Card } from "@/types/Character";
import { Game, gameFromUrl, setGameInUrl } from "@/lib/game";


export default function Home() {
  const [currentCharacter, setCurrentCharacter] = useState('');
  // every character's card, fetched once for the card list and the stats modal
  const [cards, setCards] = useState<Card[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // null until the URL has been read, so the wrong game is never fetched first
  const [game, setGame] = useState<Game | null>(null);

  // ?game=birthright in the URL opens the site on Birthright
  useEffect(() => {
    setGame(gameFromUrl());
  }, []);

  // fetch the cards whenever the game changes
  useEffect(() => {
    if (!game) return;
    let ignore = false; // a slower, older request mustn't overwrite a newer one
    document.title = game === 'birthright' ? 'FE Birthright' : 'FE Conquest';
    async function fetchCards() {
      const new_cards = await getCards(game!);
      if (ignore) return;
      setCards(new_cards);
      setIsLoading(false);
    }
    fetchCards();
    return () => { ignore = true; };
  }, [game]);

  function switchGame(birthright: boolean) {
    const new_game: Game = birthright ? 'birthright' : 'conquest';
    setGameInUrl(new_game);
    setCurrentCharacter(''); // close the stats modal: the character may not be in the other game
    setCards([]);
    setIsLoading(true);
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
    <>
      <div className={`header ${game === 'birthright' ? 'birthright' : ''}`}>
          <h1>FIRE EMBLEM: {game === 'birthright' ? 'BIRTHRIGHT' : 'CONQUEST'}</h1>
          <p>click a character card to see full character info</p>
          <label className="game-switch">
            <input type="checkbox"
              checked={game === 'birthright'}
              disabled={!game}
              onChange={e => switchGame(e.target.checked)}
            />
            Birthright
          </label>
      </div>
      <FullStats cards={cards} game={game ?? 'conquest'} character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
      <Cards cards={cards} isLoading={isLoading} character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
    </>
  );
}
