import mongoose from 'mongoose';

const classSchema = new mongoose.Schema({
    className: { type: String, alias: 'class' },
    weapons: {
        type: Object,
        default: {}
    },
    skills: {
        type: Map,
        of: [String]
    },
    classGrowthRates: {
        HP: String,
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String,
    },
    classMaxStats: {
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
    pairUpBonus: {
        HP: String,
        Str: String,
        Mag: String,
        Skl: String,
        Spd: String,
        Lck: String,
        Def: String,
        Res: String,
        Mov: String
    }
});


const Class = mongoose.models.Class || mongoose.model('Class', classSchema, 'classes');
export default Class;