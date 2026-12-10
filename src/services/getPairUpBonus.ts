import { ByTalent, Character, PairUpRanks, StatBonus } from '@/types/Character';
import { CharClass } from '@/types/CharClass';

const STATS: (keyof StatBonus)[] = ['HP', 'Str', 'Mag', 'Skl', 'Spd', 'Lck', 'Def', 'Res', 'Mov'];

export type PairUpResult = {
    bonus: StatBonus;
    note: string; // what isn't counted yet, '' if nothing
};

// Corrin's data is keyed by bane, then boon, instead of by stat or rank
const isByTalent = <T extends object>(data: T | ByTalent<T>, key: string): data is ByTalent<T> =>
    !(key in data);

// a character's own S support bonus, undefined if it depends on a boon/bane that isn't chosen
function getOwnBonus(character: Character, boon: string, bane: string): StatBonus | undefined {
    const data = character.pairUpSBonus;
    if (!data) return undefined;
    if (isByTalent(data, 'HP')) return data[bane]?.[boon];
    return data;
}

// a parent's bonus per rank, undefined for a child parent (Shigure)
// or a Corrin parent whose boon/bane isn't chosen
function getRanks(parent: Character, boon: string, bane: string): PairUpRanks | undefined {
    const data = parent.pairUpRanks;
    if (!data) return undefined;
    if (isByTalent(data, 'C')) return data[bane]?.[boon];
    return data;
}

// the S support pair up bonus this character gives in this class:
// the class bonus plus the character's own bonus.
// A child's own bonus is father's C + mother's B + father's A + mother's S.
export function getPairUpBonus(
    character: Character,
    charClass: CharClass,
    father: Character,
    mother: Character,
    boon: string,
    bane: string,
): PairUpResult {
    const parts: (StatBonus | undefined)[] = [charClass.pairUpBonus];
    const notes: string[] = [];

    if (!character.isChild) {
        const own = getOwnBonus(character, boon, bane);
        if (own) parts.push(own);
        else if (character.Boon) notes.push('choose a boon and bane');
    } else {
        for (const [parent, label, ranks] of [
            [father, 'father', ['C', 'A']],
            [mother, 'mother', ['B', 'S']],
        ] as const) {
            const parentRanks = getRanks(parent, boon, bane);
            if (parentRanks) parts.push(...ranks.map(rank => parentRanks[rank]));
            else if (parent.name === '') notes.push(`choose a ${label}`);
            else if (parent.Boon) notes.push(`choose ${parent.name}'s boon and bane`);
            else notes.push(`${parent.name}'s bonus not included`);
        }
    }

    const bonus = {} as StatBonus;
    for (const stat of STATS) {
        const total = parts.reduce((sum, part) => sum + Number(part?.[stat] || '0'), 0);
        bonus[stat] = total > 0 ? `+${total}` : '0';
    }
    return { bonus, note: notes.join(', ') };
}
