import { reviewRoster } from '@fairgarden/members/lib/roster-reviews'

// Meetings, or procedure, asks who sits on a committee, a board or the whole membership: see lib/roster-reviews.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => reviewRoster(request, (await params).tenant)
