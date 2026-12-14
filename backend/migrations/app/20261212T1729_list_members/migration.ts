#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a84b6f8127576444d4a5ac3da5955134f27ba822d3a4049e1a3041849376713f/contract';
import endContract from '../../snapshots/a84b6f8127576444d4a5ac3da5955134f27ba822d3a4049e1a3041849376713f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/beb9c821ab3c00172fe3020eae08dbda9a6308f2701ec08238925a1fa376c750/contract';
import startContract from '../../snapshots/beb9c821ab3c00172fe3020eae08dbda9a6308f2701ec08238925a1fa376c750/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey, rawSql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ListMember',
        columns: [
          col('canModify', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('listId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ListMember',
        constraint: 'ListMember_listId_userId_key',
        columns: ['listId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ListMember',
        index: 'ListMember_listId_idx_0033d367',
        columns: ['listId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ListMember',
        index: 'ListMember_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ListMember',
        foreignKey: {
          name: 'ListMember_listId_fkey',
          columns: ['listId'],
          references: { schema: 'public', table: 'TasksList', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ListMember',
        foreignKey: {
          name: 'ListMember_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      // Copies the sharing arrays into ListMember before they are dropped. The owner gets
      // no row (ownerId already gives every right); a user in allowedToModify can modify
      // and so read; ids of deleted accounts are left out.
      rawSql({
        id: 'data.ListMember.fromArrays',
        label: 'Copy allowedToRead and allowedToModify into ListMember',
        operationClass: 'data',
        target: {
          id: 'postgres',
          details: { schema: 'public', objectType: 'table', name: 'ListMember', table: 'ListMember' },
        },
        precheck: [],
        execute: [
          {
            description: 'insert one member row per shared user of each list',
            sql: `INSERT INTO "public"."ListMember" ("listId", "userId", "canModify")
SELECT l."id", m."userId", bool_or(m."canModify")
FROM "public"."TasksList" AS l
CROSS JOIN LATERAL (
  SELECT r AS "userId", false AS "canModify" FROM unnest(l."allowedToRead") AS r
  UNION ALL
  SELECT w, true FROM unnest(l."allowedToModify") AS w
) AS m
WHERE m."userId" <> l."ownerId"
  AND EXISTS (SELECT 1 FROM "public"."User" AS u WHERE u."id" = m."userId")
GROUP BY l."id", m."userId"
ON CONFLICT ("listId", "userId") DO NOTHING`,
          },
        ],
        postcheck: [],
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'TasksList',
        constraint: 'TasksList_allowedToModify_elem_not_null_5e243bc6',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'TasksList',
        constraint: 'TasksList_allowedToRead_elem_not_null_f89fc8bc',
      }),
      this.dropColumn({ schema: 'public', table: 'TasksList', column: 'allowedToModify' }),
      this.dropColumn({ schema: 'public', table: 'TasksList', column: 'allowedToRead' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
