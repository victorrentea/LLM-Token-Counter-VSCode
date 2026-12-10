// A small bubble at the cursor saying how many tokens the selection has, so the count is
// read where the eyes already are instead of in a corner of the status bar.
//
// It sits on the line next to the cursor, outside the selection: below when the selection
// was made downward (the cursor is at its end), above when made upward. Near the top or the
// bottom of the viewport it flips, so it never ends up off screen. When the cursor is off
// screen altogether (selected, then scrolled away), it sits in the middle of the editor.
//
// Rendering: a zero-width `before` attachment at the cursor whose CSS is pushed out of the
// line with `position: absolute` (through the `textDecoration` value, the only free-form CSS a
// decoration takes). Absolutely positioned, it moves no text; `top/bottom: 100%` of the
// `.view-line` puts it on the next/previous line, and its left edge stays at the cursor.
// The bubble itself is an SVG file (Clawd + the count), cached per label in global storage:
// a `contentText` can't carry an icon, and data: URIs aren't reliably served to decorations.

const fs = require('fs');
const path = require('path');

const CLAWD = [
    '...############...',
    '...##.######.##...',
    '.################.',
    '...############...',
    '....#.#....#.#....',
];
const CLAWD_COLOR = '#D97757';
const SCALE = 1.5; // drawn in 20px-high units, shown 50% bigger

/** 11 → "11 tok", 1080 → "1.1k tok", 12400 → "12k tok". */
function formatTokens(count) {
    if (count < 1000) return `${count} tok`;
    if (count < 9950) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k tok`;
    return `${Math.round(count / 1000)}k tok`;
}

/**
 * 'below' or 'above' the cursor line, or 'center' when the cursor is off screen.
 * @param {number} cursorLine
 * @param {boolean} reversed  selection made upward (cursor at its start)
 * @param {number} firstVisible first line on screen
 * @param {number} lastVisible  last line on screen
 * @param {boolean} [onScreen]  false when the cursor line is in none of the visible ranges
 */
function placement(cursorLine, reversed, firstVisible, lastVisible, onScreen = true) {
    if (!onScreen || cursorLine < firstVisible || cursorLine > lastVisible) return 'center';
    let side = reversed ? 'above' : 'below';
    if (side === 'below' && cursorLine >= lastVisible - 1) side = 'above';
    if (side === 'above' && cursorLine <= firstVisible) side = 'below';
    return side;
}

/** Estimated width of the label at 12px system UI font: digits ≈ 7px, rest ≈ 6.5px. */
function labelWidth(label) {
    let w = 0;
    for (const ch of label) w += /[0-9]/.test(ch) ? 7 : ch === ' ' || ch === '.' ? 3.5 : 6.5;
    return Math.ceil(w);
}

function bubbleSvg(label) {
    const h = 20;
    const px = 1;               // one Clawd column = 1px, one row = 2px (terminal quarter-blocks)
    const iconW = CLAWD[0].length * px;
    const iconH = CLAWD.length * 2 * px;
    const pad = 6, gap = 5;
    const w = pad + iconW + gap + labelWidth(label) + pad + 1;
    const iy = (h - iconH) / 2;
    const rects = [];
    CLAWD.forEach((row, r) => {
        for (const m of row.matchAll(/#+/g)) {
            rects.push(`<rect x="${pad + m.index * px}" y="${iy + r * 2 * px}" width="${m[0].length * px}" height="${2 * px}"/>`);
        }
    });
    const W = Math.ceil(w * SCALE), H = Math.ceil(h * SCALE);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${w} ${h}">`
        + `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="5" fill="#2b2d30" stroke="#5a5d63"/>`
        + `<g fill="${CLAWD_COLOR}" shape-rendering="crispEdges">${rects.join('')}</g>`
        + `<text x="${pad + iconW + gap}" y="14" font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif" `
        + `font-size="12" fill="#dfe1e5">${label}</text></svg>`;
    return { svg, width: W, height: H };
}

/** Writes (once) the bubble for this label and returns its file path and size. */
function bubbleFile(dir, label) {
    const { svg, width, height } = bubbleSvg(label);
    const file = path.join(dir, `bubble-x${SCALE}-${label.replace(/[^0-9a-z.]/gi, '_')}.svg`);
    if (!fs.existsSync(file)) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file, svg);
    }
    return { file, width, height };
}

/**
 * The `textDecoration` hack that lifts the attachment out of the line onto its neighbour.
 * 'center' is anchored at the start of the middle visible line: the extension API gives no
 * pixel width of the editor, and the `.view-line` box is far wider than the screen, so the
 * horizontal middle is estimated from the window width, with the editor text starting at
 * about 30% of it (sidebar + gutter), i.e. (100vw - 30vw) / 2 = 35vw from the text's left.
 */
function bubbleCss(side, width = 0) {
    if (side === 'center') {
        return `none; position: absolute; top: 50%; left: calc(35vw - ${Math.round(width / 2)}px); transform: translateY(-50%); z-index: 20; pointer-events: none; line-height: 0;`;
    }
    const vertical = side === 'below' ? 'top: calc(100% + 1px)' : 'bottom: calc(100% + 1px)';
    return `none; position: absolute; ${vertical}; z-index: 20; pointer-events: none; line-height: 0;`;
}

module.exports = { formatTokens, placement, labelWidth, bubbleSvg, bubbleFile, bubbleCss };
