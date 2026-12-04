import 'dotenv/config'
import { Pool } from 'pg'
import { ensureDatabaseSchema } from './db-schema.mjs'
import { isLocalEmbeddedUrl, isPortOpen, startEmbeddedPostgres } from './embedded-db.mjs'

if (!process.env.DATABASE_URL) {
  console.error('Missing DATABASE_URL in environment or .env file.')
  process.exit(1)
}

const localPort = isLocalEmbeddedUrl(process.env.DATABASE_URL)
let embedded = null

if (localPort && !(await isPortOpen('127.0.0.1', localPort))) {
  console.log(`Starting embedded PostgreSQL on 127.0.0.1:${localPort}...`)
  embedded = await startEmbeddedPostgres(localPort)
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

try {
  await ensureDatabaseSchema(pool)
  console.log('Database tables initialized successfully.')
} finally {
  await pool.end()
  if (embedded) await embedded.stop()
}
