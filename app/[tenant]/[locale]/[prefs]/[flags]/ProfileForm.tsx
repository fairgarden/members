'use client'

import { useState } from 'react'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Button } from '@fairgarden/design/actions/button'
import { Field, FieldDescription, FieldLabel } from '@fairgarden/design/forms/field'
import { Form, FormActions, FormRow } from '@fairgarden/design/forms/form'
import { Input } from '@fairgarden/design/forms/input'
import { useText } from '@fairgarden/localization/locale'
import type { Place } from '@fairgarden/members/lib/href'
import { Locale } from './_locales'
import { saveProfile } from './actions'

/** The part of a member's profile they fill in themselves. */
export function ProfileForm({
  place,
  nickname,
  pronouns,
  bio,
}: {
  /** Where the page is: whose member this is. */
  place: Place
  nickname: string | null
  pronouns: string | null
  bio: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ error?: 'session-ended'; saved?: boolean }>({})
  const pronounsPlaceholder = useText(Locale.Pronouns.Placeholder)

  const submit = async (values: Record<string, unknown>) => {
    setBusy(true)
    const { error } = await saveProfile(place, values)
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
      <FormRow>
        <Field name="nickname">
          <FieldLabel marker={<Locale.Optional />}>
            <Locale.Nickname />
          </FieldLabel>
          <Input defaultValue={nickname ?? ''} autoComplete="nickname" />
        </Field>
        <Field name="pronouns">
          <FieldLabel marker={<Locale.Optional />}>
            <Locale.Pronouns />
          </FieldLabel>
          <Input defaultValue={pronouns ?? ''} placeholder={pronounsPlaceholder} />
        </Field>
      </FormRow>
      <Field name="bio">
        <FieldLabel marker={<Locale.Optional />}>
          <Locale.AboutYou />
        </FieldLabel>
        <Input multiline rows={4} limit={1000} defaultValue={bio ?? ''} />
        <FieldDescription>
          <Locale.AboutYouNote />
        </FieldDescription>
      </Field>
      <FormActions>
        <Button type="submit" variant="solid" disabled={busy} aria-busy={busy || undefined}>
          {busy ? <Locale.Saving /> : <Locale.SaveProfile />}
        </Button>
      </FormActions>
    </Form>
  )
}
