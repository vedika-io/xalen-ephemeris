// The plugin stores read these files separately, so nothing else notices when they drift apart.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = (path) => readFileSync(join(root, path), 'utf8');
const json = (path) => JSON.parse(text(path));

const server = json('integrations/ephemeris-mcp/package.json');
const registry = json('integrations/ephemeris-mcp/server.json');
const claudeMarket = json('.claude-plugin/marketplace.json');
const codexMarket = json('.agents/plugins/marketplace.json');
const plugins = readdirSync(join(root, 'plugins'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);

test('both marketplaces list every plugin at its folder', () => {
  assert.deepEqual(claudeMarket.plugins.map((p) => p.name).sort(), [...plugins].sort());
  assert.deepEqual(codexMarket.plugins.map((p) => p.name).sort(), [...plugins].sort());
  for (const p of claudeMarket.plugins) assert.equal(p.source, `./plugins/${p.name}`);
  for (const p of codexMarket.plugins) assert.equal(p.source.path, `./plugins/${p.name}`);
});

test('the registry entry matches the npm package', () => {
  assert.equal(registry.name, server.mcpName);
  assert.equal(registry.version, server.version);
  assert.deepEqual(registry.packages.map((p) => [p.identifier, p.version]), [[server.name, server.version]]);
});

for (const name of plugins) {
  const base = `plugins/${name}`;

  test(`${name}: Claude and Codex manifests agree`, () => {
    const claude = json(`${base}/.claude-plugin/plugin.json`);
    const codex = json(`${base}/.codex-plugin/plugin.json`);
    for (const key of ['name', 'version', 'description', 'license', 'repository']) assert.equal(codex[key], claude[key], key);
    assert.equal(claude.name, name);
    for (const file of [codex.interface.logo, codex.interface.composerIcon]) assert.ok(existsSync(join(root, base, file)), file);
    assert.ok(existsSync(join(root, base, 'README.md')));
    assert.ok(existsSync(join(root, base, 'LICENSE')));
  });

  test(`${name}: the server is pinned to the version in this repository`, () => {
    const { mcpServers } = json(`${base}/.mcp.json`);
    for (const entry of Object.values(mcpServers)) {
      assert.deepEqual(entry.args, ['-y', `${server.name}@${server.version}`]);
    }
    for (const file of [`${base}/README.md`, 'integrations/ephemeris-mcp/README.md']) {
      for (const [, version] of text(file).matchAll(/@xalen\/ephemeris-mcp@(\d+\.\d+\.\d+)/g)) assert.equal(version, server.version, file);
    }
  });

  test(`${name}: every skill has a matching name and a usable description`, () => {
    for (const skill of readdirSync(join(root, base, 'skills'))) {
      const front = text(`${base}/skills/${skill}/SKILL.md`).match(/^---\n([\s\S]*?)\n---\n/);
      assert.ok(front, `${skill}: no frontmatter`);
      assert.equal(front[1].match(/^name: (.*)$/m)?.[1], skill);
      const description = front[1].match(/^description: (.*)$/m)?.[1] ?? '';
      assert.ok(description.length >= 40 && description.length <= 1024, `${skill}: description ${description.length}`);
      assert.ok(!description.includes(': '), `${skill}: unquoted ": " breaks YAML`);
    }
  });
}
