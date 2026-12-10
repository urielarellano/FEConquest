import { useEffect, useRef, useState } from 'react';
import { Talent } from '@/types/Character';
import { getTalentStat } from '@/services/applyTalents';

interface TalentDropdownProps {
    label: 'Boon' | 'Bane';
    parent?: 'Father' | 'Mother'; // Kana only: the talents are their Corrin parent's
    talents: Record<string, Talent>;
    selected: string; // '' means none
    blockedStat?: string; // stat already used by the other dropdown
    onSelect: (name: string) => void;
}

// dropdown to choose Corrin's boon or bane (or Kana's Corrin parent's)
export default function TalentDropdown({ label, parent, talents, selected, blockedStat, onSelect }: TalentDropdownProps) {
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // close when clicking outside of the dropdown
    useEffect(() => {
        if (!open) return;
        function handleClickOutside(event: MouseEvent) {
            if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false);
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    const choose = (name: string) => {
        onSelect(name);
        setOpen(false);
    };

    return (
        <div className={`choose-talent choose-${label.toLowerCase()} ${parent ? 'parent-talent' : ''}`} ref={dropdownRef}>
            <p>{parent ? `${parent}'s ` : ''}{label}:</p>
            <button className="dropdown-button" onClick={() => setOpen(prev => !prev)}>
                {selected || 'None'}<span>&#10095;</span>
            </button>
            {open && (
                <div className="dropdown-menu talent-dropdown-menu">
                    <h3 className="font-bold">{label}s</h3>
                    <p className="class-choice" onClick={() => choose('')}>&#10146; None</p>
                    {Object.entries(talents).map(([name, talent]) => {
                        const blocked = getTalentStat(talent) === blockedStat;
                        return (
                            <p key={name}
                                className={`class-choice ${blocked ? 'blocked-choice' : ''}`}
                                aria-disabled={blocked}
                                title={blocked ? 'Boon and bane must be different stats' : undefined}
                                onClick={() => { if (!blocked) choose(name); }}
                            >
                                &#10146; {name}
                            </p>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
