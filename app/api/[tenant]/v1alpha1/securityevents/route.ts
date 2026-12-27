import { takeEvent } from '@fairgarden/members/lib/security-events'

// The id service, saying what has changed of somebody: see lib/security-events.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => takeEvent(request, (await params).tenant)
