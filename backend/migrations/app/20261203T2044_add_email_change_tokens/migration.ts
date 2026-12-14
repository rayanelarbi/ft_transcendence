#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract';
import startContract from '../../snapshots/27ffdfb4c83c9659b357488d22814fa99384ac4cdd61ef122a8cd0b73dde2c4f/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e7fc425531ba479e1cb2e2fa6ec6b8500e273ceae8f482c1670ebd304c18ea75/contract';
import endContract from '../../snapshots/e7fc425531ba479e1cb2e2fa6ec6b8500e273ceae8f482c1670ebd304c18ea75/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'EmailChangeToken',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
          col('expiresAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('newEmail', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-date@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'EmailChangeToken',
        constraint: 'EmailChangeToken_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'EmailChangeToken',
        index: 'EmailChangeToken_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'EmailChangeToken',
        foreignKey: {
          name: 'EmailChangeToken_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
