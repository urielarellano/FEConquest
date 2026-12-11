import mongoose from 'mongoose';

const characterSchema = new mongoose.Schema({
    name: String,
    gender: String,
    isChild: Boolean,
    fathers: [String],
    mothers: [String],

    startingClass: String,
    startLevel: String,
    personalSkill: { 
        type: Map,
        of: [String],
        default: {}
    },
    baseStats: {
        HP: String,
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String,
        Mov: String
    },
    growthRates: {
        HP: String,
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String
    },
    startingClassGrowthRates: {
        HP: String,
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String
    },
    maxStats: {
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String
    },
    startingWeapons: {
        type: Object,
        default: {}
    },
    
    baseClass: [String],
    heartSets: {
        type: Map,
        of: [String],
        default: {}
    },
    partnerSets: {
        type: Map,
        of: [String],
        default: {}
    },
    buddySets: {
        type: Map,
        of: [String],
        default: {}
    },

    // only Corrin and Corrin M have these
    Boon: { type: Object },
    Bane: { type: Object },

    // pair up bonus at S support, not counting the class (adults only)
    // Corrin and Corrin M's are keyed by bane, then boon
    pairUpSBonus: { type: Object },
    // the same bonus split into C, B, A and S, used to work out children's
    pairUpRanks: { type: Object },

    // capturable enemies, listed after everyone else
    isCapturable: Boolean,
    capturedIn: String,
    // stats per difficulty, only for capturables with fixed stats
    difficultyStats: { type: Object },
});

// Conquest and Birthright characters share a shape but live in separate collections
const Character = mongoose.models.Character || mongoose.model('Character', characterSchema, 'new-characters');
const BirthrightCharacter = mongoose.models.BirthrightCharacter
    || mongoose.model('BirthrightCharacter', characterSchema, 'birthright-characters');

// the model for a request's ?game= value; anything but 'birthright' means Conquest
export function getCharacterModel(req) {
    const game = new URL(req.url).searchParams.get('game');
    return game === 'birthright' ? BirthrightCharacter : Character;
}

export default Character;