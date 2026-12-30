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
# Answers to a question, to pick from.
yes = Yes
no = No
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
# The groups of the sidebar, each over its pages: what is the member's own; the other people here;
# and what the organization leaves this member to do for it, such as answering people who ask to join. Only whoever has any sees the last.
nav-yours = Your membership
nav-people = People
nav-duties = Your duties
# The button in the bar that says who is signed in. It opens the way to ask somebody to join, to their account, and out.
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

# The page somebody sees who could not be signed in. Under it is one of the lines below, with a button to try again: nobody else sees a page of this service's before they sign in.
not-signed-in = You're not signed in
try-again = Try Again
# The same button for somebody who was signed out.
sign-in = Sign In

## What went wrong

# Over one of these lines, for somebody who is signed in all the same.
error-title = That didn't work.
error-access-denied = You cancelled signing in.
error-expired = Signing in took too long.
# They came back signed in, and their browser kept nothing of it.
error-not-kept = Your browser didn't keep the sign-in. Allow cookies for this site, or open it in another browser.
error-sign-in-failed = Signing in did not work.
error-ended-meanwhile = You were signed out while you were signing in. Sign in again.
error-referral-unavailable = That referral link has been used, or has expired. Ask for another.
# For somebody who handed in the organization's application at such a moment.
error-kept-for-later = What you wrote is kept. Joining is unavailable right now: hand it in again later.
# Over what became of it, for a member who was choosing what to show the others and whose session had ended by the time they came back.
you-are-signed-out = You're signed out.
# After that, where the id service does not answer as they sign out.
signed-out-here = You're not signed out of your account yet, since it can't be reached right now.
# After that, with a link to the account.
sign-out-there = Sign out there once it can be. On a computer that others use, don't leave before you have.
# After “You're signed out.”, for somebody who pressed something here once their session was over.
error-signed-out = Nothing was changed. Sign in again.
# The same after a form that they wrote in, in a browser without JavaScript.
error-signed-out-form = Your browser may still have what you wrote. Sign in again in a new tab, then come back here and go back a page.
# In its place once they have signed in again, where they load this page anew.
still-written = Your browser may still have what you wrote.
still-written-note = Go back a page in your browser.
# Where the id service does not answer, on the way to signing in as well.
account-unreachable = Your account can't be reached right now. Try again in a little while.
error-unknown = Something went wrong. Try again.
# In place of a page that could not be made: any of them, for anybody. Under it is the way to load it again.
trouble = Something is wrong here
trouble-lede = This page can't be shown right now. It's nothing you did, and you don't need to sign in again. Load the page again in a few minutes.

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

## Setting the organization up, for whoever opened its site

set-up = Set up your organization
set-up-lede = Nobody can join yet. Once your rules are in force, everyone on your list is invited.
whose-question = Who is it for?
whose-own = A group I'm in
whose-own-note = You're on its list of members from the start.
whose-other = A group I'm helping
# An advisor is no member. The group itself lets them, and stops them.
whose-other-note = You're its advisor once its members are invited. You read what they read and write drafts, but don't vote or approve anything, and they can end that at any time.
kind-question = Does it have members already?
kind-existing = Yes, it's a group that exists
kind-existing-note = List everyone who is a member now. They keep their place, and don't have to ask to join.
kind-new = No, it's only starting
# The founding agreement does what articles of incorporation do, for a group that may not register with any state.
kind-new-note = Write a founding agreement. It names the first members and the offices they hold, as articles of incorporation do, whether or not you incorporate.
continue = Continue
# The answer they gave, with a button after it that gives the other.
said-exists = You said it has members already.
said-new = You said it's only starting.
said-own = You said it's a group you're in.
said-other = You said it's a group you're helping.
change-answer = Change Your Answer

## What is left to do, each with how it is going beside it

