import { type FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/auth.ts'
import * as forms from '../../schema/auth.ts'

const authRoutes: FastifyPluginAsync = async (app) => {
  // Every route that sends an email
  const emailRateLimit = { rateLimit: { max: 5, timeWindow: '15 minutes' } }
  app.post<forms.RegisterRoute>(
    '/register',
    { schema: forms.RegisterSchema, config: emailRateLimit },
    (req, rep) => controller.register(app, req, rep),
  )
  // Limits password guessing
  app.post<forms.LoginRoute>(
    '/login',
    { schema: forms.LoginSchema, config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    (req, rep) => controller.login(app, req, rep),
  )
  app.post<forms.forgotPasswordRoute>(
    '/forgot_password',
    { schema: forms.passwordSchema, config: emailRateLimit },
    (req, rep) => controller.forgot_password(app, req, rep),
  )
  app.post<forms.ResetPasswordRoute>(
    '/reset_password',
    { schema: forms.ResetPasswordSchema, config: emailRateLimit },
    (req, rep) => controller.reset_password(app, req, rep),
  )
  app.post<forms.VerifyEmailRoute>(
    '/verify_email',
    { schema: forms.VerifyEmailSchema },
    (req, rep) => controller.verifyEmail(app, req, rep),
  )
  app.post<forms.ResendVerificationRoute>(
    '/resend_verification',
    { schema: forms.ResendVerificationSchema, config: emailRateLimit },
    (req, rep) => controller.resendVerification(app, req, rep),
  )
  app.post<forms.SetPasswordRoute>(
    '/set_password',
    { schema: forms.SetPasswordSchema, onRequest: [app.authenticate] },
    (req, rep) => controller.setPassword(app, req, rep),
  )
  // Limits guesses of the current password
  app.post<forms.ChangePasswordRoute>(
    '/change_password',
    {
      schema: forms.ChangePasswordSchema,
      onRequest: [app.authenticate],
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    (req, rep) => controller.changePassword(app, req, rep),
  )
  app.post<forms.ChangeEmailRoute>(
    '/change_email',
    { schema: forms.ChangeEmailSchema, onRequest: [app.authenticate], config: emailRateLimit },
    (req, rep) => controller.changeEmail(app, req, rep),
  )
  app.post<forms.ConfirmEmailChangeRoute>(
    '/confirm_email_change',
    { schema: forms.ConfirmEmailChangeSchema },
    (req, rep) => controller.confirmEmailChange(app, req, rep),
  )
  // Same limit as /change_password: the password is checked
  app.post<forms.DeleteAccountRoute>(
    '/delete_account',
    {
      schema: forms.DeleteAccountSchema,
      onRequest: [app.authenticate],
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    (req, rep) => controller.deleteAccount(app, req, rep),
  )
  app.post('/logout_others', { onRequest: [app.authenticate] }, (req, rep) =>
    controller.logoutOtherSessions(app, req, rep),
  )
  app.post('/refresh', (req, rep) => controller.refreshToken(app, req, rep))
  app.post('/logout', (req, rep) => controller.logout(app, req, rep))
  // Never answers 401: see getSession
  app.get('/me', (req, rep) => controller.getSession(app, req, rep))
  app.get('/intra', (req, rep) => controller.intraRedirect(app, req, rep))
  app.get<forms.IntraCallbackRoute>(
    '/intra/callback',
    { schema: forms.IntraCallbackSchema },
    (req, rep) => controller.intraCallback(app, req, rep),
  )
}

export default authRoutes
