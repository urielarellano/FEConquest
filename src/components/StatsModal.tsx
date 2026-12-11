'use client'
import { getCharacter, getNextCharacter, getPrevCharacter } from '@/services/getCharacter';
import { getClasses } from '@/services/getClasses';
import { applyTalents, getTalentStat } from '@/services/applyTalents';
import { Card, Character } from '@/types/Character';
import { CharClass } from '@/types/CharClass';
import { EMPTY_CHARACTER } from '@/services/getCharacter';
import { Game } from '@/lib/game';
import { spriteFallback } from '@/lib/sprites';

import { useEffect, useRef, useState } from 'react';
import ClassBox from './ClassBox';
import TalentDropdown from './TalentDropdown';

// shown under the character's name in the detail view
const CHARACTER_NOTES: Record<string, string> = {
    Fuga: 'Revelation only',
};

interface StatsModalProps {
  cards: Card[]; // every character's card, fetched once in page.tsx
  game: Game; // which game's characters to fetch
  character: string;
  setCurrentCharacter: React.Dispatch<React.SetStateAction<string>>;
}

export default function StatsModal({ cards, game, character, setCurrentCharacter }: StatsModalProps) {
    const [characterInfo, setCharacterInfo] = useState<Character>(EMPTY_CHARACTER);
    const [classesInfo, setClassesInfo] = useState<CharClass[]>([]);
    const [motherInfo, setMotherInfo] = useState<Character>(EMPTY_CHARACTER);
    const [fatherInfo, setFatherInfo] = useState<Character>(EMPTY_CHARACTER);
    const [boon, setBoon] = useState('');
    const [bane, setBane] = useState('');
    const [loading, setLoading] = useState(false);
    const [showClasses, setShowClasses] = useState(false);
    const [showFathers, setShowFathers] = useState(false);
    const [showMothers, setShowMothers] = useState(false);

    const classesDropdownRef = useRef<HTMLDivElement>(null);
    const fathersDropdownRef = useRef<HTMLDivElement>(null);
    const mothersDropdownRef = useRef<HTMLDivElement>(null);
    const modalRef = useRef<HTMLDivElement>(null);
    const outerRef = useRef<HTMLDivElement>(null);
    const leftRightRef = useRef<HTMLDivElement>(null);

    // character info with the chosen boon/bane added (Corrin only)
    const adjustedInfo = applyTalents(characterInfo, boon, bane);

    // Kana's fixed parent is Corrin, so boon/bane is chosen for that parent instead
    const fatherHasTalents = characterInfo.isChild && !!fatherInfo.Boon;
    const motherHasTalents = characterInfo.isChild && !!motherInfo.Boon;
    const talentParent = fatherHasTalents ? 'Father' : motherHasTalents ? 'Mother' : undefined;
    const talentOwner = fatherHasTalents ? fatherInfo : motherHasTalents ? motherInfo : characterInfo;
    const adjustedFather = fatherHasTalents ? applyTalents(fatherInfo, boon, bane) : fatherInfo;
    const adjustedMother = motherHasTalents ? applyTalents(motherInfo, boon, bane) : motherInfo;

    // if a character has no sprite for a class (e.g. Beruka as a Sky Knight, or
    // Sakura as a Monk), try the other-gender class, then the default sprites
    const defaultSpriteOnError = (name: string, className: string) =>
        spriteFallback(name, cards.find(card => card.name === name)?.gender, className);

    // a parent's sprite in their starting class, for the father/mother dropdowns
    const parentSprite = (name: string) => {
        const startingClass = cards.find(card => card.name === name)?.startingClass;
        return startingClass && (
            <img src={`/sprites/${name}/${name}-${startingClass}.gif`}
                alt={`${name} ${startingClass} sprite`}
                onError={defaultSpriteOnError(name, startingClass)}
                style={{ width: 'auto', maxHeight: '24px' }}
            />
        );
    };

    // close modal
    const outerModalClick = () => {
        setCharacterInfo(EMPTY_CHARACTER);
        setClassesInfo([]);
        setMotherInfo(EMPTY_CHARACTER);
        setFatherInfo(EMPTY_CHARACTER);
        if (modalRef.current && outerRef.current && leftRightRef.current) {
            leftRightRef.current.style.display = 'none !important';
            outerRef.current.style.display = 'none';
            modalRef.current.classList.add('reverse-animation');
            // wait for the animation to finish before closing
            setTimeout(() => {

                setCurrentCharacter('');
            }, 300);
        }
    }

    // toggle classes/mothers/fathers dropdowns
    const toggleClassesDropdown = () => {
        setShowClasses(prev => {
            const next = !prev;
            if (next) {
                setShowFathers(false);
                setShowMothers(false);
            }
            return next;
        });
    };

    const toggleFathersDropdown = () => {
        setShowFathers(prev => {
            const next = !prev;
            if (next) {
                setShowClasses(false);
                setShowMothers(false);
            }
            return next;
        });
    };

    const toggleMothersDropdown = () => {
        setShowMothers(prev => {
            const next = !prev;
            if (next) {
                setShowClasses(false);
                setShowFathers(false);
            }
            return next;
        });
    };

    // handle clicks outside of dropdown menu
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const target = event.target as Node | null;
            
            const outsideClasses =
                classesDropdownRef.current &&
                target &&
                !classesDropdownRef.current.contains(target);

            const outsideFathers =
                fathersDropdownRef.current &&
                target &&
                !fathersDropdownRef.current.contains(target);

            const outsideMothers =
                mothersDropdownRef.current &&
                target &&
                !mothersDropdownRef.current.contains(target);

            // close all if clicked outside ANY open one
            if (
                (showClasses && outsideClasses) ||
                (showFathers && outsideFathers) ||
                (showMothers && outsideMothers)
            ) {
                setShowClasses(false);
                setShowFathers(false);
                setShowMothers(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showClasses, showFathers, showMothers])

    // update character info
    async function fetchNextCharacter(character_name: string) {
        if (loading) return;
        setLoading(true);
        const character_info = await getNextCharacter(character_name, game);
        if (character_info.name !== '') {
            setCharacterInfo(character_info);
            setCurrentCharacter(character_info.name);
        }
        setLoading(false);
    }
    async function fetchPrevCharacter(character_name: string) {
        if (loading) return;
        setLoading(true);
        const character_info = await getPrevCharacter(character_name, game);
        if (character_info.name !== '') {
            setCharacterInfo(character_info);
            setCurrentCharacter(character_info.name);
        }
        setLoading(false);
    }
    // get classes info
    // parameter: string with one or more classes separated by comma
    // e.g. 'Archer,Sniper,Bow Knight'
    async function fetchClassesInfo(classes: string) {
        const classes_info = await getClasses(classes);
        setClassesInfo(classes_info);
    }

    // get parent character info
    async function fetchParentInfo(parent_name: string) {
        const parent_info = await getCharacter(parent_name, game);
        if (parent_info.gender === 'M' || 
            (character === 'Kana F' && parent_info.name === 'Corrin') ||
            (character === 'Shigure' && parent_info.name === 'Corrin')) {
            setFatherInfo(parent_info);
        } else {
            setMotherInfo(parent_info);
        }
    }

    // load character info, classes info and father/mother info
    // whenever character changes
    useEffect(() => {
        setBoon('');
        setBane('');

        async function fetchData() {
            const character_info = await getCharacter(character, game);
            setCharacterInfo(character_info);

            const start_classes_string = character_info.baseClass.join(",");
            await fetchClassesInfo(start_classes_string);
            
            if (character_info.fathers.length === 1) {
                setMotherInfo(EMPTY_CHARACTER);
                await fetchParentInfo(character_info.fathers[0]);
            }
            else if (character_info.mothers.length === 1) {
                setFatherInfo(EMPTY_CHARACTER);
                await fetchParentInfo(character_info.mothers[0]);
            }
        }
        fetchData();
    }, [character, game]);


    useEffect(() => {

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowLeft") fetchPrevCharacter(character);
            if (e.key === "ArrowRight") fetchNextCharacter(character);
        };

        window.addEventListener("keydown", handleKeyDown);

        // Cleanup
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [classesInfo, character]);


    return (
    <>
    {character && (
        <>
        {characterInfo !== EMPTY_CHARACTER &&
            <div ref={leftRightRef}
                className="left-right-buttons">
                <div onClick={() => {fetchPrevCharacter(character)}}
                    className="left" 
                    tabIndex={0}
                    ref={leftRightRef}
                >
                    &#10096;
                </div>
                <div onClick={() => {fetchNextCharacter(character)}}
                    className="right" 
                    tabIndex={0}
                    ref={leftRightRef}
                >
                    &#10097;
                </div>
            </div>
        }

        <div ref={outerRef}
            className="outer-modal" 
            onClick={outerModalClick}>
        </div>

        <div className="full-stats" ref={modalRef}>
            <header className="top-bar">
                <div>
                    Close Character Info
                    <div onClick={outerModalClick}>&#10005;</div>
                </div>
            </header>

            <div className="content-area">
                {/* character fullsize art and name */}
                <section className="character-panel">
                    {characterInfo.name && (
                        <>
                        <img src={`/fullsize_art/${characterInfo.name}-fullsize.webp`}
                            alt={`${characterInfo.name} fullsize`} 
                            className="character-fullsize"
                            onError={e => {
                                // most capturables have no fullsize art: show their portrait
                                if (!e.currentTarget.src.includes('character_portraits')) {
                                    e.currentTarget.src = `/character_portraits/${characterInfo.name}.webp`;
                                }
                            }}
                        />
                        <h1 className="character-name">{characterInfo.name}</h1>
                        {CHARACTER_NOTES[characterInfo.name] && (
                            <p className="character-note">{CHARACTER_NOTES[characterInfo.name]}</p>
                        )}
                        {characterInfo.capturedIn && (
                            <p className="character-note">Captured in {characterInfo.capturedIn}</p>
                        )}
                        </>
                    )}
                </section>

                {/* set class/father/mother choices */}
                {classesInfo.length > 0 && (
                    <section className="class-info-panel">
                        <div className="class-choices">
                            {/* choose class */}
                            <div className="choose-class" ref={classesDropdownRef}>
                                <p>Set Class:</p>
                                <button className='dropdown-button'
                                    onClick={toggleClassesDropdown}>
                                    {classesInfo[0].className}<span>&#10095;</span>
                                </button>
                                {showClasses &&
                                    <div className={`dropdown-menu ${characterInfo.isChild ? '' : 'adult-dropdown'}`} >
                                        <div className="heart-sets">
                                            {/* if adult character, set heart classes */}
                                            {!characterInfo.isChild && (
                                                <>
                                                <h3 className="font-bold">Heart Sets</h3>
                                                <p onClick={() => {
                                                    toggleClassesDropdown();
                                                    fetchClassesInfo(`${characterInfo.baseClass.join(',')}`)}}
                                                    className="class-choice"
                                                >
                                                    <img 
                                                        src={`/sprites/${characterInfo.name}/${characterInfo.name}-${characterInfo.baseClass[0]}.gif`}
                                                        alt={`${characterInfo.name} ${characterInfo.baseClass[0]} sprite`}
                                                        onError={defaultSpriteOnError(characterInfo.name, characterInfo.baseClass[0])}
                                                        style={{ width: 'auto', maxHeight: '24px' }} 
                                                    /> 
                                                    <span>{'Base - ' + `${characterInfo.baseClass.join('/ ')}`}</span>
                                                </p>
                                                {Object.entries(characterInfo.heartSets).map(([start_class, classes]) => (
                                                    <p key={`${classes.join('-')}`}
                                                        onClick={() => {
                                                            toggleClassesDropdown();
                                                            fetchClassesInfo(`${classes.join(',')}`)}}
                                                        className="class-choice"
                                                    >
                                                        <img 
                                                            src={`/sprites/${characterInfo.name}/${characterInfo.name}-${classes[0]}.gif`}
                                                            onError={e => {
                                                                    e.currentTarget.src = `/sprites/default_sprites/${characterInfo.gender}-${classes[0]}.gif`
                                                            }}
                                                            alt={`${characterInfo.name} ${classes[0]} sprite`}
                                                            style={{ width: 'auto', maxHeight: '24px' }} 
                                                        /> 
                                                        <span>{`${classes.join('/ ')}`}</span>
                                                    </p>
                                                ))}
                                                </>
                                            )}
                                            {/* if child character, set parent classes */}
                                            {characterInfo.isChild && (
                                                <>
                                                <h3 className="font-bold">Parent (Heart) Sets</h3>
                                                <p onClick={() => {
                                                    toggleClassesDropdown();
                                                    fetchClassesInfo(`${characterInfo.baseClass.join(',')}`)}}
                                                    className='class-choice'
                                                >
                                                    <img 
                                                        src={`/sprites/${characterInfo.name}/${characterInfo.name}-${characterInfo.baseClass[0]}.gif`}
                                                        alt={`${characterInfo.name} ${characterInfo.baseClass[0]} sprite`}
                                                        onError={defaultSpriteOnError(characterInfo.name, characterInfo.baseClass[0])}
                                                        style={{ width: 'auto', maxHeight: '24px' }} 
                                                    />
                                                    <span>{'Base - ' + `${characterInfo.baseClass.join('/ ')}`}</span>
                                                </p>
                                                {Object.entries(characterInfo.heartSets).map(([parent_name, classes]) => (
                                                    <p key={parent_name}
                                                        onClick={() => {
                                                            fetchParentInfo(parent_name);
                                                            toggleClassesDropdown();
                                                            fetchClassesInfo(`${classes.join(',')}`)}}
                                                        className='class-choice'
                                                    >
                                                        <img 
                                                            src={`/sprites/${parent_name}/${parent_name}-${classes[0]}.gif`}
                                                            alt={`${parent_name} ${classes[0]} sprite`}
                                                            onError={defaultSpriteOnError(parent_name, classes[0])}
                                                            style={{ width: 'auto', maxHeight: '24px' }} 
                                                        /> 
                                                        <span><b>{parent_name}</b>{' - ' + classes.join('/ ')}</span>
                                                    </p>
                                                ))}
                                                </>
                                            )}
                                        </div>

                                        <div className="partner-sets">
                                            <h3 className="font-bold">Partner Sets</h3>
                                            {Object.entries(characterInfo.partnerSets).map(([partner_name, classes]) => (
                                                <p key={partner_name}
                                                    onClick={() => {
                                                        toggleClassesDropdown();
                                                        fetchClassesInfo(`${classes.join(',')}`)}}
                                                    className="class-choice"
                                                >
                                                    <img 
                                                        src={`/sprites/${partner_name}/${partner_name}-${classes[0]}.gif`}
                                                        alt={`${partner_name} ${classes[0]} sprite`}
                                                        onError={defaultSpriteOnError(partner_name, classes[0])}
                                                        style={{ width: 'auto', maxHeight: '24px' }} 
                                                    />
                                                    <span><b>{partner_name}</b>{' - ' + classes.join('/ ')}</span>
                                                </p>
                                            ))}
                                        </div>

                                        <div className="buddy-sets">
                                            <h3 className="font-bold">Buddy Sets</h3>
                                            {Object.entries(characterInfo.buddySets).map(([buddy_name, classes]) => (
                                                <p  key={buddy_name}
                                                    onClick={() => {
                                                        toggleClassesDropdown();
                                                        fetchClassesInfo(`${classes.join(',')}`)}}
                                                    className="class-choice"
                                                >
                                                    <img 
                                                        src={`/sprites/${buddy_name}/${buddy_name}-${classes[0]}.gif`}
                                                        alt={`${buddy_name} ${classes[0]} sprite`}
                                                        onError={defaultSpriteOnError(buddy_name, classes[0])}
                                                        style={{ width: 'auto', maxHeight: '24px' }} 
                                                    />
                                                    <span><b>{buddy_name}</b>{' - ' + classes.join('/ ')}</span>
                                                </p>
                                            ))}
                                        </div>
                                    </div>
                                }
                            </div>

                            {/* choose father/mother (not Kana's Corrin parent, who can't change) */}
                            {characterInfo.isChild && (
                            <>
                                {/* set father */}
                                {!fatherHasTalents && (
                                <div className="choose-father" ref={fathersDropdownRef}>
                                    <p>Father:</p>
                                    <button className='dropdown-button'
                                        onClick={toggleFathersDropdown}>
                                        {fatherInfo.name || 'None'}<span>&#10095;</span>
                                    </button>
                                    {showFathers && (
                                        <div className="dropdown-menu father-dropdown-menu">
                                            <h3 className='font-bold'>Fathers</h3>
                                            {characterInfo.fathers.map(father => (
                                                <p key={father}
                                                    onClick={() => {
                                                        toggleFathersDropdown();
                                                        fetchParentInfo(father)}}
                                                    className='class-choice'
                                                >
                                                    {parentSprite(father)}
                                                    <span>{father}</span>
                                                </p>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                )}

                                {/* set mother */}
                                {!motherHasTalents && (
                                <div className="choose-mother" ref={mothersDropdownRef}>
                                    <p>Mother:</p>
                                    <button className='dropdown-button'
                                        onClick={toggleMothersDropdown}>
                                        {motherInfo.name || 'None'}<span>&#10095;</span>
                                    </button>
                                    {showMothers && (
                                        <div className="dropdown-menu mother-dropdown-menu">
                                            <h3 className="font-bold">Mothers</h3>
                                            {characterInfo.mothers.map(mother => (
                                                <p key={mother} 
                                                    onClick={() => {
                                                        toggleMothersDropdown();
                                                        fetchParentInfo(mother)}}
                                                    className='class-choice'
                                                >
                                                    {parentSprite(mother)}
                                                    <span>{mother}</span>
                                                </p>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                )}
                            </>
                            )}

                            {/* choose boon/bane (Corrin, or Kana's Corrin parent) */}
                            {talentOwner.Boon && talentOwner.Bane && (
                            <>
                                <TalentDropdown label="Boon"
                                    parent={talentParent}
                                    talents={talentOwner.Boon}
                                    selected={boon}
                                    blockedStat={getTalentStat(talentOwner.Bane[bane])}
                                    onSelect={setBoon}
                                />
                                <TalentDropdown label="Bane"
                                    parent={talentParent}
                                    talents={talentOwner.Bane}
                                    selected={bane}
                                    blockedStat={getTalentStat(talentOwner.Boon[boon])}
                                    onSelect={setBane}
                                />
                            </>
                            )}
                        </div>

                        {/* class cards */}
                        <div className="class-cards">
                            <div className="base">
                                <p>Base Class</p>
                                <ClassBox characterInfo={adjustedInfo} 
                                    classInfo={classesInfo[0]}
                                    fatherInfo={adjustedFather}
                                    motherInfo={adjustedMother}
                                    boon={boon}
                                    bane={bane}
                                />
                            </div>
                            <div className="promotions">
                                {classesInfo[1] && (
                                <>
                                    <p>Class Promotions</p>
                                    <div className="promotion-boxes">

                                        <ClassBox characterInfo={adjustedInfo} 
                                            classInfo={classesInfo[1]}
                                            fatherInfo={adjustedFather}
                                            motherInfo={adjustedMother}
                                            boon={boon}
                                            bane={bane}
                                        />
                                    
                                        {classesInfo[2] && (<ClassBox characterInfo={adjustedInfo} 
                                            classInfo={classesInfo[2]}
                                            fatherInfo={adjustedFather}
                                            motherInfo={adjustedMother}
                                            boon={boon}
                                            bane={bane}
                                        />)}
                                    </div>
                                </>
                                )} 
                            </div>
                        </div>
                    </section>
                )}
            </div>
        </div>
        </>
    )}
    </>
  )
}

// onClick={() => fetchParentInfo('Selena')}
// <ClassDetails characterInfo={characterInfo} classesInfo={classesInfo}/>
// http://localhost:4000/classes?names=