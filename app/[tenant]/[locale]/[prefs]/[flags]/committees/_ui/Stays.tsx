'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Section } from '@fairgarden/members/lib/ui/Page'

/**
 * A titled part of a page with buttons that are gone once they are pressed:
 * whoever is at a keyboard goes on from there, and hears how things are now.
 * `state` is what changes as something was done.
 */
export function Stays({ id, title, state, says, children }: { id: string; title: ReactNode; state: string; /** The `id` of what says how things are. */ says?: string; children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null)
  const last = useRef(state)
  useEffect(() => {
    if (last.current === state) return
    last.current = state
    if (!document.activeElement || document.activeElement === document.body) place.current?.querySelector('section')?.focus({ preventScroll: true })
  }, [state])
  return (
    <div ref={place}>
      <Section id={id} title={title} tabIndex={-1} aria-describedby={says}>
        {children}
      </Section>
    </div>
  )
}
