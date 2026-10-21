import { type FastifyPluginAsync } from 'fastify'

const authRoutes: FastifyPluginAsync = async (fastify) => {

  const { CALLBACK_URL, CLIENT_ID, CLIENT_SECRET } = fastify.config;

  fastify.get('/intra', async (req, res) => {
    const url = `https://api.intra.42.fr/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURI(CALLBACK_URL)}&response_type=code`
    res.redirect(url);
  })

  fastify.get<{}>('/register', async (req, res) => {

    // TODO check for fields !

    res.redirect(`${fastify.config.FRONTEND_URL}/dashboard`);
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
              displayname: data.login,
            }
          })

          console.log(dbdata)
          const token = fastify.jwt.sign({
            id: dbdata.id,
            username: dbdata.displayname,
            email: dbdata.email,
            sessionToken: dbdata.sessionToken
          });
          reply.setCookie("Cookie_Dough", token);

          if (!dbdata.registrationCompeleted) {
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