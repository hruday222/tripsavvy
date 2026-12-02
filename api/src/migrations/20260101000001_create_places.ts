import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('places', (t) => {
    t.text('id').primary(); // `${type}:${providerPlaceId}`
    t.text('type').notNullable();
    t.text('name').notNullable();
    t.double('lat').notNullable();
    t.double('lng').notNullable();
    t.specificType('categories', 'text[]').notNullable().defaultTo('{}');
    t.text('address');
    t.text('city');
    t.text('website');
    t.text('phone');
    t.text('opening_hours');
    t.specificType('cuisine', 'text[]').notNullable().defaultTo('{}');
    t.smallint('quality').notNullable().defaultTo(0);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw(`ALTER TABLE places ADD CONSTRAINT places_type_check CHECK (type IN ('restaurants','hotels','attractions'))`);

  // Bounding-box lookups always filter on type first, then a lat range, then a lng range.
  await knex.raw('CREATE INDEX places_type_lat_lng_idx ON places (type, lat, lng)');

  // One row per (type, grid cell) we have already pulled from the provider.
  await knex.schema.createTable('fetched_tiles', (t) => {
    t.text('type').notNullable();
    t.integer('tile_x').notNullable();
    t.integer('tile_y').notNullable();
    t.timestamp('fetched_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.integer('result_count').notNullable().defaultTo(0);
    t.boolean('truncated').notNullable().defaultTo(false); // provider returned a full page, so the tile may hold more
    t.primary(['type', 'tile_x', 'tile_y']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('fetched_tiles');
  await knex.schema.dropTableIfExists('places');
}
