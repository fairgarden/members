import { takeNotice } from '@fairgarden/members/lib/notices'

/** A proof is signed for each member, and the service that delivers email looks at every one. */
export const maxDuration = 300

// Procedure has every member told of something: see lib/notices.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => takeNotice(request, (await params).tenant)
