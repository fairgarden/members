import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import jsQR from 'jsqr'
import { eq, sql } from 'drizzle-orm'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { isElsewhere, seenAt } from '@fairgarden/members/lib/at-tag'
import { connection, db } from '@fairgarden/members/lib/db'
import { befriend, declineFriend, endFriendship, friendshipOf, friendsOf, isAskedByFriend } from '@fairgarden/members/lib/friends'
import { answerMet, claimedOf, confirmedBy, forgetOldMeetings, metBy, MOST_NAMED, sayMet, takeBackMet } from '@fairgarden/members/lib/meetings'
import { admitMember, applyToJoin, createReferral, findApplication, findMember, withdrawApplication, type Member } from '@fairgarden/members/lib/members'
import { qrOf } from '@fairgarden/members/lib/qr'
import { applications, friends, meetings, members, people, referrals } from '@fairgarden/members/lib/schema'
import { toldIn } from '@fairgarden/members/lib/shared'
import { askedIn, UNREAD } from '@fairgarden/members/lib/unread'
import { isTaken, OWN_PLACES, usernameIn } from '@fairgarden/members/lib/username'
import { whoGoesBy } from '@fairgarden/members/lib/usernames'
import type { Viewer } from '@fairgarden/members/lib/viewer'
import { useDatabase } from './helpers/database'
import { isTold, signsIn } from './helpers/signing-in'

const TENANT = 'one.test'

/** What a camera reads of a code, some of it covered or not. */
const readBack = (address: string, cover?: (x: number, y: number, across: number) => boolean): string | undefined => {
  const { across, path: drawn } = qrOf(address)
  const dark = new Set<string>()
  for (const [, x, y, long] of drawn.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let at = 0; at < Number(long); at += 1) dark.add(`${Number(x) + at} ${y}`)
  const scale = 6
  const pixels = new Uint8ClampedArray((across * scale) ** 2 * 4)
  for (let row = 0; row < across * scale; row += 1) {
    for (let column = 0; column < across * scale; column += 1) {
      const [x, y] = [Math.floor(column / scale), Math.floor(row / scale)]
      const light = cover?.(x, y, across) || !dark.has(`${x} ${y}`)
      pixels.set([light ? 255 : 0, light ? 255 : 0, light ? 255 : 0, 255], (row * across * scale + column) * 4)
    }
  }
  return jsQR(pixels, across * scale, across * scale)?.data
}

