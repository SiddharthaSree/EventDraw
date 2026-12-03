import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { harness } from './helpers.js';
import { localPool } from '../scripts/local-pool.js';
import { initialize } from '../lib/database.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aN8AAAAASUVORK5CYII=', 'base64');

test('persistent server requires an explicit email-only access acknowledgement', () => {
  const result = spawnSync(process.execPath, ['server.js'], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: 'postgresql://localhost/test',
      SESSION_SECRET: 'test-secret-with-more-than-thirty-two-characters',
      ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'a-test-password-for-admin',
      ACKNOWLEDGE_EMAIL_ONLY_ACCESS: 'false' },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ACKNOWLEDGE_EMAIL_ONLY_ACCESS=true/);
});

test('a fresh database starts with an empty, open, generic event', async () => {
  const pool = await localPool();
  try {
    await initialize(pool);
    const { rows: [event] } = await pool.query('SELECT * FROM events');
    assert.equal(event.title, 'Your celebration draw');
    assert.equal(event.timezone, 'UTC');
    assert.ok(new Date(event.signup_closes_at) > new Date());
    assert.equal((await pool.query('SELECT * FROM people')).rows.length, 0);
    assert.equal((await pool.query('SELECT * FROM tasks')).rows.length, 0);
  } finally { await pool.end(); }
});

test('themes are per-event, validated, authenticated, and removable', async () => {
  const h = await harness();
  try {
    const csrf = (await h.admin.get('/api/session')).body.csrf;
    const put = (path, data, type = 'image/png') =>
      h.admin.put(`/api${path}`).set('x-csrf-token', csrf).set('Content-Type', type).send(data);
    const anonymous = request.agent(h.app);
    const anonCsrf = (await anonymous.get('/api/session')).body.csrf;
    await anonymous.put('/api/admin/events/1/images/logo').set('x-csrf-token', anonCsrf).set('Content-Type', 'image/png').send(png).expect(401);
    await h.admin.put('/api/admin/events/1/images/logo').set('Content-Type', 'image/png').send(png).expect(403);
    await put('/admin/events/1/images/logo', Buffer.from('not an image')).expect(400);
    await put('/admin/events/1/images/logo', Buffer.alloc(2 * 1024 * 1024 + 1)).expect(413);
    await put('/admin/events/1/images/logo', png).expect(200);
    const image = await request(h.app).get('/api/events/1/images/logo').expect(200);
    assert.equal(image.headers['content-type'], 'image/png');
    assert.deepEqual(image.body, png);
    assert.deepEqual((await request(h.app).get('/api/events/1/public')).body.images.map(i => i.kind), ['logo']);
    await h.write('patch', '/admin/events/1', { ...h.settings, timezone: 'not/a-zone' }).expect(400);
    await h.write('patch', '/admin/events/1', { ...h.settings, theme_color: 'url(javascript:1)' }).expect(400);
    await h.write('patch', '/admin/events/1', { ...h.settings, timezone: 'America/New_York', theme_color: '#123456' }).expect(200);
    const event = (await request(h.app).get('/api/events/1/public')).body.event;
    assert.equal(event.timezone, 'America/New_York');
    assert.equal(event.theme_color, '#123456');
    const second = (await h.write('post', '/admin/events', { ...h.settings, title: 'Second event' }).expect(201)).body;
    assert.deepEqual((await request(h.app).get(`/api/events/${second.id}/public`)).body.images, []);
    await request(h.app).get(`/api/events/${second.id}/images/logo`).expect(404);
    await h.write('delete', '/admin/events/1/images/logo', {}).expect(200);
    await request(h.app).get('/api/events/1/images/logo').expect(404);
    await h.write('patch', '/admin/events/1', { ...h.settings, status: 'ended' }).expect(200);
    await put('/admin/events/1/images/logo', png).expect(400);
  } finally { await h.pool.end(); }
});

test('browser: organizers can customize an event and upload branding', async () => {
  const h = await harness();
  const server = h.app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  let browser;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/#admin`);
    await page.getByLabel('Admin email').fill(h.config.adminEmail);
    await page.getByLabel('Admin password').fill(h.config.adminPassword);
    await page.getByRole('button', { name: 'Sign in to admin' }).click();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const settings = page.locator('[data-form="settings"]');
    await settings.getByLabel('Event title').fill('Summer festival');
    await settings.getByLabel('Display time zone (IANA)').fill('Europe/London');
    await settings.getByLabel('Theme color').fill('#123456');
    await settings.getByRole('button', { name: 'Save event settings' }).click();
    await page.waitForFunction(() => document.title === 'Summer festival | EventDraw');
    await page.getByLabel('Choose logo image').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('button', { name: 'Upload logo' }).click();
    await page.getByRole('button', { name: 'Remove logo' }).waitFor();
    await page.getByLabel('Choose background image').setInputFiles({ name: 'background.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('button', { name: 'Upload background' }).click();
    await page.getByRole('button', { name: 'Remove background' }).waitFor();
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await page.getByRole('heading', { name: 'Summer festival' }).waitFor();
    assert.equal(await page.locator('.brand img').evaluate(image => image.complete && image.naturalWidth > 0), true);
    assert.equal(await page.locator('.timezone').textContent(), 'Event times: Europe/London');
    assert.ok(await page.locator('.hero').evaluate(el => getComputedStyle(el).backgroundImage.includes('/images/background')));
    await page.getByRole('link', { name: 'Live draw', exact: true }).click();
    await page.getByRole('button', { name: 'Presentation mode' }).click();
    await page.waitForFunction(() => Boolean(document.fullscreenElement));
    assert.equal(await page.locator('.presentation-logo').evaluate(image => image.complete && image.naturalWidth > 0), true);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
    await h.pool.end();
  }
});
