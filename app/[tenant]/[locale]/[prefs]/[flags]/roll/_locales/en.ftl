# Who the members are: the list that whoever opened the site puts down, to have
# them invited, and then those on it who have not signed in yet, for whoever
# lets people in. The words of the first page about it are in the app's own.

## The list

list = Who the members are
list-lede = Everyone who is a member, and the email address to invite each at.
# Beside the name of whoever is reading.
you = You
no-address = No email address
# Variables:
#   $invited (Date) - When.
invited-on = Invited on { DATETIME($invited, dateStyle: "long") }
add-someone = Add someone
name = Name
email = Email address
roles = What they are
roles-note = As your bylaws call it: “Treasurer”. Put commas between several.
since = Member since
add = Add to the List
paste-list = Paste a list
people = Your list
paste-note = One person on each line: their name, their email address, then what they are and when they joined, if you know. Columns copied from a spreadsheet work too.
add-all = Add Everyone
# Variables:
#   $added (Number) - How many.
people-added = { $added ->
    [0] Everyone there was on the list already.
    [one] One person was added.
   *[other] { $added } people were added.
}
# Variables:
#   $shared (Number) - How many.
address-shared = { $shared ->
    [one] One was given an address that somebody else has. Each person signs in with their own, so they're on the list without it.
   *[other] { $shared } were given an address that somebody else has. Each person signs in with their own, so they're on the list without it.
}

## One person on it

membership = Their membership
full-member = Full member
probationary-member = Probationary member
save = Save
take-off = Take Them Off the List
address-taken = Somebody else on the list has that address. Each person signs in with their own.
invite = Invite
invite-again = Invite Again
invitation-sent = The invitation was sent.
invitation-not-sent = The invitation couldn't be sent. Try again.

## Once it is set up: those who have not signed in

not-here-yet-lede = Each becomes a member when they sign in with this address. If one is wrong, correct it and invite them again.
everyone-is-here = Everyone who was invited has signed in.
