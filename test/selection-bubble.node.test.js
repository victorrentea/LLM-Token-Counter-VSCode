// node --test test/selection-bubble.node.test.js  (pure parts, no VS Code)
const test = require('node:test');
const assert = require('node:assert');
const { formatTokens, placement, bubbleSvg } = require('../src/selection-bubble');

test('formatTokens', () => {
    assert.strictEqual(formatTokens(0), '0 tok');
    assert.strictEqual(formatTokens(11), '11 tok');
    assert.strictEqual(formatTokens(999), '999 tok');
    assert.strictEqual(formatTokens(1000), '1k tok');
    assert.strictEqual(formatTokens(1080), '1.1k tok');
    assert.strictEqual(formatTokens(9949), '9.9k tok');
    assert.strictEqual(formatTokens(9950), '10k tok');
    assert.strictEqual(formatTokens(12400), '12k tok');
});

test('placement follows the selection direction', () => {
    assert.strictEqual(placement(10, false, 0, 40), 'below');
    assert.strictEqual(placement(10, true, 0, 40), 'above');
});

test('placement flips at the viewport edges', () => {
    assert.strictEqual(placement(39, false, 0, 40), 'above');
    assert.strictEqual(placement(40, false, 0, 40), 'above');
    assert.strictEqual(placement(5, true, 5, 40), 'below');
    assert.strictEqual(placement(0, true, 0, 40), 'below');
});

test('bubble svg holds the label and widens with it', () => {
    const a = bubbleSvg('11 tok'), b = bubbleSvg('1.1k tok');
    assert.match(a.svg, />11 tok<\/text>/);
    assert.ok(b.width > a.width);
});

test('placement centers the bubble when the cursor is off screen', () => {
    assert.strictEqual(placement(100, false, 0, 40), 'center');
    assert.strictEqual(placement(3, true, 10, 40), 'center');
    assert.strictEqual(placement(20, false, 0, 40, false), 'center'); // inside a fold
});
