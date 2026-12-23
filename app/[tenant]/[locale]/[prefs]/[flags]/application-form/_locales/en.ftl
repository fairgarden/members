# The organization's application, for whoever looks after what is asked. What it
# asks is a policy, kept in Procedure, another service, where it is agreed to.

lede = What people are asked when they want to join.
nothing-asked = Nobody is asked anything yet.
kept-note = This is one of your policies, so Procedure keeps it. A change to it is approved there like any other, and people see it here once it's in force.
see-as-applicant = See It as an Applicant Does
# Over it there.
preview-lede = Try it out: nothing you answer here is kept.
see-policy = See the Policy in Procedure
change = Change It
write = Write One
unreachable = Procedure isn't answering, so this can't be changed right now. Try again later.
kept-elsewhere = This comes with your site, and is changed in its repository.
kept-by-another = This is another organization's, and is changed there.

## Before the first change: letting Members write to Procedure for them

let-title = Let Members send your changes to Procedure
let-note = You make the change here, and Members writes it up in Procedure as a draft in your name. It can only do that for this policy, and you can stop it at any time.
let = Go to Procedure to Allow It

## A change that was sent, and is not in force yet

underway = A change to it
underway-review = It's waiting for approval.
underway-open = It has something to put right before it can be approved. Procedure says what.
underway-approved = It has been approved, and will be in force soon.
open-draft = Open It in Procedure
go-on = Change It More

## Putting a change together

changing = Your change
changing-lede = Only you see this until you send it.
add-question = Add a Question
add-heading = Add a Heading
add-words = Add Some Words
# Beside each part of it.
# Variables:
#   $part (String) - Its words, or how they start.
move-up = Move “{ $part }” Up
move-down = Move “{ $part }” Down
# What a part is, under its words.
a-heading = Heading
some-words = Words to read
needed = Needs an answer
# Variables:
#   $asked (String) - The question it comes after, as it is asked.
follows-on = Follows “{ $asked }”
too-few = Write at least two answers to pick from.
send-title = Send it for approval
message = What did you change, and why?
message-note = Whoever approves it reads this.
send = Send for Approval
discard = Discard My Change
# Over it, where somebody else changed the application since they started.
moved-on = The application has changed since you started.
moved-on-note = Look at how it is now. You can keep yours, which then takes its place, or discard it.
keep-mine = Keep Mine

## What went wrong, once it was sent

not-sent = It wasn't sent.
error-not-granted = You haven't let Members send your changes to Procedure, or have stopped it.
error-not-theirs = Your organization leaves this to somebody else.
error-kept-elsewhere = This one is changed in another organization, or in your site's repository.
error-nothing-changed = That's what it says already. Change something first.
error-invalid = Procedure couldn't take it as it is. Check that there's at least one question, and that each has its words.
error-unavailable = Procedure isn't answering. What you wrote is kept: try again later.

## One part of it

new-question = A new question
new-heading = A new heading
new-words = New words
a-question = A question
asks = The question
answered-with = How do they answer?
kind-line = In a few words
kind-paragraph = In a few sentences
kind-phone = With a phone number
kind-address = With an address
kind-yes-no = Yes or no
kind-one = One from a list
kind-several = Any from a list
kind-agree = By agreeing to it
options = What they can pick
options-note = One on each line.
help = More about it
help-note = Shown with the question, in small print.
is-needed = They have to answer it
when = Who is it for?
when-everyone = Everyone
# Variables:
#   $answer (String) - One of the answers there are to it, or several with commas between.
#   $asked (String) - A question before this one.
when-answered = Only those who answer “{ $answer }” to “{ $asked }”
heading = The heading
words = What it says
words-note = A blank line starts a new paragraph.
place = Where does it go?
place-first = At the top
# Variables:
#   $part (String) - The words of the part before it, or how they start.
place-after = After “{ $part }”
save = Save
remove = Remove It
