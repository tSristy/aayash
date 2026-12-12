'use strict';

const { pool } = require('../../../db');
const { HttpError, route, withTx, intParam, money, text, dateOnly, today, paging, pageResult, likeEscape, audit } = require('../../lib/http');
const { moveSimple, syncCombos } = require('../../services/inventory/stock');
const { addTransaction } = require('../../services/accounts/ledger');

const SUPPLIER_DUE_SQL = `(s.opening_due + COALESCE((SELECT SUM(p.total - p.paid) FROM purchases p WHERE p.supplier_id = s.id AND p.status = 'received'), 0))`;

const listSuppliers = route(async (req, res) => {
  const list = paging(req.query);
  const where = [];
  const params = [];
  if (req.query.q) {
    const like = `%${likeEscape(String(req.query.q).slice(0, 100))}%`;
    where.push('(s.name LIKE ? OR s.phone LIKE ?)'); params.push(like, like);
  }
  if (req.query.active === '1') where.push('s.is_active = 1');
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[count]] = await pool.query(`SELECT COUNT(*) AS n FROM suppliers s ${clause}`, params);
  const [rows] = await pool.query(`
    SELECT s.*, ${SUPPLIER_DUE_SQL} AS due,
      COALESCE((SELECT SUM(p.total) FROM purchases p WHERE p.supplier_id = s.id AND p.status = 'received'), 0) AS purchased
    FROM suppliers s ${clause} ORDER BY s.id DESC LIMIT ? OFFSET ?`, [...params, list.limit, list.offset]);
  res.json(pageResult(rows.map((r) => ({ ...r, due: Number(r.due), purchased: Number(r.purchased), opening_due: Number(r.opening_due) })), Number(count.n), list));
});

const getSupplier = route(async (req, res) => {
  const id = intParam(req.params.id);
  const [[supplier]] = await pool.query(`SELECT s.*, ${SUPPLIER_DUE_SQL} AS due FROM suppliers s WHERE s.id = ?`, [id]);
  if (!supplier) throw new HttpError(404, 'Supplier not found.');
  const [purchases] = await pool.query("SELECT id, ref_no, purchase_date, total, paid, status FROM purchases WHERE supplier_id = ? ORDER BY id DESC LIMIT 100", [id]);
  const [payments] = await pool.query(`
    SELECT t.id, t.amount, t.txn_date, t.note, a.name AS account FROM transactions t JOIN accounts a ON a.id = t.account_id
    WHERE t.ref_type IN ('supplier_payment') AND t.ref_id = ? ORDER BY t.id DESC LIMIT 100`, [id]);
  res.json({ ...supplier, due: Number(supplier.due), opening_due: Number(supplier.opening_due), purchases: purchases.map((p) => ({ ...p, total: Number(p.total), paid: Number(p.paid) })), payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })) });
});

function supplierInput(b) {
  return {
    name: text(b.name, 'Name', { max: 160, required: true }), phone: text(b.phone, 'Phone', { max: 30 }),
    email: text(b.email, 'Email', { max: 190 }), address: text(b.address, 'Address', { max: 255 }),
    opening_due: money(b.opening_due ?? 0, 'Opening due'), note: text(b.note, 'Note', { max: 500 }),
    is_active: b.is_active === undefined ? 1 : (b.is_active ? 1 : 0),
  };
}

const createSupplier = route(async (req, res) => {
  const d = supplierInput(req.body || {});
  const [r] = await pool.query('INSERT INTO suppliers (name, phone, email, address, opening_due, note, is_active) VALUES (?,?,?,?,?,?,?)',
    [d.name, d.phone, d.email, d.address, d.opening_due, d.note, d.is_active]);
  res.status(201).json({ id: r.insertId });
});

const updateSupplier = route(async (req, res) => {
  const id = intParam(req.params.id);
  const d = supplierInput(req.body || {});
  const [r] = await pool.query('UPDATE suppliers SET name=?, phone=?, email=?, address=?, opening_due=?, note=?, is_active=? WHERE id=?',
    [d.name, d.phone, d.email, d.address, d.opening_due, d.note, d.is_active, id]);
  if (!r.affectedRows) throw new HttpError(404, 'Supplier not found.');
  res.json({ ok: true });
});

