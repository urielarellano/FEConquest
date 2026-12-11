'use client'

const SCROLL_MS = 350; // fast, but still visibly smooth

// Scrolls the page to the top quickly with an ease-out. The browser's own
// behavior: 'smooth' can be slow on a long page, so this animates it directly.
function scrollToTop() {
    const start = window.scrollY;
    // people who turn off animations in their system settings jump straight there
    if (start === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.scrollTo(0, 0);
        return;
    }
    const startTime = performance.now();
    function step(now: number) {
        const t = Math.min((now - startTime) / SCROLL_MS, 1);
        const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
        window.scrollTo(0, start * (1 - eased));
        if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

// "Back to top" button at the bottom right of the page (desktop only, see globals.css)
export default function BackToTop() {
    return (
        <button className="back-to-top" onClick={scrollToTop}
            aria-label="Back to top" title="Back to top"
        >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
                fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" strokeLinejoin="round"
            >
                <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
        </button>
    );
}
