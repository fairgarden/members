# The organization's application, for somebody who wants to join. What it asks
# is in the organization's words.

title = Your application
hand-in = Hand In Your Application
# Under the button.
hand-in-note = Whoever looks over applications here reads your answers, and nobody else does. You can change them until you're a member, or take them back. They're deleted after a year.
# Over the form, for somebody who changes what they handed in.
change-lede = Change what you like, and hand it in again.
# Over the form, when something that needs an answer has none.
# Variables:
#   $left (Number) - How many.
left = { $left ->
    [one] One question still needs an answer.
   *[other] { $left } questions still need an answer.
}
left-note = What you wrote is kept. Each one is marked below.