const deleteSupplier = route(async (req, res) => {
  const id = intParam(req.params.id);
  const [[used]] = await pool.query('SELECT COUNT(*) AS n FROM purchases WHERE supplier_id = ?', [id]);
  if (Number(used.n)) throw new HttpError(409, 'This supplier has purchases. Mark it inactive instead.');
  await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);
  res.json({ ok: true });
});

/** Pay a supplier: oldest unpaid purchases first, any remainder reduces the opening due. */
const paySupplier = route(async (req, res) => {
  const id = intParam(req.params.id);
  const amount = money(req.body?.amount, 'Amount', { allowZero: false });
  const accountId = intParam(req.body?.accountId, 'account');
  await withTx(async (conn) => {
    const [[supplier]] = await conn.query('SELECT * FROM suppliers WHERE id = ? FOR UPDATE', [id]);
    if (!supplier) throw new HttpError(404, 'Supplier not found.');
    const [open] = await conn.query("SELECT id, total, paid FROM purchases WHERE supplier_id = ? AND status = 'received' AND paid < total ORDER BY purchase_date, id FOR UPDATE", [id]);
    const totalDue = open.reduce((s, p) => s + Number(p.total) - Number(p.paid), 0) + Number(supplier.opening_due);
    if (amount > totalDue + 0.001) throw new HttpError(400, `Payment exceeds the amount due (৳${totalDue.toFixed(2)}).`);
    let left = amount;
    for (const p of open) {
      if (left <= 0) break;
      const pay = Math.min(left, Number(p.total) - Number(p.paid));
      await conn.query('UPDATE purchases SET paid = paid + ? WHERE id = ?', [pay, p.id]);
      left = Math.round((left - pay) * 100) / 100;
    }
    if (left > 0) await conn.query('UPDATE suppliers SET opening_due = GREATEST(0, opening_due - ?) WHERE id = ?', [left, id]);
    await addTransaction(conn, { accountId, kind: 'expense', amount, purposeName: 'Purchase', date: req.body?.date ? dateOnly(req.body.date) : null,
      note: `Payment to ${supplier.name}${req.body?.note ? ` – ${String(req.body.note).slice(0, 200)}` : ''}`, refType: 'supplier_payment', refId: id, adminId: req.adminUser.id });
  });
  res.json({ ok: true });
});

