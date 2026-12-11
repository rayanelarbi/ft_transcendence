#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/055832de3a51a8bcf3f21e40cb6a38266ec09829e0c17993da55863adbc05b90/contract';
import endContract from '../../snapshots/055832de3a51a8bcf3f21e40cb6a38266ec09829e0c17993da55863adbc05b90/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract';
import startContract from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'ConversationMember',
        constraint: 'ConversationMember_role_check_bbc4be0d',
      }),
      this.dropCheckConstraint({
        schema: 'public',
        table: 'Notification',
        constraint: 'Notification_type_check_aae544a2',
      }),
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
      this.addCheckConstraint({
        schema: 'public',
        table: 'ConversationMember',
        constraint: 'ConversationMember_role_check_d35599c4',
        expression: sql`"role" IN ('OWNER', 'MEMBER', 'ADMIN')`,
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
      this.addCheckConstraint({
        schema: 'public',
        table: 'Notification',
        constraint: 'Notification_type_check_ac0f039e',
        expression: sql`"type" IN ('FRIEND_REQUEST_RECEIVED', 'FRIEND_REQUEST_ACCEPTED', 'FRIEND_REQUEST_REJECTED', 'FRIEND_REQUEST_CANCELLED', 'FRIEND_REMOVED', 'CHAT_MESSAGE_RECEIVED', 'PROFILE_UPDATED', 'TASK_CREATED', 'TASK_UPDATED', 'TASK_DELETED', 'TASK_MEMBER_ADDED', 'LIST_DELETED', 'LIST_SEND', 'LIST_PERMS_UPDATED', 'CHAT_MEMBER_ADDED', 'CHAT_MEMBER_DELETED', 'CHAT_ADMIN_GRANTED', 'CHAT_GROUP_DELETED', 'CHAT_CONV_DELETED')`,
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
