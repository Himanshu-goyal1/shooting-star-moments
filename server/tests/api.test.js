import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/config/db.js';
import { initSkySocket } from '../src/sockets/skySocket.js';
import { COORDINATE_BOUNDS, STAR_PALETTE } from '../src/utils/coordinates.js';

let server;
let baseUrl;
let createdMomentId = null;

before(async () => {
  process.env.RATE_LIMIT_MOMENTS_PER_MIN = '100';
  process.env.RATE_LIMIT_REACTIONS_PER_MIN = '100';

  const app = createApp();
  server = http.createServer(app);
  const io = initSkySocket(server, '*');
  app.set('io', io);

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

after(async () => {
  await pool.query(
    "DELETE FROM moments WHERE message IN ('Watched fireflies glow by the lake tonight!', 'alert(\"xss\")')"
  );
  if (createdMomentId) {
    await pool.query('DELETE FROM moments WHERE moment_id = ?', [createdMomentId]);
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

describe('Shooting Star Moments API Integration Tests', () => {
  it('GET /api/health returns 200 and connected status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { status: 'ok', db: 'connected' });
  });

  it('POST /api/moments rejects empty, whitespace, HTML-only, and >280 char messages with 400', async () => {
    const invalidPayloads = [
      { message: '' },
      { message: '     \t\n  ' },
      { message: '<script>alert("xss")</script>' },
      { message: 'a'.repeat(281) },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/moments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `Expected 400 for payload: ${JSON.stringify(payload)}`);
      const body = await res.json();
      assert.ok(typeof body.error === 'string' && body.error.length > 0);
    }
  });

  it('POST /api/moments persists a valid moment with 201 and valid 3D coordinates', async () => {
    const res = await fetch(`${baseUrl}/api/moments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: '  Watched fireflies glow by the lake tonight!  ',
        author_name: '  Test Stargazer  ',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.moment);
    const { moment } = body;

    createdMomentId = moment.moment_id;
    assert.equal(typeof moment.moment_id, 'number');
    assert.equal(moment.message, 'Watched fireflies glow by the lake tonight!');
    assert.equal(moment.author_name, 'Test Stargazer');

    assert.ok(
      moment.star_x >= COORDINATE_BOUNDS.x.min && moment.star_x <= COORDINATE_BOUNDS.x.max
    );
    assert.ok(
      moment.star_y >= COORDINATE_BOUNDS.y.min && moment.star_y <= COORDINATE_BOUNDS.y.max
    );
    assert.ok(
      moment.star_z >= COORDINATE_BOUNDS.z.min && moment.star_z <= COORDINATE_BOUNDS.z.max
    );
    assert.ok(STAR_PALETTE.includes(moment.star_color));
    assert.deepEqual(moment.reactions, { love: 0, magical: 0, happy: 0, funny: 0 });
  });

  it('GET /api/moments and GET /api/moments?date=... return chronological moments', async () => {
    const res = await fetch(`${baseUrl}/api/moments`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.moments));
    assert.ok(body.moments.length >= 1);

    // Verify chronological ASC ordering
    for (let i = 1; i < body.moments.length; i += 1) {
      const prev = new Date(body.moments[i - 1].created_at).getTime();
      const curr = new Date(body.moments[i].created_at).getTime();
      assert.ok(prev <= curr, 'Moments must be ordered by created_at ASC');
    }

    const todayUtc = new Date().toISOString().slice(0, 10);
    const dateRes = await fetch(`${baseUrl}/api/moments?date=${todayUtc}`);
    assert.equal(dateRes.status, 200);
    const dateBody = await dateRes.json();
    assert.ok(Array.isArray(dateBody.moments));
    assert.ok(
      dateBody.moments.some((m) => m.moment_id === createdMomentId),
      'Newly created moment should appear in today UTC date query'
    );
  });

  it('POST /api/moments/:id/reactions persists and prevents duplicate (moment_id, visitor_id, reaction_type) rows', async () => {
    assert.ok(createdMomentId, 'Test moment must exist');
    const visitorId = 'test-visitor-uuid-1234';

    // First reaction: adds 'magical'
    const addRes = await fetch(`${baseUrl}/api/moments/${createdMomentId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitor_id: visitorId, reaction_type: 'magical' }),
    });
    assert.equal(addRes.status, 200);
    const addBody = await addRes.json();
    assert.equal(addBody.action, 'added');
    assert.equal(addBody.reactions.magical, 1);
    assert.ok(addBody.userReactions.includes('magical'));

    // Verify DB enforces unique (moment_id, visitor_id, reaction_type)
    const [dbRows] = await pool.query(
      `SELECT COUNT(*) AS cnt FROM reactions
       WHERE moment_id = ? AND visitor_id = ? AND reaction_type = 'magical'`,
      [createdMomentId, visitorId]
    );
    assert.equal(Number(dbRows[0].cnt), 1);

    // Second reaction with same visitor and type toggles cleanly without creating duplicate rows
    const toggleRes = await fetch(`${baseUrl}/api/moments/${createdMomentId}/reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitor_id: visitorId, reaction_type: 'magical' }),
    });
    assert.equal(toggleRes.status, 200);
    const toggleBody = await toggleRes.json();
    assert.equal(toggleBody.action, 'removed');
    assert.equal(toggleBody.reactions.magical, 0);

    // Also test GET /api/moments/:id with visitorId
    const detailRes = await fetch(
      `${baseUrl}/api/moments/${createdMomentId}?visitorId=${visitorId}`
    );
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.moment.moment_id, createdMomentId);
    assert.deepEqual(detailBody.moment.userReactions, []);
  });

  it('Socket.IO Engine.IO handshake responds with 200 and session sid', async () => {
    const res = await fetch(`${baseUrl}/socket.io/?EIO=4&transport=polling`);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(text.includes('"sid"'), 'Socket.IO handshake must return a session sid');
  });
});
