import { listMeetingActions } from '@fairgarden/members/lib/meeting-actions'
import { sayIn } from '../_words'

// Meetings asks what this service can do for a meeting of somebody's: see lib/meeting-actions.ts.
export const GET = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => listMeetingActions(request, (await params).tenant, sayIn(request))
