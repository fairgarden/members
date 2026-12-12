# Everything Members says: its one page, and the forms on it.
# The reasons someone cannot join come from the organization's policy, in its
# own words, and are not here.

members = Members
members-description = Your membership, and what you share with the community.

## Said in more than one place

optional = (optional)
status-error = Error
status-warning = Warning
saving = Saving…
sign-out = Sign Out
# The link after a sentence about what the organization's policy decides.
read-the-policy = Read the policy

## Signing in

welcome = Welcome
welcome-lede = Sign in to see your membership and profile.
welcome-referred-lede = A member has invited you to join. Sign in to see what joining takes.
sign-in = Sign In

## What went wrong, above the page

error-title = That didn't work.
error-access-denied = You cancelled signing in.
error-expired = Signing in took too long. Try again.
error-sign-in-failed = Signing in did not work. Try again.
error-referral-unavailable = That referral link has been used, or has expired. Ask for another.
error-email-needed = Members needs your email address to keep your membership. Sign in again, and share it.
error-unknown = Something went wrong. Try again.

## Becoming a member

become-a-member = Become a member
# Variables:
#   $status (String) - How they would join: on probation, or not.
join-lede = { $status ->
    [probationary] You can join now, as a probationary member.
   *[active] You can join now.
}
join-blocked-lede = Before you can join:
# Variables:
#   $name (String) - What the member who referred them goes by.
referred-by = { $name } referred you.
referred-by-someone = A member referred you.
join = Join
share-more = Share More With Members
go-to-account = Go to Your Account
check-again = Check Again
check-again-note = Changed something in your account? Check again, and Members sees it.
who-may-join = Who may join is set by the organization’s policy.
# Variables:
#   $email (String) - The address of the account they signed in with.
signed-in-as = Signed in as { $email }.

## Membership

membership = Membership
member-status-probationary = Probationary
member-status-active = Active
member-status-lapsed = Lapsed
member-status-suspended = Suspended
# Variables:
#   $joined (Date) - The day they became a member.
member-since = Member since { DATETIME($joined, dateStyle: "long") }. Services you share your membership with see this, your nickname and your pronouns.

## Their profile

your-profile = Your profile
nickname = Nickname
pronouns = Pronouns
    .placeholder = they/them
about-you = About You
about-you-note = Other members see this.
save-profile = Save Profile
saved = Saved.
save-failed = Couldn't save.
session-ended = Your session ended. Sign in again.

## Referring someone

refer-someone = Refer someone
refer-note = Give someone you vouch for a link; it works once, for 30 days. Whether a referral counts is up to the organization’s policy.
# Variables:
#   $expires (Date) - The last day the link works.
referral-until = Until { DATETIME($expires, dateStyle: "medium") }
create-referral = Create a Referral Link

## Their account, kept by the id service

your-account = Your account
your-account-note = Your email, name, phone number and addresses are kept by your account, which decides who else sees them.
manage-account = Manage Your Account

## Appearance

appearance = Appearance
theme = Theme
theme-system = Match This Device
theme-light = Light
theme-dark = Dark