// -------------------------------------------------------------- purchases
const listPurchases = route(async (req, res) => {
  const list = paging(req.query);
  const where = [];
  const params = [];
  if (req.query.supplier_id) { where.push('p.supplier_id = ?'); params.push(intParam(req.query.supplier_id)); }
  if (req.query.q) { where.push('(p.ref_no LIKE ? OR s.name LIKE ?)'); const like = `%${likeEscape(String(req.query.q).slice(0, 100))}%`; params.push(like, like); }
  if (req.query.status === 'due') where.push("p.status = 'received' AND p.paid < p.total");
  const from = dateOnly(req.query.from, 'From date', { required: false });
  const to = dateOnly(req.query.to, 'To date', { required: false });
  if (from) { where.push('p.purchase_date >= ?'); params.push(from); }
  if (to) { where.push('p.purchase_date <= ?'); params.push(to); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[count]] = await pool.query(`SELECT COUNT(*) AS n FROM purchases p JOIN suppliers s ON s.id = p.supplier_id ${clause}`, params);
  const [rows] = await pool.query(`
    SELECT p.id, p.ref_no, p.purchase_date, p.total, p.paid, p.status, s.name AS supplier,
           (SELECT COUNT(*) FROM purchase_items i WHERE i.purchase_id = p.id) AS item_count
    FROM purchases p JOIN suppliers s ON s.id = p.supplier_id ${clause} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...params, list.limit, list.offset]);
  res.json(pageResult(rows.map((r) => ({ ...r, total: Number(r.total), paid: Number(r.paid), due: Number(r.total) - Number(r.paid) })), Number(count.n), list));
});

const getPurchase = route(async (req, res) => {
  const id = intParam(req.params.id);
  const [[purchase]] = await pool.query("SELECT p.*, DATE_FORMAT(p.purchase_date, '%Y-%m-%d') AS purchase_date, s.name AS supplier FROM purchases p JOIN suppliers s ON s.id = p.supplier_id WHERE p.id = ?", [id]);
  if (!purchase) throw new HttpError(404, 'Purchase not found.');
  const [items] = await pool.query('SELECT i.*, v.sku, v.label, v.stock, v.cost_price FROM purchase_items i JOIN product_variants v ON v.id = i.variant_id WHERE i.purchase_id = ? ORDER BY i.id', [id]);
  const [lastMoves] = await pool.query(`
    SELECT i.variant_id, sm.ref_type, sm.ref_id
    FROM purchase_items i
    LEFT JOIN stock_movements sm ON sm.id = (
      SELECT MAX(m.id) FROM stock_movements m WHERE m.variant_id = i.variant_id
    )
    WHERE i.purchase_id = ?`, [id]);
  const safeLast = new Set(lastMoves.filter((m) => ['purchase', 'purchase_edit'].includes(m.ref_type) && Number(m.ref_id) === id).map((m) => Number(m.variant_id)));
  const inventoryEditable = purchase.status === 'received' && items.every((i) => safeLast.has(Number(i.variant_id)));
  res.json({ ...purchase, revision: Number(purchase.revision), inventory_editable: inventoryEditable, subtotal: Number(purchase.subtotal), discount: Number(purchase.discount), total: Number(purchase.total), paid: Number(purchase.paid), items: items.map((i) => ({ ...i, unit_cost: Number(i.unit_cost), line_total: Number(i.line_total), stock: Number(i.stock), cost_price: Number(i.cost_price) })) });
});

const createPurchase = route(async (req, res) => {
  const b = req.body || {};
  const supplierId = intParam(b.supplierId, 'supplier');
  const date = b.date ? dateOnly(b.date) : today();
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length || items.length > 100) throw new HttpError(400, 'Add 1–100 products.');
  const discount = money(b.discount ?? 0, 'Discount');
  const paid = money(b.paid ?? 0, 'Paid amount');
  const id = await withTx(async (conn) => {
    const [[supplier]] = await conn.query('SELECT id, name, is_active FROM suppliers WHERE id = ? FOR UPDATE', [supplierId]);
    if (!supplier || !supplier.is_active) throw new HttpError(400, 'Choose an active supplier.');
    const lines = [];
    const seen = new Set();
    for (const raw of items) {
      const variantId = intParam(raw.variantId, 'variant');
      if (seen.has(variantId)) throw new HttpError(400, 'A product appears twice. Combine the quantities.');
      seen.add(variantId);
      const qty = Number(raw.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000000) throw new HttpError(400, 'A quantity is invalid.');
      const unitCost = money(raw.unitCost, 'Unit cost');
      const [[v]] = await conn.query('SELECT v.id, v.product_id, v.label, v.stock, v.cost_price, p.name, p.is_combo FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?', [variantId]);
      if (!v) throw new HttpError(400, 'A product no longer exists.');
      if (v.is_combo) throw new HttpError(400, 'Combos cannot be purchased; buy their components.');
      lines.push({ ...v, qty, unitCost, lineTotal: Math.round(unitCost * qty * 100) / 100 });
    }
    const subtotal = Math.round(lines.reduce((s, l) => s + l.lineTotal, 0) * 100) / 100;
    if (discount > subtotal) throw new HttpError(400, 'Discount cannot exceed the subtotal.');
    const total = Math.round((subtotal - discount) * 100) / 100;
    if (paid > total) throw new HttpError(400, 'Paid amount cannot exceed the total.');
    const [created] = await conn.query(
      'INSERT INTO purchases (ref_no, supplier_id, purchase_date, subtotal, discount, total, paid, note, admin_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [`TMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, supplierId, date, subtotal, discount, total, paid, text(b.note, 'Note', { max: 500 }), req.adminUser.id]);
    const purchaseId = created.insertId;
    await conn.query('UPDATE purchases SET ref_no = ? WHERE id = ?', [`PUR-${String(purchaseId).padStart(6, '0')}`, purchaseId]);
    for (const l of lines.sort((a, c) => a.id - c.id)) {
      await conn.query('INSERT INTO purchase_items (purchase_id, variant_id, product_id, name, qty, unit_cost, line_total) VALUES (?,?,?,?,?,?,?)',
        [purchaseId, l.id, l.product_id, `${l.name} (${l.label})`, l.qty, l.unitCost, l.lineTotal]);
      const [[lock]] = await conn.query('SELECT stock, cost_price FROM product_variants WHERE id = ? FOR UPDATE', [l.id]);
      const onHand = Math.max(0, Number(lock.stock));
      const cost = onHand > 0 ? (onHand * Number(lock.cost_price) + l.qty * l.unitCost) / (onHand + l.qty) : l.unitCost;
      await moveSimple(conn, { variantId: l.id, change: l.qty, type: 'purchase', refType: 'purchase', refId: purchaseId, unitCost: l.unitCost, adminId: req.adminUser.id, note: supplier.name });
      await conn.query('UPDATE product_variants SET cost_price = ? WHERE id = ?', [Math.round(cost * 100) / 100, l.id]);
    }
    await syncCombos(conn, lines.map((l) => l.id));
    if (paid > 0) {
      await addTransaction(conn, { accountId: intParam(b.accountId, 'account'), kind: 'expense', amount: paid, purposeName: 'Purchase', date,
        note: `Purchase PUR-${String(purchaseId).padStart(6, '0')} (${supplier.name})`, refType: 'purchase', refId: purchaseId, adminId: req.adminUser.id });
    }
    return purchaseId;
  });
  await audit(req.adminUser.id, 'create', 'purchase', id);
  res.status(201).json({ id });
});


