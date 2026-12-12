'use strict';

/** Weight is a variant attribute too (200g and 1kg are different prices). Starter values only; the shop edits them freely. */
async function up(queryInterface) {
  const sq = queryInterface.sequelize;
  const [[have]] = await sq.query("SELECT id FROM option_sets WHERE code = 'weight'");
  if (have) return;
  await sq.query("INSERT INTO option_sets (code, name, display, sort_order) VALUES ('weight','Weight','text',(SELECT COALESCE(MAX(s.sort_order),0)+1 FROM option_sets s))");
  const [[w]] = await sq.query("SELECT id FROM option_sets WHERE code = 'weight'");
  const vals = ['100g', '200g', '250g', '500g', '1kg', '2kg', '5kg'];
  for (let i = 0; i < vals.length; i += 1) await sq.query('INSERT INTO option_set_values (set_id, value, sort_order) VALUES (?, ?, ?)', { replacements: [w.id, vals[i], i + 1] });
}
module.exports = { up };
