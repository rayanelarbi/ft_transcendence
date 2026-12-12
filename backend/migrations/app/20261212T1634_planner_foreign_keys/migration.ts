#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3f8a067895bcd260fce2c3703660cbc6159ddda593c8903ea6ac0efb31f54fc1/contract';
import startContract from '../../snapshots/3f8a067895bcd260fce2c3703660cbc6159ddda593c8903ea6ac0efb31f54fc1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/beb9c821ab3c00172fe3020eae08dbda9a6308f2701ec08238925a1fa376c750/contract';
import endContract from '../../snapshots/beb9c821ab3c00172fe3020eae08dbda9a6308f2701ec08238925a1fa376c750/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, rawSql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'TasksList',
        constraint: 'TasksList_tasks_elem_not_null_eca96c8e',
      }),
      this.dropColumn({ schema: 'public', table: 'TasksList', column: 'tasks' }),
      // Rows the new foreign keys would refuse: lists of deleted accounts, tasks of
      // deleted lists, and user ids of deleted accounts (cleared, as ON DELETE SET NULL would).
      // Runs every time (no postcheck); each statement changes nothing on clean data.
      rawSql({
        id: 'data.planner.removeOrphans',
        label: 'Remove planner rows that point to deleted lists or accounts',
        operationClass: 'data',
        target: {
          id: 'postgres',
          details: { schema: 'public', objectType: 'table', name: 'Tasks', table: 'Tasks' },
        },
        precheck: [],
        execute: [
          {
            description: 'delete the lists of deleted accounts',
            sql: 'DELETE FROM "public"."TasksList" AS l WHERE NOT EXISTS (SELECT 1 FROM "public"."User" AS u WHERE u."id" = l."ownerId")',
          },
          {
            description: 'delete the tasks of deleted lists',
            sql: 'DELETE FROM "public"."Tasks" AS t WHERE NOT EXISTS (SELECT 1 FROM "public"."TasksList" AS l WHERE l."id" = t."plannerId")',
          },
          {
            description: 'unassign the tasks of deleted accounts',
            sql: 'UPDATE "public"."Tasks" AS t SET "ownerId" = NULL, "owner" = NULL WHERE t."ownerId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "public"."User" AS u WHERE u."id" = t."ownerId")',
          },
          {
            description: 'clear modifiedBy for deleted accounts',
            sql: 'UPDATE "public"."Tasks" AS t SET "modifiedBy" = NULL WHERE t."modifiedBy" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "public"."User" AS u WHERE u."id" = t."modifiedBy")',
          },
          {
            description: 'clear completedBy for deleted accounts',
            sql: 'UPDATE "public"."Tasks" AS t SET "completedBy" = NULL WHERE t."completedBy" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "public"."User" AS u WHERE u."id" = t."completedBy")',
          },
        ],
        postcheck: [],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Tasks',
        index: 'Tasks_completedBy_idx_62c5b60e',
        columns: ['completedBy'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Tasks',
        index: 'Tasks_modifiedBy_idx_06a94b2b',
        columns: ['modifiedBy'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Tasks',
        index: 'Tasks_ownerId_idx_e2d0c1ef',
        columns: ['ownerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Tasks',
        index: 'Tasks_plannerId_idx_adcf24df',
        columns: ['plannerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TasksList',
        index: 'TasksList_ownerId_idx_e2d0c1ef',
        columns: ['ownerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Tasks',
        foreignKey: {
          name: 'Tasks_completedBy_fkey',
          columns: ['completedBy'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Tasks',
        foreignKey: {
          name: 'Tasks_modifiedBy_fkey',
          columns: ['modifiedBy'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Tasks',
        foreignKey: {
          name: 'Tasks_ownerId_fkey',
          columns: ['ownerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Tasks',
        foreignKey: {
          name: 'Tasks_plannerId_fkey',
          columns: ['plannerId'],
          references: { schema: 'public', table: 'TasksList', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TasksList',
        foreignKey: {
          name: 'TasksList_ownerId_fkey',
          columns: ['ownerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