rules = Your rules
rules-existing-note = Put the bylaws, policies and procedures you have into Procedure, or draft them there. This is done once they're in force and say who may join.
rules-new-note = Write your founding agreement and your bylaws in Procedure. This is done once they're in force: they name the first members, and say who may join after them.
open-procedure = Open Procedure
your-members = Your members
# Variables:
#   $listed (Number) - How many are on the list.
people-listed = { $listed ->
    [0] Nobody is on the list yet.
    [one] One person is on the list.
   *[other] { $listed } people are on the list.
}
# Variables:
#   $missing (Number) - How many have no address.
without-address = { $missing ->
    [one] One has no email address, so can't be invited yet.
   *[other] { $missing } have no email address, so can't be invited yet.
}
# Variables:
#   $named (Number) - How many the founding agreement names that the list does not.
founders-named = { $named ->
    [one] Your founding agreement names one person who isn't on the list.
   *[other] Your founding agreement names { $named } people who aren't on the list.
}
bring-founders = Put Them on the List
nobody-confirms = Nobody on the list could let new members in. Beside each officer, say what they are, as your bylaws call it.
# Variables:
#   $who (String) - As the organization's documents call them: “the membership committee”.
who-confirms = Your bylaws leave it to { $who }.
see-list = See the List
invitations = Invitations
invitations-note = Everyone with an email address is sent a link to sign in, and so are you, to see what they were sent. From then on, anyone else can ask to join.
# In its place for somebody who sets it up for a group they are not in.
invitations-note-advisor = Everyone with an email address is sent a link to sign in. From then on you're their advisor, and anyone else can ask to join.
from-organization = The organization you're from
from-organization-note = Members see it beside your name.
invite-everyone = Invite Everyone
invite-later = You can send these once the rest is done.
# After it.
# Variables:
#   $sent (Number) - How many.
invited-people = { $sent ->
    [one] One person was invited.
   *[other] { $sent } people were invited.
}
# Variables:
#   $failed (Number) - How many.
not-invited = { $failed ->
    [one] One invitation couldn't be sent. Try again.
   *[other] { $failed } invitations couldn't be sent. Try again.
}

## For anybody else, until then

not-open = Not open yet
not-open-lede = This organization is still being set up. You can join once it is.

## Asking to join, where the organization asks for more than an address

join-asks-lede = This is what joining takes here.
# Beside each of the things the organization asks, in its own words.
requirement-done = Done
requirement-left = Still to do
ask-to-join = Ask to Join
ask-to-join-note = Somebody here then goes over these with you and marks each one done. Once they all are, you're a member.
# Variables:
#   $day (String) - The day they asked.
asked-to-join = You asked to join on { $day }.
asked-to-join-note = Somebody here marks each of these done as you go. Once they all are, you're a member.
# Variables:
#   $who (String) - As the organization's documents call them: “the membership committee”.
who-to-ask = Who to ask: { $who }.
# In place of either of the two notes, where nobody is left who can.
nobody-can-note = Nobody here can mark these done just now. A request waits until somebody can.
# For somebody who asked before, and has come back by a member's referral link.
add-referral = Add Their Referral
withdraw-request = Take Back My Request
# For somebody whoever looks applicants over has turned down.
# Variables:
#   $day (String) - When.
turned-down = You asked to join, and were turned down on { $day }.
turned-down-note = You can ask again.
joining-unavailable = Joining is unavailable right now. Try again later.

## The organization's application, where it has one: handing it in is asking to join

fill-in-application = Fill In the Application
go-on-with-application = Go On With Your Application
fill-in-application-note = That's how you ask to join. You can stop, and go on with it later.
change-my-answers = Change My Answers
delete-my-answers = Delete My Answers
# Under a question that needs an answer, once somebody handed it in without.
needs-answer = This needs an answer.
needs-agreement = You have to agree to this to join.
# Over a question that is only for somebody who gave some answer to another, where it is not known yet whether they did.
# Variables:
#   $answer (String) - The answer, as they would pick it: “Yes”.
#   $question (String) - The other question.
only-after = Only if you answered “{ $answer }” to “{ $question }”.

# In the sidebar, for whoever looks after what is asked, and over its page.
application-form = Application form

## Membership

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

## Their profile

