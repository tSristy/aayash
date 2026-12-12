'use strict';
const { pool } = require('../../../db');
const { HttpError, route, intParam, audit } = require('../../lib/http');

const HEX = /^#[0-9a-f]{6}$/i;
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const cleanValue = (v) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (!s || s.length > 100) throw new HttpError(400, 'Each value must be 1–100 characters.'); return s; };
const swatchOf = (v) => { if (v === undefined || v === null || v === '') return null; if (!HEX.test(String(v))) throw new HttpError(400, 'A colour must look like #AABBCC.'); return String(v).toUpperCase(); };

async function withValues(where = '', args = []) {
  const [sets] = await pool.query(`SELECT * FROM option_sets ${where} ORDER BY sort_order, id`, args);
  if (!sets.length) return [];
  const [vals] = await pool.query('SELECT id, set_id, value, swatch, sort_order FROM option_set_values WHERE set_id IN (?) ORDER BY sort_order, id', [sets.map((s) => s.id)]);
  return sets.map((s) => ({ ...s, values: vals.filter((v) => v.set_id === s.id) }));
}

const list = route(async (_req, res) => res.json({ items: await withValues() }));

const create = route(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 100) throw new HttpError(400, 'Enter a name, for example Colour.');
  const display = req.body?.display === 'color' ? 'color' : 'text';
  const code = slug(name) || 'option';
  const [[dup]] = await pool.query('SELECT id FROM option_sets WHERE code = ?', [code]);
  if (dup) throw new HttpError(409, 'A list with this name already exists.');
  const [r] = await pool.query('INSERT INTO option_sets (code, name, display, sort_order) VALUES (?, ?, ?, (SELECT COALESCE(MAX(s.sort_order), 0) + 1 FROM option_sets s))', [code, name, display]);
  await audit(req.adminUser.id, 'option_set_create', 'option_set', r.insertId, name);
  res.status(201).json((await withValues('WHERE id = ?', [r.insertId]))[0]);
});

const update = route(async (req, res) => {
  const id = intParam(req.params.id);
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 100) throw new HttpError(400, 'Enter a name.');
  const [r] = await pool.query('UPDATE option_sets SET name = ?, display = ?, is_active = ? WHERE id = ?', [name, req.body?.display === 'color' ? 'color' : 'text', req.body?.is_active === false || req.body?.is_active === 0 ? 0 : 1, id]);
  if (!r.affectedRows) throw new HttpError(404, 'List not found.');
  res.json((await withValues('WHERE id = ?', [id]))[0]);
});

const remove = route(async (req, res) => {
  const id = intParam(req.params.id);
  const [r] = await pool.query('DELETE FROM option_sets WHERE id = ?', [id]);
  if (!r.affectedRows) throw new HttpError(404, 'List not found.');
  await audit(req.adminUser.id, 'option_set_delete', 'option_set', id, '');
  res.json({ ok: true });
});

// Add many at once: [{ value, swatch? }]. Values already in the list are skipped, so pasting twice is harmless.
const addValues = route(async (req, res) => {
  const id = intParam(req.params.id);
  const [[set]] = await pool.query('SELECT id FROM option_sets WHERE id = ?', [id]);
  if (!set) throw new HttpError(404, 'List not found.');
  const rows = Array.isArray(req.body?.values) ? req.body.values : [];
  if (!rows.length || rows.length > 300) throw new HttpError(400, 'Add between 1 and 300 values at a time.');
  const [[{ top }]] = await pool.query('SELECT COALESCE(MAX(sort_order), 0) AS top FROM option_set_values WHERE set_id = ?', [id]);
  let order = Number(top); let added = 0;
  for (const row of rows) {
    const value = cleanValue(typeof row === 'string' ? row : row.value);
    const swatch = swatchOf(typeof row === 'string' ? null : row.swatch);
    order += 1;
    const [r] = await pool.query('INSERT IGNORE INTO option_set_values (set_id, value, swatch, sort_order) VALUES (?, ?, ?, ?)', [id, value, swatch, order]);
    added += r.affectedRows;
  }
  res.status(201).json({ added, set: (await withValues('WHERE id = ?', [id]))[0] });
});

const updateValue = route(async (req, res) => {
  const id = intParam(req.params.valueId);
  try {
    const [r] = await pool.query('UPDATE option_set_values SET value = ?, swatch = ? WHERE id = ?', [cleanValue(req.body?.value), swatchOf(req.body?.swatch), id]);
    if (!r.affectedRows) throw new HttpError(404, 'Value not found.');
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'That value is already in the list.'); throw e; }
  res.json({ ok: true });
});

const removeValue = route(async (req, res) => {
  const [r] = await pool.query('DELETE FROM option_set_values WHERE id = ?', [intParam(req.params.valueId)]);
  if (!r.affectedRows) throw new HttpError(404, 'Value not found.');
  res.json({ ok: true });
});

module.exports = { list, create, update, remove, addValues, updateValue, removeValue };
