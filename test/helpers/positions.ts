/** A stand-in for the id service as it keeps who holds which position: what it is told once, and what it says when it is asked. */

export interface Held {
  account: string
  position: { id: string; title: string }
  from?: string | null
  until?: string | null
  meeting?: { body: string; name: string; heldOn: string; url: string } | null
}

interface Given {
  account?: string
  email?: string
  position: { id: string; title: string }
  from?: string | null
  until?: string | null
}

/** What it takes of a position that is handed over, and nothing besides: the day it began can be `null`, and who has it is said in one way. */
const isGiven = (one: Record<string, unknown>): boolean => {
  const { account, email, position, from = null, until = null, ...more } = one
  const { id, title, ...other } = (position ?? {}) as Record<string, unknown>
  return (
    (account === undefined) !== (email === undefined) &&
    [from, until].every((day) => day === null || /^\d{4}-\d\d-\d\d$/.test(String(day))) &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N}-]{0,99}$/u.test(String(id)) &&
    typeof title === 'string' &&
    title.trim() !== '' &&
    Object.keys(more).length + Object.keys(other).length === 0
  )
}

const failure = (code: number, reason: string, causes?: { reason: string; field: string }[]) => Response.json({ kind: 'Status', status: 'Failure', code, reason, ...(causes ? { details: { causes } } : {}) }, { status: code })

export const keepsPositions = () => {
  const there = {
    /** One of a release from before positions has no such address; one that is away answers nothing of use; and one that can't ask for the organization's documents just now says so. */
    is: 'here' as 'here' | 'older' | 'away' | 'busy',
    held: [] as Held[],
    /** What it was told, once. */
    founded: undefined as Given[] | undefined,
    /** Whom it has an account of: anybody, unless it is said. */
    accounts: undefined as Set<string> | undefined,
    /** Whose account has an address, once they have signed in. */
    accountOf: (email: string): string => email.split('@')[0],
    /** How often it was asked about everybody (`null`), or about some. */
    asked: [] as (string[] | null)[],
    /** Its answer to a request, or nothing where that is about something else. */
    async answer(url: string | URL, init?: RequestInit): Promise<Response | undefined> {
      const [, path] = /\/api\/v1alpha1\/(foundingpositions|positionreviews)$/.exec(String(url)) ?? []
      if (!path) return undefined
      if (there.is === 'older') return failure(404, 'NotFound')
      if (there.is === 'away') return new Response('Bad gateway', { status: 502 })
      if (there.is === 'busy') return failure(503, 'ServiceUnavailable')
      const { spec } = JSON.parse(String(init?.body)) as { spec: { positions: Given[]; accounts?: string[] } }
      if (path === 'positionreviews') {
        there.asked.push(spec.accounts ?? null)
        const holders = there.held.filter(({ account }) => !spec.accounts || spec.accounts.includes(account))
        return Response.json({ status: { holders: holders.map(({ from = null, until = null, meeting = null, ...one }) => ({ ...one, from, until, meeting, knownSince: '2027-01-12T00:00:00.000Z' })) } })
      }
      if (spec.positions.length > 2000 || !spec.positions.every((one) => isGiven({ ...one }))) return failure(422, 'Invalid', [{ reason: 'FieldValueInvalid', field: 'spec.positions' }])
      if (there.founded) return failure(409, 'AlreadyExists')
      const nobody = spec.positions.flatMap(({ account }, at) => (account && there.accounts && !there.accounts.has(account) ? [{ reason: 'AccountNotHere', field: `spec.positions.${at}.account` }] : []))
      if (nobody.length > 0) return failure(422, 'Invalid', nobody)
      there.founded = spec.positions
      for (const { account, email, position, from = null, until = null } of spec.positions) there.held.push({ account: account ?? there.accountOf(email!), position, from, until })
      return Response.json({ status: { positions: spec.positions.map(({ account }) => (account ? 'Given' : 'Waiting')) } }, { status: 201 })
    },
  }
  return there
}
