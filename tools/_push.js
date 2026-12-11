const { execFileSync } = require('child_process');
const fs = require('fs');

const GIT = 'C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-3.6.10\\resources\\app\\git\\cmd\\git.exe';
const TOKEN = process.env.GH_TOKEN;
const REPO = 'safedogline/IetlsVocabCodex';
const git = (args) => execFileSync(GIT, args, { encoding: 'utf8', maxBuffer: 1 << 28 });

async function api(path, method, body) {
  const r = await fetch('https://api.github.com' + path, {
    method: method || 'GET',
    headers: { Authorization: 'Bearer ' + TOKEN, 'User-Agent': 'dsh', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  if (!r.ok) throw new Error(method + ' ' + path + ' ' + r.status + ' ' + text.slice(0, 400));
  return JSON.parse(text);
}

const files = process.env.FILES ? process.env.FILES.split('\n').map((x) => x.trim()).filter(Boolean) : process.argv.slice(2);
const message = process.env.COMMIT_MESSAGE || 'update';

async function main() {
  const head = git(['rev-parse', 'HEAD']).trim();
  const ref = await api(`/repos/${REPO}/git/refs/heads/main`);
  const parent = ref.object.sha;
  const parentCommit = await api(`/repos/${REPO}/git/commits/${parent}`);
  const baseTree = parentCommit.tree.sha;

  const entries = [];
  for (const path of files) {
    const content = fs.readFileSync(path);
    const blob = await api(`/repos/${REPO}/git/blobs`, 'POST', { content: content.toString('base64'), encoding: 'base64' });
    entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    console.log('blob', path, blob.sha, content.length);
  }

  const tree = await api(`/repos/${REPO}/git/trees`, 'POST', { base_tree: baseTree, tree: entries });
  const commit = await api(`/repos/${REPO}/git/commits`, 'POST', { message, tree: tree.sha, parents: [parent] });
  await api(`/repos/${REPO}/git/refs/heads/main`, 'PATCH', { sha: commit.sha, force: true });
  console.log('pushed', commit.sha, 'tree', tree.sha, 'local head', head);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
