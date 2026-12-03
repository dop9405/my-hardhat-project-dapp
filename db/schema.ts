import { bigint, integer, jsonb, pgTable, primaryKey, text, timestamp, unique } from 'drizzle-orm/pg-core';
import type { Question } from '../shared/surveys';

export const surveys = pgTable('surveys', {
  chain_id: integer().notNull(),
  factory_address: text().notNull(),
  address: text().notNull(),
  creation_tx_hash: text().notNull(),
  creator_address: text().notNull(),
  title: text().notNull(),
  description: text().notNull(),
  target_number: bigint({ mode: 'bigint' }).notNull(),
  questions: jsonb().$type<Question[]>().notNull(),
  cover_path: text(),
  created_at: timestamp({ withTimezone: true }).defaultNow().notNull(),
}, t => [primaryKey({ columns: [t.chain_id, t.factory_address, t.address] }), unique().on(t.chain_id, t.creation_tx_hash)]).enableRLS();
