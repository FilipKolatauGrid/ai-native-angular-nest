'use strict';
const { execSync, spawnSync } = require('child_process');
const path = require('path');
const fs   = require('fs');

const ROOT        = path.join(__dirname, '../..');
const COMMIT_MSG_FILE = path.join(ROOT, '.claude', 'tmp', 'commit-msg.txt');
const ACTIVE_TASK = path.join(ROOT, 'ACTIVE_TASK.md');

// ── Read commit message ───────────────────────────────────────────────────────
if (!fs.existsSync(COMMIT_MSG_FILE)) {
  console.error('✗ .claude/tmp/commit-msg.txt not found. AI must write commit message before calling this script.');
  process.exit(1);
}
const commitMsg = fs.readFileSync(COMMIT_MSG_FILE, 'utf8').trim();
if (!commitMsg) {
  console.error('✗ commit-msg.txt is empty.');
  process.exit(1);
}

// ── Read task title for PR ────────────────────────────────────────────────────
let taskTitle = 'Automated task';
if (fs.existsSync(ACTIVE_TASK)) {
  const m = fs.readFileSync(ACTIVE_TASK, 'utf8').match(/^##\s+Feature Title\s*[\r\n]+(.+)/m);
  if (m) taskTitle = m[1].trim();
}

function run(cmd, label, opts = {}) {
  console.log(`▶ ${label}`);
  try {
    const out = execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], ...opts });
    if (out && out.trim()) console.log(out.trim());
    return { ok: true, out: out || '' };
  } catch (err) {
    const msg = (err.stderr || err.stdout || err.message || '').toString().trim();
    if (!opts.allowFail) {
      console.error(`✗ ${label} failed:\n  ${msg}`);
      process.exit(1);
    }
    return { ok: false, out: msg };
  }
}

// ── 1. Verify stack ───────────────────────────────────────────────────────────
console.log('\n── Verification ────────────────────────────────────────────');
const verifyResult = spawnSync(
  'node',
  [path.join(__dirname, 'verify-stack.js')],
  { cwd: ROOT, encoding: 'utf8', stdio: 'inherit' }
);
if (verifyResult.status !== 0) {
  console.error('\n✗ Verification failed. Git loop aborted. Fix errors and re-run /task --done.\n');
  process.exit(1);
}

// ── 2. Get current branch ─────────────────────────────────────────────────────
console.log('\n── Git ─────────────────────────────────────────────────────');
let currentBranch;
try {
  currentBranch = execSync('git branch --show-current', { cwd: ROOT, encoding: 'utf8' }).trim();
} catch {
  console.error('✗ Could not determine current branch.');
  process.exit(1);
}
console.log(`   Branch: ${currentBranch}`);

if (currentBranch === 'develop' || currentBranch === 'main' || currentBranch === 'master') {
  console.error(`✗ Current branch is "${currentBranch}" — refusing to commit directly to protected branch.`);
  process.exit(1);
}

// ── 3. Stage + commit ─────────────────────────────────────────────────────────
run('git add .', 'Stage all changes');

// Write commit msg to temp file to avoid shell-escaping issues
const tmpMsgFile = path.join(ROOT, '.claude', 'tmp', '.git-commit-msg-tmp');
fs.writeFileSync(tmpMsgFile, commitMsg);
run(`git commit -F "${tmpMsgFile}"`, 'Commit');
fs.unlinkSync(tmpMsgFile);

// Clean up commit msg file after successful commit
fs.unlinkSync(COMMIT_MSG_FILE);

// ── 4. Push ───────────────────────────────────────────────────────────────────
run(`git push origin ${currentBranch}`, `Push ${currentBranch} to origin`);

// ── 5. PR ─────────────────────────────────────────────────────────────────────
console.log('\n── Pull Request ─────────────────────────────────────────────');

const ghCheck = spawnSync('gh', ['--version'], { encoding: 'utf8' });
const ghAvailable = ghCheck.status === 0;

if (ghAvailable) {
  const prBody = [
    'Automated PR created by Claude Code harness.',
    '',
    `**Task:** ${taskTitle}`,
    `**Branch:** \`${currentBranch}\``,
  ].join('\n');

  const prResult = run(
    `gh pr create --base develop --title "${taskTitle.replace(/"/g, '\\"')}" --body "${prBody.replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`,
    'Create PR via GitHub CLI',
    { allowFail: true }
  );

  if (!prResult.ok) {
    console.warn('⚠  gh pr create failed. Run manually:');
    console.log(`\n  gh pr create --base develop --head ${currentBranch} --title "${taskTitle}" --body "Automated PR."\n`);
  }
} else {
  console.log('ℹ  GitHub CLI (gh) not found. Create PR manually:\n');
  console.log(`  gh pr create --base develop --head ${currentBranch} --title "${taskTitle}" --body "Automated PR created by Claude Code harness."\n`);
  console.log('  Or open a PR at: <your-repo-url>/compare/develop...${currentBranch}\n');
}

console.log('\n✅ Git lifecycle complete.\n');
