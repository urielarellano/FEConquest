import { Character } from "@/types/Character"
import { CharClass } from "@/types/CharClass"
import { useEffect } from "react";

interface ClassBoxProps {
    characterInfo: Character;
    classInfo: CharClass;
    fatherInfo: Character;
    motherInfo: Character;
}

export default function ClassBox({ characterInfo, classInfo, fatherInfo, motherInfo }: ClassBoxProps ) {
    

    // take in character growthRates
    // add class growthRates and return as Record<string, string>
    const addGrowthRates = (char_info: typeof characterInfo.growthRates, class_info: typeof classInfo.classGrowthRates) => {
        const final_rates: Record<string, string> = {};
        for (const stat of Object.keys(char_info) as (keyof typeof char_info)[]) {
            console.log('--------', stat, '---------');
            
            let base = parseInt(char_info[stat], 10);
            console.log('real base: ', base);
            if (characterInfo.isChild && 
                characterInfo.fathers.length === 1 &&
                motherInfo.name !== '') {
                console.log(motherInfo.name);
                //console.log(characterInfo.name, ' child growth rates: ', base);
                const mother_base = parseInt(motherInfo.growthRates[stat], 10);
                //console.log('mother growth rates: ', mother_base);
                base = Math.floor((base + mother_base) / 2);
                //console.log('true child growth rates: ', base);
            } else if (characterInfo.isChild && 
                    characterInfo.mothers.length === 1 &&
                    fatherInfo.name !== '') {
                console.log(fatherInfo.name)
                //console.log('child growth rates: ', base);
                const father_base = parseInt(fatherInfo.growthRates[stat], 10);
                //console.log('father growth rates: ', father_base);
                base = Math.floor((base + father_base) / 2);
                //console.log(characterInfo.name, ' true child growth rates: ', base);
            }

            const bonus = parseInt(class_info[stat], 10);
            const final_rate = base + bonus;
            console.log('base: ', base);
            console.log('bonus: ', bonus);
            final_rates[stat] = final_rate.toString();
        }
        return final_rates
    }

    // take in character maxStats
    // add class maxStats and return as Record<string, string>
    const addMaxStats = (char_info: typeof characterInfo.maxStats, class_info: typeof classInfo.classMaxStats) => {
        const final_rates: Record<string, string> = {};
        for (const stat of Object.keys(char_info) as (keyof typeof class_info)[]) {
            
            const base = parseInt(class_info[stat], 10);
            const bonus = Number(char_info[stat] || "0");
            //console.log(stat, ' | class max stat: ', base, ' || char stat modifier: ', bonus);
            let final_rate = base + bonus;

            if (characterInfo.isChild) {
                const mother_bonus = Number(motherInfo.maxStats[stat] || '0');
                const father_bonus = Number(fatherInfo.maxStats[stat] || '0');
                final_rate += mother_bonus + father_bonus;
            }

            final_rates[stat] = final_rate.toString();
        }
        return final_rates
    }

    let final_growth_rates = addGrowthRates(characterInfo.growthRates, classInfo.classGrowthRates);
    let final_max_stats = addMaxStats(characterInfo.maxStats, classInfo.classMaxStats);
    
    useEffect(() => {
        final_growth_rates = addGrowthRates(characterInfo.growthRates, classInfo.classGrowthRates);
        final_max_stats = addMaxStats(characterInfo.maxStats, classInfo.classMaxStats);
    }, [fatherInfo, motherInfo])
    

    return (
        <div className="class-box">
            <h1 className="class-title">
                <img src={`/sprites/${characterInfo.name}/${characterInfo.name}-${classInfo.className}.gif`}
                    onError={e => {
                            e.currentTarget.src = `/sprites/default_sprites/${characterInfo.gender}-${classInfo.className}.gif`
                    }}
                    className='sprite'
                    alt="base class name" 
                />
                <div>{classInfo.className}</div>
            </h1>

            <div className="weapon-ranks">
                {Object.entries(classInfo.weapons).map(([weaponName, rank]) => (
                    <div key={weaponName}>
                        <div className='weapon-max-rank-text'>
                            <img src={`/weapon_sprites/FE14_${weaponName}.png`} 
                                className='weapon-icon'
                                alt={weaponName}
                                key={weaponName} />
                            <p>Max Rank:</p>
                        </div>
                        <div className="weapon-letter">{rank}</div>
                    </div>
                ))}
            </div>

            <div className="skill-list">
                {(() => {
                    const [skillName, [desc, icon]] = Object.entries(characterInfo.personalSkill)[0];
                    return (
                        <div className="skill"
                            key={skillName}
                        >
                            <div>Personal</div>
                            <div className="skill-sprite">
                                <p>→</p>
                                <img src={icon} />
                            </div>
                            <div className="skill-description">
                                <div className="skill-name">{skillName}</div>
                                <div>{desc}</div>
                            </div>
                        </div>
                    )
                })()}
                
                {Object.entries(classInfo.skills).map(([skillName, [level, desc, icon]]) => (
                    <div className="skill"
                        key={skillName}>
                        <div>Lv. {level}</div>
                        <div className="skill-sprite">
                            <p>→</p>
                            <img src={icon} alt="merp" />
                        </div>
                        <div className="skill-description">
                            <div className="skill-name">{skillName}</div>
                            <div>{desc}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="full-growth-rates">
                <p>Growth rates</p>
                <table>
                    <thead>
                        <tr>
                            <td>HP</td>
                            <td>Str</td>
                            <td>Mag</td>
                            <td>Skl</td>
                            <td>Spd</td>
                            <td>Lck</td>
                            <td>Def</td>
                            <td>Res</td>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>{ final_growth_rates.HP }%</td>
                            <td>{ final_growth_rates.Str }%</td>
                            <td>{ final_growth_rates.Mag }%</td>
                            <td>{ final_growth_rates.Skl }%</td>
                            <td>{ final_growth_rates.Spd }%</td>
                            <td>{ final_growth_rates.Lck }%</td>
                            <td>{ final_growth_rates.Def }%</td>
                            <td>{ final_growth_rates.Res }%</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div className="max-stats">
                <p>Max stats</p>
                <table>
                    <thead>
                        <tr>
                            <td>HP</td>
                            <td>Str</td>
                            <td>Mag</td>
                            <td>Skl</td>
                            <td>Spd</td>
                            <td>Lck</td>
                            <td>Def</td>
                            <td>Res</td>
                            <td>Mov</td>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>{final_max_stats.HP}</td>
                            <td>{final_max_stats.Str}</td>
                            <td>{final_max_stats.Mag}</td>
                            <td>{final_max_stats.Skl}</td>
                            <td>{final_max_stats.Spd}</td>
                            <td>{final_max_stats.Lck}</td>
                            <td>{final_max_stats.Def}</td>
                            <td>{final_max_stats.Res}</td>
                            <td>{final_max_stats.Mov}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

        </div>
  )
}
