// Usage: node adduser.js <username> <ZoneName|ADMIN>
// The password is asked for on screen (not typed on the command line, so it is not saved in shell history).
// Re-run to reset a password; this also signs that user out everywhere.
// Remove a user: node adduser.js --delete <username>
const Database = require('better-sqlite3'), bcrypt = require('bcryptjs'), fs = require('fs'), path = require('path'), readline = require('readline');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const db = new Database(process.env.DB_PATH || 'tracker.db');
db.exec('create table if not exists users(name text primary key,hash text,zone text,admin int); create table if not exists sessions(sid text primary key,name text,exp int)');

const [, , a1, a2] = process.argv;
if (a1 === '--delete' && a2) {
  const n = a2.toLowerCase(); db.prepare('delete from sessions where name=?').run(n);
  console.log(db.prepare('delete from users where name=?').run(n).changes ? 'Deleted ' + n : 'No such user'); process.exit(0);
}
if (!a1 || !a2) { console.log('Usage: node adduser.js <username> <ZoneName|ADMIN>\n       node adduser.js --delete <username>\nZones: ' + CFG.zones.join(', ')); process.exit(1) }
const name = a1.toLowerCase().trim(), admin = a2.toUpperCase() === 'ADMIN';
if (!/^[a-z0-9._-]{3,30}$/.test(name)) { console.log('Username: 3-30 chars, letters/digits/._- only'); process.exit(1) }
const zone = admin ? null : CFG.zones.find(z => z.toLowerCase() === a2.toLowerCase());
if (!admin && !zone) { console.log('Unknown zone "' + a2 + '". Use one of: ' + CFG.zones.join(', ')); process.exit(1) }

function ask(q) {
  if (process.env.NEW_PASSWORD) return Promise.resolve(process.env.NEW_PASSWORD);
  return new Promise(res => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = s => rl.output.write(s.includes(q) ? s : '*'.repeat(s.length ? 1 : 0));
    rl.question(q, a => { rl.close(); process.stdout.write('\n'); res(a) });
  });
}
(async () => {
  const p = await ask('Password for ' + name + ': ');
  if (p.length < 10 || !/[a-zA-Z]/.test(p) || !/\d/.test(p)) { console.log('Password must be 10+ characters with letters and digits'); process.exit(1) }
  db.prepare('insert or replace into users values(?,?,?,?)').run(name, bcrypt.hashSync(p, 12), zone, admin ? 1 : 0);
  db.prepare('delete from sessions where name=?').run(name);
  console.log('Saved', name, admin ? '(Super Admin)' : '(zone ' + zone + ')');
})();
