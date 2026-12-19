import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cartKey, mergeCarts } from '../utils/cartMerge.js';

const poster = (productId, size, qty) => ({ productId, size, qty });
const photo = (id, size, qty, x = 0) => ({ isCustom: true, size, qty, customImage: { public_id: id }, crop: { x, y: 0, w: 1, h: 1, rotate: 0 } });

test('the same poster and size keeps the higher quantity', () => {
  const merged = mergeCarts([poster('a', 'a4', 2), poster('b', 'a3', 1)], [poster('a', 'a4', 5), poster('b', 'a3', 1)]);
  assert.deepEqual(merged, [poster('a', 'a4', 5), poster('b', 'a3', 1)]);
  assert.equal(mergeCarts([poster('a', 'a4', 4)], [poster('a', 'a4', 1)])[0].qty, 4);
});

test('another size of the same poster is another line', () => {
  assert.equal(mergeCarts([poster('a', 'a4', 1)], [poster('a', 'a3', 1)]).length, 2);
});

test('guest lines are added after the saved ones', () => {
  assert.deepEqual(mergeCarts([poster('a', 'a4', 1)], [poster('c', 'a5', 2)]).map((i) => i.productId), ['a', 'c']);
  assert.deepEqual(mergeCarts([], [poster('c', 'a5', 2)]), [poster('c', 'a5', 2)]);
  assert.deepEqual(mergeCarts([poster('c', 'a5', 2)], []), [poster('c', 'a5', 2)]);
});

test('customer photos match on the photo, size and crop', () => {
  assert.equal(mergeCarts([photo('p1', 'a4', 1)], [photo('p1', 'a4', 3)]).length, 1);
  assert.equal(mergeCarts([photo('p1', 'a4', 1)], [photo('p1', 'a4', 1, 0.2)]).length, 2);
  assert.notEqual(cartKey(photo('p1', 'a4', 1)), cartKey(poster('p1', 'a4', 1)));
});

test('a merged cart stays within the limits', () => {
  const many = Array.from({ length: 60 }, (_, i) => poster(`p${i}`, 'a4', 1));
  assert.equal(mergeCarts(many.slice(0, 30), many.slice(30)).length, 50);
  assert.equal(mergeCarts([], [poster('a', 'a4', 80)])[0].qty, 50);
});
