import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from '../../src/utils/crypto.js';
import { detectImageMimeFromMagicBytes } from '../../src/utils/fileStorage.js';
import {
  validateListingBody,
  validateListListingsQuery,
} from '../../src/validators/listing.validator.js';

test('password hashing verifies matching password and rejects wrong password', () => {
  const hash = hashPassword('CampusReuse#2026');
  assert.equal(verifyPassword('CampusReuse#2026', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('JWT signs, verifies, and rejects tampered or expired tokens', () => {
  const secret = 'unit-test-secret-minimum-32-characters-ok';
  const { token } = signJwt({ sub: 'user-1', role: 'student' }, secret, 300);
  const verified = verifyJwt(token, secret);
  assert.ok(verified);
  assert.equal(verified.sub, 'user-1');
  assert.equal(verified.role, 'student');

  const tampered = `${token.slice(0, -3)}xxx`;
  assert.equal(verifyJwt(tampered, secret), null);

  const expired = signJwt({ sub: 'user-1', role: 'student' }, secret, -5);
  assert.equal(verifyJwt(expired.token, secret), null);
});

test('magic byte detector accepts JPG/PNG/WebP and rejects spoofed text', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const webp = Buffer.from('RIFF1234WEBP', 'ascii');
  const html = Buffer.from('<script>alert(1)</script>', 'utf8');

  assert.equal(detectImageMimeFromMagicBytes(png), 'image/png');
  assert.equal(detectImageMimeFromMagicBytes(jpg), 'image/jpeg');
  assert.equal(detectImageMimeFromMagicBytes(webp), 'image/webp');
  assert.equal(detectImageMimeFromMagicBytes(html), null);
});

test('listing validator enforces Sale price, Exchange desired item, and Donation zero-price', () => {
  const invalidSale = validateListingBody({
    title: 'Scientific Calculator',
    category: 'Electronics',
    type: 'Sale',
    condition: 'Good · Clean',
    priceInr: 0,
    handoverSpot: 'Orion Central Library steps',
  });
  assert.equal(invalidSale.ok, false);

  const invalidDonation = validateListingBody({
    title: 'Desk Lamp',
    category: 'Hostel Essentials',
    type: 'Donation',
    condition: 'Good · Clean',
    priceInr: 150,
    handoverSpot: 'GJCH Cafeteria entrance',
  });
  assert.equal(invalidDonation.ok, false);

  const invalidExchange = validateListingBody({
    title: 'Breadboard Kit',
    category: 'Electronics',
    type: 'Exchange',
    condition: 'Like New',
    exchangeFor: '',
    handoverSpot: 'LHC Main Foyer benches',
  });
  assert.equal(invalidExchange.ok, false);

  const validDonation = validateListingBody({
    title: 'Desk Lamp',
    category: 'Hostel Essentials',
    type: 'Donation',
    condition: 'Good · Clean',
    handoverSpot: 'GJCH Cafeteria entrance',
  });
  assert.equal(validDonation.ok, true);
});

test('listing query validator rejects minPrice > maxPrice', () => {
  const res = validateListListingsQuery({ minPrice: '500', maxPrice: '200' });
  assert.equal(res.ok, false);
});
