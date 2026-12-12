'use client'

import { useState, type ReactNode } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import type { Place } from '@fairgarden/members/lib/href'
import { Locale } from './_locales'
import { saveProfile } from './actions'

/** The part of a member's profile they fill in themselves. */
export function ProfileForm(
  props:
    | {
        /** Where the page is: whose member this is. */
        place: Place
        nickname: string | null
        bio: string | null
        waiting?: false
      }
    | {
        /** The form before what is in it is known: its answers covered, at their own size. */
        waiting: true
      }
) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ error?: 'session-ended'; saved?: boolean }>({})

  const answer = (control: ReactNode, shape?: 'round') =>
    props.waiting ? <Skeleton shape={shape}>{control}</Skeleton> : control

  const submit = async (values: Record<string, unknown>) => {
    if (props.waiting) return
    setBusy(true)
    const { error } = await saveProfile(props.place, values)
    setResult(error ? { error } : { saved: true })
    setBusy(false)
  }

  return (
    <Form onFormSubmit={submit} busy={busy}>
      {result.error ? (
        <Alert status="danger" statusLabel={<Locale.StatusError />} title={<Locale.SaveFailed />}>
          <Locale.SessionEnded />
        </Alert>
      ) : null}
      {result.saved ? (
        // The word beside the glyph says it.
        <Alert status="success" statusLabel={null}>
          <Locale.Saved />
        </Alert>
      ) : null}
      <Field name="nickname">
        <FieldLabel marker={<Locale.Optional />}>
          <Locale.Nickname />
        </FieldLabel>
        {answer(<Input defaultValue={(!props.waiting && props.nickname) || ''} autoComplete="nickname" />)}
      </Field>
      <Field name="bio">
        <FieldLabel marker={<Locale.Optional />}>
          <Locale.AboutYou />
        </FieldLabel>
        {answer(<Input multiline rows={4} limit={1000} defaultValue={(!props.waiting && props.bio) || ''} />)}
        <FieldDescription>
          <Locale.AboutYouNote />
        </FieldDescription>
      </Field>
      <FormActions>
        {answer(
          <Button type="submit" variant="solid" disabled={busy} aria-busy={busy || undefined}>
            {busy ? <Locale.Saving /> : <Locale.SaveProfile />}
          </Button>,
          'round'
        )}
      </FormActions>
    </Form>
  )
}
