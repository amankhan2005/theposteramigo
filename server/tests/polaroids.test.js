import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { CAPTION_LETTERS, captionSize, packProblem, polaroidLayout } from '../utils/polaroids.js';
import { printPicture, sheetGrid } from '../utils/printSheets.js';
import { profileLink } from '../utils/profileLink.js';

const near = (a, b, by = 0.011) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const settings = { packSize: 40, captions: true, captionMax: 25 };
const print = (id, copies, caption = '') => ({ public_id: id, copies, caption });
const uploads = new Map([['a', {}], ['b', {}]]);

test('the photo is square, with a thick strip at the bottom', () => {
  const { photo, strip } = polaroidLayout({ widthIn: 3.5, heightIn: 4.2, ratio: 1 });
  near(photo.w, 3.1);
  near(photo.h, 3.1);
  near(photo.x, 0.2);
  assert.ok(strip.h > photo.y * 3);
});

test('a tall photo never pushes out the strip', () => {
  const { photo, strip } = polaroidLayout({ widthIn: 3.5, heightIn: 4.2, ratio: 0.5 });
  near(photo.w / photo.h, 0.5);
  assert.ok(strip.h >= 4.2 * 0.14 - 0.001);
});

test('long captions get smaller, short ones do not grow past the strip', () => {
  const layout = polaroidLayout({ widthIn: 3.5, heightIn: 4.2, ratio: 1 });
  assert.equal(captionSize(layout, 1), layout.strip.h * 0.36);
  near(captionSize(layout, 20) * 20, layout.photo.w * 0.96);
});

test('a pack needs exactly 40 prints of photos we have', () => {
  assert.equal(packProblem([print('a', 20), print('b', 20)], uploads, settings), null);
  assert.match(packProblem([print('a', 39)], uploads, settings), /has 40 polaroids and this one has 39/);
  assert.match(packProblem([print('a', 41)], uploads, settings), /this one has 41/);
  assert.match(packProblem([print('a', 39), print('gone', 1)], uploads, settings), /could not be found/);
  assert.match(packProblem([print('a', 40, 'x'.repeat(26))], uploads, settings), /up to 25/);
});

test('captions: English, Hindi and the rupee sign, no pictographs', () => {
  for (const ok of ['', 'Goa 2026!', 'दोस्ती ज़िंदाबाद', 'café ₹5', "mom's b'day"]) assert.ok(CAPTION_LETTERS.test(ok), ok);
  for (const bad of ['\u{1F600}', 'சென்னை', '\u2764']) assert.ok(!CAPTION_LETTERS.test(bad), bad);
});

test('four 3.5 × 4.2 in polaroids fit on an A4 sheet, inside its edges and apart', () => {
  const { spots, W, H, gap } = sheetGrid({ widthIn: 3.5, heightIn: 4.2 });
  assert.equal(spots.length, 4);
  assert.ok(gap > 0.1);
  for (const s of spots) assert.ok(s.left >= 0.2 && s.top >= 0.2 && s.left + 3.5 <= W - 0.2 && s.top + 4.2 <= H - 0.2);
  assert.equal(sheetGrid({ widthIn: 2.1, heightIn: 3.4 }).spots.length, 10);
});

test('prints exactly the chosen part, turned and filtered', async () => {
  // Left half red, right half blue
  const photo = await sharp({ create: { width: 400, height: 200, channels: 3, background: '#0000ff' } }).composite([{ input: { create: { width: 200, height: 200, channels: 3, background: '#ff0000' } }, left: 0, top: 0 }]).png().toBuffer();
  const area = { w: 1, h: 1 };
  const colour = async (p) => { const { channels } = await sharp(await printPicture(photo, p, area)).stats(); return channels.map((c) => Math.round(c.mean)); };
  const [r, , b] = await colour({ crop: { x: 0.5, y: 0, w: 0.5, h: 1, rotate: 0 } });
  assert.ok(b > 240 && r < 15);
  // Turned 90 degrees clockwise, the left half is at the top
  const [r2, , b2] = await colour({ crop: { x: 0, y: 0, w: 1, h: 0.5, rotate: 90 } });
  assert.ok(r2 > 240 && b2 < 15);
  const grey = await colour({ crop: { x: 0, y: 0, w: 0.5, h: 1, rotate: 0 }, filter: 'bw' });
  assert.ok(Math.max(...grey) - Math.min(...grey) < 3 && Math.abs(grey[0] - 54) < 4, String(grey));
});

test('profile links', () => {
  assert.equal(profileLink('Instagram', '@poster.amigo').url, 'https://www.instagram.com/poster.amigo/');
  assert.equal(profileLink('Instagram', 'poster_amigo').url, 'https://www.instagram.com/poster_amigo/');
  assert.equal(profileLink('Instagram', 'instagram.com/abc').url, 'https://instagram.com/abc');
  assert.equal(profileLink('YouTube', 'https://youtube.com/@abc').url, 'https://youtube.com/@abc');
  for (const [platform, bad] of [['Instagram', 'https://evil.example/instagram.com'], ['Other', 'javascript:alert(1)'], ['Other', 'hello'], ['Facebook', '@name'], ['Other', 'https://user:pw@site.com']]) assert.ok(profileLink(platform, bad).problem, bad);
});
