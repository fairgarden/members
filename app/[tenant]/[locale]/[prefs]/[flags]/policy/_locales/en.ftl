# The page that shows what the organization's policy says on who may join, and
# what of a membership other services learn. The rules' own titles and
# descriptions are the organization's, in its own words, and are not here.

# The page's title, and the label of the file to download.
policy = Policy
policy-builtin-note = No organization has set a policy here, so the service’s own rules decide.

## When the rules cannot be shown

undisclosed = The rules are held elsewhere.
undisclosed-detail = A policy server makes these decisions, and it does not say what its rules are.
unavailable = The policy could not be read.
unavailable-detail = Until it can, nothing that needs a decision can be done. Try again shortly.
# Where part of it is not for whoever comes by.
withheld = The organization keeps some of its policy to itself, such as its agreements with others. That part is left out here.
# A file holding the rules on this page, which the program that reads such rules opens.
download-policy = Download for Open Policy Agent

## The rules themselves

# Variables:
#   $path (String) - The file's path.
read-source = Read { $path }
# Variables:
#   $path (String) - The file's path.
hide-source = Hide { $path }
# A label on a file the organization wrote.
layer-organization = The organization’s
# Variables:
#   $name (String) - The package a file came from, with its version when it has one.
layer-from = From { $name }
