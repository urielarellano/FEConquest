import axios from "axios";
import { CharClass } from '@/types/CharClass'
import { StatBonus } from '@/types/Character'

interface ApiClass {
    class: string;
    weapons: Record<string, string>;
    skills: Record<string, string[]>;
    classGrowthRates: Record<string, string>;
    classMaxStats: Record<string, string>;
    pairUpBonus?: StatBonus;
}
// parameter: string with classes like so: 'Archer,Sniper,Bow Knight'
// returns an array of CharClass objects
export async function getClasses(char_classes: string): Promise<CharClass[]> {
    try {
        const response = await axios.get(`/api/classes?names=${encodeURI(char_classes)}`);
        const data = response.data;

        // Create a map from class name → ApiClass
        const classMap = new Map<string, ApiClass>(
            data.map((char_class: ApiClass) => [char_class.class, char_class])
        );

        // Preserve order based on input string
        const classOrder = char_classes.split(',').map(name => name.trim());

        // Build CharClass[] in the same order
        const classes: CharClass[] = classOrder
            .map(name => classMap.get(name))
            .filter((c): c is ApiClass => !!c) // filter out any missing entries
            .map(char_class => ({
                className: char_class.class,
                weapons: char_class.weapons,
                skills: char_class.skills,
                classGrowthRates: {
                    HP: char_class.classGrowthRates.HP,
                    Str: char_class.classGrowthRates.Str,
                    Mag: char_class.classGrowthRates.Mag,
                    Skl: char_class.classGrowthRates.Skl,
                    Spd: char_class.classGrowthRates.Spd,
                    Lck: char_class.classGrowthRates.Lck,
                    Def: char_class.classGrowthRates.Def,
                    Res: char_class.classGrowthRates.Res
                },
                classMaxStats: {
                    HP: char_class.classMaxStats.HP,
                    Str: char_class.classMaxStats.Str,
                    Mag: char_class.classMaxStats.Mag,
                    Skl: char_class.classMaxStats.Skl,
                    Spd: char_class.classMaxStats.Spd,
                    Lck: char_class.classMaxStats.Lck,
                    Def: char_class.classMaxStats.Def,
                    Res: char_class.classMaxStats.Res,
                    Mov: char_class.classMaxStats.Mov
                },
                pairUpBonus: char_class.pairUpBonus
            }));

        return classes;
    } catch (err) {
        console.log(err);
        return [];
    }
}
