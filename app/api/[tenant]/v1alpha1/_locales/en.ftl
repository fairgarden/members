# What this service can do for a meeting that decided it: another service shows these, where a meeting is planned and written down.
accept-applicant = Accept somebody as a member
put-on-hold = Suspend a membership
take-off-hold = End a suspension
end-membership = End a membership
change-tier = Change a member's status

## What each of them asks for

who = Who
why = Why
until = Until
# What kind of member somebody is once the meeting decided it.
status-now = Status from now on
active = Active
probationary = Probationary
# To pick from, under something that the organization's documents ask: “They live in the neighborhood”.
yes = Yes
no = No
# In place of the name of somebody who asked to join and gave none.
no-name = No name given

## What became of it, where it wasn't simply done

not-theirs = By your organization's documents, this isn't for this meeting to decide.
# Variables:
#   $reasons (String) - One or more whole sentences from the organization's own documents.
documents-say-no = Your organization's documents say no: { $reasons }
# Variables:
#   $what (String) - One or more things that are missing, or can't be read: “Why, and Until”.
not-all-said = Still needed: { $what }
vote-not-counted = Your organization's documents go by how many voted for it, and nobody counted.
not-carried = It didn't have more votes for it than against it.
not-waiting = They aren't waiting to join: they took that back, or somebody decided on it.
still-changing = They are changing their application. Once they hand it in again, they can be accepted.
address-unproven = They have no confirmed email address. They add or confirm one in their account first.
not-a-member = They aren't a member.
is-suspended = Their membership is suspended. That has to end first.
has-ended = Their membership has lapsed.
# Of something that is to be put back, as it was a mistake.
changed-since = Something has changed since this was done, so it stays. People who can let new members in can change it by hand.
cannot-be-undone = The minutes are approved, so what was done stays.
already-so = It was so already.
waits = This can't be undone, so it's done once the minutes are approved.
# Where somebody was suspended who was the last to be able to; and where a membership ended, and before it does.
nobody-left = Nobody can let new members in now. End the suspension at a meeting, or give somebody a position in the id service.
nobody-left-ended = Nobody can let new members in now. Give somebody a position in the id service.
nobody-left-then = This can't be undone, so it's done once the minutes are approved. Nobody can let new members in after that: give somebody a position in the id service first.
