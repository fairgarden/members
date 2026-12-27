import { inspect } from 'node:util'
import { sql } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openConnection } from '@fairgarden/members/lib/db'
import { useDatabase } from './helpers/database'

describe('the database', () => {
  // Not migrated: as a preview's is, when its build does not migrate it.
  useDatabase({ migrated: false })
  afterEach(() => vi.restoreAllMocks())

  it('says once why a query fails on a table it does not have, and still fails it', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const connection = await openConnection({ autoMigrate: false })
    try {
      await expect(connection.pool.query('select * from members_nowhere')).rejects.toMatchObject({ code: '42P01' })
      await expect(connection.pool.query('select nowhere from pg_class')).rejects.toMatchObject({ code: '42703' })
      const hints = logged.mock.calls.filter(([message]) => /has not been migrated/.test(String(message)))
      expect(hints).toHaveLength(1)
      expect(String(hints[0][0])).toMatch(/^\[members\] .*Postgres 42P01.*pnpm dist env preview-migrations on/)
    } finally {
      await connection.close()
    }
  })

  it('says nothing of any other error', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const connection = await openConnection({ autoMigrate: false })
    try {
      await expect(connection.pool.query('select 1/0')).rejects.toMatchObject({ code: '22012' })
      expect(logged).not.toHaveBeenCalled()
    } finally {
      await connection.close()
    }
  })

  it('says of a query that failed what went wrong and where, and nothing of what was in it', async () => {
    const connection = await openConnection({ autoMigrate: false })
    const { database, pool } = connection
    try {
      await pool.query('create table told (id uuid primary key, about text, more jsonb)')
      const id = '00000000-0000-4000-8000-000000000001'
      const put = (at: string, about: string, more = '{}') => sql`insert into told values (${at}, ${about}, ${more})`
      await database.execute(put(id, 'first'))
      const failed = [
        // Taken already, no such value, and one that no database keeps; by itself, and in a transaction.
        () => database.execute(put(id, 'SECRET')),
        () => database.execute(put('SECRET', 'SECRET')),
        () => database.execute(put(id, 'SECRET\0', '{"SECRET"')),
        () => database.transaction((tx) => tx.execute(put('SECRET', 'SECRET'))),
        () => pool.query('insert into told values ($1, $2)', ['SECRET', 'SECRET']),
      ]
      for (const fails of failed) {
        const error = await fails().then(() => undefined, (error: unknown) => error)
        expect(error).toBeInstanceOf(Error)
        const said = inspect(error, { depth: 9, showHidden: true })
        expect(said).not.toContain('SECRET')
        expect(said).toMatch(/2(2|3)[0-9A-Z]{3}/)
      }
      const taken = await failed[0]().catch((error: unknown) => error)
      expect(inspect(taken)).toMatch(/insert into told|told_pkey/)
      expect((taken as Error).stack).toContain('db.test.ts')
    } finally {
      await connection.close()
    }
  })

  it('says as little where there is no connection to be had, of a query and of a transaction', async () => {
    const reached = process.env.FG_MEMBERS_DATABASE_URL
    // Nothing answers there.
    process.env.FG_MEMBERS_DATABASE_URL = 'postgres://postgres:postgres@127.0.0.1:1/postgres?sslmode=disable'
    vi.resetModules()
    const connection = await (await import('@fairgarden/members/lib/db')).openConnection({ autoMigrate: false })
    process.env.FG_MEMBERS_DATABASE_URL = reached
    const { database, pool } = connection
    try {
      const told = sql`insert into told (about) values (${'SECRET'})`
      for (const fails of [() => database.execute(told), () => database.transaction((tx) => tx.execute(told)), () => pool.query('select $1', ['SECRET'])]) {
        const error = await fails().then(() => undefined, (error: unknown) => error)
        const said = inspect(error, { depth: 9, showHidden: true })
        expect(said).toContain('ECONNREFUSED')
        expect(said).not.toContain('SECRET')
      }
    } finally {
      await connection.close()
    }
  })
})
