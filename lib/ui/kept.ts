'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { draftOf, keepDraft } from './drafts'

/**
 * What is typed and picked in a form's boxes, kept for as long as the page is
 * there: a link and Back finds it again. `drawn` is what the form has to begin
 * with, by the boxes: as long as it says that, there is nothing to keep, nor
 * once an answer says that it was taken. Without a `name` nobody is signed in,
 * and nothing is kept.
 */
export function useKept<Boxes extends Record<string, string[]>>(name: string | null, drawn: Boxes, answer: { saved?: true }) {
  const form = useRef<HTMLFormElement>(null)
  const [first] = useState<Boxes>(() => (name === null ? undefined : draftOf<Boxes>(name)) ?? drawn)
  const base = useRef(JSON.stringify(drawn))
  const [boxes] = useState(() => Object.keys(drawn))
  const typed = useCallback(() => {
    const now = new FormData(form.current!)
    return Object.fromEntries(boxes.map((box) => [box, chosenIn(now, box)]))
  }, [boxes])
  const remember = useCallback(() => {
    if (form.current === null || name === null) return
    const now = typed()
    keepDraft(name, JSON.stringify(now) === base.current ? undefined : now)
  }, [name, typed])
  // As the page's JavaScript arrives, and with every answer.
  useEffect(() => {
    if (answer.saved && form.current !== null) base.current = JSON.stringify(typed())
    remember()
  }, [remember, typed, answer])
  return { form, first, remember: () => setTimeout(remember), forget: () => (name === null ? undefined : keepDraft(name, undefined)) }
}
