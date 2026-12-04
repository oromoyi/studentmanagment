import net from 'node:net'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

export function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

export function isLocalEmbeddedUrl(connectionString) {
  try {
    const url = new URL(connectionString)
    const isLocalHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1'
    const port = Number(url.port || '5432')
    return isLocalHost ? port : null
  } catch {
    return null
  }
}

export async function startEmbeddedPostgres(port = 5432) {
  const dataDir = path.resolve(process.cwd(), '.pgdata')
  const db = new PGlite(dataDir)
  await db.waitReady
  const server = new PGLiteSocketServer({
    db,
    host: '127.0.0.1',
    port,
    maxConnections: 20,
  })
  await server.start()
  return {
    async stop() {
      await server.stop()
      await db.close()
    },
  }
}
