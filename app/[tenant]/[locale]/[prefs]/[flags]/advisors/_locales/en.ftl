# Who helps the organization from outside it, for whoever lets people in: they
# ask somebody to, by email, and end it. What an advisor is, and the page's
# title, are in the app's own words.

nobody = Nobody advises the organization.
# Under their name, once they have signed in.
# Variables:
#   $since (Date) - The day they first did.
since = Since { DATETIME($since, dateStyle: "long") }
# Under their name, until they have.
# Variables:
#   $invited (Date) - When.
invited-on = Invited on { DATETIME($invited, dateStyle: "long") }
end = End
ended = They're no longer an advisor.

## Asking somebody to be one

ask = Ask someone to advise you
name = Name
email = Email address
organization = The organization they're from
organization-note = Members see it beside their name.
invite = Invite
invitation-sent = The invitation was sent.
invitation-not-sent = The invitation couldn't be sent. Try again.
is-member = They're a member already.
too-many = There are as many as there can be. End one first.
