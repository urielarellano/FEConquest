// Which game's characters the site shows. Conquest is the default;
// Birthright is chosen with ?game=birthright in the page URL.
export type Game = 'conquest' | 'birthright';

// the query string to add to /api/characters requests
export function gameQuery(game: Game): string {
    return game === 'birthright' ? '?game=birthright' : '';
}

// read the game from the page URL (browser only)
export function gameFromUrl(): Game {
    const game = new URLSearchParams(window.location.search).get('game');
    return game === 'birthright' ? 'birthright' : 'conquest';
}

// put the game in the page URL without reloading, so the link stays on that game
export function setGameInUrl(game: Game) {
    const url = new URL(window.location.href);
    if (game === 'birthright') url.searchParams.set('game', 'birthright');
    else url.searchParams.delete('game');
    window.history.replaceState(null, '', url);
}
