import { describe, expect, it } from 'vitest'
import { committeeNamed, isBody, isOffice, isSameCommittee, seatAmong, seatsByName } from '@fairgarden/members/lib/seats'

/** Who sits on what by what their roles are called, where no document says. */

const COMMITTEES = [
  { id: 'tools', name: 'Tool Committee' },
  { id: 'membership', name: 'Membership' },
  { id: 'huerta', name: 'Comité de la Huerta' },
]

const seats = (...roles: string[]) => {
  const { bodies, chairs, keepsMinutes } = seatsByName(roles, COMMITTEES)
  return { bodies: bodies.sort(), chairs: chairs.sort(), keepsMinutes: keepsMinutes.sort() }
}

describe('a role by its name', () => {
  it.each(['Tool Committee', 'the tool committee', 'Tools', 'tools', 'Tools Committee', 'Tool Committee Member', 'Member of the Tool Committee'])('puts somebody on a committee: %s', (role) => {
    expect(seats(role)).toEqual({ bodies: ['committee:tools'], chairs: [], keepsMinutes: [] })
  })

  it.each(['Tool Committee Head', 'Tool Committee Chair', 'Head of the Tool Committee', 'Chairperson of Tools', 'Tools Lead', 'Co-Chair of the Tool Committee'])('has them run it: %s', (role) => {
    expect(seats(role)).toEqual({ bodies: ['committee:tools'], chairs: ['committee:tools'], keepsMinutes: [] })
  })

  it('has them keep its minutes', () => {
    expect(seats('Tool Committee Secretary')).toEqual({ bodies: ['committee:tools'], chairs: [], keepsMinutes: ['committee:tools'] })
    // Who looks after the list of members keeps nobody's minutes, and is on nothing by that alone.
    expect(seats('Membership Secretary')).toEqual({ bodies: [], chairs: [], keepsMinutes: [] })
  })

  it('is read as the documents have it, in any language', () => {
    expect(seats('Comité de la Huerta')).toEqual({ bodies: ['committee:huerta'], chairs: [], keepsMinutes: [] })
  })

  it('makes an officer, who runs what the members and the officers do', () => {
    expect(seats('President')).toEqual({ bodies: ['executive', 'officers'], chairs: ['executive', 'membership', 'officers'], keepsMinutes: [] })
    expect(seats('The Secretary')).toEqual({ bodies: ['executive', 'officers'], chairs: [], keepsMinutes: ['executive', 'membership', 'officers'] })
    expect(seats('treasurer')).toEqual({ bodies: ['executive', 'officers'], chairs: [], keepsMinutes: [] })
    expect(seats('officers')).toEqual({ bodies: ['executive', 'officers'], chairs: [], keepsMinutes: [] })
  })

  it('puts them on the board, which the president runs where they are on it', () => {
    expect(seats('Board Member')).toEqual({ bodies: ['board'], chairs: [], keepsMinutes: [] })
    expect(seats('Chair of the Board')).toEqual({ bodies: ['board'], chairs: ['board'], keepsMinutes: [] })
    expect(seats('Board Secretary')).toEqual({ bodies: ['board'], chairs: [], keepsMinutes: ['board'] })
    expect(seats('Director', 'President').chairs).toEqual(['board', 'executive', 'membership', 'officers'])
    expect(seats('President').bodies).not.toContain('board')
  })

  it('is nothing in particular, for most of them', () => {
    expect(seats('Compost Turner', 'Head Gardener', '', '花')).toEqual({ bodies: [], chairs: [], keepsMinutes: [] })
  })
})

describe('a committee that no document has', () => {
  it('is told from other roles by its name', () => {
    expect(['Tool Committee', 'The Tool Committee', 'Tool Committee Member', 'Member of the Tool Committee', 'tool committee'].map((role) => committeeNamed(role)?.id)).toEqual(['tool', 'tool', 'tool', 'tool', 'tool'])
    expect(committeeNamed('Member of the Tool Committee')).toEqual({ id: 'tool', name: 'Tool Committee' })
    expect(['Roof Task Force', 'Comité de Compost', 'Kompostausschuss', 'Комитет по компосту', '堆肥委員會', '퇴비 위원회', 'لجنة السماد'].filter((role) => !committeeNamed(role))).toEqual([])
    for (const position of ['Tool Committee Head', 'Chair of the Tool Committee', 'Secretary of the Tool Committee', 'Executive Committee', 'Executive Committee Member', 'Committee', 'Treasurer', 'Head Gardener', 'Board Member', '']) expect(committeeNamed(position), position).toBeUndefined()
  })

  it('goes by the same each time where its name has no letters for an address', () => {
    expect(committeeNamed('堆肥委員會')?.id).toMatch(/^c-[\da-f]{8}$/)
    expect(committeeNamed('堆肥委員會')?.id).toBe(committeeNamed(' 堆肥委員會 ')?.id)
    expect(committeeNamed('種子委員會')?.id).not.toBe(committeeNamed('堆肥委員會')?.id)
  })

  it('is no other one, though neither has a name', () => {
    expect(isSameCommittee({ id: 'tools', name: '' }, { id: 'compost', name: '' })).toBe(false)
    expect(isSameCommittee({ id: 'tools', name: '' }, { id: 'tool', name: 'Shed Committee' })).toBe(true)
  })
})

describe('a name for a committee', () => {
  it.each(['President', 'the  PRESIDENT', 'Presidents', 'Treasurer', 'Officers', 'officer', 'Executive Committee', 'Member of the Executive Committee', 'Executive Committee Members', 'Board', 'Board of Directors', 'Members of the Board', 'Directors', 'Chair of the Board', 'Board Secretary', 'Tool Committee Head', 'Chair of the Tool Committee', 'Secretary of the Tool Committee', 'Compost Lead'])('is that of an office: %s', (name) => {
    expect(isOffice(name, [{ id: 'compost', name: 'Compost Committee' }])).toBe(true)
  })
  it.each(['Tool Committee', 'Membership Committee', 'Membership', 'Officer Training Committee', 'Board Game Committee', 'Youth Lead', 'Comité de Compost', '堆肥委員會', '!!!'])('is not: %s', (name) => {
    expect(isOffice(name, [{ id: 'compost', name: 'Compost Committee' }])).toBe(false)
  })
})

describe('one of several committees that are called much the same', () => {
  it('is the one that a role names', () => {
    const [shed, repair] = [{ id: 'tools', name: 'Shed Committee' }, { id: 'shed', name: 'Repair Committee' }]
    expect(seatAmong('Shed Committee', [repair, shed])).toBe(shed)
    expect(seatAmong('Member of the Shed Committee', [repair, shed])).toBe(shed)
    expect(seatAmong('Repair Committee', [shed, repair])).toBe(repair)
    expect(seatAmong('Tools', [repair, shed])).toBe(shed)
    expect(seatAmong('Compost Committee', [repair, shed])).toBeUndefined()
  })
})

describe('what people sit on', () => {
  it('is one of a few, or a committee by what it goes by', () => {
    expect(['membership', 'officers', 'board', 'executive', 'committee:tools', 'committee:seed-swap'].every(isBody)).toBe(true)
    expect(['', 'members', 'committee:', 'committee:Tools', 'committee:a/b', 'group:tools', 7, null].some(isBody)).toBe(false)
  })
})
