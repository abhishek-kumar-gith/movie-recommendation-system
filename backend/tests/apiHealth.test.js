import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import app from '../src/app.js';

test('health endpoint retains its contract and reports a disconnected test database', async () => {
  const server = app.listen(0);
  await once(server, 'listening');
  try {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/health`,
    );
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.status, 'unhealthy');
    assert.equal(body.message, 'Movie Recommendation System API is running');
    assert.equal(body.database.status, 'disconnected');
  } finally {
    server.close();
    await once(server, 'close');
  }
});
