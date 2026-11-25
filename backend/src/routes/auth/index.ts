import { type FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/auth.ts'
import * as forms from '../../schema/auth.ts'

const authRoutes: FastifyPluginAsync = async (app) => {
  // Every route that sends an email
  const emailRateLimit = { rateLimit: { max: 5, timeWindow: '15 minutes' } };
  app.post<forms.RegisterRoute>('/register', { schema: forms.RegisterSchema, config: emailRateLimit }, (req, rep) => controller.register(app, req, rep));
  app.post<forms.LoginRoute>('/login', { schema: forms.LoginSchema }, (req, rep) => controller.login(app, req, rep));
  app.post<forms.forgotPasswordRoute>('/forgot_password', { schema: forms.passwordSchema, config: emailRateLimit }, (req, rep) => controller.forgot_password(app, req, rep));
  app.post<forms.ResetPasswordRoute>('/reset_password', { schema: forms.ResetPasswordSchema, config: emailRateLimit }, (req, rep) => controller.reset_password(app, req, rep));
  app.post<forms.VerifyEmailRoute>('/verify_email', { schema: forms.VerifyEmailSchema }, (req, rep) => controller.verifyEmail(app, req, rep));
  app.post<forms.ResendVerificationRoute>('/resend_verification', { schema: forms.ResendVerificationSchema, config: emailRateLimit }, (req, rep) => controller.resendVerification(app, req, rep));
  app.post<forms.SetPasswordRoute>('/set_password', { schema: forms.SetPasswordSchema, onRequest: [app.authenticate] }, (req, rep) => controller.setPassword(app, req, rep));
  app.post('/refresh', (req, rep) => controller.refreshToken(app, req, rep));
  app.post('/logout', (req, rep) => controller.logout(app, req, rep));
  app.get('/me', { onRequest: [app.authenticate] }, (req, rep) => controller.checkConection(app, req, rep));

  app.get('/intra', (req, rep) => controller.intraRedirect(app, req, rep));
  app.get<forms.IntraCallbackRoute>('/intra/callback', (req, rep) => controller.intraCallback(app, req, rep));
}

export default authRoutes
