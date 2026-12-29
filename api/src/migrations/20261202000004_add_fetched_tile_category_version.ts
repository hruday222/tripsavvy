import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('fetched_tiles', (t) => {
    t.smallint('category_version').notNullable().defaultTo(1);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('fetched_tiles', (t) => {
    t.dropColumn('category_version');
  });
}
