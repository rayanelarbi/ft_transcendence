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

      await fetch("https://api.intra.42.fr/oauth/token", {
        method: "POST",
        body: formData
      })
        .then(response => response.json())
        .then(data =>
          fetch("https://api.intra.42.fr/v2/me", {
            headers: {
              'Authorization': `Bearer ${data.access_token}`
            }
          })
        )
        .then(response => response.json())
        .then(async data => {

          let dbdata = await fastify.prisma.orm.public.User.upsert({
            conflictOn: {
              login42: data.login
            },
            update: {
              sessionToken: crypto.randomUUID()
            },
            create: {
              id42: data.id,
              login42: data.login,
              email: data.email,
              avatar: data.image.link,
              firstName: data.first_name,
              lastName: data.last_name,
              username: data.login,
              password: crypto.randomUUID(),
            }
          })

          console.log(dbdata)
          const token = fastify.jwt.sign({
            id: dbdata.id,
            username: dbdata.username,
            email: dbdata.email,
            sessionToken: dbdata.sessionToken
          });
          reply.setCookie('Cookie_Dough', token, authCookieOptions);

          if (!dbdata.registrationCompleted) {
            reply.redirect(`${fastify.config.FRONTEND_URL}/register`);
            return;
          }

          reply.send({ token, dbdata, data });
        })
        .then((data) => {
          console.log(data)
        })
        .catch((e) => {
          console.log(e)
          reply.code(500).send(e)
        });
      return { success: true };
    });
}

export default authRoutes;
