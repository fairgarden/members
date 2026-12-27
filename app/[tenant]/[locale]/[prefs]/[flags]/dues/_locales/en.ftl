# Variables:
#   $year (String) - The year.
dues-in-year = Dues in { $year }
this-years = This year's dues
# Two of these: what it is in one case, and in the other. Both parts are the documents' own words.
# Variables:
#   $when (String) - When it is so, as “they joined between March and September”.
#   $says (String) - What the dues are then.
prorated-when = If { $when }: { $says }
# Variables:
#   $says (String) - What the dues are then.
prorated-otherwise = Otherwise: { $says }
not-due-yet = You joined a short while ago. Yours aren't due yet.
# Over what the documents say of whoever joins during the year: to a member who did.
joined-this-year = You joined this year, so this is about you:
# The same, for whoever keeps the record.
for-newcomers = For whoever joins during the year:
# Variables:
#   $month (String) - The month at whose end something is due first: “March”. As a month stands alone: where a language would bend it, put it after a colon. It can be months from now: never “this month”.
nothing-due-before = Nothing is due before the end of { $month }.
# A form was sent as another year had just begun: which one it was kept for.
# Variables:
#   $year (String) - The year.
saved-for = Saved for { $year }.
what-is-recorded = What is recorded
nothing-recorded = Nothing is recorded yet. If you have paid, it may only not be written down yet.
is-wrong = If something here is wrong, tell whoever recorded it. They can put it right.
# Variables:
#   $name (String) - Who recorded it.
#   $day (String) - When.
recorded-by = Recorded by { $name } on { $day }
# Variables:
#   $day (String) - When.
recorded-on = Recorded on { $day }
recorded-before = What was recorded before
# A button that opens the list of all that was recorded, and the name over it.
# Variables:
#   $count (Number) - How many times something was.
all-recorded = Everything recorded: { $count }
hard-to-pay = If they are hard to pay
hard-to-pay-note = Ask for another arrangement. A few words are enough, and you don't have to say why.
# Variables:
#   $says (String) - What is worked out then, in the documents' words: “more volunteer hours, or donations”.
relief = What your organization works out then: { $says }
what-would-help = What would help you?
only-keepers = Only the people who keep the record of dues read this.
ask = Ask for Another Arrangement
ask-missing = Write a few words. “Later in the year” is enough.
# Variables:
#   $day (String) - When.
you-asked = You asked for another arrangement on { $day }.
until-settled = What you wrote is deleted once it is settled.
take-back = Take It Back
# For whoever keeps the record: beside a member's name, and over what they wrote.
asks = Asks for another arrangement
between-you = Only the people who keep the record read this. It is deleted once you record that it is settled.
record-dues = Record dues
record-note = The member sees what you record, and your name with it. What was recorded before stays under it.
how-it-stands = How do their dues stand?
state-missing = Choose how their dues stand.
arranged-note = Say below what you agreed.
# Under “Not asked for”: of a whole year, or of one month.
waived-note = They don't have to pay it.
none-note = To put right something that was recorded by mistake.
how-much = How much, in all
how-much-short = How much
how-much-note = As you would write it, like $20. If it was no money, say what it was.
# An amount was written that can be read in more than one way, as “0.500”. The answers are those ways: “$0.50”, “$500”, and the words as they are.
how-is-it-meant = How is this amount meant?
# Variables:
#   $words (String) - What was written.
as-words = In words, as written: “{ $words }”
day-paid = Day it was paid
how-paid = How
how-paid-note = A word or two: “check 1042”, or “cash at the May meeting”.
record = Record
recorded-since = Somebody else recorded something after you opened this page. It's shown above: check it first, then record yours.
without-names = Without names
# On paper, with nobody named, under how many have paid. It says that a part counts too, whether or not anybody has paid only one.
paid-in-all = All that was paid, parts included
not-in-sum = Some was paid without an amount in money, and isn't in the sum.
print-note = To take this to a meeting, print this page. On paper it names only who has paid, or paid so far, with how many they are and what they paid. Nobody else is on it.
# On paper, under the table.
# Variables:
#   $count (Number) - How many.
named-here = Only members who have paid, or paid so far, are named here: { $count }.
# On paper, after that.
# Variables:
#   $sum (String) - What they paid: “$140”.
paid-by-them = Paid by them, in all: { $sum }.
# The ways there are to pay, and the parts of a year.
# Variables:
#   $says (String) - What the dues are then, in the documents' own words.
prorated-always = Whoever joins during the year pays: { $says }
how-you-pay = How you pay
how-they-pay = How they pay
how-will-you-pay = How would you like to pay this year?
how-will-they-pay = How will they pay?
way-yearly = Once a year
# Variables:
#   $months (String) - The month, or months: “March”, “March or September”. As a month stands alone: where a language would bend it, put it after a colon.
way-yearly-in = Once a year, in { $months }
way-monthly = Each month
# Variables:
#   $from (String) - The first month.
#   $to (String) - The last.
way-season = Each month from { $from } to { $to }
# Variables:
#   $months (String) - Each month that has a part: “January, April, July, and October”.
way-months = In parts: { $months }
# Variables:
#   $amount (String) - What each part comes to: “$5”.
each-part = { $amount } a part
# Variables:
#   $amount (String) - What each part comes to but the last.
#   $last (String) - What the last comes to.
each-part-last = { $amount } a part, and { $last } for the last
# Of a member who joined after the last month that has a part: read by them, and by whoever keeps the record.
no-part-left = No part is left to pay this year: the last was before the day of joining.
# Under the way somebody pays by, where somebody else picked it.
# Variables:
#   $name (String) - Who did.
#   $day (String) - When.
picked-by = Chosen by { $name } on { $day }
ask-to-change = To change this, ask whoever keeps the record of dues.
way-missing = Choose a way to pay.
# A button.
choose-way = Choose This Way
# Somebody would change how they pay, and something was recorded since the page was opened.
way-recorded = Something was recorded for this year after you opened this page, so whoever keeps the record changes how you pay. Ask them.
# To the member, about parts whose month is over.
# Variables:
#   $months (String) - Which months: “April and May”.
parts-left = Not recorded as paid yet: { $months }. If you have paid, it may only not be written down yet. If it is hard to pay, you can ask for another arrangement.
# To whoever keeps the record, about a member's parts whose month is over.
# Variables:
#   $months (String) - Which months.
months-left = Left: { $months }
# Variables:
#   $day (String) - When.
written-on = Written on { $day }
# Whoever keeps the record recorded their own dues.
# Variables:
#   $name (String) - Who did.
#   $day (String) - When.
recorded-own = { $name }'s own entry, on { $day }
# Variables:
#   $months (String) - The months it is for.
recorded-for = For { $months }
# To whoever keeps the record, on the page of their own dues.
own-record = These are your own dues. What you record here says that it is your own entry.
# What a payment is for: the whole year, or some of its months.
what-for = What is this for?
whole-year = The whole year
for-missing = Choose at least one month, or the whole year.
# A button that opens the months that are paid, to put one of them right.
# Variables:
#   $count (Number) - How many there are.
already-paid = Already paid: { $count }
# The same, where one of them is settled without having been paid.
# Variables:
#   $count (Number) - How many there are.
already-settled = Already settled: { $count }
