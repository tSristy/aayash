'use strict';

/**
 * Shared variant option lists ("Colour", "Size"). Created once, then ticked on every product.
 * Products still store their own option values (so editing or deleting a list never changes an existing product).
 */
async function up(queryInterface) {
  const sq = queryInterface.sequelize;
  await sq.query(`CREATE TABLE IF NOT EXISTS option_sets (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    display ENUM('text','color') NOT NULL DEFAULT 'text',
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await sq.query(`CREATE TABLE IF NOT EXISTS option_set_values (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    set_id INT UNSIGNED NOT NULL,
    value VARCHAR(100) NOT NULL,
    swatch VARCHAR(7) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    UNIQUE KEY uq_option_set_value (set_id, value),
    CONSTRAINT fk_option_set_values_set FOREIGN KEY (set_id) REFERENCES option_sets(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  const [[{ n }]] = await sq.query('SELECT COUNT(*) AS n FROM option_sets');
  if (!Number(n)) {
    await sq.query("INSERT INTO option_sets (code, name, display, sort_order) VALUES ('size','Size','text',1),('colour','Colour','color',2)");
    const [[size]] = await sq.query("SELECT id FROM option_sets WHERE code = 'size'");
    const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    for (let i = 0; i < sizes.length; i += 1) await sq.query('INSERT INTO option_set_values (set_id, value, sort_order) VALUES (?, ?, ?)', { replacements: [size.id, sizes[i], i + 1] });
  }
}
module.exports = { up };
