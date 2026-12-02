import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('wishlist', (t) => {
    t.text('user_id').notNullable(); // Firebase uid
    // FK guarantees a wishlist entry always points at a real cached place (and cleans up if a place is ever removed)
    t.text('place_id').notNullable().references('id').inTable('places').onDelete('CASCADE');
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(['user_id', 'place_id']); // makes "save" idempotent
  });
  // Serves "my wishlist, newest first"
  await knex.raw('CREATE INDEX wishlist_user_created_idx ON wishlist (user_id, created_at DESC)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('wishlist');
}
