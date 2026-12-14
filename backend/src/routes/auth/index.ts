import { type FastifyPluginAsync } from 'fastify'
import * as controller from '../../controller/auth.ts'
import * as forms from '../../schema/auth.ts'

const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Every route that sends an email
  const emailRateLimit = { rateLimit: { max: 5, timeWindow: '15 minutes' } }
  fastify.post<forms.RegisterRoute>(
    '/register',
    { schema: forms.RegisterSchema, config: emailRateLimit },
    (req, rep) => controller.register(fastify, req, rep),
  )
  // Limits password guessing
  fastify.post<forms.LoginRoute>(
    '/login',
    { schema: forms.LoginSchema, config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    (req, rep) => controller.login(fastify, req, rep),
  )
  fastify.post<forms.ForgotPasswordRoute>(
    '/forgot_password',
    { schema: forms.passwordSchema, config: emailRateLimit },
    (req, rep) => controller.forgotPassword(fastify, req, rep),
  )
  fastify.post<forms.ResetPasswordRoute>(
    '/reset_password',
    { schema: forms.ResetPasswordSchema, config: emailRateLimit },
    (req, rep) => controller.resetPassword(fastify, req, rep),
  )
  fastify.post<forms.VerifyEmailRoute>(
    '/verify_email',
    { schema: forms.VerifyEmailSchema },
    (req, rep) => controller.verifyEmail(fastify, req, rep),
  )
  fastify.post<forms.ResendVerificationRoute>(
    '/resend_verification',
    { schema: forms.ResendVerificationSchema, config: emailRateLimit },
    (req, rep) => controller.resendVerification(fastify, req, rep),
  )
  fastify.post<forms.SetPasswordRoute>(
    '/set_password',
    { schema: forms.SetPasswordSchema, onRequest: [fastify.authenticate] },
    (req, rep) => controller.setPassword(fastify, req, rep),
  )
  // Limits guesses of the current password
  fastify.post<forms.ChangePasswordRoute>(
    '/change_password',
    {
      schema: forms.ChangePasswordSchema,
      onRequest: [fastify.authenticate],
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    (req, rep) => controller.changePassword(fastify, req, rep),
  )
  fastify.post<forms.ChangeEmailRoute>(
    '/change_email',
    { schema: forms.ChangeEmailSchema, onRequest: [fastify.authenticate], config: emailRateLimit },
    (req, rep) => controller.changeEmail(fastify, req, rep),
  )
  fastify.post<forms.ConfirmEmailChangeRoute>(
    '/confirm_email_change',
    { schema: forms.ConfirmEmailChangeSchema },
    (req, rep) => controller.confirmEmailChange(fastify, req, rep),
  )
  // Same limit as /change_password: the password is checked
  fastify.post<forms.DeleteAccountRoute>(
    '/delete_account',
    {
      schema: forms.DeleteAccountSchema,
      onRequest: [fastify.authenticate],
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    },
    (req, rep) => controller.deleteAccount(fastify, req, rep),
  )
  fastify.post('/logout_others', { onRequest: [fastify.authenticate] }, (req, rep) =>
    controller.logoutOtherSessions(fastify, req, rep),
  )
  fastify.post('/refresh', (req, rep) => controller.refreshToken(fastify, req, rep))
  fastify.post('/logout', (req, rep) => controller.logout(fastify, req, rep))
  // Never answers 401: see getSession
  fastify.get('/me', (req, rep) => controller.getSession(fastify, req, rep))
  fastify.get('/intra', (req, rep) => controller.intraRedirect(fastify, req, rep))
  fastify.get<forms.IntraCallbackRoute>(
    '/intra/callback',
    { schema: forms.IntraCallbackSchema },
    (req, rep) => controller.intraCallback(fastify, req, rep),
  )
}

export default authRoutes