your-profile = Your profile
about-you = About You
save-profile = Save Profile
saved = Saved.
save-failed = Couldn't save.
# Under the title: the one time the page says who sees this.
profile-lede = The member list shows the name you go by. It shows anything else only if you add it here, or share it from your account.
# In its place, for somebody whose membership has lapsed or is suspended.
profile-lede-on-hold = While your membership is on hold, only people who can let new members in see your profile.
see-your-page = See What Others See
skills = What can you help with?
skills-note = One thing after another, with commas: Carpentry, grant writing
# Each answer is as good as the others: none may sound better or worse.
notice = How much notice do you need to help out?
notice-weeks = Three weeks or more
notice-week = About a week
notice-day = Ask me on the day
notice-unsaid = I'd rather not say
ways = How do you like to take part?
way-computer = On a computer
way-phone = On my phone
way-paper = On paper
# What it says of them, and nothing of what anybody else will do.
way-paper-note = You'd rather read and write on paper than on a screen.
way-talking = By talking it over
way-talking-note = You'd rather talk something through than write it down.
# What members knows of them: each is a box to turn on, with what it would show under it.
shows = What else should the other members see?
shows-note = People who can let new members in always see your roles, when you joined, and how your membership stands.
shows-roles = My roles
shows-since = When I became a member
# Off until they turn it on. What it does is under it.
shows-work = What I volunteer for
shows-work-note = On their first page and under “What's new”: what you logged in the last three months, and from now on, in your words and with the day. Never how long it took.
# When it could not be saved, over or under the form.
signed-out = You're signed out. Sign in again in a new tab, then come back here and save. What you wrote is still here.
sign-in-new-tab = Sign In in a New Tab
not-sent = It didn't get through. Check your connection, and save again. What you wrote is still here.
outdated = This page has been updated since you opened it. Copy what you wrote, then load the page again.
failed = Something went wrong on our side. Save again in a little while. What you wrote is still here.
# Variables:
#   $box (String) - What the question is called: “About You”.
#   $most (Number) - How many characters there is room for.
too-long = “{ $box }” is too long. Shorten it to { $most } characters.
# After it, once, however many are.
still-here = What you wrote is still here.
# Variables:
#   $box (String) - What the question is called: “About You”.
changed-meanwhile = “{ $box }” was changed somewhere else after you opened this page.
# After it, once: saving a second time keeps theirs.
save-again = To keep what you wrote here instead, save again.
# For somebody who signed in where another member had this open.
someone-else = This page was opened by somebody else, so nothing was saved.
load-again = Load the Page Again
# Over the form, for somebody who followed a link with something typed, and came back.
not-saved-yet = Not saved yet.
not-saved-yet-note = This is what you wrote before you left the page.
discard-changes = Discard Changes
discarded = Your changes are discarded.
# Under the form, a part of its own: what the others see that their account keeps, as the id service last said.
from-account = From your account
from-account-note = Your account keeps your name. To go by another name, add a preferred name there. It then shows here too.
goes-by = The name others see
# On anybody's page in the member list too, over what they show.
email-address = Email address
phone-number = Phone number
# Variables:
#   $what (String) - The address, or the number.
shown-on-page = { $what }, shown on your page
# The same for somebody whose membership has lapsed or is suspended, whose page the others can't open.
# Variables:
#   $what (String) - The address, or the number.
shown-later = { $what }, shown on your page again once your membership isn't on hold
not-shown = Not shown on your page
# Asks on the id service's page about those two, and nothing else: while neither is shown, and once one is.
share-contact = Share Contact Details
change-contact = Change What Is Shown
# After that page, where something went wrong: a line that says whether anything changed here, and one that says why and what to do. What they chose there is kept there, whatever happens after.
nothing-changed = Nothing was changed.
showing-failed = Your account didn't answer as it should. Try again in a little while.
page-unchanged = Nothing on this page changed.
showing-someone-else = You're signed in to another account there, and what you chose was saved for that one. Sign in there as yourself, then try again.
not-changed-yet = Your page hasn't changed yet.
showing-unfinished = What you chose is saved in your account. It takes effect here soon, or at the latest when you next sign in.
sign-in-again = Sign In Again

## The other members

# The page's title, in the sidebar too.
member-list = Member list
# Under the title, with a link to the reader's own profile after it.
list-note = Every member is here by name. Anything more is there because they added it.
# After it, for whoever may let people in.
list-note-confirmer = You also see everyone's roles, when they joined, and how their membership stands, because you can let new members in. Other members see no more than each person shows.
# The label of a box that narrows the list as they type.
find = Find a member
find-note = By name, or by a role or skill they show.
# How many are in the list.
# Variables:
#   $all (Number) - How many.
members-listed = { $all ->
    [one] One member
   *[other] { $all } members
}
# In its place, once something is typed in the box.
# Variables:
#   $found (Number) - How many match it.
people-found = { $found ->
    [0] Nobody matches that.
    [one] One person matches.
   *[other] { $found } people match.
}
# Empties the box.
clear-find = Show Everyone
# Under the box, where the list is longer than a page.
find-one-page = This looks through the names on this page only.
# In place of a name, for somebody who gave none.
no-name = No name given
# Beside the reader's own name.
you = You
# Variables:
#   $day (String) - The day they became a member.
since = Member since { $day }
# Under the list, for whoever may let people in.
on-hold = Memberships on hold
on-hold-note = Members who have lapsed or are suspended. Only people who can let new members in see this part.
# The path over the title, for someone who hears the page.
breadcrumb = Where this page is

