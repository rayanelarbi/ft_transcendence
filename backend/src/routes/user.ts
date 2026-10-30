import type { FastifyInstance } from 'fastify';
import {register, login, forgot_password} from '../controller/auth.ts';
import * as forms from "../schema/auth.ts"


export default async function userRoutes(app: FastifyInstance) {
}