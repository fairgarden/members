'use client'

import type { ReactNode } from 'react'
import { Table, TableBody, TableCell, TableFoot, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/data/table'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { HoursKind } from '@fairgarden/members/lib/hours-written'
import styles from './hours-totals.module.css'

/** One column of figures: each length in the page's language already, so that the browser says the same. */
export interface HoursColumn extends Record<HoursKind | 'all', ReactNode> {
  title: ReactNode
}

/** How long somebody volunteered, by kind of work: this month and this year, or an earlier year. */
export function HoursTotals({ columns }: { columns: readonly HoursColumn[] }) {
  const rows: { of: HoursKind | 'all'; name: ReactNode }[] = [
    { of: 'open', name: <Locale.KeepingOpen /> },
    { of: 'work', name: <Locale.OtherWork /> },
  ]
  const cells = (of: HoursKind | 'all') =>
    columns.map((column, index) => (
      <TableCell key={index} numeric>
        {column[of]}
      </TableCell>
    ))
  return (
    <Table strategy="fit" density="compact">
      <TableHead>
        <TableRow>
          <TableHeaderCell className={styles.heading}>
            <Locale.KindOfWork />
          </TableHeaderCell>
          {columns.map(({ title }, index) => (
            <TableHeaderCell key={index} className={styles.figures}>
              {title}
            </TableHeaderCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map(({ of, name }) => (
          <TableRow key={of}>
            <TableHeaderCell scope="row">{name}</TableHeaderCell>
            {cells(of)}
          </TableRow>
        ))}
      </TableBody>
      <TableFoot>
        <TableRow>
          <TableHeaderCell scope="row">
            <Locale.HoursTogether />
          </TableHeaderCell>
          {cells('all')}
        </TableRow>
      </TableFoot>
    </Table>
  )
}

/** The same before it is known how long: each figure covered. */
export const HoursTotalsWaiting = () => {
  const covered = { open: <Skeleton width="4ch" />, work: <Skeleton width="4ch" />, all: <Skeleton width="4ch" /> }
  return (
    <HoursTotals
      columns={[
        { title: <Locale.ThisMonth />, ...covered },
        { title: <Locale.ThisYear />, ...covered },
      ]}
    />
  )
}
