#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/99fadf9400eb4e8097d20e82cafddf843b7699cfc902da327cc7005101fdd9da/contract';
import endContract from '../../snapshots/99fadf9400eb4e8097d20e82cafddf843b7699cfc902da327cc7005101fdd9da/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c54ecd3e02aa07243abb12d3bdb816b39ea8b3d8e87d72b56787ed57434dc113/contract';
import startContract from '../../snapshots/c54ecd3e02aa07243abb12d3bdb816b39ea8b3d8e87d72b56787ed57434dc113/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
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
        table: 'Tasks',
        columns: [
          col('completedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-temporal@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('dueDate', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-temporal@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('modifiedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('plannerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('position', 'int4[]', { codecRef: { codecId: 'pg/int4@1', many: true } }),
          col('status', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Tasks_position_elem_not_null_320c0075',
            sql`array_position("position", NULL) IS NULL`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'TasksList',
        columns: [
          col('allowedToModify', 'int4[]', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1', many: true },
          }),
          col('allowedToRead', 'int4[]', {
            notNull: true,
            codecRef: { codecId: 'pg/int4@1', many: true },
          }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('modifiedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('owner', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ownerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('private', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('tasks', 'int4[]', { codecRef: { codecId: 'pg/int4@1', many: true } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'TasksList_allowedToModify_elem_not_null_5e243bc6',
            sql`array_position("allowedToModify", NULL) IS NULL`,
          ),
          checkExpression(
            'TasksList_allowedToRead_elem_not_null_f89fc8bc',
            sql`array_position("allowedToRead", NULL) IS NULL`,
          ),
          checkExpression(
            'TasksList_tasks_elem_not_null_eca96c8e',
            sql`array_position("tasks", NULL) IS NULL`,
          ),
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
