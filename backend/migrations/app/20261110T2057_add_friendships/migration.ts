#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/ac313f39571483ef7f59fe70f78f251c0c24ff40c7dc451c988e084805d1fce3/contract';
import endContract from '../../snapshots/ac313f39571483ef7f59fe70f78f251c0c24ff40c7dc451c988e084805d1fce3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c8c307f806cd352aa16f609d8999b5a108e6a22031b2e0c36755b00f785ba861/contract';
import startContract from '../../snapshots/c8c307f806cd352aa16f609d8999b5a108e6a22031b2e0c36755b00f785ba861/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Friendship',
        columns: [
          col('addresseeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('pairKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requesterId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Friendship_status_check_f0e5c74c',
            sql`"status" IN ('PENDING', 'ACCEPTED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Friendship',
        constraint: 'Friendship_pairKey_key',
        columns: ['pairKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friendship',
        index: 'Friendship_addresseeId_idx_d745efab',
        columns: ['addresseeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friendship',
        index: 'Friendship_addresseeId_status_idx_d22a50cb',
        columns: ['addresseeId', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friendship',
        index: 'Friendship_requesterId_idx_a5f4af92',
        columns: ['requesterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Friendship',
        index: 'Friendship_requesterId_status_idx_d3ddea37',
        columns: ['requesterId', 'status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Friendship',
        foreignKey: {
          name: 'Friendship_requesterId_fkey',
          columns: ['requesterId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Friendship',
        foreignKey: {
          name: 'Friendship_addresseeId_fkey',
          columns: ['addresseeId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
