import type React from 'react';

// gender-locked classes and their other-gender version, e.g. a man who gets
// Sakura's class set becomes a Monk, but Sakura herself only has a Shrine Maiden sprite
const GENDER_COUNTERPARTS: Record<string, string> = {
    'Monk': 'Shrine Maiden',
    'Shrine Maiden': 'Monk',
    'Great Master': 'Priestess',
    'Priestess': 'Great Master',
    'Butler': 'Maid',
    'Maid': 'Butler',
    'Nohr Prince': 'Nohr Princess',
    'Nohr Princess': 'Nohr Prince',
};

// sprites to try in order, after /sprites/<name>/<name>-<class>.gif fails:
// the character's own sprite in the other-gender class, then the default sprites
function fallbackSprites(name: string, gender: string | undefined, className: string): string[] {
    const counterpart = GENDER_COUNTERPARTS[className];
    const sprites: string[] = [];
    if (counterpart) sprites.push(`/sprites/${name}/${name}-${counterpart}.gif`);
    if (gender) {
        sprites.push(`/sprites/default_sprites/${gender}-${className}.gif`);
        if (counterpart) sprites.push(`/sprites/default_sprites/${gender}-${counterpart}.gif`);
    }
    return sprites;
}

// onError handler for a character's class sprite: tries each fallback once, in order
export function spriteFallback(name: string, gender: string | undefined, className: string) {
    const sprites = fallbackSprites(name, gender, className);
    return (e: React.SyntheticEvent<HTMLImageElement>) => {
        // work out the next sprite from the one that just failed: React reuses
        // <img> elements between characters, so a counter on the element could be stale
        const img = e.currentTarget;
        const failed = decodeURI(new URL(img.src).pathname);
        const next = sprites.indexOf(failed) + 1; // 0 when the original sprite failed
        if (next < sprites.length) img.src = sprites[next];
    };
}

// Download every card's sprite (falling back to the default sprite, like the
// card list does) so the list can appear all at once instead of jittering as
// each GIF arrives. Resolves after timeoutMs at the latest.
export function preloadCardSprites(
    cards: { name: string; gender: string; startingClass: string }[],
    timeoutMs = 4000,
): Promise<void> {
    const loadOne = (src: string, fallback?: string) => new Promise<void>(resolve => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => {
            if (fallback) loadOne(fallback).then(resolve);
            else resolve();
        };
        img.src = src;
    });
    const all = Promise.all(cards.map(card => loadOne(
        `/sprites/${card.name}/${card.name}-${card.startingClass}.gif`,
        `/sprites/default_sprites/${card.gender}-${card.startingClass}.gif`,
    )));
    const cap = new Promise(resolve => setTimeout(resolve, timeoutMs));
    return Promise.race([all, cap]).then(() => undefined);
}