/**
 * Edit an existing receipt without corrupting stock or the cash ledger.
 * Money already paid is immutable here: supplier payments use a separate
 * audited endpoint. The caller must submit the revision it originally read.
 *
 * Stock/price corrections are permitted only when no later movement has
 * happened on an affected original SKU. They write compensating ledger rows
 * (rather than deleting history) and recompute the weighted-average cost.
 */
const updatePurchase = route(async (req, res) => {
  const id = intParam(req.params.id);
  const body = req.body || {};
  const revision = intParam(body.revision, 'Purchase version');
  const supplierId = intParam(body.supplierId, 'Supplier');
  const date = dateOnly(body.date, 'Date', { required: true });
  const discount = money(body.discount ?? 0, 'Discount');
  const note = text(body.note, 'Note', { max: 500 });
  const submitted = body.items;
  if (!Array.isArray(submitted) || submitted.length < 1 || submitted.length > 100) {
    throw new HttpError(400, 'Add 1–100 products.');
  }

  await withTx(async (conn) => {
    // Supplier payments take the supplier lock before purchase locks.
    // Follow the same order here to avoid deadlocks with payments.
    const [[preflight]] = await conn.query('SELECT supplier_id FROM purchases WHERE id = ?', [id]);
    if (!preflight) throw new HttpError(404, 'Purchase not found.');
    const suppliers = new Map();
    const supplierIds = [...new Set([Number(preflight.supplier_id), supplierId])].sort((a, b) => a - b);
    for (const currentId of supplierIds) {
      const [[row]] = await conn.query('SELECT id, name, is_active FROM suppliers WHERE id = ? FOR UPDATE', [currentId]);
      if (row) suppliers.set(currentId, row);
    }
    const [[purchase]] = await conn.query("SELECT *, DATE_FORMAT(purchase_date, '%Y-%m-%d') AS purchase_date FROM purchases WHERE id = ? FOR UPDATE", [id]);
    if (!purchase) throw new HttpError(404, 'Purchase not found.');
    if (Number(purchase.supplier_id) !== Number(preflight.supplier_id)) {
      throw new HttpError(409, 'Supplier changed during editing. Reload this purchase.');
    }
    if (purchase.status !== 'received') throw new HttpError(409, 'Cancelled purchases are read-only.');
    if (Number(purchase.revision) !== revision) throw new HttpError(409, 'This purchase was updated elsewhere. Reload and try again.');
    if (body.paid !== undefined && Math.abs(Number(body.paid) - Number(purchase.paid)) > 0.001) {
      throw new HttpError(400, 'Recorded payments cannot be edited here. Use supplier payments.');
    }
    if (Number(purchase.paid) > 0 && (supplierId !== Number(purchase.supplier_id) || date !== String(purchase.purchase_date).slice(0, 10))) {
      throw new HttpError(409, 'Supplier or date cannot change after payment.');
    }

    const supplier = suppliers.get(supplierId);
    if (!supplier || (!supplier.is_active && supplierId !== Number(purchase.supplier_id))) {
      throw new HttpError(400, 'Choose an active supplier.');
    }
    const [oldRows] = await conn.query('SELECT * FROM purchase_items WHERE purchase_id = ? ORDER BY variant_id FOR UPDATE', [id]);
    const oldByVariant = new Map(oldRows.map((r) => [Number(r.variant_id), r]));
    const incoming = new Map();
    for (const raw of submitted) {
      const variantId = intParam(raw.variantId, 'Variant');
      if (incoming.has(variantId)) throw new HttpError(400, 'A product appears twice. Combine its quantities.');
      const qty = Number(raw.qty);
      if (!Number.isInteger(qty) || qty < 1 || qty > 1000000) throw new HttpError(400, 'A quantity is invalid.');
      const unitCost = money(raw.unitCost, 'Unit cost');
      incoming.set(variantId, { variantId, qty, unitCost, lineTotal: Math.round(qty * unitCost * 100) / 100 });
    }
    const subtotal = Math.round([...incoming.values()].reduce((sum, item) => sum + item.lineTotal, 0) * 100) / 100;
    if (discount > subtotal) throw new HttpError(400, 'Discount cannot exceed the subtotal.');
    const total = Math.round((subtotal - discount) * 100) / 100;
    if (Number(purchase.paid) > total + 0.001) throw new HttpError(409, 'New total cannot be below payments already recorded.');

    // Lock every SKU in the same deterministic order before changing any stock.
    const allIds = [...new Set([...oldByVariant.keys(), ...incoming.keys()])].sort((a, b) => a - b);
    const variants = new Map();
    for (const variantId of allIds) {
      const [[variant]] = await conn.query(`
        SELECT v.id, v.product_id, v.label, v.stock, v.cost_price, p.name, p.is_combo
        FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE v.id = ? FOR UPDATE`, [variantId]);
      if (!variant) throw new HttpError(409, 'A purchased variant no longer exists.');
      if (variant.is_combo) throw new HttpError(400, 'Combo products cannot be purchased.');
      variants.set(variantId, variant);
    }

    const changedIds = allIds.filter((variantId) => {
      const oldRow = oldByVariant.get(variantId);
      const newRow = incoming.get(variantId);
      return !oldRow || !newRow || Number(oldRow.qty) !== newRow.qty || Math.abs(Number(oldRow.unit_cost) - newRow.unitCost) > 0.001;
    });
    for (const variantId of changedIds) {
      if (!oldByVariant.has(variantId)) continue;
      const [[latest]] = await conn.query(`
        SELECT ref_type, ref_id FROM stock_movements WHERE variant_id = ? ORDER BY id DESC LIMIT 1`, [variantId]);
      if (!latest || !['purchase', 'purchase_edit'].includes(latest.ref_type) || Number(latest.ref_id) !== id) {
        throw new HttpError(409, 'Some stock has moved since this purchase was received. You can still edit the note or discount, but item/quantity/cost changes require an inventory adjustment.');
      }
    }
    for (const variantId of changedIds) {
      const previous = oldByVariant.get(variantId);
      const next = incoming.get(variantId);
      const variant = variants.get(variantId);
      const oldQty = Number(previous?.qty || 0);
      const newQty = Number(next?.qty || 0);
      const existingStock = Number(variant.stock);
      const baseStock = existingStock - oldQty;
      if (baseStock < 0) throw new HttpError(409, 'Stock from this purchase is no longer available for correction.');
      const baseValue = Math.max(0, existingStock * Number(variant.cost_price) - oldQty * Number(previous?.unit_cost || 0));
      const nextStock = baseStock + newQty;
      const nextCost = nextStock > 0
        ? Math.round(((baseValue + newQty * Number(next?.unitCost || 0)) / nextStock) * 100) / 100
        : 0;
      const delta = newQty - oldQty;
      await moveSimple(conn, {
        variantId,
        change: delta,
        type: delta > 0 ? 'purchase' : 'adjustment',
        refType: 'purchase_edit',
        refId: id,
        adminId: req.adminUser.id,
        unitCost: next ? next.unitCost : (previous ? Number(previous.unit_cost) : null),
        note: `Correction to ${purchase.ref_no}`,
      });
      await conn.query('UPDATE product_variants SET cost_price = ? WHERE id = ?', [nextCost, variantId]);
    }

    for (const oldRow of oldRows) {
      if (!incoming.has(Number(oldRow.variant_id))) {
        await conn.query('DELETE FROM purchase_items WHERE id = ?', [oldRow.id]);
      }
    }
    for (const item of incoming.values()) {
      const variant = variants.get(item.variantId);
      const label = `${variant.name} (${variant.label})`;
      const oldRow = oldByVariant.get(item.variantId);
      if (oldRow) {
        await conn.query('UPDATE purchase_items SET name=?, qty=?, unit_cost=?, line_total=? WHERE id=?',
          [label, item.qty, item.unitCost, item.lineTotal, oldRow.id]);
      } else {
        await conn.query('INSERT INTO purchase_items (purchase_id, variant_id, product_id, name, qty, unit_cost, line_total) VALUES (?,?,?,?,?,?,?)',
          [id, item.variantId, variant.product_id, label, item.qty, item.unitCost, item.lineTotal]);
      }
    }
    if (changedIds.length) await syncCombos(conn, changedIds);
    await conn.query(`
      UPDATE purchases SET supplier_id=?, purchase_date=?, subtotal=?, discount=?, total=?, note=?, revision=revision+1
      WHERE id=?`, [supplierId, date, subtotal, discount, total, note, id]);
  });

  await audit(req.adminUser.id, 'update', 'purchase', id);
  res.json({ ok: true, revision: revision + 1 });
});

