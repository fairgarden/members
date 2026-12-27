# Volunteer hours: what a member logged, what they are asked, and, for whoever may let people in, everybody's.
# A length of time comes to a message in words: “12 hours, 30 minutes”.

# Variables:
#   $year (String) - An earlier year: “2025”.
hours-in-year = Volunteer hours in { $year }
# Over links to them.
other-years = Other years

## How the hours stand against what the organization's documents ask

# Under it is what they ask, in their own words, by year and by month.
what-is-asked = What your organization asks
# Beside a bar that fills up.
# Variables:
#   $done (String) - How long so far: “12 hours, 30 minutes”.
#   $needed (String) - How long is asked.
so-far = { $done } of { $needed }
# In its place, where how long is asked is not the same for everybody. The line “This also depends on something” is under it.
# Variables:
#   $done (String) - How long so far: “12 hours, 30 minutes”.
so-far-alone = { $done } so far
# Under one of them that asks for no more than so many hours, for somebody who has more.
over = That's more than what is asked.
# Under one of them that is not done yet, and might not apply.
# Variables:
#   $facts (String) - What it goes by, in the documents' words: “it is the season”.
depends-on = This also depends on something that isn't kept here: { $facts }.
# In its place, where the documents do not say what.
depends-on-something = This also depends on something that isn't kept here.
# In place of their words, where they say no and give none.
no-reason = The documents say no. They don't say why.
# In place of them, where they say nothing of hours that are done, with “Done” beside it.
hours-asked = The hours that are asked
# Over those that hours have nothing to do with, as coming to meetings.
not-kept = Also asked, but not kept here
not-kept-note = Whether you've done these can't be seen here.
not-kept-note-theirs = Whether they've done these can't be seen here.
# With a link after it to the terms of membership.
who-asks = The organization decides what it asks.
unchecked = What your organization asks can't be checked right now. Try again later.

## What somebody is asked, whom another member says was there

worked-together = Did you work together?
# Under it are the words of whoever says so, and how long it was.
# Variables:
#   $name (String) - Who says so.
#   $day (String) - “December 24, 2026”.
they-say = { $name } says you worked together on { $day }.
# Where they gave no name.
# Variables:
#   $day (String) - “December 24, 2026”.
somebody-says = Another member says you worked together on { $day }.
change-length-note = Were you there for longer, or not as long? Change it first.
add-to-mine = Add to My Hours
# Nobody is told that they said so.
was-not-there = I Wasn't There
added = Added to your hours.
not-added = Nothing was logged for you.
# To somebody who says they were not there, and had said they were.
already-added = You added this to your hours before.

## The form

log-hours = Log volunteer hours
what = What did you do?
# The same, for whoever logs it for somebody.
what-they-did = What did they do?
what-note = For example: Watered the beds and swept the path
# The two boxes that say how long it was: “1” and “30”.
hours = Hours
minutes = Minutes
day = Day
# With “(optional)” after it.
start = Start time
kind = What kind of work was it?
other-work-note = Cleaning, repairs, planning, a committee’s work or helping at an event.
keeping-open-note = Being there so that others could come in.
who-was-there = Who was with you?
who-was-there-note = Each of them is asked on their own page. Nothing is logged for anybody who doesn’t say yes.
save-hours = Save Hours
save-changes = Save Changes
# Once it is saved.
# Variables:
#   $asked (Number) - How many are asked whether they were there.
logged = { $asked ->
    [0] Logged.
    [one] Logged. One person is asked whether they were with you.
   *[other] Logged. { $asked } people are asked whether they were with you.
}
# After it, where that is not the year on the page.
# Variables:
#   $year (String) - “2025”.
logged-in = It's with your hours in { $year }.
# After it comes how to keep what they wrote.
changed = This entry was changed somewhere else after you opened this page.
gone = That entry isn't there any more, or no longer counts, so nothing was saved.
# Of a form that was saved, and is sent again.
sent-before = This was saved before, and has been changed, deleted or taken out of the count since, so nothing was saved now. To log it as a new entry, save again.
on-hold = While your membership is on hold, you can't log hours. What you logged before is still here.
# Under a box, and over the form.
day-missing = Enter the day.
day-unread = Enter the day again.
# Variables:
#   $year (String) - The first year there is.
day-long-ago = Enter a day in { $year } or later.
day-future = That day hasn't come yet. Enter today or an earlier day.
start-unread = Enter the start time again, or leave it empty.
start-future = That start time hasn't come yet. Enter an earlier one.
length-missing = Enter how long it took.
length-unread = Enter how long it took as a number, such as 2 or 1.5.
length-too-long = Enter 24 hours at most. Log the rest on another day.
length-past-midnight = That runs past midnight. Log what came after midnight on the next day.
length-future = That isn't over yet. Enter a shorter time, or log it later.
what-missing = Write what was done.

