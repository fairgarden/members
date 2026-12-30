import { reviewAvailability } from '@fairgarden/members/lib/availability-reviews'

// Meetings, or procedure, asks how many of some members are free when: see lib/availability-reviews.ts.
export const POST = async (request: Request, { params }: { params: Promise<{ tenant: string }> }) => reviewAvailability(request, (await params).tenant)
