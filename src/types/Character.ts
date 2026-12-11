export type Card = {
    name: string;
    gender: string;
    isChild: boolean;
    fathers: string[];
    mothers: string[];

    startingClass: string;
    startLevel: string;
    baseStats: {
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
    growthRates: {
        HP: string;
        Str: string;
        Mag: string;
        Skl: string;
        Spd: string;
        Lck: string;
        Def: string;
        Res: string;
    };
    startingClassGrowthRates: {
        HP: string;
        Str: string;
        Mag: string;
        Skl: string;
        Spd: string;
        Lck: string;
        Def: string;
        Res: string;
    };
    startingWeapons: Record<string, string>;
}

// stat changes from one of Corrin's boons or banes
export type Talent = {
    baseStats: Record<'HP' | 'Str' | 'Mag' | 'Skl' | 'Spd' | 'Lck' | 'Def' | 'Res', string>;
    growthRates: Record<'HP' | 'Str' | 'Mag' | 'Skl' | 'Spd' | 'Lck' | 'Def' | 'Res', string>;
    maxStats: Record<'Str' | 'Mag' | 'Skl' | 'Spd' | 'Lck' | 'Def' | 'Res', string>;
};

// a pair up bonus for each stat, e.g. { Str: '+3', Mag: '0', ... }
export type StatBonus = Record<'HP' | 'Str' | 'Mag' | 'Skl' | 'Spd' | 'Lck' | 'Def' | 'Res' | 'Mov', string>;

// a character's own pair up bonus at each support rank
export type PairUpRanks = Record<'C' | 'B' | 'A' | 'S', StatBonus>;

// Corrin's pair up data depends on boon and bane, key: bane, then boon
// e.g. pairUpRanks['Weak (Str)']['Calm (Res)']
export type ByTalent<T> = Record<string, Record<string, T>>;

export type Character = {
    name: string;
    gender: string;
    isChild: boolean;
    fathers: string[];
    mothers: string[];

    personalSkill: Record<string, string[]>; // key: skill name, value: array of strings
    growthRates: {
        HP: string;
        Str: string;
        Mag: string;
        Skl: string;
        Spd: string;
        Lck: string;
        Def: string;
        Res: string;
    };
    maxStats: {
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

    baseClass: string[];
    heartSets: Record<string, string[]>;
    partnerSets: Record<string, string[]>;
    buddySets: Record<string, string[]>;

    // only Corrin and Corrin M have these, key: name e.g. 'Robust (HP)'
    Boon?: Record<string, Talent>;
    Bane?: Record<string, Talent>;

    // adults only (children's comes from their parents), not counting the class
    // Corrin and Corrin M's are ByTalent
    pairUpSBonus?: StatBonus | ByTalent<StatBonus>;
    pairUpRanks?: PairUpRanks | ByTalent<PairUpRanks>;

    // capturables only, e.g. 'Paralogue 2 - Dragon Blood'
    capturedIn?: string;
};
