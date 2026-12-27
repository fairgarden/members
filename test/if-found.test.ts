import { inspect } from 'node:util'
import { eq, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { describe, expect, it, vi } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { ifFound } from '@fairgarden/members/lib/if-found'
import { admitMember, findMember } from '@fairgarden/members/lib/members'
import { reminders } from '@fairgarden/members/lib/schema'
import { useDatabase } from './helpers/database'

describe('what is beside other things on a page', () => {
  useDatabase()

  it('is there as it is found', async () => {
    await admitMember('one.test', { sub: 'ana', name: 'Ana', status: 'active' })
    expect(await ifFound('somebody', findMember('one.test', 'ana'))).toMatchObject({ sub: 'ana' })
  })

  it('is undefined where its query fails, which is logged with nothing of anybody’s', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {})
    const database = await db()
    await database.execute(sql`alter table members_reminders rename to members_reminders_away`)
    try {
      expect(await ifFound('what waits for somebody', database.select().from(reminders).where(eq(reminders.sub, 'ana.ruiz@example.com')).then((all) => all))).toBeUndefined()
      const logged = inspect(said.mock.calls, { depth: 9 })
      for (const says of ['what waits for somebody could not be looked up', 'members_reminders', '42P01']) expect(logged).toContain(says)
      expect(logged).not.toContain('ana.ruiz')
    } finally {
      await database.execute(sql`alter table members_reminders_away rename to members_reminders`)
      said.mockRestore()
    }
  })

  it('leaves alone where a page sends somebody', async () => {
    await expect(ifFound('somebody', (async () => redirect('/'))())).rejects.toThrow('NEXT_REDIRECT')
  })
})
