import { lengthIn, together, type Minutes } from '@fairgarden/members/lib/hours-written'
import type { HoursColumn } from '@fairgarden/members/lib/ui/HoursTotals'

/** A column of the table over somebody's hours. */
export const columnOf = (locale: string, title: HoursColumn['title'], minutes: Minutes): HoursColumn => {
  const said = (length: number) => lengthIn(locale, length, 'narrow')
  return { title, open: said(minutes.open), work: said(minutes.work), all: said(together(minutes)) }
}