describe('the address on a name tag', () => {
  it('is read however it was typed', () => {
    // Every way there is to: `username.test.ts`.
    for (const typed of ['maya-o', 'MAYA O.', ' maya  o ', 'Mäya-Ó', 'maya%2Do']) expect(usernameIn(typed)).toBe('maya-o')
    for (const none of ['', '%E0%A4%A', 'x'.repeat(5000), 'maya-o2']) expect(usernameIn(none)).toBeUndefined()
  })

  it('is never one of our own pages', () => {
    const pages = path.resolve(import.meta.dirname, '../app/[tenant]/[locale]/[prefs]/[flags]')
    const own = readdirSync(pages, { withFileTypes: true }).filter((one) => one.isDirectory() && !/^[_[]/.test(one.name)).map(({ name }) => name)
    expect([...OWN_PLACES]).toEqual(expect.arrayContaining(own))
    for (const name of own) expect(existsSync(path.join(pages, name))).toBe(true)
    // There is no page, and nobody goes by it all the same.
    expect(isTaken('tags')).toBe(true)
  })

  it('is told apart from one of an id service that knows of none', () => {
    const told = (claims: Record<string, unknown>, supported: string[]) => toldIn(claims, { asked: ['openid', 'profile'], supported }).username
    expect(told({ preferred_username: 'maya-o' }, ['preferred_username'])).toBe('maya-o')
    expect(told({}, ['sub', 'preferred_username'])).toBeNull()
    expect(told({}, ['sub'])).toBeUndefined()
  })

  it('leads on where it is written another way', () => {
    expect(isElsewhere('maya-o', 'maya-o')).toBe(false)
    expect(isElsewhere('李伟', encodeURIComponent('李伟'))).toBe(false)
    expect(isElsewhere('maya-o', 'Maya-O')).toBe(true)
    expect(isElsewhere(null, 'maya-o')).toBe(false)
  })

  it('is told apart from one that can\'t be read, before anything reads it', () => {
    const isUnread = new RegExp(`^${UNREAD}$`)
    const isRead = (path: string) => {
      try {
        // Postgres has no text for `%00`, which is no letter either.
        return !decodeURIComponent(path).includes('\0')
      } catch {
        return false
      }
    }
    // Every first part of a letter, with each kind of what can follow it, whole or cut off, in either case.
    const after = ['', '%7F', '%80', '%8F', '%90', '%9F', '%A0', '%BF', '%C0', '%', '%8', 'x', '%zz']
    const parts = Array.from({ length: 256 }, (_, byte) => `%${byte.toString(16).padStart(2, '0')}`)
    let [read, unread] = [0, 0]
    for (const first of parts) {
      for (const second of after) {
        for (const third of after) {
          for (const fourth of after) {
            const path = `a/${first}${second}${third}${fourth}`
            if (isUnread.test(path) === isRead(path)) expect.fail(path)
            if (isRead(path)) read += 1
            else unread += 1
          }
        }
      }
    }
    expect(Math.min(read, unread)).toBeGreaterThan(1000)
    for (const path of ['maya-o', 'list/%E0%A4%85', 'React_%F0%9F%8C%B1', 'hours/with/1', 'a%2Fb']) expect(isUnread.test(path)).toBe(false)
    for (const path of ['%zz', 'maya-o%zz', '%E0%A4%A', 'list/%zz', 'hours/with/%zz', '100%', '%ED%A0%80', '%C0%AF', '%F4%90%80%80', '%00', 'applicants/%00', 'maya%00o']) expect(isUnread.test(path)).toBe(true)
    expect(['maya', '', undefined, 'ma\0ya', ['maya', 'bo']].map(askedIn)).toEqual(['maya', '', undefined, undefined, undefined])
  })
})

describe('the code', () => {
  it('reads back as the address, with some of it worn off', () => {
    for (const address of ['https://members.acme.org/maya-o', `https://acme.org/members/${encodeURIComponent('李伟')}`, `https://members.a-rather-long-name.example.org/${'maria-'.repeat(8)}ruiz`]) {
      expect(readBack(address)).toBe(address)
      // A blot of 15% of its face, anywhere but on the corners a camera finds it by.
      const places = [0.35, 0.45, 0.5, 0.55, 0.65]
      const read = places.flatMap((left) => places.map((top) => readBack(address, (x, y, across) => Math.hypot(x + 0.5 - 4 - left * (across - 8), y + 0.5 - 4 - top * (across - 8)) < Math.sqrt(0.15 / Math.PI) * (across - 8))))
      expect(read.filter((one) => one === address).length).toBeGreaterThanOrEqual(20)
    }
  })
})

describe('whoever a name tag leads to', () => {
  useDatabase()
  const add = (sub: string, nickname: string | null, username: string | null | undefined, more: Partial<Member> = {}) =>
    admitMember(TENANT, { sub, name: `Legal ${sub}`, nickname, username, status: 'active' }).then(async (member) => {
      if (Object.keys(more).length > 0) await (await db()).update(members).set(more).where(eq(members.sub, sub))
      return member
    })
  const site = { tenant: TENANT } as Viewer['site']
  const member = async (sub: string) => (await findMember(TENANT, sub))!
  const session = (sub: string) => ({ tenant: TENANT, sub, name: `Member ${sub}`, emailVerified: true })
  const nobody = { site, session: undefined, member: undefined, advisor: undefined, settingUp: undefined } satisfies Viewer
  const as = async (sub: string, more: Partial<Viewer> = {}): Promise<Viewer> => ({ ...nobody, session: session(sub), member: await findMember(TENANT, sub), ...more })
  const PLAIN = { confirms: false, seesList: true }
  const age = async (table: typeof meetings | typeof friends) => (await db()).update(table).set({ createdAt: sql`now() - interval '61 days'` })
  /** What a member answers whoever asks them. */
  const answers = async (sub: string, isYes: boolean) => answerMet(TENANT, await member(sub), (await claimedOf(TENANT, sub))[0].id, isYes)
  const takesBack = async (sub: string, name: string) => takeBackMet(TENANT, sub, (await metBy(TENANT, sub)).find((one) => one.name === name)!.id)

  beforeAll(async () => {
    await add('maya', 'Maya O.', 'maya-o', { bio: 'Grows figs', shownEmail: 'maya@example.com', roles: ['Treasurer'] })
    await add('bo', 'Bo L.', 'bo-l')
    await add('cy', 'Cy', 'cy')
    await add('dee', 'Dee', 'dee', { status: 'probationary' })
    await add('gone', 'Gone G.', 'gone-g', { status: 'lapsed' })
    await add('officer', 'Zed', 'zed')
    await add('legal', null, undefined)
  })
  afterEach(async () => {
    for (const table of [meetings, friends, applications, referrals, people]) await (await db()).delete(table)
  })

  it('keeps every username they had, and nobody takes one', async () => {
    await add('ren', 'Ren', 'ren')
    const signIn = (username: string | null | undefined, nickname: string | null = 'Ren') => signsIn(TENANT, 'ren', { name: 'Legal Ren', nickname, username })
    await signIn('ren-k')
    expect((await member('ren')).username).toBe('ren-k')
    expect((await whoGoesBy(TENANT, 'REN'))?.sub).toBe('ren')
    // One of a release before says nothing of it.
    await signIn(undefined)
    expect((await member('ren')).username).toBe('ren-k')
    // That there is none takes none away: it is on a name tag. Once they prefer no name any more, it says none that they did not choose.
    await signIn(null)
    expect(await seenAt(nobody, PLAIN, 'ren')).toMatchObject({ as: 'guest', name: 'Ren', username: 'ren-k' })
    await signIn(null, null)
    expect(await seenAt(nobody, PLAIN, 'ren')).toEqual({ as: 'nobody' })
    // The address of one of our pages is no name.
    await signIn('hours')
    expect((await member('ren')).username).toBeNull()
    expect(await whoGoesBy(TENANT, 'hours')).toBeUndefined()
    expect(await whoGoesBy('other.test', 'ren')).toBeUndefined()
  })

  it('is found by what a keyboard has for a letter, and never where that could be two people', async () => {
    await add('fedor', 'Фёдор С.', 'фёдор-с')
    await add('ahmad', 'أحمد', 'أحمد')
    for (const [typed, sub] of [['федор-с', 'fedor'], ['ФЁДОР С.', 'fedor'], ['احمد', 'ahmad'], [encodeURIComponent('احمد'), 'ahmad']]) expect((await whoGoesBy(TENANT, typed))?.sub, typed).toBe(sub)
    expect(isElsewhere('фёдор-с', encodeURIComponent('федор-с'))).toBe(true)
    // Two of the same person's are one of theirs.
    await signsIn(TENANT, 'fedor', { name: null, nickname: 'Федор С.', username: 'федор-с' })
    expect((await whoGoesBy(TENANT, 'фёдор-с'))?.sub).toBe('fedor')
    // The id service gives nobody one that looks like another's. Where it had, the address would be nobody's.
    await add('other', 'Ахмад', 'احمد')
    for (const typed of ['احمد', 'أحمد']) expect(await whoGoesBy(TENANT, typed)).toBeUndefined()
    for (const sub of ['fedor', 'ahmad', 'other']) await (await db()).delete(members).where(eq(members.sub, sub))
  })

  it('is shown by who looks', async () => {
    const guest = { as: 'guest', name: 'Maya O.', username: 'maya-o' }
    const advisor = { name: 'Ada' } as Viewer['advisor']
    // Signed out; somebody new; an advisor; a member on hold; one the list is closed to.
    expect(await seenAt(nobody, { confirms: false, seesList: false }, 'maya-o')).toEqual({ ...guest, met: 'may-say' })
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, 'maya-o')).toEqual({ ...guest, met: 'may-say' })
    expect(await seenAt(await as('ada', { advisor }), { confirms: false, seesList: false }, 'maya-o')).toEqual({ ...guest, met: 'no' })
    expect(await seenAt(await as('gone'), { confirms: false, seesList: false }, 'maya-o')).toEqual({ ...guest, met: 'no' })
    expect(await seenAt(await as('bo'), { confirms: false, seesList: false }, 'maya-o')).toEqual({ ...guest, met: 'no' })
    // Another member; whoever may let people in; and herself, whoever else sees the list.
    expect(await seenAt(await as('bo'), PLAIN, 'maya-o')).toMatchObject({ as: 'member', friendship: 'none', person: { bio: 'Grows figs', roles: [], isYou: false, membership: null } })
    expect(await seenAt(await as('officer'), { confirms: true, seesList: true }, 'maya-o')).toMatchObject({ as: 'member', person: { membership: { status: 'active' } } })
    expect(await seenAt(await as('maya'), { confirms: false, seesList: false }, 'maya-o')).toMatchObject({ as: 'member', person: { isYou: true } })
  })

  it('is nobody where they are on hold, the same as where there is none', async () => {
    for (const viewer of [nobody, await as('new'), await as('bo')]) for (const address of ['gone-g', 'no-such-name', 'list', 'legal']) expect(await seenAt(viewer, PLAIN, address)).toEqual({ as: 'nobody' })
    expect(await seenAt(await as('officer'), { confirms: true, seesList: true }, 'gone-g')).toMatchObject({ as: 'member', person: { membership: { status: 'lapsed' } } })
    expect(await seenAt(await as('gone'), { confirms: false, seesList: false }, 'gone-g')).toEqual({ as: 'on-hold' })
  })

  it('takes as many questions of the database to be nobody, whoever looks and whether or not there is somebody', async () => {
    const { pool } = await connection()
    const asked: string[] = []
    const listen = (client: { query: (...args: never[]) => unknown }) => {
      const query = client.query
      client.query = (...args: never[]) => {
        const [first] = args as unknown as [string | { text: string }]
        asked.push(typeof first === 'string' ? first : first.text)
        return query.apply(client, args)
      }
      return () => {
        client.query = query
      }
    }
    // One connection, as with the embedded database: every query is on it.
    const client = await pool.connect()
    const stop = listen(client as never)
    client.release()
    const questions = async (viewer: Viewer, looking: Parameters<typeof seenAt>[1], address: string) => {
      asked.length = 0
      expect(await seenAt(viewer, looking, address)).toEqual({ as: 'nobody' })
      return [...asked]
    }
    await add('other', 'Other', 'other', { status: 'suspended' })
    const CLOSED = { confirms: false, seesList: false }
    const lookers: [Viewer, Parameters<typeof seenAt>[1]][] = [
      [nobody, CLOSED],
      [await as('new'), CLOSED],
      [await as('ada', { advisor: { name: 'Ada' } as Viewer['advisor'] }), CLOSED],
      [await as('founder', { settingUp: { theirs: true, kind: 'new', advises: false } }), CLOSED],
      [await as('dee'), CLOSED],
      [await as('dee'), PLAIN],
      [await as('bo'), CLOSED],
      [await as('bo'), PLAIN],
      [await as('gone'), CLOSED],
      // Where the list is closed to whoever may let people in, too.
      [await as('officer'), { confirms: true, seesList: false }],
    ]
    for (const [viewer, looking] of lookers) {
      const none = await questions(viewer, looking, 'no-such-name')
      // Who goes by what, and then the one.
      expect(none).toHaveLength(2)
      expect(await questions(viewer, looking, 'other')).toEqual(none)
    }
    stop()
    await (await db()).delete(members).where(eq(members.sub, 'other'))
  })

  it('refers whom they confirm they met, once they ask to join', async () => {
    await sayMet(TENANT, session('new'), 'Maya-O')
    await sayMet(TENANT, session('new'), 'maya-o')
    const [claim, ...others] = await claimedOf(TENANT, 'maya')
    expect(await metBy(TENANT, 'new')).toEqual([{ id: claim.id, name: 'Maya O.', given: 'Member new', isConfirmed: false }])
    expect(await claimedOf(TENANT, 'bo')).toEqual([])
    expect(others).toEqual([])
    expect(claim.name).toBe('Member new')
    // Nobody answers for her.
    expect(await answerMet(TENANT, await member('bo'), claim.id, true)).toBeUndefined()
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
    expect(await answerMet(TENANT, await member('maya'), claim.id, true)).toEqual({ name: 'Member new' })
    expect(await answerMet(TENANT, await member('maya'), claim.id, false)).toBeUndefined()
    expect(await claimedOf(TENANT, 'maya')).toEqual([])
    expect((await confirmedBy(TENANT, 'new'))?.sub).toBe('maya')
    expect((await applyToJoin(TENANT, { sub: 'new', email: 'new@example.com', name: 'New' })).referredBy).toBe('maya')
    // They take all of it back.
    await withdrawApplication(TENANT, 'new')
    expect(await metBy(TENANT, 'new')).toEqual([])
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
  })

  it('refers somebody who has asked already, or is a member by then, unless somebody did before', async () => {
    await applyToJoin(TENANT, { sub: 'asks', email: 'asks@example.com', name: 'Asks' })
    await sayMet(TENANT, session('asks'), 'dee')
    await sayMet(TENANT, session('asks'), 'maya-o')
    await sayMet(TENANT, session('asks'), 'bo-l')
    const yes = (sub: string) => answers(sub, true)
    await yes('dee')
    expect((await findApplication(TENANT, 'asks'))?.referredBy).toBe('dee')
    // One on probation does not vouch for anybody: one who is a member does.
    await yes('maya')
    expect((await findApplication(TENANT, 'asks'))?.referredBy).toBe('maya')
    await yes('bo')
    expect((await findApplication(TENANT, 'asks'))?.referredBy).toBe('maya')

    await sayMet(TENANT, session('quick'), 'maya-o')
    await admitMember(TENANT, { sub: 'quick', name: 'Quick', status: 'active' })
    expect((await member('quick')).referredBy).toBeNull()
    await yes('maya')
    expect((await member('quick')).referredBy).toBe('maya')
  })

  it('refers them by a member who is one before one on probation, whichever way each did it', async () => {
    const link = async (sub: string) => (await createReferral(TENANT, sub)).id
    const asks = async (referral?: string) => (await applyToJoin(TENANT, { sub: 'new', email: 'new@example.com', name: 'New', referral })).referredBy
    await sayMet(TENANT, session('new'), 'maya-o')
    await answers('maya', true)
    expect(await asks()).toBe('maya')
    // A link of one on probation is used up, and takes nothing away.
    expect(await asks(await link('dee'))).toBe('maya')
    expect(await asks()).toBe('maya')
    // One of another active member is what they came with last.
    expect(await asks(await link('bo'))).toBe('bo')
    await withdrawApplication(TENANT, 'new')

    // The other way around: the link first, and somebody who confirms after.
    expect(await asks(await link('dee'))).toBe('dee')
    await sayMet(TENANT, session('new'), 'cy')
    await answers('cy', true)
    expect((await findApplication(TENANT, 'new'))?.referredBy).toBe('cy')
    // And as somebody lets them in at once.
    await sayMet(TENANT, session('fast'), 'maya-o')
    await answers('maya', true)
    expect((await admitMember(TENANT, { sub: 'fast', name: 'Fast', status: 'active', referral: await link('dee') })).referredBy).toBe('maya')
  })

  it('never tells of a no, and forgets', async () => {
    await sayMet(TENANT, session('new'), 'maya-o')
    const before = await metBy(TENANT, 'new')
    expect(await answers('maya', false)).toEqual({ name: 'Member new' })
    expect(await metBy(TENANT, 'new')).toEqual(before)
    await sayMet(TENANT, session('new'), 'maya-o')
    expect(await claimedOf(TENANT, 'maya')).toEqual([])
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
    // Three at a time, the one that said no among them.
    for (const one of ['bo-l', 'cy', 'zed']) await sayMet(TENANT, session('new'), one)
    expect((await metBy(TENANT, 'new')).map(({ name }) => name).sort()).toEqual(['Bo L.', 'Cy', 'Maya O.'])
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, 'zed')).toMatchObject({ met: 'too-many' })
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, 'maya-o')).toMatchObject({ met: 'waiting' })
    const [asked] = await claimedOf(TENANT, 'bo')
    await age(meetings)
    expect(await metBy(TENANT, 'new')).toEqual([])
    expect(await claimedOf(TENANT, 'bo')).toEqual([])
    await answerMet(TENANT, await member('bo'), asked.id, true)
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
    // After that it can be said anew.
    await sayMet(TENANT, session('new'), 'maya-o')
    expect(await claimedOf(TENANT, 'maya')).toHaveLength(1)
  })

  it('is asked once, whatever they take back', async () => {
    const NEWCOMER = { confirms: false, seesList: false }
    const kept = async () => (await (await db()).select().from(meetings)).map(({ member: of, name }) => `${of}: ${name}`).sort()
    // Taken back, nobody is asked, and their name is not in it any more.
    await sayMet(TENANT, session('new'), 'maya-o')
    expect(await takesBack('new', 'Maya O.')).toEqual({ name: 'Maya O.' })
    expect([await claimedOf(TENANT, 'maya'), await metBy(TENANT, 'new'), await kept()]).toEqual([[], [], ['maya: null']])
    expect(await seenAt(await as('new'), NEWCOMER, 'maya-o')).toMatchObject({ met: 'may-say' })
    // Never answered: said again, it is the same question, under the name they have now.
    await sayMet(TENANT, { ...session('new'), nickname: 'Newt' }, 'maya-o')
    expect((await claimedOf(TENANT, 'maya')).map(({ name }) => name)).toEqual(['Newt'])
    // Answered with a no: she is not asked again, and it looks to them as it did before.
    await answers('maya', false)
    const waiting = await metBy(TENANT, 'new')
    await takesBack('new', 'Maya O.')
    expect(await sayMet(TENANT, { ...session('new'), nickname: 'Newt' }, 'maya-o')).toBe(true)
    expect([await claimedOf(TENANT, 'maya'), await metBy(TENANT, 'new')]).toEqual([[], waiting])
    // Nor by taking back that they want to join, once or twice.
    for (let time = 0; time < 2; time += 1) {
      await applyToJoin(TENANT, { sub: 'new', email: 'new@example.com', name: 'New' })
      await withdrawApplication(TENANT, 'new')
      expect([await metBy(TENANT, 'new'), await kept()]).toEqual([[], ['maya: null']])
      await sayMet(TENANT, session('new'), 'maya-o')
      expect(await claimedOf(TENANT, 'maya')).toEqual([])
    }
    // Another's is not theirs to take back, nor is one that was confirmed.
    await sayMet(TENANT, session('new'), 'bo-l')
    const [asked] = await claimedOf(TENANT, 'bo')
    expect(await takeBackMet(TENANT, 'other', asked.id)).toBeUndefined()
    expect(await takeBackMet(TENANT, 'new', 'no-such-id')).toBeUndefined()
    await answers('bo', true)
    expect(await takeBackMet(TENANT, 'new', asked.id)).toBeUndefined()
    expect((await confirmedBy(TENANT, 'new'))?.sub).toBe('bo')
    // A yes that went with it counts again once they say it again: it was one.
    await withdrawApplication(TENANT, 'new')
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
    await sayMet(TENANT, session('new'), 'bo-l')
    expect([await claimedOf(TENANT, 'bo'), (await confirmedBy(TENANT, 'new'))?.sub]).toEqual([[], 'bo'])
  })

  it('is one of ten they can name in 60 days, taken back or not', async () => {
    const many = Array.from({ length: MOST_NAMED + 1 }, (_, at) => `Many ${'abcdefghijk'[at]}`)
    for (const [at, name] of many.entries()) await add(`many-${at}`, name, usernameIn(name))
    for (const name of many.slice(0, MOST_NAMED)) {
      expect(await sayMet(TENANT, session('new'), usernameIn(name)!)).toBe(true)
      await takesBack('new', name)
    }
    const last = usernameIn(many[MOST_NAMED])!
    expect(await sayMet(TENANT, session('new'), last)).toBe(false)
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, last)).toMatchObject({ met: 'enough' })
    expect(await claimedOf(TENANT, `many-${MOST_NAMED}`)).toEqual([])
    // Nor by all the ways there are to begin anew.
    await applyToJoin(TENANT, { sub: 'new', email: 'new@example.com', name: 'New' })
    await withdrawApplication(TENANT, 'new')
    await forgetOldMeetings(await db(), 180)
    expect(await sayMet(TENANT, session('new'), last)).toBe(false)
    // One of the ten is the same question, not another.
    expect(await sayMet(TENANT, session('new'), usernameIn(many[0])!)).toBe(true)
    // Somebody else has ten of their own, and theirs come back after 60 days.
    expect(await sayMet(TENANT, session('other'), last)).toBe(true)
    await age(meetings)
    expect(await sayMet(TENANT, session('new'), last)).toBe(true)
    await forgetOldMeetings(await db(), 180)
    expect((await (await db()).select().from(meetings)).map(({ sub }) => sub)).toEqual(['new'])
    await (await db()).delete(members).where(sql`${members.sub} like 'many-%'`)
  })

  it('is one of three only while they are shown it', async () => {
    for (const address of ['maya-o', 'bo-l', 'cy']) await sayMet(TENANT, session('new'), address)
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, 'zed')).toMatchObject({ met: 'too-many' })
    // Cy leaves out every name, so nobody can be told of him: he takes none of the three.
    await (await db()).update(members).set({ nickname: null, name: null }).where(eq(members.sub, 'cy'))
    expect(await metBy(TENANT, 'new')).toHaveLength(2)
    expect(await seenAt(await as('new'), { confirms: false, seesList: false }, 'zed')).toMatchObject({ met: 'may-say' })
    expect(await sayMet(TENANT, session('new'), 'zed')).toBe(true)
    await (await db()).update(members).set({ nickname: 'Cy', name: 'Legal cy' }).where(eq(members.sub, 'cy'))
  })

  it('is asked by the name they go by, and by no other', async () => {
    const asked = async () => (await claimedOf(TENANT, 'maya')).map(({ name }) => name)
    await sayMet(TENANT, { sub: 'new', name: 'Legal New', nickname: 'Newt' }, 'maya-o')
    expect(await asked()).toEqual(['Newt'])
    expect(await metBy(TENANT, 'new')).toMatchObject([{ given: 'Newt' }])
    // As they next sign in; and nothing comes back to what was taken back.
    await signsIn(TENANT, 'new', { name: 'Legal New', nickname: 'Nova' })
    expect(await asked()).toEqual(['Nova'])
    await takesBack('new', 'Maya O.')
    await signsIn(TENANT, 'new', { name: 'Legal New', nickname: 'Nova' })
    expect((await (await db()).select().from(meetings)).map(({ name }) => name)).toEqual([null])
    await sayMet(TENANT, { sub: 'nameless', name: null }, 'maya-o')
    expect(await asked()).toEqual([null])
    // Who gave none from the start is asked about as that, however often they come by.
    await signsIn(TENANT, 'nameless', { name: null })
    await applyToJoin(TENANT, { sub: 'nameless', email: 'nameless@example.com', name: null })
    await signsIn(TENANT, 'nameless', { name: null })
    expect(await asked()).toEqual([null])
  })

  it('is asked of nobody who has no name any more, and a yes stays a yes', async () => {
    const kept = async () => (await (await db()).select().from(meetings)).map(({ member: of, name, takenBackAt }) => `${of}: ${name}, ${takenBackAt ? 'gone' : 'there'}`).sort()
    for (const address of ['maya-o', 'bo-l', 'cy']) await sayMet(TENANT, { ...session('new'), nickname: 'Newt' }, address)
    await answers('maya', true)
    await answers('bo', false)
    // Of whoever is no member, no name that they prefer is not yet that they have none.
    await isTold(TENANT, 'new', { nickname: null })
    expect(await claimedOf(TENANT, 'cy')).toHaveLength(1)
    await isTold(TENANT, 'new', { name: null, preferred_username: null })
    // The question goes, and so does the one that was answered with a no: to them it is all the same, so nothing tells them of that.
    expect(await claimedOf(TENANT, 'cy')).toEqual([])
    expect(await kept()).toEqual(['bo: null, gone', 'cy: null, gone', 'maya: null, there'])
    expect((await metBy(TENANT, 'new')).map(({ name }) => name)).toEqual(['Maya O.'])
    expect((await confirmedBy(TENANT, 'new'))?.sub).toBe('maya')
    // Said again with a name, it is the question there was, with the answer there was.
    await isTold(TENANT, 'new', { nickname: 'Nova' })
    for (const address of ['bo-l', 'cy']) expect(await sayMet(TENANT, session('new'), address)).toBe(true)
    expect([await claimedOf(TENANT, 'bo'), (await claimedOf(TENANT, 'cy')).map(({ name }) => name)]).toEqual([[], ['Nova']])
  })

  it('is said by the name they have by then, whatever the page they said it on knew', async () => {
    const before = { sub: 'new', name: 'Legal New', nickname: 'Newt', toldAt: Date.now() - 60_000 }
    await signsIn(TENANT, 'new', { name: 'Legal New', nickname: 'Newt' })
    await isTold(TENANT, 'new', { nickname: 'Nova' })
    expect(await sayMet(TENANT, before, 'maya-o')).toBe(true)
    expect((await claimedOf(TENANT, 'maya')).map(({ name }) => name)).toEqual(['Nova'])
  })

  it('goes with a member who said it before they joined, once they are deleted', async () => {
    await sayMet(TENANT, session('brief'), 'maya-o')
    await answers('maya', true)
    await admitMember(TENANT, { sub: 'brief', name: 'Brief', status: 'active' })
    expect((await member('brief')).referredBy).toBe('maya')
    await (await db()).delete(members).where(eq(members.sub, 'brief'))
    expect(await (await db()).select().from(meetings)).toEqual([])
    expect(await confirmedBy(TENANT, 'brief')).toBeUndefined()
  })

  it('has the name and the username of the same sign-in, or those of the one before', async () => {
    const database = await db()
    await add('both', 'Both', 'both')
    // Whatever goes wrong as the username is kept, the name is not kept without it.
    await database.execute(sql`create function no_usernames() returns trigger language plpgsql as $$ begin raise exception 'not now'; end $$`)
    await database.execute(sql`create trigger no_usernames before insert or update on members_usernames for each row execute function no_usernames()`)
    await expect(signsIn(TENANT, 'both', { name: 'Legal Both', nickname: null, username: 'legal-both' })).rejects.toThrow()
    await database.execute(sql`drop trigger no_usernames on members_usernames`)
    await database.execute(sql`drop function no_usernames()`)
    expect(await member('both')).toMatchObject({ nickname: 'Both', username: 'both' })
    await database.delete(members).where(eq(members.sub, 'both'))
  })

  it('is not met by themselves, on hold, or with nobody there', async () => {
    await sayMet(TENANT, session('maya'), 'maya-o')
    await sayMet(TENANT, session('bo'), 'maya-o')
    await sayMet(TENANT, session('new'), 'gone-g')
    await sayMet(TENANT, session('new'), 'nobody-at-all')
    expect(await (await db()).select().from(meetings)).toEqual([])
    await sayMet(TENANT, session('new'), 'cy')
    const [claim] = await claimedOf(TENANT, 'cy')
    await answerMet(TENANT, { sub: 'cy', status: 'suspended' }, claim.id, true)
    expect(await confirmedBy(TENANT, 'new')).toBeUndefined()
  })

  it('is a friend with a yes, for the two of them alone, until either ends it', async () => {
    await befriend(TENANT, 'maya', 'bo')
    await befriend(TENANT, 'maya', 'bo')
    await befriend(TENANT, 'maya', 'maya')
    expect(await friendshipOf(TENANT, 'maya', 'bo')).toBe('asked')
    expect(await friendshipOf(TENANT, 'bo', 'maya')).toBe('asks')
    expect([await isAskedByFriend(TENANT, 'bo'), await isAskedByFriend(TENANT, 'maya')]).toEqual([true, false])
    // A no looks to her as nothing did.
    await declineFriend(TENANT, 'bo', 'maya')
    expect(await isAskedByFriend(TENANT, 'bo')).toBe(false)
    expect(await friendshipOf(TENANT, 'maya', 'bo')).toBe('asked')
    expect(await friendshipOf(TENANT, 'bo', 'maya')).toBe('none')
    await befriend(TENANT, 'maya', 'bo')
    expect((await friendsOf(TENANT, 'bo', 'en')).asks).toEqual([])
    // He thinks better of it, and she asked already.
    await befriend(TENANT, 'bo', 'maya')
    expect((await friendsOf(TENANT, 'maya', 'en')).friends).toEqual([{ id: (await member('bo')).id, username: 'bo-l', name: 'Bo L.' }])
    expect(await friendsOf(TENANT, 'officer', 'en')).toEqual({ friends: [], asks: [], asked: [] })
    await endFriendship(TENANT, 'bo', 'maya')
    expect(await friendshipOf(TENANT, 'maya', 'bo')).toBe('none')
    await befriend(TENANT, 'gone', 'bo')
    expect(await isAskedByFriend(TENANT, 'bo')).toBe(false)
    await befriend(TENANT, 'cy', 'bo')
    expect(await isAskedByFriend(TENANT, 'bo')).toBe(true)
    await age(friends)
    expect(await isAskedByFriend(TENANT, 'bo')).toBe(false)
    expect(await friendshipOf(TENANT, 'cy', 'bo')).toBe('none')
    expect((await friendsOf(TENANT, 'bo', 'en')).asks).toEqual([])
    await befriend(TENANT, 'bo', 'cy')
    expect(await friendshipOf(TENANT, 'bo', 'cy')).toBe('asked')
  })
})
