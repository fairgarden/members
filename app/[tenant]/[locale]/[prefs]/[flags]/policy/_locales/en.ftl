# The page with the terms of membership: what the organization has decided on
# who may join and what a member may expect. The titles and the words of those
# are the organization's own, and are not here.

# Over a list of the organization's policies, each a link to where it is on the page.
contents = Contents
policy-builtin-note = No organization has set terms of its own here. Anyone with a verified email address can join, and a service you share your membership with sees all of it.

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

# Under one of them, for a member: a link to where it is in the organization's documents.
# Variables:
#   $number (String) - Such as “3.2”, or “3.2(1)”.
cited-bylaws = Section { $number } of the bylaws
# Variables:
#   $place (String) - Such as “Joining, 1.2”.
cited-procedures = { $place }, in the policies and procedures
# Variables:
#   $path (String) - The file's path.
read-source = Read { $path }
# Variables:
#   $path (String) - The file's path.
hide-source = Hide { $path }
# The rules a policy is, in Rego, the language a program reads them in: under the policy’s own words.
read-rego = Read the Rego
hide-rego = Hide the Rego
# A label on a file the organization wrote.
layer-organization = The organization’s
# Variables:
#   $name (String) - The package a file came from, with its version when it has one.
layer-from = From { $name }
