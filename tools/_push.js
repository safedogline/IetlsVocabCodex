const { execFileSync } = require('child_process');
const fs = require('fs');

const GIT = 'C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-3.6.10\\resources\\app\\git\\cmd\\git.exe';
const OWNER = 'safedogline';
const REPO = 'IetlsVocabCodex';
const TOKEN = process.env.GH_TOKEN;
const DBASE = process.argv[2];
const LBASE = process.argv[3];
const HEAD = process.argv[4] || 'HEAD';

async function api(method, path, body) {
  const res = await fetch('https://api.github.com' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      'User-Agent': 'dsh',
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(method + ' ' + path + ' -> ' + res.status + ' ' + text.slice(0, 300));
  return data;
}

(async () => {
  const remote = await api('GET', '/repos/' + OWNER + '/' + REPO + '/git/commits/' + DBASE);
  const headSha = execFileSync(GIT, ['rev-parse', HEAD], { encoding: 'utf8' }).trim();
  const changes = execFileSync(GIT, ['-c', 'core.quotepath=false', 'diff', '--name-status', LBASE, headSha], { encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean).map((line) => {
      const parts = line.split('\t');
      return { status: parts[0][0], path: parts[1], from: parts[2] };
    });

  const entries = [];
  for (const change of changes) {
    if (change.status === 'D') {
      entries.push({ path: change.path, mode: '100644', type: 'blob', sha: null });
      continue;
    }
    if (change.status === 'R') {
      entries.push({ path: change.from, mode: '100644', type: 'blob', sha: null });
    }
    // 文本文件统一按 LF 发送：本地 CRLF 的行尾会让远端 blob 与 git 索引里的 blob 不一致
    const TEXT_EXT = /\.(md|css|js|html|json|tsv|svg|rs|toml|txt|ps1)$/i;
    const rawBuffer = fs.readFileSync(change.path);
    const buffer = TEXT_EXT.test(change.path)
      ? Buffer.from(rawBuffer.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')
      : rawBuffer;
    const content = buffer.toString('base64');
    const blob = await api('POST', '/repos/' + OWNER + '/' + REPO + '/git/blobs', { content, encoding: 'base64' });
    entries.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const tree = await api('POST', '/repos/' + OWNER + '/' + REPO + '/git/trees', { base_tree: remote.tree.sha, tree: entries });
  const message = execFileSync(GIT, ['log', '-1', '--format=%B', headSha], { encoding: 'utf8' }).trim();
  const commit = await api('POST', '/repos/' + OWNER + '/' + REPO + '/git/commits', { message, tree: tree.sha, parents: [remote.sha] });
  await api('PATCH', '/repos/' + OWNER + '/' + REPO + '/git/refs/heads/main', { sha: commit.sha, force: true });
  console.log('entries ' + entries.length + ' remote main ' + commit.sha);
})();