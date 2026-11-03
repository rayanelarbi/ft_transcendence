import type { FastifyInstance } from 'fastify';
import {register, login, forgot_password, refreshToken, checkConection} from '../controller/auth.ts';
import * as forms from "../schema/auth.ts"


export default async function authRoutes(app: FastifyInstance) {
    app.post('/auth/refresh', (req, rep) => refreshToken(app, req, rep));
    app.post<forms.RegisterRoute>('/register', { schema: forms.RegisterSchema }, (req, rep) => register(app, req, rep));
    app.post<forms.LoginRoute>('/login', { schema: forms.LoginSchema }, (req, rep) => login(app, req, rep));
    app.post<forms.forgotPasswordRoute>('/forgot_password', { schema: forms.passwordSchema }, (req,rep)=> forgot_password(app, req, rep));
    app.get('/me',(req, rep) => checkConection(app, req, rep));

}