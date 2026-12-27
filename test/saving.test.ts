import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { admitMember, findMember, updateProfile, type Member } from '@fairgarden/members/lib/members'
import { ANSWERS, typedOf, type Answer, type Profile, type Typed } from '@fairgarden/members/lib/profile'
import { drawnFor, drawnIn, saveProfile, type Drawn } from '@fairgarden/members/lib/saving'
import { useDatabase } from './helpers/database'

const TENANT = 'one.test'

describe('saving a profile', () => {
  useDatabase()

  const nothing: Profile = { bio: null, skills: [], notice: null, ways: [], showsRoles: false, showsSince: false, showsWork: false }
  const ana = async () => (await findMember(TENANT, 'ana'))!

  /** A form as it is on somebody's page: what is typed in it is theirs, and the rest as it was drawn. */
  const open = (member: Member) => ({ whose: member.id, typed: typedOf(member, 'en'), drawn: drawnFor(member) })
  const send = (form: { whose: string; typed: Partial<Typed>; drawn: Drawn }, change: Partial<Typed> = {}, sub = 'ana') =>
    saveProfile(TENANT, sub, { ...form, typed: { ...form.typed, ...change }, locale: 'en' })

  beforeAll(async () => {
    await admitMember(TENANT, { sub: 'ana', email: 'ana@example.com', name: 'Ana', status: 'active' })
    await admitMember(TENANT, { sub: 'bo', email: 'bo@example.com', name: 'Bo', status: 'active' })
  })
  beforeEach(() => updateProfile(TENANT, 'ana', { ...nothing, bio: 'First', skills: ['Carpentry'], ways: ['paper'], showsSince: true }))

  it('keeps what two forms changed, each only that', async () => {
    const [one, two] = [open(await ana()), open(await ana())]
    await send(two, { showsSince: '', bio: 'Second', 'way-phone': 'yes' })
    expect(await send(one, { notice: 'week', 'way-paper': '' })).toMatchObject({
      // For the form that was open longer to say what is so by now.
      now: { typed: { bio: 'Second', 'way-phone': 'yes', showsSince: '' } },
    })
    expect(await ana()).toMatchObject({ notice: 'week', bio: 'Second', ways: ['phone'], showsSince: false, skills: ['Carpentry'] })
  })

  it('goes on so, however often the older one is sent', async () => {
    const [one, two] = [open(await ana()), open(await ana())]
    await send(two, { showsSince: '' })
    const first = await send(one, { notice: 'week' })
    // As a page whose words were not drawn again would send it.
    await send({ ...one, drawn: (first as { drawn: Drawn }).drawn }, { notice: 'day' })
    expect(await ana()).toMatchObject({ notice: 'day', showsSince: false })
  })

  it('keeps neither of two answers over the other, but says which, and the second time keeps theirs', async () => {
    const [one, two] = [open(await ana()), open(await ana())]
    await send(two, { bio: 'Theirs', 'way-phone': 'yes' })
    const refused = (await send(one, { bio: 'Mine', notice: 'week' }))!
    expect(refused).toMatchObject({ refused: 'changed', answers: ['bio'] })
    // How it is by now, for whoever lets go of theirs: all of it that was changed there.
    expect(refused.now?.typed).toEqual({ bio: 'Theirs', 'way-phone': 'yes' })
    // Nothing of it, so that what is said to be unsaved is.
    expect(await ana()).toMatchObject({ bio: 'Theirs', notice: null })
    expect(await send({ ...one, drawn: refused.drawn }, { bio: 'Mine', notice: 'week' })).toHaveProperty('drawn')
    expect(await ana()).toMatchObject({ bio: 'Mine', notice: 'week', ways: ['phone', 'paper'] })
  })

  it('has nothing to say where both were changed to the same', async () => {
    const [one, two] = [open(await ana()), open(await ana())]
    await send(two, { bio: 'Same' })
    expect(await send(one, { bio: ' Same ' })).not.toHaveProperty('refused')
  })

  it('takes nobody’s form for another’s, however often it is sent', async () => {
    const form = open(await ana())
    for (let time = 0; time < 2; time += 1) expect(await send(form, { bio: 'Ana’s', notice: 'day' }, 'bo')).toMatchObject({ refused: 'someone-else' })
    expect(await findMember(TENANT, 'bo')).toMatchObject({ bio: null, notice: null })
    expect(await send(form, {}, 'nobody')).toBeUndefined()
  })

  it('leaves alone what the form did not have, and what was not touched though it would not fit', async () => {
    const long = 'a'.repeat(1200)
    await updateProfile(TENANT, 'ana', { bio: long, showsRoles: true })
    const form = open(await ana())
    // They have no role to show, so were not asked.
    expect(form.drawn.showsRoles).toBeUndefined()
    await send(form, { notice: 'week' })
    await send({ ...form, drawn: { notice: form.drawn.notice } }, { notice: 'day', bio: '', showsSince: '' })
    expect(await ana()).toMatchObject({ bio: long, showsRoles: true, showsSince: true, notice: 'week' })
  })

  it('names each answer there is too much of, and keeps none', async () => {
    const form = open(await ana())
    expect(await send(form, { bio: 'a'.repeat(1001), skills: 'b'.repeat(501), notice: 'week' })).toMatchObject({ refused: 'too-long', answers: ['bio', 'skills'] })
    expect(await ana()).toMatchObject({ bio: 'First', notice: null })
  })

  it('has a digest for each answer, the same whichever language it is drawn in', async () => {
    const member = await ana()
    const drawn = drawnFor(member)
    expect(Object.keys(drawn)).toEqual(ANSWERS.filter((answer: Answer) => answer !== 'showsRoles'))
    for (const locale of ['ar', 'zh-Hans']) expect(await saveProfile(TENANT, 'ana', { whose: member.id, typed: typedOf(member, locale), drawn, locale })).toMatchObject({ drawn, now: { drawn: {} } })
  })

  it('reads nothing into a form that does not say how it was drawn', () => {
    for (const odd of [null, '', '{}', '[]', 'null', '7', '{"bio":7}', '{"other":"x"}']) expect(drawnIn(odd), String(odd)).toBeUndefined()
    expect(drawnIn('{"bio":"x","other":"y"}')).toEqual({ bio: 'x' })
  })
})