## Volunteer hours

# The page's title, in the sidebar too.
volunteer-hours = Volunteer hours
hours-lede = Log what you do for your organization. Only you and people who can let new members in see it, unless you show it on your profile.
# The same, for somebody who shows the others what they volunteer for.
hours-lede-shown = Log what you do for your organization. The other members see your words and the day, as you chose on your profile. Only you and people who can let new members in see how long it took.
# Links under it: to the form further down the page, and for whoever may let people in, to everybody's.
go-log-hours = Log Hours
see-everyones-hours = See Everyone's Hours
# Over a column of lengths of time, and over what is asked of members in each.
this-month = This month
this-year = This year
# The two kinds an entry can be of, over them, and under them both together.
kind-of-work = Kind of work
# Being there so that a garden or a hall is open to others.
keeping-open = Keeping the space open
other-work = Other work
hours-together = Total
# On a member's first page, after “Volunteer hours:”.
# Variables:
#   $length (String) - How long, in the page's language: “12 hours, 30 minutes”.
hours-this-year = { $length } this year
# On the same page, with a link after it, while somebody waits for their answer.
worked-together-asked = Somebody says you worked together.
answer-them = Answer Them
# For whoever may let people in: a table of every member.
everyones-hours = Everyone's volunteer hours
everyones-hours-lede = Choose a name to see that person's record, or to log hours for them. Only people who can let new members in see this page.

## Referring someone

refer-someone = Refer someone
refer-note = Give someone you vouch for a link; it works once, for 30 days. Whether a referral counts is up to the organization.
# Variables:
#   $day (String) - The last day the link works.
referral-until = Until { $day }
create-referral = Create a Referral Link

## Those who asked to join, for whoever the organization has look them over

# The page's title, in the sidebar too.
applicants = People asking to join
# Variables:
#   $waiting (Number) - How many.
people-waiting = { $waiting ->
    [one] One person is asking to join.
   *[other] { $waiting } people are asking to join.
}
see-applicants = See Who Is Asking

## Those who were invited and have not signed in yet, for whoever lets people in

not-here-yet = Invited, and not here yet
# Variables:
#   $waiting (Number) - How many.
people-not-here = { $waiting ->
    [one] One person who was invited hasn't signed in yet.
   *[other] { $waiting } people who were invited haven't signed in yet.
}
# The same people once they have signed in: what the list says that they are, such as Treasurer, is given where the accounts are kept.
# Variables:
#   $people (Number) - How many.
people-without-position = { $people ->
    [one] One person hasn't been given their position yet.
   *[other] { $people } people haven't been given their positions yet.
}
see-who = See Who
# Over those people.
to-give = Positions to give

## When a member is usually free

# The page's title, in the sidebar too.
when-free = When you're free
when-free-lede = Say once when you can usually come, and meetings and work days can be held when the most people are free.
# Under it: who sees it.
when-free-seen = Nobody sees what you say here. Whoever plans a meeting or a work day is told only how many people are free at each time, and only once three of them have answered.
when-free-on-hold = While your membership is on hold, you're not counted.
# On a member's first page, once what they said is six months old, with the link “Look It Over” after it.
when-free-old = Are you still free at the times you said?
look-it-over = Look It Over
# On their profile: the way there.
say-when-free = Say When You're Free

## Those who help the organization from outside it

# The page's title for whoever lets people in, in the sidebar too, and over their names on every member's first page.
advisors = Advisors
advisors-note = They help from outside the organization. They read what members read and write drafts, and have no vote.
# The first page of one of them.
you-advise = You're an advisor
you-advise-lede = You read what members read and write drafts. Members decide what becomes of them.
# Beside how many were invited and have not signed in yet.
you-keep-list = You can correct this list until somebody who may let people in has signed in.
stop-advising = Stop Advising
stop-advising-note = To become a member, stop advising first, then ask to join.

## Their account, kept by the id service

your-account = Your account

## How this browser shows the site, at the foot of the account menu

language = Language
language-note = For this device only, so you can show a page to someone who reads another. The language you prefer is in your account.
theme = Theme
# Light or dark, as the device is set. The three are side by side: one short word each.
theme-system = Auto
theme-light = Light
theme-dark = Dark

## Name tags, friends, and whom somebody new here met: what the sidebar and a member's first page say of them

