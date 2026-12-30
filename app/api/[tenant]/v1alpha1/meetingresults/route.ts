import { after } from 'next/server'
import { takeMeetingResult } from '@fairgarden/members/lib/meeting-results'
import { sayIn } from '../_words'

// Meetings says what one decided that this service does: see lib/meeting-results.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => takeMeetingResult(request, (await params).tenant, sayIn(request), after)
