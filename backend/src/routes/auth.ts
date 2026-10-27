// import {  FastifyPluginAsync } from 'fastify'
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { FastifyInstance } from 'fastify';

// import * as authRoutes from '../controller/auth.ts';
import {register, login, forgot_password} from '../controller/auth.ts';
import * as forms from "../schema/auth.ts"
import { report } from 'node:process';




// app.post<Map.RegisterRoute>('/register', {schema: Map.RegisterSchema}, cmd.register())
export default async function authRoutes(app: FastifyInstance) {
    app.post<forms.RegisterRoute>('/register', { schema: forms.RegisterSchema }, (req, rep) => register(app, req, rep));
    app.post<forms.LoginRoute>('/login', { schema: forms.LoginSchema }, (req, rep) => login(app, req, rep));
    app.post<forms.forgotPasswordRoute>('/forgot_password', { schema: forms.passwordSchema }, (req,rep)=> forgot_password(app, req, rep));
}