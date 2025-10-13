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


export default function Home() {
  const [currentCharacter, setCurrentCharacter] = useState('');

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
      <FullStats character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
      <Cards character={currentCharacter} setCurrentCharacter={setCurrentCharacter}/>
    </>
  );
}
