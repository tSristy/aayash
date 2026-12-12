'use strict';

/** Admin-made home page sections (title + where the products come from), shown in order under the hero. */
async function up(queryInterface) {
  await queryInterface.sequelize.query(`CREATE TABLE IF NOT EXISTS home_sections (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    subtitle VARCHAR(200) NULL,
    source ENUM('category','brand','newest','best','discount','combo','featured','manual') NOT NULL DEFAULT 'category',
    source_value VARCHAR(140) NULL,
    product_ids TEXT NULL,
    limit_n INT NOT NULL DEFAULT 8,
    layout ENUM('carousel','grid') NOT NULL DEFAULT 'carousel',
    banner_url VARCHAR(500) NULL,
    link_url VARCHAR(300) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}
module.exports = { up };
