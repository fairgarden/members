import { describe, expect, it } from 'vitest'
import { dayIn, emailIn, peopleIn, rolesIn } from '@fairgarden/members/lib/member-list'

/** Reading a list of members as people have one. */

const day = (iso: string) => new Date(`${iso}T12:00:00Z`)

describe('a list of members', () => {
  it('is read with a person on each line, whatever is between what is said of them', () => {
    const ana = { name: 'Ana Ruiz', email: 'ana@example.org', roles: ['President'], since: day('2019-04-12') }
    for (const line of [
      'Ana Ruiz, ana@example.org, President, 2019-04-12',
      'Ana Ruiz\tANA@example.org\tPresident\t4/12/2019',
      'Ana, Ruiz, ana@example.org, President, 4/12/2019',
      'Ana Ruiz; ana@example.org; President; 2019-04-12',
      '"Ana Ruiz", "ana@example.org", "President", "2019-04-12"',
      '- Ana Ruiz <ana@example.org>, 2019-04-12, President',
      '3. Ana Ruiz (ana@example.org), President, 2019-04-12',
    ]) expect(peopleIn(line), line).toEqual([ana])
  })

  it('takes each column for what the first line says it is', () => {
    const list = ['Joined\tFirst name\tLast name\tPhone\tE-mail address\tTitle', '4/12/2019\tAna\tRuiz\t555 0100\tana@example.org\tPresident, Gardener', '\tBen\tCole\t\t\t'].join('\r\n')
    expect(peopleIn(list)).toEqual([
      { name: 'Ana Ruiz', email: 'ana@example.org', roles: ['President', 'Gardener'], since: day('2019-04-12') },
      { name: 'Ben Cole', email: null, roles: [], since: null },
    ])
    expect(peopleIn('Name,Email\n"Cole, Ben",ben@example.org\n"Ana ""Annie"" Ruiz",""')).toEqual([
      { name: 'Cole, Ben', email: 'ben@example.org', roles: [], since: null },
      { name: 'Ana "Annie" Ruiz', email: null, roles: [], since: null },
    ])
  })

  it('has people with no address, and addresses with no name', () => {
    expect(peopleIn('Dora Lin, Treasurer, Secretary\n\n  \nana@example.org\n, ,\n"Never closed, x')).toEqual([
      { name: 'Dora Lin', email: null, roles: ['Treasurer', 'Secretary'], since: null },
      { name: 'ana@example.org', email: 'ana@example.org', roles: [], since: null },
      { name: expect.stringContaining('Never closed'), email: null, roles: expect.any(Array), since: null },
    ])
    expect(peopleIn('')).toEqual([])
    expect(peopleIn(' \n')).toEqual([])
  })

  it('knows a day, a role and an address when it sees one', () => {
    expect([dayIn('2/30/2020'), dayIn('2999-01-01'), dayIn('yesterday'), dayIn('')]).toEqual([null, null, null, null])
    expect(dayIn('25/12/2020')).toEqual(day('2020-12-25'))
    expect(rolesIn(' President, president , Head of Compost;President ')).toEqual(['President', 'president', 'Head of Compost'])
    expect([emailIn(' Ana@Example.org '), emailIn('ana'), emailIn('ana@example')]).toEqual(['ana@example.org', null, null])
  })
})
