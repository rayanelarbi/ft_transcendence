#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3f8a067895bcd260fce2c3703660cbc6159ddda593c8903ea6ac0efb31f54fc1/contract';
import startContract from '../../snapshots/3f8a067895bcd260fce2c3703660cbc6159ddda593c8903ea6ac0efb31f54fc1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b268abb8175354377be45f1309bff98406a75ea35e841f34d4174aa73aaf286b/contract';
import endContract from '../../snapshots/b268abb8175354377be45f1309bff98406a75ea35e841f34d4174aa73aaf286b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'Notification',
        constraint: 'Notification_type_check_ac0f039e',
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Notification',
        constraint: 'Notification_type_check_17901eae',
        expression: sql`"type" IN ('FRIEND_REQUEST_RECEIVED', 'FRIEND_REQUEST_ACCEPTED', 'FRIEND_REQUEST_REJECTED', 'FRIEND_REQUEST_CANCELLED', 'FRIEND_REMOVED', 'CHAT_MESSAGE_RECEIVED', 'PROFILE_UPDATED', 'TASK_CREATED', 'TASK_UPDATED', 'TASK_DELETED', 'TASK_MEMBER_ADDED', 'LIST_RENAMED', 'LIST_DELETED', 'LIST_SEND', 'LIST_PERMS_UPDATED', 'SCHEDULE_UPDATED', 'SCHEDULE_DELETED', 'SCHEDULE_MEMBER_ADDED', 'SCHEDULE_MEMBER_REMOVED', 'SCHEDULE_EVENT_CREATED', 'SCHEDULE_EVENT_UPDATED', 'SCHEDULE_EVENT_DELETED', 'CHAT_MEMBER_ADDED', 'CHAT_MEMBER_DELETED', 'CHAT_ADMIN_GRANTED', 'CHAT_GROUP_DELETED', 'CHAT_CONV_DELETED')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
