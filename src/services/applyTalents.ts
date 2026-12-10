import { Character, Talent } from '@/types/Character';

// add two stats stored as strings, e.g. '45' + '-10' = '35'
const addStats = (stat: string | undefined, change: string) =>
    (Number(stat || '0') + Number(change)).toString();

// the stat a boon/bane is for (the only one whose base value changes)
export function getTalentStat(talent?: Talent): string | undefined {
    if (!talent) return undefined;
    return Object.entries(talent.baseStats).find(([, change]) => Number(change) !== 0)?.[0];
}

// return a copy of the character with the chosen boon and bane
// added to their growth rates and max stats
export function applyTalents(character: Character, boon: string, bane: string): Character {
    const talents = [character.Boon?.[boon], character.Bane?.[bane]];
    const growthRates = { ...character.growthRates };
    const maxStats = { ...character.maxStats };

    for (const talent of talents) {
        if (!talent) continue;
        for (const stat of Object.keys(talent.growthRates) as (keyof Talent['growthRates'])[]) {
            growthRates[stat] = addStats(growthRates[stat], talent.growthRates[stat]);
        }
        for (const stat of Object.keys(talent.maxStats) as (keyof Talent['maxStats'])[]) {
            maxStats[stat] = addStats(maxStats[stat], talent.maxStats[stat]);
        }
    }
    return { ...character, growthRates, maxStats };
}
