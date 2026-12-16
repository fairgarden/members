import * as React from 'react'

import { Link } from '@fairgarden/design/email/link'
import { SpecGrid, SpecGridItem } from '@fairgarden/design/email/spec-grid'
import { Text } from '@fairgarden/design/email/text'
import { formatEventDate, formatEventTime, type EventTime, type Locale } from './Organization'

/** Where something happens. */
export interface Place {
  /** The venue: "Mill Road Barn". */
  name: string
  /** Its street address, a line each. */
  address?: readonly string[]
  /** A map or directions link (an absolute URL). */
  mapUrl?: string
  /** A note under the address: parking, the entrance, access. */
  note?: React.ReactNode
}

/** Props for EventDetails: when, where and the words of the labels and the directions link. */
export interface EventDetailsProps extends Locale {
  /** When it happens, in its own time zone. */
  time: EventTime
  /** Where it happens. */
  place?: Place
  /** A line under the date and hours: "Doors open at 5:30". */
  timeNote?: React.ReactNode
  /** The label over the date and hours. Default "When". */
  whenLabel?: string
  /** The label over the place. Default "Where". */
  whereLabel?: string
  /** The words of the place's `mapUrl` link. Default "Get directions". */
  directionsLabel?: string
  /** More cells after when and where, each a `SpecGridItem`: the event's short facts (tickets, dress, access). */
  children?: React.ReactNode
}

/**
 * When and where, as the first two cells of a SpecGrid, side by side
 * (stacked below 480 px), each under its hairline and caps label: the date
 * and hours (with the time zone) and a note under them; the place's name,
 * address, note and a "Get directions" link. Further cells (`children`)
 * follow two by two.
 */
export function EventDetails(props: EventDetailsProps) {
  const { time, place, timeNote, whenLabel = 'When', whereLabel = 'Where', directionsLabel = 'Get directions', children } = props
  const locale: Locale = { locale: props.locale, currency: props.currency }
  return (
    <SpecGrid>
      <SpecGridItem label={whenLabel}>
        <Text type="bodyUi" lines={[formatEventDate(time, locale), formatEventTime(time, locale)]} />
        {timeNote ? <Text type="caption">{timeNote}</Text> : null}
      </SpecGridItem>
      {place ? (
        <SpecGridItem label={whereLabel}>
          <Text type="bodyUi" lines={[place.name, ...(place.address ?? [])]} />
          {place.note ? <Text type="caption">{place.note}</Text> : null}
          {place.mapUrl ? (
            <Text type="bodyUi">
              <Link href={place.mapUrl}>{directionsLabel}</Link>
            </Text>
          ) : null}
        </SpecGridItem>
      ) : null}
      {children}
    </SpecGrid>
  )
}
