import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { STAYS } from '@fairgarden/members/lib/kept-form'
import { useDatabase } from './helpers/database'

/**
 * What somebody does here once their session is over: nothing they wrote is
 * lost, and they are told that they are signed out, and led back to where they
 * were. Both are asked of every form and every action there is, which are
 * looked for in the code: a new one is here before anybody thinks of it.
 */

const ROOT = path.resolve(import.meta.dirname, '..')
const HERE = 'app/[tenant]/[locale]/[prefs]/[flags]'

describe('every form', () => {
  /**
   * Those with more in them than that, which neither `KeptForm` nor
   * `useSending` sends, and why nothing is lost. By the file and the action.
   */
  const NOTHING_LOST: Readonly<Record<string, string>> = {
    'ProfileForm.tsx submit': 'keeps what was typed by itself, and what it was drawn from with that (`e2e/list.spec.ts`)',
    'ProfileForm.tsx': 'the same, before anything can be typed in it',
    'roll/_ui/SetUp.tsx answerKind': 'two questions, each with one of its two answers picked already: nothing is written',
    '[username]/page.tsx href': 'one button, and by what name the member is asked: it leads to signing in, and goes on from there',
  }
  /** What can be in a form of one press: nobody writes or picks anything in these. Whatever else is in one makes it a form to fill in. */
  const ONLY_SAY = ['Button', 'Stack', 'Note', 'Fragment', 'p', 'bdi']

  const files = [...globSync('app/**/*.tsx', { cwd: ROOT }), ...globSync('lib/**/*.tsx', { cwd: ROOT })]
  const nameOf = (element: ts.JsxOpeningLikeElement) => element.tagName.getText()
  const attribute = (element: ts.JsxOpeningLikeElement, name: string) => element.attributes.properties.find((one): one is ts.JsxAttribute => ts.isJsxAttribute(one) && one.name.getText() === name)?.initializer?.getText()

  it('has no box that a browser is told to forget, where that alone would have what was written', () => {
    const boxes = files.filter((file) => /KeptForm\.tsx$|_ui\/PersonFields\.tsx$|ui\/(Fact|Application)Fields\.tsx$|_ui\/RemindForm\.tsx$/.test(file) || /<KeptForm\b/.test(readFileSync(path.join(ROOT, file), 'utf8')))
    expect(boxes.length).toBeGreaterThan(10)
    const forgets = boxes.flatMap((file) => [...readFileSync(path.join(ROOT, file), 'utf8').matchAll(/<(?!input\b)\w+\b[^<]*autoComplete="off"/g)].map(([box]) => `${file}: ${box}`))
    expect(forgets).toEqual([])
  })

  /** What is wrong with the forms in some code. */
  const faultsIn = (file: string, code: string, known = NOTHING_LOST): string[] => {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    /** What `useSending` gives, by the names that it has here. */
    const sending: { submit?: string; onSubmit?: string }[] = []
    const forms: { element: ts.JsxOpeningLikeElement; inside: readonly ts.Node[] }[] = []
    const look = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name) && node.initializer && ts.isCallExpression(node.initializer) && node.initializer.expression.getText() === 'useSending')
        sending.push(Object.fromEntries(node.name.elements.map((one) => [(one.propertyName ?? one.name).getText(), one.name.getText()])))
      if (ts.isJsxElement(node) && ['form', 'Form'].includes(nameOf(node.openingElement))) forms.push({ element: node.openingElement, inside: node.children })
      if (ts.isJsxSelfClosingElement(node) && ['form', 'Form'].includes(nameOf(node))) forms.push({ element: node, inside: [] })
      ts.forEachChild(node, look)
    }
    look(source)

    /** What there is in it to fill in, or may be: what else is put in there can't be told from here. */
    const toFill = (node: ts.Node): string[] => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const name = nameOf(node)
        const isSaid = ONLY_SAY.includes(name) || /^Locale\w*\./.test(name) || (name === 'input' && attribute(node, 'type') === '"hidden"')
        return isSaid ? [] : [name]
      }
      if (ts.isJsxExpression(node) && node.expression && /\bchildren\b/.test(node.expression.getText())) return ['children']
      const found: string[] = []
      ts.forEachChild(node, (child) => void found.push(...toFill(child)))
      return found
    }
    return forms.flatMap(({ element, inside }) => {
      const action = attribute(element, 'action')?.replace(/^\{(\w*)[^]*$/, '$1')
      const sent = attribute(element, 'onSubmit')
      if (sending.some(({ submit, onSubmit }) => submit !== undefined && action === submit && onSubmit !== undefined && new RegExp(`\\b${onSubmit}\\b`).test(sent ?? ''))) return []
      // Something elsewhere on the page can be a part of one that has an id.
      const has = [...inside.flatMap(toFill), ...(attribute(element, 'id') ? ['an id'] : [])]
      const which = [file.replace(`${HERE}/`, ''), action].filter(Boolean).join(' ')
      return has.length === 0 || which in known ? [] : [`${file}: the form for ${action ?? 'nothing'} has ${has.join(', ')}, and loses it as a session ends: use KeptForm or useSending`]
    })
  }

  it('keeps what was written in it as a session ends, or has nothing to write in', () => {
    expect(files.length).toBeGreaterThan(100)
    expect(files.flatMap((file) => faultsIn(file, readFileSync(path.join(ROOT, file), 'utf8')))).toEqual([])
  })

  it('is on that list only where it is there, and has something in it', () => {
    const found = files.flatMap((file) => faultsIn(file, readFileSync(path.join(ROOT, file), 'utf8'), {}))
    expect(new Set(found.map((one) => one.replace(/: the form for (.*) has .*$/, ' $1').replace(`${HERE}/`, '').replace(/ nothing$/, '')))).toEqual(new Set(Object.keys(NOTHING_LOST)))
  })

  it('is found out where it does neither', () => {
    const plain = (inside: string, more = '') => faultsIn('new.tsx', `const A = () => <form action={save.bind(null, place)}${more}>${inside}</form>`)
    expect(plain('<input type="hidden" name="a" /><Stack row><Button><Locale.Save /></Button></Stack>')).toEqual([])
    for (const one of ['<Field name="line" />', '<Stack><input name="a" /></Stack>', '{many.map((id) => <Choice key={id} />)}', '{children}']) expect(plain(one), one).toHaveLength(1)
    expect(plain('<Button />', ' id="far"')).toHaveLength(1)
    const kept = (more: string) => faultsIn('new.tsx', `const A = () => { const { submit: go, onSubmit } = useSending(action); return <Form action={go}${more}><Field /></Form> }`)
    expect([kept(' onSubmit={onSubmit}'), kept('')].map(({ length }) => length)).toEqual([0, 1])
  })
})

