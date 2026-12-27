import type { Transaction } from './db.ts'
import { membershipChanges, type members } from './schema.ts'

type Standing = Pick<typeof members.$inferSelect, 'status' | 'roles'>

/**
 * Keep that what a member is was changed by something that is no member: by
 * whoever runs this service, or by the list that the organization was set up
 * with. Somebody who is a member from then on had no role before. Nothing is
 * kept where nothing changed.
 */
export const keepChange = async (tx: Pick<Transaction, 'insert'>, through: 'operator' | 'list', { tenant, sub, status, roles }: typeof members.$inferSelect, before: Standing = { status, roles: [] }): Promise<void> => {
  if (before.status === status && JSON.stringify([...before.roles].sort()) === JSON.stringify([...roles].sort())) return
  await tx.insert(membershipChanges).values({ tenant, sub, statusBefore: before.status, status, rolesBefore: before.roles, roles, through })
}
