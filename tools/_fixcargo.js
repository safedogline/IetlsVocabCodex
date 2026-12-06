const fs = require('fs');
const p = 'float-rs/Cargo.toml';
let s = fs.readFileSync(p, 'utf8');
const before = s;
s = s.replace('../desktop-rs/vendor/', 'vendor/');
if (s === before) { console.log('no change:', /wry\s*=\s*\{[^}]*\}/.exec(s)[0]); }
fs.writeFileSync(p, s, 'utf8');
console.log(/wry\s*=\s*\{[^}]*\}/.exec(s)[0]);