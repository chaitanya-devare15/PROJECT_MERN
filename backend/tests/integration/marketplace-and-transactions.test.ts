import assert from 'node:assert/strict';
import test from 'node:test';
import { purgeExpiredTokens } from '../../src/jobs/tokenCleanup.job.js';
import { startTestApp } from '../fixtures/testApp.js';

test('listing creation, image upload validation, campus isolation, and soft delete', async () => {
  const t = await startTestApp();
  try {
    const aaravLogin = await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
      body: { email: 'aarav.t@nitt.edu', password: t.demoPassword },
    });
    const aaravToken = aaravLogin.json.data!.token;

    // Upload invalid image (spoofed PNG header) -> rejected
    const badUpload = await t.request('POST', '/api/v1/uploads/images', {
      token: aaravToken,
      body: {
        dataUrl: `data:image/png;base64,${Buffer.from('not-a-png-file').toString('base64')}`,
      },
    });
    assert.equal(badUpload.status, 400);
    assert.equal(badUpload.json.code, 'INVALID_IMAGE');

    // Valid PNG magic bytes -> stored on disk
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const goodUpload = await t.request<{ url: string }>('POST', '/api/v1/uploads/images', {
      token: aaravToken,
      body: {
        dataUrl: `data:image/png;base64,${validPng.toString('base64')}`,
      },
    });
    assert.equal(goodUpload.status, 201);
    assert.ok(goodUpload.json.data?.url.startsWith('/uploads/'));

    // Create Sale listing as Draft then publish
    const draftRes = await t.request<{ listing: { id: string; status: string } }>(
      'POST',
      '/api/v1/listings',
      {
        token: aaravToken,
        body: {
          title: 'TI MSP430 LaunchPad Dev Kit',
          category: 'Electronics',
          type: 'Sale',
          condition: 'Like New',
          priceInr: 650,
          handoverSpot: 'Orion Central Library steps',
          imageUrl: goodUpload.json.data!.url,
          asDraft: true,
        },
      }
    );
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.json.data?.listing.status, 'Draft');
    const listingId = draftRes.json.data!.listing.id;

    // Non-owner cannot see Draft listing
    const ananyaLogin = await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
      body: { email: 'ananya.r@nitt.edu', password: t.demoPassword },
    });
    const ananyaToken = ananyaLogin.json.data!.token;

    const hiddenDraft = await t.request('GET', `/api/v1/listings/${listingId}`, {
      token: ananyaToken,
    });
    assert.equal(hiddenDraft.status, 404);

    // Owner publishes draft -> Active
    const published = await t.request<{ listing: { status: string } }>(
      'POST',
      `/api/v1/listings/${listingId}/publish`,
      { token: aaravToken }
    );
    assert.equal(published.status, 200);
    assert.equal(published.json.data?.listing.status, 'Active');

    // Cross-campus isolation: IIT Madras verified student cannot see NIT Trichy listings
    const iitmReg = await t.request<{ token: string; verificationHint: string }>(
      'POST',
      '/api/v1/auth/register',
      {
        body: {
          name: 'Sneha M.',
          email: 'sneha@iitm.ac.in',
          password: 'Password#123',
          college: 'IIT Madras',
          department: 'B.Tech EE',
          hostel: 'Sarayu Hostel',
        },
      }
    );
    const iitmToken = iitmReg.json.data!.token;
    await t.request('POST', '/api/v1/auth/verify', {
      token: iitmToken,
      body: { otp: iitmReg.json.data!.verificationHint },
    });
    const iitmFeed = await t.request<{ listings: unknown[] }>('GET', '/api/v1/listings', {
      token: iitmToken,
    });
    assert.equal(iitmFeed.status, 200);
    assert.equal(iitmFeed.json.data?.listings.length, 0);
  } finally {
    await t.cleanup();
  }
});

