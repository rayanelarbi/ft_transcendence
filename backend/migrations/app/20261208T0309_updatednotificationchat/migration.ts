#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract';
import startContract from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d8d2721f60bbc298535291750539407ab799745d0dcfb3aee3c90a6a723a68a2/contract';
import endContract from '../../snapshots/d8d2721f60bbc298535291750539407ab799745d0dcfb3aee3c90a6a723a68a2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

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
      this.addCheckConstraint({
        schema: 'public',
        table: 'Notification',
        constraint: 'Notification_type_check_62594140',
        expression: sql`"type" IN ('FRIEND_REQUEST_RECEIVED', 'FRIEND_REQUEST_ACCEPTED', 'FRIEND_REQUEST_REJECTED', 'FRIEND_REQUEST_CANCELLED', 'FRIEND_REMOVED', 'CHAT_MESSAGE_RECEIVED', 'PROFILE_UPDATED', 'TASK_CREATED', 'TASK_UPDATED', 'TASK_DELETED', 'TASK_MEMBER_ADDED', 'CHAT_MEMBER_ADDED', 'CHAT_ADMIN_GRANTED')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
