import { reviewClaims } from '@fairgarden/members/lib/claims-reviews'

// The site's id service asks here for the `membership` claims — see
// lib/claims-reviews.ts. The tenant comes after `/api`, as for every API.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) =>
  reviewClaims(request, (await params).tenant)