# In the sidebar, and over their pages.
friends = Friends
friends-lede = Members you work with, easy to find again. Only the two of you know.
name-tag = Your name tag
name-tag-lede = Whoever scans its code comes to your page. To bring somebody in, hold it up or send them the address.
# On a member's first page: somebody who wants to join says that the two met, and this member is asked. Two buttons answer it.
# Variables:
#   $name (String) - What that person goes by.
did-you-meet = Did you meet { $name }?
# The same of somebody who shared no name.
did-you-meet-somebody = Did you meet somebody who gave no name?
did-you-meet-note = They want to join, and say that you met. With a yes, you referred them. That can't be taken back.
we-met = We Met
we-did-not-meet = We Didn't Meet
# After a yes, in place of the question. Here and below a name is never last: it may end in a full stop of its own.
# Variables:
#   $name (String) - What that person goes by.
you-referred = You referred { $name } for membership.
# The same of somebody who shared no name.
you-referred-somebody = You referred them for membership.
# After a no, in place of the question.
you-did-not-meet = Kept: you didn't meet. They aren't told.
# After an answer to what was taken back since, or answered in another window.
nothing-to-answer = Nothing waits for an answer here any more.
# To whoever said so, for as long as there is no yes.
# Variables:
#   $name (String) - The member they named.
not-confirmed-yet = { $name } hasn't confirmed yet that you met.
# Under it: the name the member is asked by.
# Variables:
#   $yours (String) - What the reader is named as.
named-as = They see { $yours } as your name.
named-nothing = You gave no name.
# A button beside it, and what came of it.
take-back = Take Back
# Variables:
#   $name (String) - The member they named.
taken-back = Taken back. { $name } isn't asked any more.
# On a member's first page, with the link “Answer Them” after it.
friend-asks = Somebody asks to be friends.

## Committees: what the sidebar and a member's first page say of them

# In the sidebar, and over the page.
committees = Committees
committees-lede = What each committee does, and who is on it.
# On the first page of whoever heads a committee, with the link “Answer Them” after it.
# Variables:
#   $asking (Number) - How many.
committee-asks = { $asking ->
    [one] Somebody asks to join a committee.
   *[other] { $asking } people ask to join a committee.
}
# The same, of one person who gave a name.
# Variables:
#   $name (String) - What they go by.
#   $committee (String) - The committee's name, in the organization's own words, without a “the” before it: “Compost Committee”.
committee-asks-name = { $name } asks to join the { $committee }.

## Two members

# Variables:
#   $organization (String) - The organization's name.
guest-lede = { $name } is a member of { $organization }.
# The same, where the organization's name is not known.
guest-lede-here = { $name } is a member here.
# To their name tag, with a large code to hold up to somebody.
show-your-code = Show Your Code
log-together = Log Hours Together
add-friend = Add as a Friend
not-now = Not Now
you-are-friends = You're friends.
you-asked = You asked { $name } to be friends.
asks-you = { $name } asks to be friends.
end-friendship = End Friendship

## Somebody's page, from the list or at the address on their name tag

about = About
add-to-profile = Add to Your Profile
can-help-with = Can help with
change-profile = Change Your Profile
# Where there is only their name.
nothing-yet = This member hasn't added anything else yet.
their-notice-day = Ask on the day
notice-needed = Notice needed
their-notice-week = About a week
their-notice-weeks = Three weeks or more
# A part of the page for whoever may let people in: how the membership stands, and what the others are not shown.
only-confirmers = Only for people who can let new members in
only-confirmers-note = Other members don't see this part.
takes-part = Likes to take part
theirs-on-hold = This membership is on hold. Only people who can let new members in see this page.
their-way-computer = On a computer
their-way-paper = On paper
their-way-phone = On a phone
their-way-talking = By talking it over
# On their own page.
yours = This is your page, as the member list shows it.
yours-only-name = The member list shows only this name.

## The page at a name tag's address, for anybody who is no member

