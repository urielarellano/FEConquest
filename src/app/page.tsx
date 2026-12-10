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


export default function Home() {
  const [currentCharacter, setCurrentCharacter] = useState('');
  // every character's card, fetched once for the card list and the stats modal
  const [cards, setCards] = useState<Card[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchCards() {
      setCards(await getCards());
      setIsLoading(false);
    }
    fetchCards();
  }, []);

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
      <div className="header">
          <h1>FIRE EMBLEM: CONQUEST</h1>
          <p>click a character card to see full character info</p>
      </div>
      <FullStats cards={cards} character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
      <Cards cards={cards} isLoading={isLoading} character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
    </>
  );
}
