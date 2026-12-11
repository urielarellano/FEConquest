import axios from 'axios';
import { Character } from "@/types/Character";
import { Game, gameQuery } from '@/lib/game';

export const EMPTY_CHARACTER: Character = {
    name: '',
    gender: '',
    isChild: false,
    fathers: [],
    mothers: [],
    personalSkill: {},
    growthRates: {
        HP: '0',
        Str: '0',
        Mag: '0',
        Skl: '0',
        Spd: '0',
        Lck: '0',
        Def: '0',
        Res: '0',
    },
    maxStats: {
        HP: '0',
        Str: '0',
        Mag: '0',
        Skl: '0',
        Spd: '0',
        Lck: '0',
        Def: '0',
        Res: '0',
        Mov: '0'
    },
    baseClass: [],
    heartSets: {},
    partnerSets: {},
    buddySets: {}
};

// parameters: name of character as a string, and which game's characters to look in
// returns a Character object
export async function getCharacter(character_name: string, game: Game): Promise<Character> {
    try {
        const response = await axios.get<Character>(`/api/characters/${character_name}${gameQuery(game)}`);
        const data = response.data;

        const character: Character = {
            name: data.name,
            gender: data.gender,
            isChild: data.isChild,
            fathers: data.fathers,
            mothers: data.mothers,

            personalSkill: data.personalSkill,
            growthRates: {
                HP: data.growthRates.HP,
                Str: data.growthRates.Str,
                Mag: data.growthRates.Mag,
                Skl: data.growthRates.Skl,
                Spd: data.growthRates.Spd,
                Lck: data.growthRates.Lck,
                Def: data.growthRates.Def,
                Res: data.growthRates.Res,
            },
            maxStats: {
                HP: data.maxStats.HP,
                Str: data.maxStats.Str,
                Mag: data.maxStats.Mag,
                Skl: data.maxStats.Skl,
                Spd: data.maxStats.Spd,
                Lck: data.maxStats.Lck,
                Def: data.maxStats.Def,
                Res: data.maxStats.Res,
                Mov: '0'
            },
            baseClass: data.baseClass,
            heartSets: data.heartSets,
            partnerSets: data.partnerSets,
            buddySets: data.buddySets,
            Boon: data.Boon,
            Bane: data.Bane,
            pairUpSBonus: data.pairUpSBonus,
            pairUpRanks: data.pairUpRanks,
            capturedIn: data.capturedIn
        }
        return character;
    } catch(err) {
        console.log(err);
        return EMPTY_CHARACTER;
    }
}

export async function getPrevCharacter(character_name: string, game: Game): Promise<Character> {
    try {
        return getCharacter(`${character_name}/prev`, game)
    } catch (err) {
        return EMPTY_CHARACTER;
    }
}

export async function getNextCharacter(character_name: string, game: Game): Promise<Character> {
    try {
        return getCharacter(`${character_name}/next`, game)
    } catch (err) {
        return EMPTY_CHARACTER;
    }
}