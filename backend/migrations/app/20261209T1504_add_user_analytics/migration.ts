#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/d2618b20cc6a37f6de601c1ce12ddf3b2b994cc4c0c1702f35d36dfc3324da2c/contract';
import startContract from '../../snapshots/d2618b20cc6a37f6de601c1ce12ddf3b2b994cc4c0c1702f35d36dfc3324da2c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f5777e637441c1a683b065bd0b5821ef405ad87686c131f9c3513256b4e1c636/contract';
import endContract from '../../snapshots/f5777e637441c1a683b065bd0b5821ef405ad87686c131f9c3513256b4e1c636/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'IntraCorrectionPoint',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('historicId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sum', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('total', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'IntraLogtime',
        columns: [
          col('day', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('seconds', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'UserDailyActivity',
        columns: [
          col('day', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('logins', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('minutesOnline', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('tasksCompleted', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'IntraCorrectionPoint',
        constraint: 'IntraCorrectionPoint_historicId_key',
        columns: ['historicId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'IntraLogtime',
        constraint: 'IntraLogtime_userId_day_key',
        columns: ['userId', 'day'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'UserDailyActivity',
        constraint: 'UserDailyActivity_userId_day_key',
        columns: ['userId', 'day'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IntraCorrectionPoint',
        index: 'IntraCorrectionPoint_userId_createdAt_idx_f726f04a',
        columns: ['userId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IntraCorrectionPoint',
        index: 'IntraCorrectionPoint_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IntraLogtime',
        index: 'IntraLogtime_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'UserDailyActivity',
        index: 'UserDailyActivity_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IntraCorrectionPoint',
        foreignKey: {
          name: 'IntraCorrectionPoint_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IntraLogtime',
        foreignKey: {
          name: 'IntraLogtime_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'UserDailyActivity',
        foreignKey: {
          name: 'UserDailyActivity_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
