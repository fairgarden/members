# Everything Members says: its pages, and the forms on them.
# The reasons someone cannot join are here only for what Members itself asks;
# an organization's policy gives its own, in its own words.
#
# `$gender` is `male`, `female` or `other`, for a language that agrees with it:
# `other` is anyone who wrote their own words for it, or has not said.

members = Members
members-description = Your membership, and what you share with the community.

## Said in more than one place

optional = (optional)
status-error = Error
status-information = Information
status-warning = Warning
saving = Saving…
loading = Loading…
sign-out = Sign Out
# The link after a sentence about what the organization decides.
read-the-policy = Read the terms of membership
# The page with the terms of membership: its title, in the sidebar too, and the line under that.
policy = Terms of membership
terms-lede = Who may join, and what being a member means here.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Skip to main content
# The button that opens the sidebar on a narrow screen, and the one that closes it.
menu = Menu
close = Close
# The button in the bar that says who is signed in, and signs them out.
account-menu = Account
# What the logo links to, for someone who hears the page.
# Variables:
#   $name (String) - What the site calls itself, and this service.
site-home = { $name } home
# The bar at the foot of the window that says something was done, for someone who hears the page.
notifications = Notifications
status-success = Done
# In the account menu: the list of services, which the id service keeps.
your-services = Your services

## Signing in

# Variables:
#   $gender (String) - Who is welcomed.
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
# What joining itself takes, in a list under the line above. An organization's
# own rules are listed beside it, in its own words.
join-email-unverified = Verify your email address: open the link we sent you. Your account can send another.
join-email-unshared = Share your email address with Members, so we can write to you.
# Variables:
#   $name (String) - What the member who referred them goes by.
referred-by = { $name } referred you.
referred-by-someone = A member referred you.
join = Join
share-more = Share More With Members
go-to-account = Go to Your Account
check-again = Check Again
check-again-note = Changed something in your account? Check again, and Members sees it.
who-may-join = The organization decides who may join.
# Variables:
#   $who (String) - The address of the account they signed in with, or their name.
#   $gender (String) - Who signed in.
signed-in-as = Signed in as { $who }.

## Membership

membership = Membership
# Each is a tag beside the member's name.
member-status-probationary = Probationary
# Variables:
#   $gender (String) - Whose membership it is.
member-status-active = Active
member-status-lapsed = Lapsed
# Variables:
#   $gender (String) - Whose membership it is.
member-status-suspended = Suspended
# What each of these is, beside it in a list: “Member since …… March 4, 2026”.
membership-status = Status
member-since = Member since
member-roles = Roles
# Variables:
#   $joined (Date) - The day they became a member.
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Services you share your membership with see this and your nickname.

## Their profile

your-profile = Your profile
nickname = Nickname
about-you = About You
about-you-note = Other members see this.
save-profile = Save Profile
saved = Saved.
save-failed = Couldn't save.
session-ended = Your session ended. Sign in again.

## Referring someone

refer-someone = Refer someone
refer-note = Give someone you vouch for a link; it works once, for 30 days. Whether a referral counts is up to the organization.
# Variables:
#   $expires (Date) - The last day the link works.
referral-until = Until { DATETIME($expires, dateStyle: "medium") }
create-referral = Create a Referral Link

## Their account, kept by the id service

your-account = Your account
your-account-note = Your email, name, gender, language, phone number and addresses are kept by your account, which decides who else sees them.
manage-account = Manage Your Account

## How this browser shows the site, at the foot of the account menu

language = Language
language-note = For this device only, so you can show a page to someone who reads another. The language you prefer is in your account.
theme = Theme
# Light or dark, as the device is set. The three are side by side: one short word each.
theme-system = Auto
theme-light = Light
theme-dark = Dark
