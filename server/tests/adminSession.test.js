import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.JWT_SECRET ||= 'test-secret-for-admin-sessions-only';
const { ADMIN_IDLE_SECONDS, isAdminSession, requireAdmin } = await import('../middleware/auth.js');

const now = () => Math.floor(Date.now() / 1000);
const admin = { _id: 'a1', role: 'admin' };
const customer = { _id: 'c1', role: 'customer' };
const req = (user, method, ago = 0) => ({ user, auth: { method, act: now() - ago } });
const res = () => ({ cookies: [], cookie(name, value) { this.cookies.push([name, value]); } });
const refused = (r, status) => assert.throws(() => requireAdmin(r, res(), () => assert.fail('let in')), (e) => e.statusCode === status || e.status === status);

test('an admin logged in with email and password gets in', () => {
  let passed = false;
  requireAdmin(req(admin, 'password'), res(), () => { passed = true; });
  assert.equal(passed, true);
  assert.equal(isAdminSession(req(admin, 'password')), true);
});

test('a Google session never opens the admin panel, even for an admin account', () => {
  refused(req(admin, 'google'), 401);
  assert.equal(isAdminSession(req(admin, 'google')), false);
});

test('sessions from before the login method was recorded do not open it', () => {
  refused(req(admin, 'unknown'), 401);
});

test('12 hours without admin activity ends the admin session', () => {
  refused(req(admin, 'password', ADMIN_IDLE_SECONDS + 60), 401);
  assert.equal(isAdminSession(req(admin, 'password', ADMIN_IDLE_SECONDS - 60)), true);
});

test('activity renews the session', () => {
  const r = res();
  requireAdmin(req(admin, 'password', 3600), r, () => {});
  assert.equal(r.cookies.length, 1);
});

test('customers and guests are refused', () => {
  refused(req(customer, 'password'), 403);
  refused({}, 401);
});
