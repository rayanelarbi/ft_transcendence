#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/7bde17042eb36c87c6465fa4e2feafad4522140ca0663e5cf49523f304835779/contract';
import endContract from '../../snapshots/7bde17042eb36c87c6465fa4e2feafad4522140ca0663e5cf49523f304835779/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f5777e637441c1a683b065bd0b5821ef405ad87686c131f9c3513256b4e1c636/contract';
import startContract from '../../snapshots/f5777e637441c1a683b065bd0b5821ef405ad87686c131f9c3513256b4e1c636/contract.json' with { type: 'json' };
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
