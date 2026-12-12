'use strict';

/**
 * Configurable courier connector. `api_config` holds the NON-secret connection recipe (base URL, auth style, booking and
 * status endpoints, field map, status map). Keys and secrets stay in the existing encrypted api_credentials_enc column.
 * A courier with api_config uses the generic connector; one without it keeps its built-in adapter (Steadfast, Pathao, RedX).
 */
async function up(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const [cols] = await sequelize.query("SHOW COLUMNS FROM courier_providers LIKE 'api_config'");
  if (!cols.length) await sequelize.query('ALTER TABLE courier_providers ADD COLUMN api_config MEDIUMTEXT NULL AFTER api_credentials_enc');
}

module.exports = { up };
