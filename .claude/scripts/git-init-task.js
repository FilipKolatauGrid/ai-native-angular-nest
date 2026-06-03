'use strict';
const { execSync } = require('child_process');
const path = require('path');
const fs   = require('fs');

const ROOT   = path.join(__dirname, '../..');
const branch = process.argv[2];

if (!branch) {
  console.error('Usage: node git-init-task.js <branch-slug>  (e.g. feature/user-profile-sync)');
  process.exit(1);
}

function run(cmd, label) {
  console.log(`▶ ${label}`);
  try {
    const out = execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
    if (out.trim()) console.log(out.trim());
  } catch (err) {
    const msg = (err.stderr || err.stdout || err.message || '').toString().trim();
    console.error(`✗ ${label} failed:\n  ${msg}`);
    process.exit(1);
  }
}

// Ensure tmp dir exists for commit messages
fs.mkdirSync(path.join(ROOT, '.claude', 'tmp'), { recursive: true });

// Check for uncommitted changes — warn but don't abort (may be a fresh checkout)
try {
  const status = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim();
  if (status) {
    console.warn('⚠  Uncommitted changes present. Stashing before branch switch.');
    run('git stash push -m "harness-auto-stash before task branch"', 'Stash uncommitted changes');
  }
} catch { /* ignore */ }

run('git checkout develop',        'Checkout develop');
run('git fetch origin',            'Fetch origin');
run('git pull origin develop',     'Pull origin develop');
run(`git checkout -b ${branch}`,   `Create branch ${branch}`);

console.log(`\n✅ Ready on branch: ${branch}`);
console.log('   Start implementation. Run /task --done when complete.\n');
