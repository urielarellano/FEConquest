import { StatBonus } from './Character';

export type CharClass = {
    className: string;
    weapons: Record<string, string>;
    skills: Record<string, string[]>;
    classGrowthRates: {
        HP: string;
        Str: string;
        Mag: string;
        Skl: string;
        Spd: string;
        Lck: string;
        Def: string;
        Res: string;
    };
    classMaxStats: {
        HP: string;
        Str: string;
        Mag: string;
        Skl: string;
        Spd: string;
        Lck: string;
        Def: string;
        Res: string;
        Mov: string;
    };
    pairUpBonus?: StatBonus;
}