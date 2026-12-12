'use strict';
/**
 * Runs the whole shop as ONE app (for hosts such as Hostinger's Node.js Web Apps):
 *   1. applies new database migrations (safe to repeat),
 *   2. creates the first admin if ADMIN_USERNAME + ADMIN_PASSWORD are set and no admin exists yet,
 *   3. starts the backend privately on 127.0.0.1:BACKEND_PORT (default 4000),
 *   4. starts the website on the host's public PORT; it forwards /api and /uploads to the backend.
 * If either part stops, the launcher exits so the host restarts everything.
 */
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');

const root = __dirname;
const backendDir = path.join(root, 'backend');
const frontendDir = path.join(root, 'frontend');
const publicPort = process.env.PORT || '3000';
const backendPort = process.env.BACKEND_PORT || '4000';
const log = (m) => console.log(`[launcher] ${m}`);

function step(label, script) {
  log(label);
  const r = spawnSync(process.execPath, [script], { cwd: backendDir, stdio: 'inherit', env: process.env });
  if (r.status !== 0) { log(`${label} FAILED (exit ${r.status}). Fix the problem above and restart.`); process.exit(1); }
}

if (process.env.RUN_MIGRATIONS !== 'false') step('Applying database migrations', 'scripts/migrate.js');
if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) step('Checking the first admin account', 'scripts/bootstrap-admin.js');

const children = [];
function run(name, args, cwd, env) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  children.push(child);
  child.on('exit', (code, signal) => { log(`${name} stopped (${signal || code}). Shutting down.`); shutdown(code || 1); });
}
let closing = false;
function shutdown(code) {
  if (closing) return; closing = true;
  for (const c of children) { try { c.kill('SIGTERM'); } catch { /* already gone */ } }
  setTimeout(() => process.exit(code), 3000).unref();
}
process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));

run('backend', ['server.js'], backendDir, { PORT: backendPort });
run('website', [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', publicPort], frontendDir, {
  AYASHMART_BACKEND_INTERNAL_URL: `http://127.0.0.1:${backendPort}`,
});
log(`Shop on port ${publicPort}, backend on 127.0.0.1:${backendPort}`);
