'use client'

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { IndexRow, IndexRowMeta, IndexRows, IndexRowsList, IndexRowTitle, IndexRowTitleLink } from '@fairgarden/design/content/index-rows'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Input } from '@fairgarden/design/forms/input'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isFound, lookedInFor, skillsFound, wordsIn } from '@fairgarden/members/lib/finding'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { Link, useLocale } from '@fairgarden/members/lib/link'
import type { Listed, Listing } from '@fairgarden/members/lib/listing'
import { StatusBadge } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { Portrait } from '@fairgarden/members/lib/ui/Portrait'
import { pageOf } from '@fairgarden/members/lib/username'
import styles from './member-list.module.css'

/** Over the list: who is in it, and what of them; and that whoever may let people in sees more than the others do. */
export const ListNote = ({ confirms }: { confirms: boolean }) => (
  <Note>
    <Locale.ListNote />{' '}
    {confirms ? (
      <>
        <Locale.ListNoteConfirmer />{' '}
      </>
    ) : null}
    <TextLink render={<Link href="/profile" />}>
      <Locale.YourProfile />
    </TextLink>
  </Note>
)

/** Somebody in the list, whose page is not asked for ahead of time: there can be a thousand. The name they go by, and what else whoever is looking may see. What they can help with is there where it was looked for. */
function Row({ person, words }: { person: Listed; words: readonly string[] }) {
  const locale = useLocale()
  const { id, username, name, roles, joinedAt, status, isYou } = person
  // In the organization's words, and in theirs.
  const said = [...roles, ...skillsFound(person, words)]
  const isMore = said.length > 0 || joinedAt !== null
  return (
    <IndexRow thumb={<Portrait name={name} />}>
      <IndexRowTitle render={<p />} className={isMore ? styles.name : `${styles.name} ${styles.alone}`}>
        <IndexRowTitleLink render={<Link href={pageOf({ id, username })} prefetch={false} />}>{name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}</IndexRowTitleLink>
        {isYou ? (
          <span className={`${type.typeCaption} ${styles.you}`}>
            <Locale.You />
          </span>
        ) : null}
        {/* Nearly everybody's is active: not said. */}
        {status === null || status === 'active' ? null : <StatusBadge status={status} gender="other" />}
      </IndexRowTitle>
      {isMore ? (
        <IndexRowMeta>
          {said.length > 0 ? <bdi>{new Intl.ListFormat(locale, { type: 'unit' }).format(said)}</bdi> : null}
          {said.length > 0 && joinedAt ? ' · ' : null}
          {joinedAt ? <Locale.Since day={dayIn(locale, joinedAt)} /> : null}
        </IndexRowMeta>
      ) : null}
    </IndexRow>
  )
}

const Rows = ({ people, words, id }: { people: readonly Listed[]; words: readonly string[]; id: string }) => (
  <IndexRows kind="related" render={<div />} className={styles.rows}>
    <IndexRowsList id={id}>
      {people.map((person) => (
        <Row key={person.id} person={person} words={words} />
      ))}
    </IndexRowsList>
  </IndexRows>
)

/** Rows of a list that is on its way, each as tall as one with only a name, as most are. */
const WAITING = ['18ch', '24ch', '14ch', '20ch', '16ch', '22ch']

const WaitingRows = () => (
  <IndexRows kind="related" render={<div />} className={styles.rows}>
    <IndexRowsList>
      {WAITING.map((width) => (
        <IndexRow
          key={width}
          thumb={
            <Skeleton shape="round">
              <Portrait name={null} />
            </Skeleton>
          }
        >
          <IndexRowTitle render={<p />} className={`${styles.name} ${styles.alone}`}>
            <Skeleton width={width} />
          </IndexRowTitle>
        </IndexRow>
      ))}
    </IndexRowsList>
  </IndexRows>
)

/**
 * The members, and a box over them that narrows the list as somebody types.
 * All of them are in what the server sent, so without JavaScript the list is
 * whole, and the box is not shown. What is typed is kept nowhere: not in the
 * address either. It finds nobody by what whoever is looking does not see: none
 * of that is here.
 */
export function MemberList(
  props:
    | (Listing & {
        /** Whether this is only some of them: the box looks no further. */
        isPart: boolean
        waiting?: false
      })
    | {
        /** The list before it is known who is in it. */
        waiting: true
      }
) {
  const [typed, setTyped] = useState('')
  const box = useRef<HTMLInputElement>(null)
  // Typed before the page's JavaScript was there to follow it.
  useEffect(() => {
    if (box.current?.value) setTyped(box.current.value)
  }, [])
  const { people, onHold } = props.waiting ? NOBODY : props
  const lookedIn = useMemo(() => new Map([...people, ...onHold].map((person) => [person.id, lookedInFor(person)])), [people, onHold])
  // A long list keeps up with whoever types: the letters first, then the names.
  const words = wordsIn(useDeferredValue(typed))
  const found = (listed: readonly Listed[]) => (words.length === 0 ? listed : listed.filter(({ id }) => isFound(lookedIn.get(id) ?? '', words)))
  const [shown, held] = [found(people), found(onHold)]
  const isNobody = words.length > 0 && shown.length + held.length === 0

  const clear = () => {
    setTyped('')
    box.current?.focus()
  }

  const input = <Input ref={box} type="search" autoComplete="off" spellCheck={false} value={typed} onValueChange={(value) => setTyped(String(value))} />
  return (
    <div className={styles.list}>
      <div role="search" className={styles.find}>
        <Field>
          <FieldLabel>
            <Locale.Find />
          </FieldLabel>
          {props.waiting ? <Skeleton>{input}</Skeleton> : input}
          <FieldDescription>
            <Locale.FindNote />
            {!props.waiting && props.isPart ? (
              <>
                {' '}
                <Locale.FindOnePage />
              </>
            ) : null}
          </FieldDescription>
        </Field>
      </div>
      <p role={props.waiting ? undefined : 'status'} className={`${type.typeCaption} ${styles.count}`}>
        {props.waiting ? <Skeleton width="10ch" /> : words.length > 0 ? <Locale.PeopleFound found={shown.length + held.length} /> : <Locale.MembersListed all={props.all} />}
      </p>
      {props.waiting ? <WaitingRows /> : null}
      {shown.length > 0 ? <Rows people={shown} words={words} id="members" /> : null}
      {isNobody ? (
        <Stack row>
          <Button onClick={clear}>
            <Locale.ClearFind />
          </Button>
        </Stack>
      ) : null}
      {held.length > 0 ? (
        <Section title={<Locale.OnHold />}>
          <Note>
            <Locale.OnHoldNote />
          </Note>
          <Rows people={held} words={words} id="on-hold" />
        </Section>
      ) : null}
    </div>
  )
}

const NOBODY = { people: [], onHold: [] }