test('interaction request lifecycle: duplicate guard, reservation conflict, cancellation release, and idempotent two-sided completion', async () => {
  const t = await startTestApp();
  try {
    const aaravToken = (
      await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
        body: { email: 'aarav.t@nitt.edu', password: t.demoPassword },
      })
    ).json.data!.token;
    const meeraToken = (
      await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
        body: { email: 'meera.s@nitt.edu', password: t.demoPassword },
      })
    ).json.data!.token;
    const divyaToken = (
      await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
        body: { email: 'divya.n@nitt.edu', password: t.demoPassword },
      })
    ).json.data!.token;

    // Aarav creates a Sale listing
    const created = await t.request<{ listing: { id: string } }>('POST', '/api/v1/listings', {
      token: aaravToken,
      body: {
        title: 'Digital Logic Textbook',
        category: 'Books',
        type: 'Sale',
        condition: 'Good · Clean',
        priceInr: 250,
        handoverSpot: 'Orion Central Library steps',
      },
    });
    const listingId = created.json.data!.listing.id;

    // Meera submits purchase interest
    const req1 = await t.request<{ request: { id: string } }>(
      'POST',
      `/api/v1/listings/${listingId}/requests`,
      {
        token: meeraToken,
        body: {
          offeredItem: 'Offering ₹250',
          message: 'Can meet at 5 PM',
          proposedTime: 'Today, 5:30 PM',
          handoverSpot: 'Orion Central Library steps',
        },
      }
    );
    assert.equal(req1.status, 201);
    const req1Id = req1.json.data!.request.id;

    // Meera cannot submit duplicate active request
    const dupReq = await t.request('POST', `/api/v1/listings/${listingId}/requests`, {
      token: meeraToken,
      body: {
        offeredItem: 'Offering ₹250 again',
        message: 'Ping',
        proposedTime: 'Today, 5:30 PM',
        handoverSpot: 'Orion Central Library steps',
      },
    });
    assert.equal(dupReq.status, 409);
    assert.equal(dupReq.json.code, 'DUPLICATE_REQUEST');

    // Divya also submits request
    const req2 = await t.request<{ request: { id: string } }>(
      'POST',
      `/api/v1/listings/${listingId}/requests`,
      {
        token: divyaToken,
        body: {
          offeredItem: 'Offering ₹250',
          message: 'Available anytime',
          proposedTime: 'Tomorrow, 1:15 PM (Lunch)',
          handoverSpot: 'Orion Central Library steps',
        },
      }
    );
    assert.equal(req2.status, 201);
    const req2Id = req2.json.data!.request.id;

    // Aarav accepts Meera's request -> listing Reserved, Divya's Rejected
    const acc = await t.request<{ listing: { status: string }; request: { status: string } }>(
      'POST',
      `/api/v1/requests/${req1Id}/accept`,
      { token: aaravToken }
    );
    assert.equal(acc.status, 200);
    assert.equal(acc.json.data?.listing.status, 'Reserved');
    assert.equal(acc.json.data?.request.status, 'Accepted');

    // Accepting Divya's rejected request fails with 409
    const accConflict = await t.request('POST', `/api/v1/requests/${req2Id}/accept`, {
      token: aaravToken,
    });
    assert.equal(accConflict.status, 409);

    // Meera cancels accepted request -> listing returns to Active
    const cancel = await t.request<{ listing: { status: string }; request: { status: string } }>(
      'POST',
      `/api/v1/requests/${req1Id}/cancel`,
      { token: meeraToken }
    );
    assert.equal(cancel.status, 200);
    assert.equal(cancel.json.data?.listing.status, 'Active');

    // Meera re-requests after cancellation, Aarav accepts, and both confirm handover
    const req3 = await t.request<{ request: { id: string } }>(
      'POST',
      `/api/v1/listings/${listingId}/requests`,
      {
        token: meeraToken,
        body: {
          offeredItem: 'Offering ₹250',
          message: 'Back on schedule',
          proposedTime: 'Tomorrow, 6:00 PM',
          handoverSpot: 'Orion Central Library steps',
        },
      }
    );
    const req3Id = req3.json.data!.request.id;
    await t.request('POST', `/api/v1/requests/${req3Id}/accept`, { token: aaravToken });

    // Owner confirms first -> not yet Completed
    const c1 = await t.request<{ completed: boolean; request: { status: string } }>(
      'POST',
      `/api/v1/requests/${req3Id}/confirm`,
      { token: aaravToken }
    );
    assert.equal(c1.status, 200);
    assert.equal(c1.json.data?.completed, false);
    assert.equal(c1.json.data?.request.status, 'Accepted');

    // Proposer confirms -> Completed + canonical completionRecord
    const c2 = await t.request<{
      completed: boolean;
      listing: { status: string };
      completionRecord: { id: string; listingId: string };
    }>('POST', `/api/v1/requests/${req3Id}/confirm`, { token: meeraToken });
    assert.equal(c2.status, 200);
    assert.equal(c2.json.data?.completed, true);
    assert.equal(c2.json.data?.listing.status, 'Completed');
    assert.equal(c2.json.data?.completionRecord.listingId, listingId);

    // Repeated confirm is idempotent and returns same completionRecord
    const cRepeat = await t.request<{
      completed: boolean;
      completionRecord: { id: string };
    }>('POST', `/api/v1/requests/${req3Id}/confirm`, { token: meeraToken });
    assert.equal(cRepeat.status, 200);
    assert.equal(
      cRepeat.json.data?.completionRecord.id,
      c2.json.data?.completionRecord.id
    );
  } finally {
    await t.cleanup();
  }
});