# A button. They then sign in or sign up.
i-met = I Met { $name }
# Under the button, for somebody who is not signed in.
# Variables:
#   $name (String) - The member whose tag it is.
i-met-note = To join, say who brought you. You sign in or sign up next. { $name } is then asked to confirm that you met, and sees the name you go by here: your preferred name, or your legal name if you have none.
# The same for somebody who is. One of the next two follows it.
# Variables:
#   $name (String) - The member whose tag it is.
i-met-note-signed-in = To join, say who brought you. { $name } is asked to confirm that you met.
# Variables:
#   $name (String) - The member whose tag it is.
#   $yours (String) - What the reader goes by here.
they-see-name = { $name } will see { $yours } as your name.
# Variables:
#   $name (String) - The member whose tag it is.
they-see-no-name = { $name } will see that you gave no name.
# After it, where the reader has no preferred name. The links “Go to Your Account” and “Check Again” follow.
that-is-legal-name = That's the legal name in your account. To go by another here, add a preferred name there, then check again.
# Beside it, a link to sign in.
already-member = Sign In as a Member
# In place of the button.
too-many = Three members haven't confirmed yet that you met. Once one of them does, or you take one back, you can name another.
enough-named = You have named ten members in the last 60 days. You can name another once the first of those is 60 days ago.
how-to-join = See How to Join
# For an address that leads to nobody.
nobody = Nobody goes by this here
nobody-note = Check the address, or ask whoever gave it to you.
go-to-members = Go to Members

## Dues, status and roles, and reminders

dues = Dues
dues-lede = What this year's dues are, and what is recorded of yours. No money is paid here.
everyones-dues = Everyone's dues
everyones-dues-lede = Who has paid, for the people who keep this record. Nobody else sees it.
see-totals = See Without Names
see-everyones-dues = See Everyone's Dues
# How somebody's dues stand. Never as a debt: no word here shames anybody.
dues-paid = Paid
dues-part = Partly paid
dues-arranged = Another arrangement
# Nothing is asked of them this year.
dues-waived = Not asked for
dues-none = Nothing recorded yet
# Each part is paid whose month is over, of dues that are paid in parts.
dues-so-far = Paid so far
# Some of the parts are settled, and none of those by paying: they were not asked for, or something else was agreed.
dues-settled = Partly settled
# Variables:
#   $done (Number) - How many parts are settled.
#   $all (Number) - How many there are.
parts-of = { $done } of { $all } parts
# The page about what a member is here, and what changed of it.
your-status = Your status
your-status-lede = What you are in the organization, and each time that changed.
see-your-status = See Your Status
send-reminder = Send a Reminder
# What a member is reminded of on their first page: whoever sends it picks one of three. Kind, and never a demand.
remind-hours-gentle = Not all of this year's volunteer hours are written down yet. If you have done some, log them. If not, come along whenever it suits you.
remind-hours-talk = If it's hard to find the time for volunteer hours, tell us. We can find something that fits.
remind-hours-thanks = Not all of this year's volunteer hours are written down yet. If you have done some, log them. Thank you for everything you do.
remind-dues-gentle = We have nothing written down for this year's dues yet. If you have paid, tell whoever keeps the record.
# The same, where something is written down already.
remind-dues-gentle-some = Not all of this year's dues are written down yet. If you have paid more, tell whoever keeps the record.
remind-dues-talk = If this year's dues are hard to pay, tell us. We can work something out.
remind-dues-thanks = We have nothing written down for this year's dues yet. If you have paid, tell whoever keeps the record. Thank you for everything you do.
# The same, where something is written down already.
remind-dues-thanks-some = Not all of this year's dues are written down yet. If you have paid more, tell whoever keeps the record. Thank you for everything you do.
# Where whoever sent it wrote a line of their own, on the first page: that in place of the words above. All of it is on the page of reminders.
# Variables:
#   $line (String) - What they wrote: “We are at the gate every Sunday”.
remind-hours-line = Volunteer hours: “{ $line }”
# The same, of dues.
# Variables:
#   $line (String) - What they wrote.
remind-dues-line = Dues: “{ $line }”
# To that page, from there.
read-it = Read It
# The reminder goes from the page, and doesn't come back.
put-away = Put Away
# With a link after it to the terms of membership.
who-asks = The organization decides what it asks.
# Variables:
#   $day (String) - Today: “December 24, 2026”.
as-of = As of { $day }
# Over the columns of the table.
name = Name
day-unread = Enter the day again.
# Variables:
#   $year (String) - The first year there is.
day-long-ago = Enter a day in { $year } or later.
day-future = That day hasn't come yet. Enter today or an earlier day.
address-unread = Enter the whole email address, such as ana@example.com.
unchecked = What your organization asks can't be checked right now. Try again later.
# In place of their words, where they say no and give none.
no-reason = The documents say no. They don't say why.
# Over those that hours have nothing to do with, as coming to meetings.
not-kept = Also asked, but not kept here
# Beside a bar that fills up.
# Variables:
#   $done (String) - How long so far: “12 hours, 30 minutes”.
#   $needed (String) - How long is asked.
so-far = { $done } of { $needed }
# Over links to them.
other-years = Other years
change-status = Change Status or Committees
# Variables:
#   $names (String) - Who can, joined as a list with “or”.
others-can = Nobody changes their own status. { $names } can change yours.
nobody-else-can = Nobody changes their own status, and you're the only one here who can let new members in. Before you step down, someone else needs a position, or to be on a committee, that can.
# The positions somebody holds, as “Treasurer”: who holds which is kept with the accounts, and not here.
positions = Positions
# Variables:
#   $day (String) - A day, in the page's language: “January 12, 2027”.
position-since = Since { $day }
# Variables:
#   $day (String) - A day, in the page's language.
position-until = Term ends { $day }
# In its place once that day is past: they go on until somebody follows them.
# Variables:
#   $day (String) - A day, in the page's language.
position-over = Term ended { $day }
# In place of any, to whoever could let somebody have one.
no-positions = No position yet.
# With the link after it to where they are.
positions-note = Positions are set in your organization's accounts, or decided at a meeting.
see-positions = See Positions
# A link to the minutes of the meeting that decided something.
# Variables:
#   $meeting (String) - What the meeting was called: “Annual meeting”.
decided-at = Decided at: { $meeting }
good-standing = Good standing
good-standing-note = What your organization's documents ask of a member in good standing. Nothing changes by itself.
what-changed = What changed
no-changes-yet = Nothing has changed yet.
# Each has a status after it: “Status before: Probationary”, “Status now: Active”.
status-was = Status before:
status-now = Status now:
# In place of the status before, for somebody whom a meeting accepted.
became-a-member = Became a member
# After “Status now: Suspended”: the day it ends by itself.
# Variables:
#   $day (String) - “January 12, 2027”.
until-day = Until { $day }
# Under what changed, where a meeting was heard of only once the suspension it decided on was over.
# Variables:
#   $from (String) - The day of the meeting: “January 12, 2027”.
#   $until (String) - The day it ended.
suspension-was = The suspension was from { $from } to { $until }, and is over.
# Variables:
#   $roles (String) - One or more, in the organization's own words.
roles-added = New role: { $roles }
# Variables:
#   $roles (String) - One or more, in the organization's own words.
roles-taken = No longer: { $roles }
# Variables:
#   $name (String) - Who changed it.
#   $day (String) - When.
changed-by = { $name }, { $day }
# Of a change that nobody here made: a member is told by whom, or by what.
# Variables:
#   $day (String) - When.
changed-by-operator = Whoever runs this service, { $day }
# Variables:
#   $day (String) - When.
changed-by-list = From the list the organization started with, { $day }
# Of a position that was given or ended where the accounts are kept.
# Variables:
#   $day (String) - When.
changed-in-accounts = In your organization's accounts, { $day }
# Of a committee that is over, and so nobody is on it any more.
# Variables:
#   $day (String) - When.
changed-by-documents = It's no longer in your organization's documents, { $day }
# Of a committee that whoever is reading joined or left.
# Variables:
#   $day (String) - When.
changed-by-you = By you, { $day }
# The same of somebody else.
# Variables:
#   $day (String) - When.
changed-by-member = By the member, { $day }

