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
});

const Character = mongoose.models.Character || mongoose.model('Character', characterSchema, 'new-characters');
export default Character;