'use client'
import { Card } from '@/types/Character'

interface CardProps {
  cards: Card[]; // fetched once in page.tsx, shared with the stats modal
  isLoading: boolean;
  isSwitching: boolean; // switching games: the cards fade out until the new ones arrive
  character: string;
  setCurrentCharacter: React.Dispatch<React.SetStateAction<string>>;
  footer?: React.ReactNode; // shown below the cards, e.g. the mobile game switch
}

export default function Cards({ cards, isLoading, isSwitching, character, setCurrentCharacter, footer }: CardProps) {

    return (
        <div className={`cards-container ${isSwitching ? 'switching' : ''}`}>
            <h1>Character list:</h1>

            {isLoading && (
                <h2 className="loading text-center order-2">Loading...</h2>
            )}
            
            <div className="character-list">
                {cards.map(card => (
                    <div className="list-character" 
                        key={card.name}
                        onClick={() => setCurrentCharacter(card.name)}
                    >
                        <img className='sprite'
                            src={`/sprites/${card.name}/${card.name}-${card.startingClass}.gif`}
                            alt={`${card.name} sprite`}
                            onError={e => {
                                // e.g. Candace has no sprites of her own
                                if (!e.currentTarget.src.includes('default_sprites')) {
                                    e.currentTarget.src = `/sprites/default_sprites/${card.gender}-${card.startingClass}.gif`;
                                }
                            }}
                        />
                        <p>{card.name}</p>
                    </div>
                ))}
            </div>

            <div className="character-cards">
                {cards.map(card => {
                    // add class growth rates to growth rates, get final_growth_rates
                    const final_growth_rates: Record<string, string> = {};
                    for (const stat of Object.keys(card.growthRates) as (keyof typeof card.growthRates)[]) {
                        const base = parseInt(card.growthRates[stat], 10);
                        const bonus = parseInt(card.startingClassGrowthRates[stat], 10);
                        const final_rate = base + bonus;

                        final_growth_rates[stat] = final_rate.toString();
                    }

                    // set child character levels to one 
                    // and add 10 to their HP
                    if (card.isChild) {
                        card.startLevel = '1';
                        const hp = parseInt(card.baseStats.HP, 10);
                        if (hp < 10) {
                            card.baseStats.HP = (hp + 10).toString();
                        }
                    }

                    return (
                    <div className="card" 
                        key={card.name}
                        onClick={() => setCurrentCharacter(card.name)}
                    >
                        <div className="portrait">
                            <img src={`/character_portraits/${card.name}.webp`} 
                                loading="lazy"
                            />
                        </div>
                        
                        <div className="name">{card.name}</div>
                        <div className="classes">
                            <div>{card.startingClass}</div> 
                            <div>|</div> 
                            <div>Lv. {card.startLevel}</div> 
                            <div>|</div>
                            {Object.entries(card.startingWeapons)
                                .map(([weaponName, rank]) => (
                                    <img 
                                        src={`/weapon_sprites/FE14_${weaponName}.png`} 
                                        className="weapon-icon"
                                        key={weaponName}
                                    />
                            ))}
                        </div>
                        <div className="base-stats">
                            <div>Base stats:</div>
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
                                        <td>{card.baseStats.HP}</td>
                                        <td>{card.baseStats.Str}</td>
                                        <td>{card.baseStats.Mag}</td>
                                        <td>{card.baseStats.Skl}</td>
                                        <td>{card.baseStats.Spd}</td>
                                        <td>{card.baseStats.Lck}</td>
                                        <td>{card.baseStats.Def}</td>
                                        <td>{card.baseStats.Res}</td>
                                        <td>{card.baseStats.Mov}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div className="growth-rates">
                            <div>Growth rates:</div>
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
                                        <td>{final_growth_rates['HP']}%</td>
                                        <td>{final_growth_rates['Str']}%</td>
                                        <td>{final_growth_rates['Mag']}%</td>
                                        <td>{final_growth_rates['Skl']}%</td>
                                        <td>{final_growth_rates['Spd']}%</td>
                                        <td>{final_growth_rates['Lck']}%</td>
                                        <td>{final_growth_rates['Def']}%</td>
                                        <td>{final_growth_rates['Res']}%</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                    )}
                )}
            </div>

            {footer}
        </div>
    )
}
