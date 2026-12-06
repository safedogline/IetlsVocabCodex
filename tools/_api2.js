const { execFileSync } = require('child_process');
const fs = require('fs');

const GIT = 'C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-3.6.10\\resources\\app\\git\\cmd\\git.exe';
const TOKEN = process.env.GH_TOKEN;
const OWNER = 'safedogline';
const REPO = 'VocabCodex';
const BASE = process.argv[2];
const LOCAL = process.argv[3] || 'HEAD';

const api = async (method, path, body) => {
  const r = await fetch('https://api.github.com' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      'User-Agent': 'dsh',
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const txt = await r.text();
  let json;
  try { json = JSON.parse(txt); } catch { json = txt; }
  if (!r.ok) throw new Error(method + ' ' + path + ' -> ' + r.status + ' ' + txt.slice(0, 400));
  return json;
};

(async () => {
  const baseCommit = await api('GET', `/repos/${OWNER}/${REPO}/git/commits/${BASE}`);
  const localFull = execFileSync(GIT, ['rev-parse', LOCAL], { encoding: 'utf8' }).trim();
  const diff = execFileSync(GIT, ['-c', 'core.quotepath=false', 'diff', '--name-status', BASE, localFull], { encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean).map((l) => { const [st, ...p] = l.split('\t'); return { st: st[0], path: p.join('\t') }; });
  const counts = diff.reduce((a, d) => (a[d.st] = (a[d.st] || 0) + 1, a), {});
  console.log('diff:', JSON.stringify(counts));

  const entries = [];
  for (const d of diff) {
    const posix = d.path.split('\\').join('/');
    if (d.st === 'D') { entries.push({ path: posix, mode: '100644', type: 'blob', sha: null }); continue; }
    if (d.st !== 'A' && d.st !== 'M') throw new Error('unsupported ' + d.st + ' ' + d.path);
    const blob = await api('POST', `/repos/${OWNER}/${REPO}/git/blobs`, {
      content: fs.readFileSync(d.path).toString('base64'), encoding: 'base64'
    });
    entries.push({ path: posix, mode: '100644', type: 'blob', sha: blob.sha });
    process.stdout.write('.');
  }
  const tree = await api('POST', `/repos/${OWNER}/${REPO}/git/trees`, { base_tree: baseCommit.tree.sha, tree: entries });
  const msg = execFileSync(GIT, ['log', '-1', '--format=%B', localFull], { encoding: 'utf8' }).trim();
  const commit = await api('POST', `/repos/${OWNER}/${REPO}/git/commits`, { message: msg, tree: tree.sha, parents: [baseCommit.sha] });
  await api('PATCH', `/repos/${OWNER}/${REPO}/git/refs/heads/main`, { sha: commit.sha, force: true });
  console.log('\nremote main =', commit.sha);
})();