## A member's first page, and the pages of what is new: what waits for them, and what was done

# The page's title, in the sidebar too.
home = Home
# For whoever keeps the record of dues: members who asked them for another arrangement.
# Variables:
#   $asking (Number) - How many.
dues-asks = { $asking ->
    [one] One member wrote about their dues.
   *[other] { $asking } members wrote about their dues.
}
see-dues-asks = Read What They Wrote
# What the service with the organization's rules is called.
app-procedure = Procedures
# Over what waits for them and what was done lately: on the first page, and of the page with all of it. Then its three parts, each a tab and a page.
events = What's new
events-all = All
reminders = Reminders
activity = Activity
# To the page with all of it.
show-more = Show More
# The same, of what waits for them, where there are more than a few.
# Variables:
#   $count (Number) - How many there are.
show-all-reminders = Show All { $count }
# Where there is nothing of either.
nothing-waits = Nothing waits for you.
no-activity-yet = When you or the others volunteer, it shows here.
# In that list, where something of it can't be looked up.
cannot-show = Something is missing here. Load the page again soon.
# In that list, with the way to the service that has them.
rules-changed = A new version of your organization's rules is in force.
# Under what was done, on its page: to what was done before, from there back to the last, and over what is not the last.
show-older = Show Older
back-to-newest = Back to the Newest
# Variables:
#   $day (String) - The last day there is anything of: “May 19, 2026”.
up-to = Up to { $day }
# Under the oldest there is.
that-is-all = That's everything from the last three months.

