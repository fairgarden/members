import { describe, expect, it } from 'vitest'
import { adding, afterDoing, BLANK, BLANK_TIME, boxOf, dayNamed, DAYS, isSameTyped, mapOf, OTHER, saidIn, slotsIn, stretchesOf, suggestedIn, typedIn, typedOf, without, type Said, type Stretch, type Typed, type TypedTime } from '@fairgarden/members/lib/availability-written'

/** When somebody is free, as they say it: read out of a form, counted by the half hour, and never moved to another time zone. */

const typed = (more: Partial<Typed> = {}): Typed => ({ ...BLANK, ...more })
const time = (days: string[], from: string, to: string): TypedTime => ({ days, from, to })
const wrongIn = (form: Typed) => {
  const read = saidIn(form)
  return 'wrong' in read ? read.wrong : undefined
}
const saidOf = (form: Typed): Said => {
  const read = saidIn(form)
  if ('wrong' in read) throw new Error(JSON.stringify(read.wrong))
  return read.said
}

describe('what somebody says', () => {
  it('is a few words that most people say, picked with one touch each', () => {
    const said = saidOf(typed({ usual: ['weekday-evenings', 'saturday-mornings'] }))
    expect(said).toEqual({ usual: ['weekday-evenings', 'saturday-mornings'], times: [], purposes: ['meetings', 'volunteering'] })
    expect(stretchesOf(said)).toEqual([
      { days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], from: '18:00', to: '21:00' },
      { days: ['saturday'], from: '08:00', to: '12:00' },
    ])
  })

  it('is any times of their own, several on one day', () => {
    const said = saidOf(typed({ times: [time(['thursday', 'tuesday'], '17:30', '19:00'), time(['tuesday'], '9:00', '10:30'), time([], '', '')], purposes: ['meetings'] }))
    expect(said).toEqual({ usual: [], times: [{ days: ['tuesday', 'thursday'], from: '17:30', to: '19:00' }, { days: ['tuesday'], from: '09:00', to: '10:30' }], purposes: ['meetings'] })
  })

  it('has another time to fill in, or one less, where a button asks for that, and is saved by any other', () => {
    const [first, second] = [time(['monday'], '08:00', '09:00'), time(['friday'], '10:00', '')]
    expect(afterDoing(typed({ times: [first] }), adding(''))).toEqual({ typed: typed({ times: [first, BLANK_TIME] }), opensAt: 'from-1' })
    // The one that is there to begin with is one of them, though nothing is in it.
    expect(afterDoing(typed(), adding(''))?.typed.times).toEqual([BLANK_TIME, BLANK_TIME])
    expect(afterDoing(typed({ times: Array.from({ length: 14 }, () => first) }), adding(''))?.typed.times).toHaveLength(14)
    expect(afterDoing(typed({ times: [first, second] }), without('', 0))).toEqual({ typed: typed({ times: [second] }), opensAt: 'from-0' })
    for (const other of [null, '', without('', 2), without(OTHER, 0), 'save']) expect(afterDoing(typed({ times: [first, second] }), other)).toBeUndefined()
  })

  it('goes until midnight, and no further', () => {
    expect(saidOf(typed({ times: [time(['friday'], '22:00', '00:00')] })).times).toEqual([{ days: ['friday'], from: '22:00', to: '24:00' }])
    expect(wrongIn(typed({ times: [time(['friday'], '22:00', '01:00')] }))).toEqual({ [boxOf('', 'to', 0)]: 'before' })
  })

  it.each<[string, Typed, Record<string, string>]>([
    ['no time at all', typed(), { usual: 'missing' }],
    ['nothing it is for', typed({ usual: ['weekday-evenings'], purposes: [] }), { purposes: 'missing' }],
    ['a time on no day', typed({ times: [time([], '18:00', '19:00')] }), { 'days-0': 'missing' }],
    ['a day and no time', typed({ times: [time(['monday'], '', '')] }), { 'from-0': 'missing', 'to-0': 'missing' }],
    ['a quarter past', typed({ times: [time(['monday'], '18:15', '19:00')] }), { 'from-0': 'half-hour' }],
    ['no time that there is', typed({ times: [time(['monday'], 'six', '25:00')] }), { 'from-0': 'unread', 'to-0': 'unread' }],
    ['the end before the start', typed({ times: [time(['monday'], '18:00', '18:00')] }), { 'to-0': 'before' }],
    ['a day there is not', typed({ times: [time(['someday'], '18:00', '19:00')] }), { 'days-0': 'missing' }],
    ['words that nobody was asked', typed({ usual: ['weekday-nights'] }), { usual: 'missing' }],
  ])('is not taken with %s', (_, form, wrong) => {
    expect(wrongIn(form)).toEqual(wrong)
  })

  it('comes out of the form it went into as it was', () => {
    const said = saidOf(typed({ usual: ['sunday-afternoons'], times: [time(['monday', 'friday'], '20:00', '00:00')], purposes: ['volunteering'] }))
    expect(saidOf(typedOf(said))).toEqual(said)
    expect(isSameTyped(typedOf(said), { ...typedOf(said), times: [...typedOf(said).times, time([], '', '')] })).toBe(true)
    expect(isSameTyped(typedOf(said), typed())).toBe(false)
  })

  it('is another set of times for volunteering, for whoever has other ones', () => {
    const [evening, morning] = [time(['tuesday'], '18:00', '20:00'), time(['saturday'], '09:00', '11:00')]
    const [first, volunteering] = [{ times: [evening] }, { usual: ['sunday-mornings'], times: [morning] }]
    const said = saidOf(typed({ ...first, isOther: true, volunteering }))
    expect(said).toEqual({ usual: [], times: [{ days: ['tuesday'], from: '18:00', to: '20:00' }], purposes: ['meetings', 'volunteering'], volunteering: { usual: ['sunday-mornings'], times: [{ days: ['saturday'], from: '09:00', to: '11:00' }] } })
    expect(typedOf(said)).toEqual(typed({ ...first, isOther: true, volunteering }))
    // Not ticked any more, it is let go.
    expect(saidOf(typed({ ...first, volunteering }))).not.toHaveProperty('volunteering')
    // The same hours said another way are the same times.
    const evenings = typed({ usual: ['saturday-evenings'], isOther: true, volunteering: { usual: [], times: [time(['saturday'], '18:00', '19:00'), time(['saturday'], '19:00', '21:00')] } })
    expect(saidOf(evenings)).not.toHaveProperty('volunteering')
  })

  it('has to have a time in each set that somebody can be asked by, with what is wrong said of each', () => {
    const none = { usual: [], times: [BLANK_TIME] }
    const [evening, wrong] = [{ usual: ['saturday-evenings'], times: [] }, { usual: [], times: [time([], '18:10', '18:00')] }]
    expect(wrongIn(typed({ ...none, isOther: true, volunteering: none }))).toEqual({ usual: 'missing', 'volunteer-usual': 'missing' })
    expect(wrongIn(typed({ ...evening, isOther: true, volunteering: none }))).toEqual({ 'volunteer-usual': 'missing' })
    expect(wrongIn(typed({ ...evening, isOther: true, volunteering: wrong }))).toEqual({ 'volunteer-days-0': 'missing', 'volunteer-from-0': 'half-hour' })
    expect(wrongIn(typed({ ...none, isOther: true, volunteering: evening }))).toEqual({ usual: 'missing' })
    expect(saidOf(typed({ ...none, purposes: ['volunteering'], isOther: true, volunteering: evening }))).toEqual({ usual: [], times: [], purposes: ['volunteering'], volunteering: { usual: ['saturday-evenings'], times: [] } })
  })

  it('asks for the other times on the next page where they were not on this one, filled in with those there are', () => {
    const first = { usual: ['weekday-evenings'], times: [time(['monday'], '08:00', '09:00')] }
    expect(afterDoing(typed({ ...first, isOther: true }), null)).toEqual({ typed: typed({ ...first, isOther: true, volunteering: first }) })
    expect(afterDoing(typed({ ...first, isOther: true, volunteering: first }), null)).toBeUndefined()
    expect(afterDoing(typed({ ...first, isOther: true, volunteering: first }), adding(OTHER))).toEqual({ typed: typed({ ...first, isOther: true, volunteering: { ...first, times: [...first.times, BLANK_TIME] } }), opensAt: 'volunteer-from-1' })
    expect(afterDoing(typed({ ...first, isOther: true, volunteering: first }), without(OTHER, 0))).toEqual({ typed: typed({ ...first, isOther: true, volunteering: { ...first, times: [] } }), opensAt: 'volunteer-from-0' })
  })

  it('is read from the design system’s boxes, and from the browser’s own', () => {
    const scripted = new FormData()
    for (const [name, value] of [['usual', 'weekday-evenings'], ['usual', 'sunday-mornings'], ['days-0', 'monday'], ['from-0', '10:00'], ['to-0', '11:00'], ['purposes', 'meetings']]) scripted.append(name, value)
    const plain = new FormData()
    for (const [name, value] of [['usual.plain', ''], ['usual.plain', 'weekday-evenings'], ['usual.plain', 'sunday-mornings'], ['days-0.plain', ''], ['days-0.plain', 'monday'], ['from-0', '10:00'], ['to-0', '11:00'], ['purposes.plain', ''], ['purposes.plain', 'meetings'], ['purposes', 'volunteering']]) plain.append(name, value)
    expect(typedIn(scripted)).toEqual({ usual: ['weekday-evenings', 'sunday-mornings'], times: [time(['monday'], '10:00', '11:00')], purposes: ['meetings'], isOther: false })
    expect(typedIn(plain)).toEqual(typedIn(scripted))
    for (const form of [scripted, plain]) for (const [name, value] of [['other-times', 'yes'], ['volunteer-usual', 'sunday-evenings'], ['volunteer-from-0', ''], ['volunteer-to-0', '']]) form.append(name, value)
    expect(typedIn(scripted)).toMatchObject({ usual: ['weekday-evenings', 'sunday-mornings'], isOther: true, volunteering: { usual: ['sunday-evenings'], times: [BLANK_TIME] } })
  })
})

