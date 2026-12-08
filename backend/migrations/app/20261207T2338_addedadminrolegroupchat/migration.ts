#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/97dbb142cf6aa667c950496a54ead1849547d6a7210f7dece8a2f3ca4a8ba041/contract';
import endContract from '../../snapshots/97dbb142cf6aa667c950496a54ead1849547d6a7210f7dece8a2f3ca4a8ba041/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract';
import startContract from '../../snapshots/b06dbcb5310efce1f435078b5cf452c493893dba58f2e15b05fa487d90fda9eb/contract.json' with { type: 'json' };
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
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
