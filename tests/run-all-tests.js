const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');

function collectJsFiles(dir, out) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

console.log('=== 1. JavaScript Syntax Check (node --check) ===');
const jsFiles = collectJsFiles(ROOT_DIR, []).sort();
for (const file of jsFiles) {
  const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (res.status !== 0) {
    console.error(`SYNTAX FAIL: ${path.relative(ROOT_DIR, file)}`);
    if (res.stderr) console.error(res.stderr);
    process.exit(1);
  }
}
console.log(`PASS: Syntax check OK for all ${jsFiles.length} JS files.\n`);

const SUITES = [
  'day1-tests.js',
  'day2-tests.js',
  'day3-tests.js',
  'day4-tests.js',
  'plugin-tests.js',
];

let totalTestsPassed = 0;

for (const suite of SUITES) {
  console.log(`=== Running tests/${suite} ===`);
  const suitePath = path.join(__dirname, suite);
  const res = spawnSync(process.execPath, [suitePath], { encoding: 'utf8' });
  if (res.stdout) process.stdout.write(res.stdout);
  if (res.stderr) process.stderr.write(res.stderr);

  if (res.status !== 0) {
    console.error(`\nFAILED: tests/${suite} exited with code ${res.status}`);
    process.exit(res.status || 1);
  }

  const passMatches = (res.stdout || '').match(/^PASS:/gm) || [];
  totalTestsPassed += passMatches.length;
  console.log('');
}

console.log('============================================================');
console.log(
  `ALL SUITES PASSED: ${SUITES.length}/${SUITES.length} suites, ${totalTestsPassed} tests, ${jsFiles.length}/${jsFiles.length} JS syntax checks OK.`
);
console.log('============================================================');
