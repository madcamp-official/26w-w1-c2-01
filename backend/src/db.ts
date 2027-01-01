import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { config } from 'dotenv'
import { PrismaClient } from './generated/prisma/client.js'

config({ quiet: true })

let client: PrismaClient | undefined

export function getDb(): PrismaClient {
  if (client) return client

  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is required for database access')

  client = new PrismaClient({ adapter: new PrismaMariaDb(url) })
  return client
}
