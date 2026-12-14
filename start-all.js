'use strict';

const path = require('node:path');
const http = require('node:http');
const dotenv = require('./backend/node_modules/dotenv');

const backendDir = path.join(__dirname, 'backend');
const frontendDir = path.join(__dirname, 'frontend');

const assignedPort = process.env.PORT;
const port = Number(assignedPort || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Invalid PORT');
}

const host = assignedPort ? '0.0.0.0' : '127.0.0.1';

dotenv.config({
  path: path.join(backendDir, '.env'),
});

process.env.NODE_ENV = 'production';
process.env.PORT = String(port);
process.env.AYASHMART_BACKEND_INTERNAL_URL =
  `http://127.0.0.1:${port}`;

process.env.BACKGROUND_JOBS = 'off';

const next = require('./frontend/node_modules/next');

const { app: backendApp } =
  require('./backend/server');

const { sequelize } =
  require('./backend/src/db/sequelize');

const { runMigrations } =
  require('./backend/src/db/migration-runner');

const { seedInitialAdmin } =
  require('./backend/src/bootstrap/admin');

// ---------------------------------------
// Direct admin session verification
// Single-process hosting compatibility
// ---------------------------------------

const {
  COOKIE,
  findSession,
  publicUser,
} = require('./backend/src/auth/session');

const {
  permissionsFor,
} = require('./backend/src/auth/access');

globalThis[Symbol.for('aayash.admin.session')] =
  async (raw) => {
    if (
      typeof raw !== 'string' ||
      !/^[0-9a-f]{64}$/.test(raw)
    ) {
      return null;
    }

    const session = await findSession({
      headers: {
        cookie: `${COOKIE}=${raw}`,
      },
    });

    if (!session) {
      return null;
    }

    return {
      ...publicUser(session.user),
      permissions: await permissionsFor(session.user),
    };
  };

// ---------------------------------------
// Application startup
// ---------------------------------------

async function main() {
  if (process.env.RUN_MIGRATIONS !== 'false') {
    await runMigrations();
  } else {
    await sequelize.authenticate();

    await sequelize.query(
      'SELECT 1 FROM admin_roles LIMIT 0'
    );
  }

  if (
    process.env.ADMIN_USERNAME &&
    process.env.ADMIN_PASSWORD
  ) {
    await seedInitialAdmin();
  }

  const website = next({
    dev: false,
    dir: frontendDir,
    hostname: host,
    port,
  });

  await website.prepare();

  const handle = website.getRequestHandler();

  const server = http.createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0];

    // Express backend API and uploaded media
    if (
      pathname === '/api' ||
      pathname.startsWith('/api/') ||
      pathname === '/uploads' ||
      pathname.startsWith('/uploads/')
    ) {
      return backendApp(req, res);
    }

    // Next.js frontend
    Promise.resolve()
      .then(() => handle(req, res))
      .catch((error) => {
        console.error(
          'Next.js request failed:',
          error.message
        );

        if (res.headersSent) {
          return res.destroy();
        }

        res.statusCode = 500;
        res.end('Internal Server Error');
      });
  });

  server.on('error', (error) => {
    console.error(
      'Server error:',
      error.message
    );

    process.exit(1);
  });

  server.listen(port, host, () => {
    console.log(
      `[launcher] Single-process app listening on ${host}:${port}`
    );
  });
}

main().catch((error) => {
  console.error(
    'Startup failed:',
    error.message
  );

  process.exit(1);
});
