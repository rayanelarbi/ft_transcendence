import Fastify, { type FastifyInstance } from 'fastify'
// import FastifyJWT from '@fastify/jwt'
// import FastifyCookie from '@fastify/cookie'
import FastifyAutoLoad from '@fastify/autoload'
// import { type Static, Type } from 'typebox';
// import { Value } from 'typebox/value';
// import { resolve } from 'node:path'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import FastifyCors from '@fastify/cors'
import authRoutes from "./routes/auth.ts";
import jwt from "@fastify/jwt"
import 'dotenv/config'


// ESM filename and directory resolution
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
// const jwtSecret = process.env.JWT_SECRET ?? ''

// if (!jwtSecret) {
//     throw new Error('JWT_SECRET is missing from .env')
//   }

export class Server {
  public server: FastifyInstance;

  constructor() 
  {
    this.server = Fastify();
  }

  private async registerPlugins(): Promise<void> {
    await this.server.register(FastifyCors, {
        origin: 'http://localhost:8080',
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true,
    })
    
    // await this.server.register(FastifyCookie, {
    //   secret: process.env.COOKIE_SECRET,
    //   hook: 'onRequest',
    // });

    await this.server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'plugins'),
    })

    await this.server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'routes'),
      dirNameRoutePrefix: true,
    })

    await this.server.register(authRoutes,{ prefix: '/auth' },)
  }

  public async start(): Promise<void> {
    await this.registerPlugins();
    await this.server.ready();
    console.log(this.server.printRoutes());
    await this.server.listen({ host: '0.0.0.0', port: 3000 })
    console.log(`Server listening at ${this.server.listeningOrigin}`)
  }
}

const qsd: Server = new Server;

await qsd.start()
