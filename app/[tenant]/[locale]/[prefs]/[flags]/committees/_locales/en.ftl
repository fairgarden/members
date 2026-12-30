# The committees: what each does, who is on it, and how somebody comes to be on it.

# Over what the organization's documents want of a member first, each in their own words, which speak of any member: “They come to one of its meetings first.”
ask-first = Before a member joins a committee
# Over why the documents don't let this member join one, each reason in their own words.
not-yet = You can't join a committee yet.
unchecked = Whether you can join a committee can't be checked right now. Try again later.
# For a member who may not see the list of members.
no-names = You can't see the member list, so no names are shown here.

# At the end of the page, with a link to the documents.
who-decides = The organization decides which committees there are, and how people join them.

## One committee, to somebody on it

yours = You're on this committee.
# Variables:
#   $day (String) - A day, in the page's language: “May 3, 2027”.
yours-since = You've been on this committee since { $day }.
you-head = You head this committee.
you-hold = You hold a position on this committee.
# After either of those two: a position is not given up on this page. The first where the organization's meetings are kept in the Meetings app, the second where they aren't, and somebody writes down who holds which position.
ends-at-meeting = To step down, tell the others at a meeting.
ends-by-keeper = To step down, tell whoever keeps the positions.

## One committee: who is on it, and how to join

# A title over the name of whoever heads the committee.
head = Head
nobody-heads-it = Nobody yet
# A title over everybody else's names.
members = Members
nobody-on-it = Nobody yet
# The reader's own name, among the others.
# Variables:
#   $name (String) - What they go by.
name-you = { $name } (you)
# A title over the day a committee meets by itself, as the organization's documents have it.
when-it-meets = When it meets
# “The first Monday of every month, 6:30 – 7:30 PM”, or “Every Saturday”. The day, which of them in the month, and how often are for each language to put together as it does.
# Variables:
#   $often (String) - How often: `weekly`; `twice-a-month`, on the first and third or the second and fourth; `monthly`; `every-two-months`; `quarterly`; or `yearly`. Every other month begins with January, a quarter's is its first month, and a year's is January.
#   $week (String) - Which of the month: `first` to `fourth`, `last`, `first-and-third` or `second-and-fourth`, or `none` for `weekly`.
#   $day (String) - The day of the week: `monday` to `sunday`.
#   $time (String) - At what time, in the page's language: “6:30 – 7:30 PM”, or “6:30 PM”; or `none`.
meets = { $week ->
    [first] The first
    [second] The second
    [third] The third
    [fourth] The fourth
    [first-and-third] The first and third
    [second-and-fourth] The second and fourth
    [none] Every
   *[last] The last
} { $day ->
    [monday] Monday
    [tuesday] Tuesday
    [wednesday] Wednesday
    [thursday] Thursday
    [friday] Friday
    [saturday] Saturday
   *[sunday] Sunday
}{ $often ->
    [weekly] {""}
    [every-two-months] {" "}of every other month, starting in January
    [quarterly] {" "}of January, April, July, and October
    [yearly] {" "}of January, once a year
   *[monthly] {" "}of every month
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = How to join
by-yourself = Any member can join.
by-head = Ask, and its head decides.
# Where nobody heads the committee.
by-list = Ask, and someone who can let new members in decides.
by-vote = The committee votes. Come to one of its meetings and ask.
# Where the documents don't say.
by-asking = Ask its head.
by-asking-officer = Ask an officer.
# Of one that is called what an office is: “Board of Directors”.
by-office = It has the name of an office, so nobody joins it here.
# After any of those: what joining takes on. When the meetings are is said just over it.
means-meetings = Being on a committee means coming to its meetings.
see-meetings = See Meetings
join = Join
ask-to-join = Ask to Join
ask-again = Ask Again
# For somebody who asked, and has no answer yet.
take-back = Take Back My Request
you-asked = You asked to join. Nobody has answered yet.
you-asked-no = You asked to join, and the answer was no for now.

## Who asks to join, for whoever answers them

who-asks = Who asks to join
# Over what the documents want of somebody first, in their own words.
make-sure = Before you say yes
# Over why the documents don't let that member join, in their own words.
cannot-join = They can't join yet:
let-in = Add to the Committee

## Leaving one

leave = Leave
# The title of the question.
# Variables:
#   $committee (String) - The committee's name, in the organization's own words: “Tool Committee”.
leave-question = Leave { $committee }?
leave-note = If you do something for the committee, tell the others first.
# After it, how somebody comes back.
# Variables:
#   $joining (String) - `open`, `head` or `vote`, as the documents have people join it, or `unsaid` where they don't say.
leave-back = { $joining ->
    [open] You can join again any time.
    [head] To come back, you have to ask again.
    [vote] To come back, the committee has to vote.
   *[unsaid] To come back, you have to ask.
}
# In place of the two before: whoever would leave is the last who can let new members in, by being on this committee.
leave-last = You're the only one here who can let new members in, and you can because you're on this committee. Before you leave it, someone else has to join.
stay = Stay on It
