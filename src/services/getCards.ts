import axios from 'axios';
import { Card } from "@/types/Character";
import { Game, gameQuery } from '@/lib/game';
 
// return an array of Card objects (all character cards)
export async function getCards(game: Game): Promise<Card[]> {
    try {
        const response = await axios.get<Card[]>(`/api/characters/cards${gameQuery(game)}`);
        const data = response.data;

        const cards: Card[] = data.map(card => {
                return {
                    name: card.name,
                    gender: card.gender,
                    isChild: card.isChild,
                    fathers: card.fathers,
                    mothers: card.mothers,
                    startingClass: card.startingClass,
                    startLevel: card.startLevel,
                    baseStats: {
                        HP: card.baseStats.HP,
                        Str: card.baseStats.Str,
                        Mag: card.baseStats.Mag,
                        Skl: card.baseStats.Skl,
                        Spd: card.baseStats.Spd,
                        Lck: card.baseStats.Lck,
                        Def: card.baseStats.Def,
                        Res: card.baseStats.Res,
                        Mov: card.baseStats.Mov,
                    },
                    growthRates: {
                        HP: card.growthRates.HP,
                        Str: card.growthRates.Str,
                        Mag: card.growthRates.Mag,
                        Skl: card.growthRates.Skl,
                        Spd: card.growthRates.Spd,
                        Lck: card.growthRates.Lck,
                        Def: card.growthRates.Def,
                        Res: card.growthRates.Res,
                    },
                    startingClassGrowthRates: {
                        HP: card.startingClassGrowthRates.HP,
                        Str: card.startingClassGrowthRates.Str,
                        Mag: card.startingClassGrowthRates.Mag,
                        Skl: card.startingClassGrowthRates.Skl,
                        Spd: card.startingClassGrowthRates.Spd,
                        Lck: card.startingClassGrowthRates.Lck,
                        Def: card.startingClassGrowthRates.Def,
                        Res: card.startingClassGrowthRates.Res,
                    },
                    startingWeapons: card.startingWeapons
                }
        })
        return cards;
    } catch(err) {
        console.log(err);
        return [];
    }
}