import Fastify, { type FastifyInstance } from 'fastify'
import FastifyAutoLoad from '@fastify/autoload'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'


// ESM filename and directory resolution
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export class Server {
  public server: FastifyInstance;


  constructor(
  ) {
    // Nginx terminates TLS and forwards the original protocol through
    // X-Forwarded-Proto. Trusting that proxy lets secure cookies work correctly.
    this.server = Fastify({ trustProxy: true });
  }

  private async registerPlugins(): Promise<void> {
    await this.server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'plugins'),
    })

    await this.server.register(FastifyAutoLoad, {
      dir: path.join(__dirname, 'routes'),
      dirNameRoutePrefix: true,
    })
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
