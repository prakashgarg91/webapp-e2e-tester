const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const cli = path.join(root, 'bin', 'cli.js');
const pkg = require('../package.json');

function runCli(args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 30000 });
}

test('--version prints the package version', () => {
  const result = runCli(['--version']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), pkg.version);
});

test('--help lists the main commands', () => {
  const result = runCli(['--help']);
  assert.equal(result.status, 0, result.stderr);
  for (const name of ['run', 'generate', 'analyze', 'init', 'doctor']) {
    assert.match(result.stdout, new RegExp(`^\\s+${name}\\b`, 'm'), `missing command: ${name}`);
  }
});
