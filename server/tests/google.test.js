import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { test } from 'node:test';

// A made-up client ID and our own signing key stand in for Google's, so no network is needed.
const CLIENT_ID = 'test-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
const { googleClient, verifyGoogleCredential } = await import('../utils/google.js');

const key = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = (k) => k.publicKey.export({ type: 'spki', format: 'pem' });
googleClient.getFederatedSignonCertsAsync = async () => ({ certs: { k1: pem(key) } });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
function token(claims = {}, { signer = key, kid = 'k1' } = {}) {
  const body = {
    iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '1234567890', email: 'Asha@Example.com',
    email_verified: true, name: 'Asha', iat: now(), exp: now() + 3600, ...claims,
  };
  const head = `${b64({ alg: 'RS256', kid, typ: 'JWT' })}.${b64(body)}`;
  return `${head}.${createSign('RSA-SHA256').update(head).sign(signer.privateKey, 'base64url')}`;
}
const refused = (promise, status) => assert.rejects(promise, (err) => err.status === status);

test('a genuine token gives the Google ID, a lower-case email and the name', async () => {
  assert.deepEqual(await verifyGoogleCredential(token()), { googleId: '1234567890', email: 'asha@example.com', name: 'Asha' });
});

test('both issuer spellings Google uses are accepted', async () => {
  assert.equal((await verifyGoogleCredential(token({ iss: 'accounts.google.com' }))).googleId, '1234567890');
});

test('a token signed with any other key is refused', () => refused(verifyGoogleCredential(token({}, { signer: other })), 401));
test('a token for another website is refused', () => refused(verifyGoogleCredential(token({ aud: 'someone-else.apps.googleusercontent.com' })), 401));
test('a token from another issuer is refused', () => refused(verifyGoogleCredential(token({ iss: 'https://evil.example' })), 401));
test('an expired token is refused', () => refused(verifyGoogleCredential(token({ iat: now() - 7200, exp: now() - 3600 })), 401));
test('a token with an unknown key ID is refused', () => refused(verifyGoogleCredential(token({}, { kid: 'nope' })), 401));
test('rubbish is refused', () => refused(verifyGoogleCredential('not.a.token'), 401));
test('an unverified email is refused', () => refused(verifyGoogleCredential(token({ email_verified: false })), 401));

test('a tampered token is refused', async () => {
  const [head, , sig] = token().split('.');
  const forged = `${head}.${b64({ iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: 'admin', email: 'admin@example.com', email_verified: true, iat: now(), exp: now() + 3600 })}.${sig}`;
  await refused(verifyGoogleCredential(forged), 401);
});
