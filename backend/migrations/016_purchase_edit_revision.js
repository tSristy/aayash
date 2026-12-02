'use strict';

/** Optimistic locking for purchase updates; retains all existing records. */
async function up(queryInterface) {
  const db = queryInterface.sequelize;
  const [columns] = await db.query("SHOW COLUMNS FROM `purchases` LIKE 'revision'");
  if (!columns.length) {
    await db.query('ALTER TABLE `purchases` ADD COLUMN `revision` INT UNSIGNED NOT NULL DEFAULT 1');
  }
}

async function down() {
  // Intentionally do not drop audit/concurrency fields from a live database.
}

module.exports = { up, down };