describe('the days', () => {
  it('have their names in every language, and Haitian Creole its own', () => {
    expect(DAYS.map((day) => dayNamed('en', day))).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    expect(dayNamed('es', 'saturday')).toBe('sábado')
    expect(dayNamed('ht', 'sunday')).toBe('dimanch')
  })
})

describe('the map of a week', () => {
  const evening = (day: Stretch['days'][number], from = '18:00', to = '21:00'): Stretch => ({ days: [day], from, to })
  const people = [[evening('tuesday')], [evening('tuesday', '18:30', '20:00')], [evening('tuesday', '19:00', '19:30'), evening('tuesday', '19:30', '21:00')], []]

  it('counts who is free for all of something, two times that touch being one', () => {
    const slots = slotsIn(mapOf(people), { minutes: 60, from: '17:30', to: '21:00' }).filter(({ day }) => day === 'tuesday')
    expect(slots.map(({ starts, free }) => [starts, free])).toEqual([
      ['17:30', 0],
      ['18:00', 1],
      ['18:30', 2],
      ['19:00', 3],
      ['19:30', 2],
      ['20:00', 2],
    ])
  })

  it('has every start of every day, so that nothing has to be guessed', () => {
    expect(slotsIn(mapOf([]), { minutes: 60, from: '08:00', to: '22:00' })).toHaveLength(7 * 27)
    expect(slotsIn(mapOf([]), { minutes: 480, from: '20:00', to: '22:00' })).toEqual([])
    // Up to midnight, and by the half hour it ends in.
    expect(slotsIn(mapOf([[evening('friday', '22:00', '24:00')]]), { minutes: 45, from: '22:00', to: '24:00' }).filter(({ free }) => free > 0)).toEqual([
      { day: 'friday', starts: '22:00', free: 1 },
      { day: 'friday', starts: '22:30', free: 1 },
      { day: 'friday', starts: '23:00', free: 1 },
    ])
  })

  it('suggests where the most are free, apart from each other', () => {
    const slots = slotsIn(mapOf(people), { minutes: 60, from: '08:00', to: '22:00' })
    // The others that day start within two hours of it.
    expect(suggestedIn(slots, 60)).toEqual([{ day: 'tuesday', starts: '19:00', ends: '20:00', free: 3 }])
  })

  it('goes for the evening of a weekday where several are as good, on another day each', () => {
    const all = [DAYS.map((day) => evening(day, '08:00', '21:00'))]
    const slots = slotsIn(mapOf([...all, ...all, ...all]), { minutes: 90, from: '08:00', to: '22:00' })
    expect(suggestedIn(slots, 90)).toEqual([
      { day: 'monday', starts: '18:00', ends: '19:30', free: 3 },
      { day: 'tuesday', starts: '18:00', ends: '19:30', free: 3 },
      { day: 'wednesday', starts: '18:00', ends: '19:30', free: 3 },
    ])
  })

  it('suggests a second time on one day two hours on, and never one that nobody can come to', () => {
    const slots = slotsIn(mapOf([[evening('saturday', '09:00', '13:00')]]), { minutes: 60, from: '08:00', to: '22:00' })
    expect(suggestedIn(slots, 60).map(({ starts }) => starts)).toEqual(['09:00', '11:00'])
    expect(suggestedIn(slotsIn(mapOf([]), { minutes: 60, from: '08:00', to: '22:00' }), 60)).toEqual([])
  })
})
