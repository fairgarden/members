remind-of-hours = Remind of volunteer hours
remind-of-dues = Remind of dues
remind-lede = A line on their first page, with your name. Nobody else sees it, and they can put it away.
# The same, where a service delivers email.
remind-lede-emailed = A line on their first page, with your name, and an email that says the same. Whoever looks after the organization's deliveries can read that too.
whom = Whom?
choose-somebody = Choose at least one member.
nobody-to-remind = There is nobody to remind now.
# Under “Whom?”, where the documents give no month for the dues.
no-month = The month that dues are due can't be read from your documents here. Look there first. Here is everybody whose dues are not written down as settled: choose yourself whom to remind.
# The same, about volunteer hours.
year-not-over = The year isn't over yet, so nobody here is late. Choose yourself whom to remind.
# After that, where some of them have paid a part.
some-written-down = Whoever has paid a part reads that not all of it is written down yet.
once-a-month = Reminded already this month:
which-words = Which words?
your-line = A line of your own
your-line-note = You can leave this empty. They read it as you write it: on their first page in place of the words you picked, and below those once they open it.
# After that, where a service delivers email.
your-line-emailed = It is in the email as well, so leave out what is only for the two of you.
# Variables:
#   $count (Number) - How many were sent.
reminders-sent =
    { $count ->
        [0] Nobody was reminded.
        [one] One reminder sent.
       *[other] { $count } reminders sent.
    }
