// npm run dev   -> Tally server (Rust, port 5180) + Vite dev server (port 5173, live reload)
// npm start     -> build the app, then run the Tally server, which serves it at http://localhost:5180
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const mode = process.argv[2];
const vite = ['node_modules/vite/bin/vite.js'];
const exe = `server/target/release/tally-server${process.platform === 'win32' ? '.exe' : ''}`;

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error?.code === 'ENOENT') {
    console.error(`\n"${command}" was not found. Install Rust from https://rustup.rs to build the Tally server.`);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (mode === 'start') run(process.execPath, [...vite, 'build']);
run('cargo', ['build', '--release', '--manifest-path', 'server/Cargo.toml']);
if (!existsSync(exe)) {
  console.error(`Could not find ${exe}`);
  process.exit(1);
}

// The server is started directly (not through cargo) so that stopping this script also stops it.
// In dev mode Vite opens the browser, so the server stays quiet.
const env = mode === 'dev' ? { ...process.env, TALLY_NO_OPEN: '1' } : process.env;
const children = [spawn(exe, [], { stdio: 'inherit', env })];
if (mode === 'dev') children.push(spawn(process.execPath, vite, { stdio: 'inherit' }));

const stop = () => children.forEach((c) => c.kill());
children.forEach((c) => c.on('exit', () => { stop(); process.exit(); }));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
