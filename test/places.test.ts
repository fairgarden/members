import { describe, expect, it } from 'vitest'
import { listedFor } from '@fairgarden/members/lib/ui/places'

const OWN = ['/', '/status', '/profile', '/tag', '/hours', '/dues', '/policy', '/list', '/friends', '/committees']
const DUTIES = ['/applicants', '/hours/everyone', '/dues/everyone', '/advisors', '/application-form']

describe('which of the sidebar’s pages a page is at', () => {
  it.each([
    ['/', '/'],
    ['/events', '/'],
    ['/events/activity/2026-12-01', '/'],
    ['/referrals', '/'],
    ['/hours', '/hours'],
    ['/hours/2025', '/hours'],
    ['/hours/with/7f3a', '/hours'],
    ['/hours/entry/7f3a', '/hours'],
    ['/dues/2025', '/dues'],
    ['/list/7f3a', '/list'],
    ['/sam-rivera', '/list'],
    ['/status', '/status'],
    ['/status/member/7f3a', '/list'],
    ['/committees/tools/leave', '/committees'],
    ['/roll', '/list'],
    ['/roll/7f3a', '/list'],
  ])('is the same for everybody: %s at %s', (page, at) => {
    expect(listedFor(page, OWN)).toBe(at)
    expect(listedFor(page, [...OWN, ...DUTIES])).toBe(at)
  })

  it.each([
    ['/hours/everyone', '/hours/everyone'],
    ['/hours/everyone/2025', '/hours/everyone'],
    ['/hours/member/7f3a/2025', '/hours/everyone'],
    ['/reminders/hours', '/hours/everyone'],
    ['/dues/everyone/2025', '/dues/everyone'],
    ['/dues/member/7f3a', '/dues/everyone'],
    ['/dues/totals', '/dues/everyone'],
    ['/dues/totals/2025', '/dues/everyone'],
    ['/reminders/dues', '/dues/everyone'],
    ['/applicants/7f3a', '/applicants'],
  ])('is among the duties of whoever has them: %s at %s', (page, at) => {
    expect(listedFor(page, [...OWN, ...DUTIES])).toBe(at)
    // Asked for by somebody who has none, on the way to being sent elsewhere: never one that is not there.
    expect(OWN).toContain(listedFor(page, OWN))
  })

  it('is a member’s own profile where they do not see the list', () => {
    const without = OWN.filter((href) => href !== '/list')
    expect(listedFor('/list/7f3a', without)).toBe('/profile')
    expect(listedFor('/sam-rivera', without)).toBe('/')
  })
})