## The same first page: what there is to look at, and how to put it on a phone

# Over a line of everybody's, by month.
everybodys-hours = Everybody's volunteer hours
# Under it: of a few, or to the minute, somebody could work out whose hours they are.
# Variables:
#   $step (String) - “5 hours”.
#   $few (Number) - 5.
everybodys-note = The last twelve months that are over, each rounded to { $step }. A gap is a month with very few hours, or with hours from fewer than { $few } members.
# In place of the line, while there is hardly anything to draw.
# Variables:
#   $few (Number) - 5.
too-few-months = Once { $few } members or more log volunteer hours for a few months, a chart of everybody's shows here.
# Over everybody's in the table, which are rounded.
column-about-hours = Hours, about
# Over their own, by month.
your-hours = Your hours
# Before each of everybody’s lengths of time, which are rounded.
# Variables:
#   $length (String) - How long: “120 hours”.
about-length = about { $length }
no-hours-yet = You haven't logged any volunteer hours this year yet.
# Over a bar for each month.
# Variables:
#   $month (String) - “March”.
#   $length (String) - How long: “12 hours”.
your-busiest = Your busiest month: { $month }, { $length }
# The same of everybody's together.
# Variables:
#   $month (String) - “March”.
#   $length (String) - How long: “120 hours”.
their-busiest = Everybody's busiest month: { $month }, { $length }
# Over the columns of the same as a table, which these two open and close.
column-month = Month
column-hours = Hours
show-table = Show as a Table
hide-table = Hide the Table
# Over a table of the last things they logged themselves, and its columns.
your-latest-hours = Your latest hours
column-day = Day
column-what = What
column-how-long = How long
# Under it.
see-all-your-hours = See All Your Hours
# For whoever keeps the record of dues: over how many members have paid, and so on.
dues-this-year = Everyone's dues this year
# The people, not this service: over how many of them there are.
the-members = Members
members-now = Members now
joined-this-year = Joined this year
see-member-list = See the Member List
# In the list of what was done lately, from here to the note under it: what they logged themselves.
# Variables:
#   $length (String) - How long: “2 hours, 30 minutes”.
#   $what (String) - What they wrote of it: “Watered the beds”.
#   $gender (String) - Whose it is.
you-logged = You logged { $length }: { $what }
# Of what somebody who may let people in logged for them.
# Variables:
#   $length (String) - How long: “2 hours, 30 minutes”.
#   $what (String) - What was done: “Watered the beds”.
logged-for-you = { $length } logged for you: { $what }
# Of others, whose names are before it in bold: “Maya Ortiz volunteered: Watered the beds”.
# Variables:
#   $what (String) - What they wrote of it.
#   $people (Number) - How many they are.
volunteered = volunteered: { $what }
# In place of the name, for somebody who gave none.
another-member = Another member
# After the names there are, as the last of them: “Kofi, Oswald, and 8 others”.
# Variables:
#   $others (Number) - How many more there are.
others = { $others ->
    [one] one other
   *[other] { $others } others
}
# Under what they logged themselves.
# Variables:
#   $name (String) - Whom they worked with: “Kofi, Oswald, and 8 others”.
#   $people (Number) - How many those are.
together-with = Together with { $name }
# The same, where that member doesn't show it.
together-with-another = Together with another member
# Under the list, with a link to their profile after it.
lately-note = Of the others, you see only those who chose to show what they volunteer for. You can too.
# What is under it is folded away: how to put this site among the apps of a device.
on-your-phone = Put this on your phone
on-your-phone-note = It's then among your apps, on a phone or a computer, and opens in a window of its own.
on-iphone = iPhone or iPad
# The words in quotes are the phone's own, in the language it is set to.
on-iphone-how = In Safari, tap Share, then “Add to Home Screen”, then “Add”.
on-android = Android
on-android-how = In Chrome, open the menu with the three dots, then tap “Add to Home screen”, then “Install”.
on-computer = Computer
on-computer-how = In Chrome or Edge, press the install button at the end of the address bar. In Safari on a Mac, open the File menu, then choose “Add to Dock”.
# Where the browser offers to do it.
install = Install
installed = Done. It's among your apps now.
