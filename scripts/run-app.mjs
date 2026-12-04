import 'dotenv/config'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { Pool } from 'pg'
import { ensureDatabaseSchema } from './db-schema.mjs'
import { isLocalEmbeddedUrl, isPortOpen, startEmbeddedPostgres } from './embedded-db.mjs'

const mode = process.argv[2] === 'start' ? 'start' : 'dev'

if (!process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL in environment or .env file.')
  process.exit(1)
}

const localPort = isLocalEmbeddedUrl(process.env.DATABASE_URL)
let embedded = null

if (localPort && !(await isPortOpen('127.0.0.1', localPort))) {
  console.log(`Starting embedded PostgreSQL (data stored in .pgdata)...`)
  embedded = await startEmbeddedPostgres(localPort)
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
try {
  await ensureDatabaseSchema(pool)
  console.log('Database ready.')
} finally {
  await pool.end()
}

const nextCli = path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next')

const child = spawn(process.execPath, [nextCli, mode, ...process.argv.slice(3)], {
  stdio: 'inherit',
})

let stopping = false
async function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  if (embedded) {
    await embedded.stop().catch(() => {})
  }
  process.exit(code)
}

process.on('SIGINT', () => {
  child.kill('SIGINT')
})
process.on('SIGTERM', () => {
  child.kill('SIGTERM')
})

child.on('exit', (code) => {
  void shutdown(code ?? 0)
})
