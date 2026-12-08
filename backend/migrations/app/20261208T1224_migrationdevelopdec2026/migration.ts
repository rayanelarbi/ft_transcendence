#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract';
import startContract from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d2618b20cc6a37f6de601c1ce12ddf3b2b994cc4c0c1702f35d36dfc3324da2c/contract';
import endContract from '../../snapshots/d2618b20cc6a37f6de601c1ce12ddf3b2b994cc4c0c1702f35d36dfc3324da2c/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'IntraProfile',
        columns: [
          col('campus', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('correctionPoints', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('cursus', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('level', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('poolMonth', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('poolYear', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('wallet', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['userId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'IntraProject',
        columns: [
          col('finalMark', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('markedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-temporal@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('projectId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('validated', 'bool', { codecRef: { codecId: 'pg/bool@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'IntraSkill',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('level', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'Tasks',
        column: 'author',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'TasksList',
        column: 'author',
        type: 'text',
        temporaryDefault: sql`''`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'IntraProject',
        constraint: 'IntraProject_userId_projectId_key',
        columns: ['userId', 'projectId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'IntraSkill',
        constraint: 'IntraSkill_userId_name_key',
        columns: ['userId', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IntraProject',
        index: 'IntraProject_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'IntraSkill',
        index: 'IntraSkill_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IntraProfile',
        foreignKey: {
          name: 'IntraProfile_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IntraProject',
        foreignKey: {
          name: 'IntraProject_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'IntraSkill',
        foreignKey: {
          name: 'IntraSkill_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