## What was logged, by month, newest first

what-you-logged = What you logged
# Of another member.
what-was-logged = What was logged
nothing-yet = Nothing logged this year yet. The form is the place to start.
nothing-then = Nothing was logged.
# After the day, on an entry that somebody was asked about and said yes to.
# Variables:
#   $name (String) - Who asked.
with = With { $name }
with-somebody = With another member
# Of whoever logged it for them.
# Variables:
#   $name (String) - Who.
logged-by = Logged by { $name }
logged-by-somebody = Logged by somebody who can let new members in
# After either, where it is not all theirs any more: whose it is changed it.
changed-since = Changed since
# A tag on an entry that whoever may let people in took out of the count.
does-not-count = Doesn't count
# After it comes their reason, as they wrote it.
# Variables:
#   $name (String) - Who.
#   $struck (Date) - When.
struck-by = { $name } took this out of the count on { DATETIME($struck, dateStyle: "long") }:
# Variables:
#   $struck (Date) - When.
struck-by-somebody = This was taken out of the count on { DATETIME($struck, dateStyle: "long") }:
# After the reason, where it was taken out of the count by mistake.
# Variables:
#   $name (String) - Who.
#   $back (Date) - When.
put-back-by = { $name } put it back on { DATETIME($back, dateStyle: "long") }.
# Variables:
#   $back (Date) - When.
put-back-by-somebody = It was put back on { DATETIME($back, dateStyle: "long") }.
# Over what it was, for whoever logged it.
# Variables:
#   $struck (Number) - How many.
struck-lately = { $struck ->
    [one] An entry of yours no longer counts.
   *[other] { $struck } entries of yours no longer count.
}
# Variables:
#   $back (Number) - How many.
back-lately = { $back ->
    [one] An entry of yours counts again.
   *[other] { $back } entries of yours count again.
}

## The page of one entry

entry = Logged hours
# What each is, beside it in a list.
entry-what = What was done
entry-length = How long
change-entry = Change this entry
delete-note = A deleted entry no longer counts, and can't be brought back.
delete-entry = Delete This Entry
# For whoever may let people in, on the entry of another member.
is-wrong = Is something wrong with this entry?
strike-reason = Why doesn't it count?
strike-note = The entry stays on their record. They see your name and this reason.
strike = Take Out of the Count
reason-missing = Write why it doesn't count.
changed-by-them = This entry was changed after you opened this page. It's shown as it is now: check it again first.
# Of one that was taken out of the count.
should-count = Should this entry count after all?
put-back-note = It counts again as it was. They see your name and that you put it back.
put-back = Count It Again

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Log hours for them
log-for-them-note = This is for a member who doesn't log their own. The entry says that you logged it, and they can change or delete it.
theirs-on-hold = This membership is on hold, so no hours can be logged for it.
# Over the columns of the table.
name = Name
# “Keeping the space open”, where there is little room.
open-short = Keeping open
# Whether a member has done the hours that the documents ask in a year: “Done” or “Still to do”.
share = This year's share
# Under the table.
left-first = Members with something still to do come first.
# Where a dash stands in place of “Done” or “Still to do”.
share-unknown = “—” means that it can't be told from the hours here.
# After it comes what they ask, in their own words.
share-note = This year's share goes only by the hours logged here. These also go by something that isn't kept here:
# Variables:
#   $day (String) - Today: “December 24, 2026”.
as-of = As of { $day }
print-note = To take this table to a meeting, print this page.
