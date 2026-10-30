import { type FastifyPluginAsync } from 'fastify'
import { type CookieSerializeOptions } from '@fastify/cookie'

const authCookieOptions: CookieSerializeOptions = {
  path: '/',
  httpOnly: true,
  signed: true,
  sameSite: 'lax',
  secure: 'auto',
  maxAge: 60 * 60,
}

type IntraTokenResponse = {
  access_token?: string
}

type IntraUserResponse = {
  id: number
  login: string
  email: string
  image: {
    link: string
  }
  first_name: string
  last_name: string
}

const authRoutes: FastifyPluginAsync = async (fastify) => {

  const { CALLBACK_URL, CLIENT_ID, CLIENT_SECRET } = fastify.config;

  fastify.get('/intra', async (req, res) => {
    const url = `https://api.intra.42.fr/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURI(CALLBACK_URL)}&response_type=code`
    res.redirect(url);
  })

  fastify.get<{
    Body: {
      username: string;
      email: string;
      password: string;
    }
  }>
    ('/register', async (req, res) => {

      if (!req.body.username || !req.body.email || !req.body.password) {
        res.code(400).send({ error: 'Missing required fields' });
        return;
      }

      if (req.user && req.user.sessionToken) {

        await fastify.prisma.orm.public.User.where({
          email: req.body.email,
          sessionToken: req.user.sessionToken
        })
        .update({
          registrationCompleted: true,
          username: req.body.username,
          email: req.body.email,
          password: req.body.password
        })
        .then((data) => {
          if (!data) {
            res.code(404).send({ error: 'User not found' });
            return;
          }

          const token = fastify.jwt.sign({
            id: data.id,
            username: data.username,
            email: data.email,
            sessionToken: data.sessionToken
          });

          res.setCookie('Cookie_Dough', token, authCookieOptions);
          res.redirect(`${fastify.config.FRONTEND_URL}/dashboard`);
        })
        .catch((err) => {
          console.log(err)
          res.code(500).send({ error: 'Internal server error' });
        })

      } else {
        res.code(505).send({ error: 'TODO: Implement unauth registration' });
      }
    });

  fastify.get<{
    Querystring: {
      code: string;
    }
  }>
    ('/intra/callback', async (request, reply) => {
      const { code } = request.query;

      const formData = new FormData();
      formData.append('grant_type', 'authorization_code');
      formData.append('client_id', CLIENT_ID);
      formData.append('client_secret', CLIENT_SECRET);
      formData.append('code', code);
      formData.append('redirect_uri', CALLBACK_URL);

      try {
        const tokenResponse = await fetch('https://api.intra.42.fr/oauth/token', {
          method: 'POST',
          body: formData,
        })

        if (!tokenResponse.ok) {
          throw new Error(`42 token request failed (${tokenResponse.status})`)
        }

        const tokenData = await tokenResponse.json() as IntraTokenResponse
        if (!tokenData.access_token) {
          throw new Error('42 token response does not contain an access token')
        }

        const profileResponse = await fetch('https://api.intra.42.fr/v2/me', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        })

        if (!profileResponse.ok) {
          throw new Error(`42 profile request failed (${profileResponse.status})`)
        }

        const intraUser = await profileResponse.json() as IntraUserResponse
        const sessionToken = crypto.randomUUID()

        const user = await fastify.prisma.orm.public.User.upsert({
          conflictOn: {
            login42: intraUser.login,
          },
          update: {
            id42: intraUser.id,
            email: intraUser.email,
            avatar: intraUser.image.link,
            firstName: intraUser.first_name,
            lastName: intraUser.last_name,
            username: intraUser.login,
            registrationCompleted: true,
            sessionToken,
          },
          create: {
            id42: intraUser.id,
            login42: intraUser.login,
            email: intraUser.email,
            avatar: intraUser.image.link,
            firstName: intraUser.first_name,
            lastName: intraUser.last_name,
            username: intraUser.login,
            password: crypto.randomUUID(),
            registrationCompleted: true,
            sessionToken,
          },
        })

        const token = fastify.jwt.sign({
          id: user.id,
          username: user.username,
          email: user.email,
          sessionToken: user.sessionToken,
        })

        reply.setCookie('Cookie_Dough', token, authCookieOptions)
        return reply.redirect(`${fastify.config.FRONTEND_URL}/home`)
      } catch (error) {
        request.log.error({ error }, '42 OAuth callback failed')
        return reply.code(500).send({ error: 'Authentication failed' })
      }
    });
}

export default authRoutes;