test('reports deduplication, immutable resolution, and admin audit logs', async () => {
  const t = await startTestApp();
  try {
    const aaravToken = (
      await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
        body: { email: 'aarav.t@nitt.edu', password: t.demoPassword },
      })
    ).json.data!.token;
    const adminToken = (
      await t.request<{ token: string }>('POST', '/api/v1/auth/login', {
        body: { email: 'moderation@reloop.nitt.edu', password: t.demoPassword },
      })
    ).json.data!.token;

    const rep = await t.request<{ report: { id: string } }>('POST', '/api/v1/reports', {
      token: aaravToken,
      body: {
        listingId: 'rl-4082',
        reason: 'Misleading condition',
        details: 'Battery cover looks worn.',
      },
    });
    assert.equal(rep.status, 201);
    const reportId = rep.json.data!.report.id;

    // Duplicate report rejected
    const dupRep = await t.request('POST', '/api/v1/reports', {
      token: aaravToken,
      body: {
        listingId: 'rl-4082',
        reason: 'Misleading condition',
      },
    });
    assert.equal(dupRep.status, 409);

    // Admin resolves report
    const resolved = await t.request<{ report: { status: string } }>(
      'POST',
      `/api/v1/admin/reports/${reportId}/resolve`,
      {
        token: adminToken,
        body: { status: 'Dismissed', note: 'Checked photo; complies with guidelines.' },
      }
    );
    assert.equal(resolved.status, 200);
    assert.equal(resolved.json.data?.report.status, 'Dismissed');

    // Finalized report cannot be overwritten
    const overwrite = await t.request(
      'POST',
      `/api/v1/admin/reports/${reportId}/resolve`,
      {
        token: adminToken,
        body: { status: 'Resolved', note: 'Trying to overwrite' },
      }
    );
    assert.equal(overwrite.status, 409);

    // Admin overview and audit logs work
    const overview = await t.request<{
      metrics: {
        msrrtTotal: number;
        completionsByCategory: Record<string, number>;
      };
    }>('GET', '/api/v1/admin/overview', { token: adminToken });
    assert.equal(overview.status, 200);
    assert.equal(overview.json.data?.metrics.msrrtTotal, 3);
    assert.equal(overview.json.data?.metrics.completionsByCategory.Books, 1);

    // Mongoose middleware enforces append-only audit_logs
    await assert.rejects(
      async () => {
        await t.models.AuditLog.updateMany({}, { $set: { reason: 'tampered' } });
      },
      /append-only/i
    );
    await assert.rejects(
      async () => {
        await t.models.AuditLog.deleteMany({});
      },
      /append-only/i
    );

    // Token cleanup job safely purges expired rows without touching valid ones
    await t.models.RevokedToken.create({
      _id: 'expired-jti',
      expiresAt: '2020-01-01T00:00:00Z',
    });
    const purged = await purgeExpiredTokens(t.models);
    assert.equal(purged.revokedDeleted, 1);
  } finally {
    await t.cleanup();
  }
});
