'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { storeImage } = require('../src/media/image-storage');

const img = { buffer: Buffer.from([1, 2, 3]), extension: 'png', mimeType: 'image/png' };
const keep = { ...process.env };
test.afterEach(() => { for (const k of ['NODE_ENV', 'MEDIA_ALLOW_LOCAL', 'MEDIA_UPLOAD_DIR', 'MEDIA_STORAGE']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } });

test('production refuses local storage unless the owner opts in', async () => {
  process.env.NODE_ENV = 'production'; process.env.MEDIA_STORAGE = 'local'; delete process.env.MEDIA_ALLOW_LOCAL;
  await assert.rejects(() => storeImage(img), /disabled in production/);
});
test('opting in still needs an absolute folder outside the app', async () => {
  process.env.NODE_ENV = 'production'; process.env.MEDIA_STORAGE = 'local'; process.env.MEDIA_ALLOW_LOCAL = 'true'; delete process.env.MEDIA_UPLOAD_DIR;
  await assert.rejects(() => storeImage(img), /MEDIA_UPLOAD_DIR/);
  process.env.MEDIA_UPLOAD_DIR = 'uploads';
  await assert.rejects(() => storeImage(img), /MEDIA_UPLOAD_DIR/);
});
test('opted in with a real folder, the image is saved there and gets a /uploads/ link', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayash-up-'));
  process.env.NODE_ENV = 'production'; process.env.MEDIA_STORAGE = 'local'; process.env.MEDIA_ALLOW_LOCAL = 'true'; process.env.MEDIA_UPLOAD_DIR = dir;
  const r = await storeImage(img);
  assert.match(r.url, /^\/uploads\/[a-f0-9-]{36}\.png$/);
  assert.ok(fs.existsSync(path.join(dir, path.basename(r.url))));
});