const cancelPurchase = route(async (req, res) => {
  const id = intParam(req.params.id);
  await withTx(async (conn) => {
    const [[purchase]] = await conn.query('SELECT * FROM purchases WHERE id = ? FOR UPDATE', [id]);
    if (!purchase) throw new HttpError(404, 'Purchase not found.');
    if (purchase.status === 'cancelled') throw new HttpError(409, 'This purchase is already cancelled.');
    const [items] = await conn.query('SELECT variant_id, qty FROM purchase_items WHERE purchase_id = ? ORDER BY variant_id', [id]);
    for (const i of items) {
      await moveSimple(conn, { variantId: i.variant_id, change: -i.qty, type: 'adjustment', refType: 'purchase', refId: id, adminId: req.adminUser.id, note: `Purchase ${purchase.ref_no} cancelled` });
    }
    await syncCombos(conn, items.map((i) => i.variant_id));
    const [[paidOut]] = await conn.query("SELECT COALESCE(SUM(amount),0) AS amount, MIN(account_id) AS account_id FROM transactions WHERE ref_type = 'purchase' AND ref_id = ?", [id]);
    if (Number(paidOut.amount) > 0) {
      await addTransaction(conn, { accountId: paidOut.account_id, kind: 'income', amount: paidOut.amount, purposeName: 'Purchase refund', note: `Cancelled ${purchase.ref_no}`, refType: 'purchase_refund', refId: id, adminId: req.adminUser.id });
    }
    await conn.query("UPDATE purchases SET status = 'cancelled' WHERE id = ?", [id]);
  });
  res.json({ ok: true });
});

module.exports = { listSuppliers, getSupplier, createSupplier, updateSupplier, deleteSupplier, paySupplier, listPurchases, getPurchase, createPurchase, updatePurchase, cancelPurchase };
