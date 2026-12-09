#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2710246298e5a362d646df68238b0411b1894c4b951c3cd4219a7ffe99bd0afb/contract';
import endContract from '../../snapshots/2710246298e5a362d646df68238b0411b1894c4b951c3cd4219a7ffe99bd0afb/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/609db01974732982f98010f833e639c301b9b5ad4ac51a49fa10f03a64d2f29d/contract';
import startContract from '../../snapshots/609db01974732982f98010f833e639c301b9b5ad4ac51a49fa10f03a64d2f29d/contract.json' with { type: 'json' };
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
        table: 'Schedule',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('ownerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('visibility', 'text', {
            notNull: true,
            default: lit('PRIVATE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Schedule_visibility_check_46a08f15',
            sql`"visibility" IN ('PRIVATE', 'PUBLIC')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ScheduleEvent',
        columns: [
          col('allDay', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('creatorId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('endsAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('scheduleId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('startsAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('visibility', 'text', {
            notNull: true,
            default: lit('PUBLIC'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ScheduleEvent_visibility_check_46a08f15',
            sql`"visibility" IN ('PRIVATE', 'PUBLIC')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ScheduleMember',
        columns: [
          col('canEdit', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('joinedAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('memberKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('scheduleId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ScheduleMember',
        constraint: 'ScheduleMember_memberKey_key',
        columns: ['memberKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Schedule',
        index: 'Schedule_ownerId_idx_e2d0c1ef',
        columns: ['ownerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleEvent',
        index: 'ScheduleEvent_creatorId_idx_3a77d800',
        columns: ['creatorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleEvent',
        index: 'ScheduleEvent_scheduleId_idx_5a3bfbcb',
        columns: ['scheduleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleEvent',
        index: 'ScheduleEvent_scheduleId_startsAt_idx_3e219fc8',
        columns: ['scheduleId', 'startsAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleMember',
        index: 'ScheduleMember_scheduleId_idx_5a3bfbcb',
        columns: ['scheduleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ScheduleMember',
        index: 'ScheduleMember_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Schedule',
        foreignKey: {
          name: 'Schedule_ownerId_fkey',
          columns: ['ownerId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ScheduleEvent',
        foreignKey: {
          name: 'ScheduleEvent_scheduleId_fkey',
          columns: ['scheduleId'],
          references: { schema: 'public', table: 'Schedule', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ScheduleEvent',
        foreignKey: {
          name: 'ScheduleEvent_creatorId_fkey',
          columns: ['creatorId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ScheduleMember',
        foreignKey: {
          name: 'ScheduleMember_scheduleId_fkey',
          columns: ['scheduleId'],
          references: { schema: 'public', table: 'Schedule', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ScheduleMember',
        foreignKey: {
          name: 'ScheduleMember_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
