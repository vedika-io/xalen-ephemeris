// The real protocol: start the server as a client does and call every tool.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const when = { datetime: '1990-06-15T14:30:00', timezone: 'Asia/Kolkata' };
const calls = {
  ephemeris_positions: when,
  ephemeris_chart: { ...when, latitude: 28.6139, longitude: 77.209 },
  ephemeris_panchang: when,
  ephemeris_dasha: when,
  ephemeris_divisional: { ...when, division: 9 },
  ephemeris_matching: { groom: when, bride: when },
};

test('lists six read-only tools with titles and answers each one', async () => {
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../server.js', import.meta.url))] }));
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), Object.keys(calls).sort());
    for (const t of tools) {
      assert.ok(t.title, t.name);
      assert.ok(t.name.length <= 64);
      assert.deepEqual(t.annotations, { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
    }
    // Token cost of the whole tool list; keep it small.
    const bytes = JSON.stringify(tools).length;
    console.log(`tools/list bytes: ${bytes}`);
    assert.ok(bytes < 12_000, `tool list grew to ${bytes} bytes`);
    for (const [name, args] of Object.entries(calls)) {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, `${name}: ${result.content[0].text}`);
      assert.ok(result.content[0].text.length < 20_000, `${name} answer is too long`);
    }
    const bad = await client.callTool({ name: 'ephemeris_chart', arguments: { ...when, latitude: 200, longitude: 0 } });
    assert.equal(bad.isError, true);
  } finally {
    await client.close();
  }
});
