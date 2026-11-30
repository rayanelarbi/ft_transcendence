import 'temporal-polyfill/full/global';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d';
import contractJson from './contract.json' with { type: 'json' };

config({ path: resolve(import.meta.dirname, '../../.env') });

const { POSTGRES_USER,POSTGRES_PASSWORD,POSTGRES_HOST,POSTGRES_PORT, POSTGRES_DB} = process.env;

const contract = contractFromJson<Contract>(contractJson);

export const db = postgres<Contract>({
  contract,
  url: `postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}`!,
});
