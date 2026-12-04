import assert from 'node:assert/strict';
import test from 'node:test';
import { startTestApp } from '../fixtures/testApp.js';

test('auth registration, OTP verification, duplicate rejection, logout, and password reset', async () => {
  const t = await startTestApp();
  try {
    // Unsupported college returns 422
    const unsupported = await t.request('POST', '/api/v1/auth/register', {
      body: {
        name: 'Kiran B.',
        email: 'kiran@unknown.edu',
        password: 'Password#123',
        college: 'Unknown College',
        department: 'B.Tech CSE',
        hostel: 'Hostel A',
      },
    });
    assert.equal(unsupported.status, 422);
    assert.equal(unsupported.json.code, 'UNSUPPORTED_COLLEGE');

    // Valid registration returns 201 Pending + verificationHint in non-prod
    const reg = await t.request<{
      token: string;
      user: { id: string; verificationStatus: string; role: string };
      verificationHint: string;
    }>('POST', '/api/v1/auth/register', {
      body: {
        name: 'Priya S.',
        email: 'priya.s@nitt.edu',
        password: 'Password#123',
        college: 'NIT Trichy',
        department: 'B.Tech CSE',
        hostel: 'Opal Hostel',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.data?.user.verificationStatus, 'Pending');
    assert.equal(reg.json.data?.user.role, 'student');
    const token = reg.json.data!.token;
    const otp = reg.json.data!.verificationHint;

    // Duplicate registration rejected with 409
    const dup = await t.request('POST', '/api/v1/auth/register', {
      body: {
        name: 'Priya Duplicate',
        email: 'PRIYA.S@nitt.edu',
        password: 'Password#123',
        college: 'NIT Trichy',
        department: 'B.Tech CSE',
        hostel: 'Opal Hostel',
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.json.code, 'DUPLICATE_EMAIL');

    // Unverified Pending user cannot create a listing
    const blockedCreate = await t.request('POST', '/api/v1/listings', {
      token,
      body: {
        title: 'Pending user listing',
        category: 'Books',
        type: 'Sale',
        condition: 'Like New',
        priceInr: 100,
        handoverSpot: 'Orion Central Library steps',
      },
    });
    assert.equal(blockedCreate.status, 403);
    assert.equal(blockedCreate.json.code, 'VERIFICATION_REQUIRED');

    // Invalid OTP rejected
    const badOtp = await t.request('POST', '/api/v1/auth/verify', {
      token,
      body: { otp: '000000' },
    });
    assert.equal(badOtp.status, 400);
    assert.equal(badOtp.json.code, 'INVALID_OTP');

    // Valid OTP verifies account
    const verified = await t.request<{ user: { verificationStatus: string } }>(
      'POST',
      '/api/v1/auth/verify',
      { token, body: { otp } }
    );
    assert.equal(verified.status, 200);
    assert.equal(verified.json.data?.user.verificationStatus, 'Verified');

    // Logout revokes token
    const out = await t.request('POST', '/api/v1/auth/logout', { token });
    assert.equal(out.status, 200);

    const afterLogout = await t.request('GET', '/api/v1/users/me', { token });
    assert.equal(afterLogout.status, 401);

    // Password reset single-use flow
    const forgot = await t.request<{ resetHint: string }>(
      'POST',
      '/api/v1/auth/forgot-password',
      { body: { email: 'priya.s@nitt.edu' } }
    );
    assert.equal(forgot.status, 200);
    const resetToken = forgot.json.data!.resetHint;

    const reset = await t.request('POST', '/api/v1/auth/reset-password', {
      body: {
        email: 'priya.s@nitt.edu',
        token: resetToken,
        newPassword: 'NewPassword#456',
      },
    });
    assert.equal(reset.status, 200);

    // Reusing reset token fails
    const reuseReset = await t.request('POST', '/api/v1/auth/reset-password', {
      body: {
        email: 'priya.s@nitt.edu',
        token: resetToken,
        newPassword: 'AnotherPassword#789',
      },
    });
    assert.equal(reuseReset.status, 400);

    // Login with new password succeeds
    const login = await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
      body: { email: 'priya.s@nitt.edu', password: 'NewPassword#456' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.json.data?.token);
  } finally {
    await t.cleanup();
  }
});

test('RBAC prevents student accessing admin routes, non-owner edits, and production disables demo-switch', async () => {
  const t = await startTestApp();
  try {
    const aaravLogin = await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
      body: { email: 'aarav.t@nitt.edu', password: t.demoPassword },
    });
    const aaravToken = aaravLogin.json.data!.token;

    // Student cannot access admin endpoints
    const adminRes = await t.request('GET', '/api/v1/admin/overview', {
      token: aaravToken,
    });
    assert.equal(adminRes.status, 403);

    // Student cannot edit Ananya's listing (rl-4082)
    const editOther = await t.request('PATCH', '/api/v1/listings/rl-4082', {
      token: aaravToken,
      body: {
        title: 'Hacked title',
        category: 'Electronics',
        type: 'Exchange',
        condition: 'Good · Clean',
        exchangeFor: 'Nothing',
        handoverSpot: 'Orion Central Library steps',
      },
    });
    assert.equal(editOther.status, 403);

    // Public listing details never expose owner email
    const detail = await t.request<{ owner: Record<string, unknown> }>(
      'GET',
      '/api/v1/listings/rl-4082',
      { token: aaravToken }
    );
    assert.equal(detail.status, 200);
    assert.equal('email' in detail.json.data!.owner, false);

    // Admin suspends Aarav -> Aarav loses protected write access
    const adminLogin = await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
      body: { email: 'moderation@reloop.nitt.edu', password: t.demoPassword },
    });
    const adminToken = adminLogin.json.data!.token;

    const suspend = await t.request(
      'POST',
      '/api/v1/admin/users/user-aarav/status',
      {
        token: adminToken,
        body: { status: 'Suspended', reason: 'Repeated policy warnings' },
      }
    );
    assert.equal(suspend.status, 200);

    const suspendedAction = await t.request('POST', '/api/v1/listings', {
      token: aaravToken,
      body: {
        title: 'Suspended post',
        category: 'Books',
        type: 'Donation',
        condition: 'Good · Clean',
        handoverSpot: 'Orion Central Library steps',
      },
    });
    assert.equal(suspendedAction.status, 403);
    assert.equal(suspendedAction.json.code, 'ACCOUNT_SUSPENDED');
  } finally {
    await t.cleanup();
  }

  // Production environment disables demo-switch
  const prod = await startTestApp({ nodeEnv: 'production' });
  try {
    const res = await prod.request('POST', '/api/v1/auth/demo-switch', {
      body: { accountId: 'user-admin' },
    });
    assert.equal(res.status, 404);
  } finally {
    await prod.cleanup();
  }
});