/** The browser whose request is being answered. */
const jar = new Map<string, string>()
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: 'elm.example', 'x-forwarded-proto': 'https' }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: ({ name }: { name: string }) => void jar.delete(name),
  }),
}))
vi.mock('next/server', () => ({ after: () => undefined }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
vi.mock('next/navigation', () => {
  const going = (to: string) => () => {
    throw new Error(to)
  }
  return {
    redirect: (to: string) => going(`to ${to}`)(),
    notFound: going('not found'),
  }
})

describe('every action', () => {
  useDatabase()
  const place = { tenant: 'host~elm.example', locale: 'en' }

  /**
   * How each is sent:
   * - `button`: there is nothing to lose. They are told that they are signed
   *   out, and signing in leads to the page it was on.
   * - `kept`: with JavaScript they stay on that page. Without, they are told
   *   as well how to come back to what they wrote.
   * - `drawn`: without JavaScript too, as the page is drawn again with what
   *   they wrote in it.
   */
  type Sent = 'button' | 'kept' | 'drawn'
  const ACTIONS: Readonly<Record<string, [sent: Sent, page?: string, ...bound: unknown[]]>> = {
    'actions stopAdvising': ['button', '/'],
    'actions join': ['button', '/'],
    'actions handIn': ['kept', '/join?referral=abc', 'abc'],
    'actions forgetMyAnswers': ['button', '/profile'],
    'actions withdraw': ['button', '/'],
    'actions confirm': ['kept', '/applicants/kim', 'kim'],
    'actions decline': ['button', '/applicants/kim', 'kim'],
    'actions refer': ['button', '/referrals'],
    'advisors/actions ask': ['kept', '/advisors'],
    'advisors/actions end': ['button', '/advisors', 'one'],
    'application-form/actions startChanging': ['button', '/application-form'],
    'application-form/actions movePart': ['button', '/application-form', 1, 0, 1],
    'application-form/actions savePart': ['kept', '/application-form/3', 1, 2],
    'application-form/actions removePart': ['button', '/application-form', 1, 0],
    'application-form/actions keepMine': ['button', '/application-form'],
    'application-form/actions discard': ['button', '/application-form'],
    'application-form/actions send': ['kept', '/application-form', 1],
    'availability/actions keepTimes': ['drawn'],
    'availability/actions forgetTimes': ['button', '/availability'],
    'committees/actions committee': ['button', '/committees', { is: 'join', whose: 'one', committee: 'tools' }],
    'dues/actions record': ['drawn', undefined, 'one', 2020],
    'dues/actions choose': ['kept', '/dues/member/one/2020', 'one', 2020],
    'dues/actions ask': ['drawn', undefined, 2020],
    'dues/actions takeBack': ['button', '/dues/2020', 2020],
    'friends/actions friend': ['button', '/list/two', { step: 'ask', whose: 'one', other: 'two', from: 'page' }],
    'hours/actions log': ['drawn'],
    'hours/actions logFor': ['drawn', undefined, 'one'],
    'hours/actions change': ['drawn', undefined, 'one'],
    'hours/actions remove': ['button', '/hours/entry/one', 'one', 2020],
    'hours/actions answer': ['kept', '/hours'],
    'hours/actions strike': ['drawn', undefined, 'one'],
    'hours/actions countAgain': ['button', '/hours/entry/one', 'one'],
    'profile/actions keepProfile': ['drawn'],
    'reminders/actions remind': ['kept', '/reminders/dues', 'dues'],
    'reminders/actions away': ['button', '/events/reminders', 'one'],
    'roll/actions answerKind': ['button', '/'],
    'roll/actions addPerson': ['kept', '/roll'],
    'roll/actions addList': ['kept', '/roll'],
    'roll/actions bringFounders': ['button', '/'],
    'roll/actions savePerson': ['kept', '/roll/one', 'one'],
    'roll/actions removePerson': ['button', '/roll/one', 'one'],
    'roll/actions invite': ['kept', '/'],
    'roll/actions invitePerson': ['button', '/roll/one', 'one'],
    'status/actions change': ['drawn', undefined, 'one'],
    'tag/actions sayWhetherMet': ['kept', '/events/reminders'],
    'tag/actions takeBack': ['kept', '/', 'home'],
  }
  /** Of those that are `kept`, the ones that hold only what is picked or pressed, or a length of time that was there to begin with: without JavaScript there is nothing to come back to. A reminder is one until somebody adds a line. */
  const ONLY_PICKED = ['dues/actions choose', 'hours/actions answer', 'reminders/actions remind', 'tag/actions sayWhetherMet', 'tag/actions takeBack']

  type Action = (...all: unknown[]) => Promise<unknown>
  const actions = new Map<string, Action>()
  let wanted: () => Promise<string | undefined>
  beforeAll(async () => {
    for (const name of ['VERCEL', 'VERCEL_ENV', 'FG_TENANT', 'FG_MEMBERS_URL', 'FG_MEMBERS_PROCEDURE_URL']) vi.stubEnv(name, '')
    for (const [name, value] of Object.entries({ FG_MEMBERS_SECRET: 'session-secret', FG_POLICY_BUNDLE: 'none', FG_MEMBERS_ID_URL: 'https://{tenant}/id' })) vi.stubEnv(name, value)
    for (const file of globSync(`**/actions.ts`, { cwd: path.join(ROOT, HERE) })) {
      const all = (await import(path.join(ROOT, HERE, file))) as Record<string, unknown>
      for (const [name, one] of Object.entries(all)) if (typeof one === 'function') actions.set(`${file.replace(/\.ts$/, '')} ${name}`, one as Action)
    }
    const { wantedPage } = await import('@fairgarden/members/lib/session')
    const { siteOf } = await import('@fairgarden/members/lib/site-request')
    wanted = async () => wantedPage(await siteOf(place.tenant))
  }, 60_000)
  beforeEach(() => jar.clear())

  /** Where it leads, or what it answers. */
  const send = async (which: string, typed: Record<string, string>): Promise<unknown> => {
    const [sent, , ...bound] = ACTIONS[which]
    const form = new FormData()
    for (const [name, value] of Object.entries(typed)) form.set(name, value)
    return actions.get(which)!(place, ...bound, ...(sent === 'button' ? [] : [{}]), form).catch((error: Error) => error.message)
  }

  it('is one of these: of a new one, say how it is sent, and where signing in leads after it', () => {
    expect([...actions.keys()].sort()).toEqual(Object.keys(ACTIONS).sort())
  })

  it.each(Object.entries(ACTIONS).map(([which, [sent, page]]) => ({ which, sent, page })))('$which, once a session is over', async ({ which, sent, page }) => {
    const isWritten = sent === 'kept' && !ONLY_PICKED.includes(which)
    const plain = await send(which, {})
    if (sent === 'drawn') {
      expect(plain).toMatchObject({ error: 'signed-out' })
      expect(await wanted()).toBeUndefined()
    } else {
      expect(plain).toBe(`to /?error=${isWritten ? 'signed_out_form' : 'signed_out'}`)
      expect(await wanted()).toBe(page)
    }
    jar.clear()
    if (sent === 'button') return
    // With JavaScript they are still there, and so is what they wrote.
    expect(await send(which, { [STAYS]: '' })).toMatchObject({ error: 'signed-out' })
    expect(await wanted()).toBeUndefined()
  })

  it('leads back to a line that somebody added to a reminder', async () => {
    expect(await send('reminders/actions remind', { line: 'See you on Sunday' })).toBe('to /?error=signed_out_form')
    expect(await wanted()).toBe('/reminders/dues')
  })
})
