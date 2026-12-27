import { describe, expect, it } from 'vitest'
import { isFound, lookedInFor, skillsFound, wordsIn } from '@fairgarden/members/lib/finding'
import { initialsOf } from '@fairgarden/members/lib/initials'
import { seenName } from '@fairgarden/members/lib/names'
import { ANSWERS, isTooLong, LONGEST, profileIn, skillsIn, tidied, typedIn, typedOf, type Profile } from '@fairgarden/members/lib/profile'

const form = (entries: [string, string][]) => {
  const data = new FormData()
  for (const [name, value] of entries) data.append(name, value)
  return data
}

const nobody: Profile = { bio: null, skills: [], notice: null, ways: [], showsRoles: false, showsSince: false, showsWork: false }

describe('a profile somebody fills in', () => {
  const sent = form([
    ['bio', 'Grows\r\ntomatoes.'],
    ['skills', 'Carpentry, grant  writing,, carpentry، audio/video'],
    ['notice', 'week'],
    ['ways', 'talking'],
    ['ways', 'paper'],
    ['ways', 'pigeon'],
    ['showsSince', 'yes'],
  ])
  const kept: Profile = {
    bio: 'Grows\ntomatoes.',
    skills: ['Carpentry', 'grant writing', 'audio/video'],
    notice: 'week',
    ways: ['paper', 'talking'],
    showsRoles: false,
    showsSince: true,
    showsWork: false,
  }

  const read = (data: FormData) => profileIn({ ...typedOf(nobody, 'en'), ...typedIn(data) })

  it('is kept as they wrote it, tidied', () => {
    expect(read(sent)).toEqual(kept)
  })

  it('takes an answer to nothing at all, which shows nobody', () => {
    expect(read(form([['showsWork', 'yes']]))).toEqual({ ...nobody, showsWork: true })
    expect(read(form([]))).toEqual(nobody)
    expect(read(form([['notice', 'never']]))).toMatchObject({ notice: null })
  })

  it('reads the browser’s own boxes where the form had those, ticked or not', () => {
    const plain = form([['notice', ''], ['notice.plain', ''], ['notice.plain', 'day'], ['ways', 'paper'], ['ways.plain', ''], ['ways.plain', 'phone'], ['showsSince', 'yes'], ['showsSince.plain', '']])
    expect(read(plain)).toMatchObject({ notice: 'day', ways: ['phone'], showsSince: false })
  })

  it('has nothing of an answer that was not in the form, and no NUL', () => {
    for (const answer of ['bio', 'skills', 'notice']) expect(typedIn(form([]))).not.toHaveProperty(answer)
    expect(typedIn(form([['bio', 'a\0b']])).bio).toBe('ab')
  })

  it('is drawn again as it was kept, with the commas of the language it is read in', () => {
    expect(typedOf(kept, 'en')).toMatchObject({ skills: 'Carpentry, grant writing, audio/video', notice: 'week', 'way-paper': 'yes', 'way-phone': '' })
    for (const locale of ['en', 'ar', 'ur', 'zh-Hans', 'zh-Hant']) {
      expect(skillsIn(typedOf(kept, locale).skills)).toEqual(kept.skills)
      for (const answer of ANSWERS) expect(tidied(answer, typedOf(kept, locale)[answer]), answer).toBe(tidied(answer, typedOf(kept, 'en')[answer]))
    }
  })

  it('is too long by what is kept of it, not by what is between', () => {
    expect(isTooLong('bio', `${'a'.repeat(LONGEST.bio)}  `)).toBe(false)
    expect(isTooLong('bio', 'a'.repeat(LONGEST.bio + 1))).toBe(true)
    const sixty = Array.from({ length: 60 }, (_, index) => `skill${index}`)
    for (const between of [',', ', ', ' ,  ']) expect(isTooLong('skills', sixty.join(between))).toBe(false)
    expect(isTooLong('skills', 'a'.repeat(LONGEST.skills + 1))).toBe(true)
  })
})

describe('a name', () => {
  it('loses what shows nothing at either end, and is none where that is all', () => {
    const seen = {
      ' Ana ': 'Ana',
      '\u200BAna\u200B\u2060': 'Ana',
      '\u200B': null,
      '\u3164\u2800': null,
      '\u0301': null,
      '': null,
      // Inside, where some scripts need them; and after a sign that they shape.
      'می\u200Cخواهم': 'می\u200Cخواهم',
      '\u0D28\u0D4D\u200D': '\u0D28\u0D4D\u200D',
      // How an emoji is drawn goes with it.
      '❤\uFE0F': '❤\uFE0F',
      '\u{1F469}\u200D\u{1F33E}': '\u{1F469}\u200D\u{1F33E}',
    }
    for (const [name, kept] of Object.entries(seen)) expect(seenName(name), JSON.stringify(name)).toBe(kept)
    expect(seenName(null)).toBeNull()
  })
})

describe('finding somebody', () => {
  const ana = { name: 'Ana María Núñez', roles: ['Treasurer'], skills: ['Grant writing', 'Carpentry'] }
  const finds = (typed: string, who: typeof ana = ana) => isFound(lookedInFor(who), wordsIn(typed))

  it('goes by their name, what they are and what they can help with, however it is typed', () => {
    for (const typed of ['ana', 'NUNEZ', 'núñez ana', 'treas', 'carp', 'ana grant', ' ']) expect(finds(typed), typed).toBe(true)
    for (const typed of ['bob', 'ana bob', 'secretary']) expect(finds(typed), typed).toBe(false)
    expect(finds('민', { ...ana, name: '김민수' })).toBe(true)
    expect(finds('গুহ', { ...ana, name: 'অমল গুহ' })).toBe(true)
  })

  it('says which skill it was', () => {
    expect(skillsFound(ana, wordsIn('writ'))).toEqual(['Grant writing'])
    expect(skillsFound(ana, wordsIn('ana'))).toEqual([])
    expect(skillsFound(ana, [])).toEqual([])
  })
})

describe('initials', () => {
  it('are one or two letters of a name, as its script has them', () => {
    const named = { 'Ana María Núñez': 'AN', sprout: 'S', 'de Vries': 'DV', '“Ed” Lee': 'EL', 王小明: '王', '김 민수': '김', 'محمد علي': 'م', '': '', '👩‍🌾': '' }
    for (const [name, initials] of Object.entries(named)) expect(initialsOf(name, 'en'), name).toBe(initials)
  })
})
