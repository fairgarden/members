# METADATA
# title: "The membership application"
# description: >-
#   Everybody who wants to join is asked the same things,
#   and knows what they agree to.
# related_resources:
#   - ref: "file://./page.md"
#     description: "The words it is read from, as adopted: binding"
#   - ref: "file://./comments.md#the-membership-application"
#     description: "How it reads them, and why: not binding"
# custom:
#   policy:
#     id: "membership-application"
#     title: "The membership application"
#     comments: "file://./comments.md#the-membership-application"
#     kind: "statement"
#     topic: "membership"
#     terms:
#       - id: "phone"
#         label: "What is your phone number?"
#         type: "question"
#         value: "phone"
#         optional: true
#       - id: "was-referred"
#         label: "Did a member tell you about us?"
#         type: "question"
#         value: "yes-no"
#       - id: "who-referred"
#         label: "Who was it?"
#         type: "question"
#         value: "line"
#         optional: true
#         when: {question: "was-referred", is: ["yes"]}
#       - id: "why-join"
#         label: "Why do you want to be a member?"
#         type: "question"
#         value: "paragraph"
#         help: "A sentence or two is enough."
#       - id: "most-interested"
#         label: "Which of these interests you most?"
#         type: "question"
#         value: "one"
#         options:
#           - {id: "gardening", label: "Gardening"}
#           - {id: "building", label: "Building things"}
#           - {id: "not-sure", label: "I’m not sure"}
#       - id: "skills"
#         label: "What else are you good at?"
#         type: "question"
#         value: "several"
#         optional: true
#         options:
#           - {id: "office-work", label: "Office work"}
#           - {id: "the-accounts", label: "The accounts"}
#           - {id: "grant-writing", label: "Writing for grants"}
#       - id: "comes-to-meetings"
#         label: "I understand that members come to the meeting each month."
#         type: "question"
#         value: "agree"
package handbook["maple-street-community-garden"].policies["membership-application"]

import rego.v1

# METADATA
# title: "The membership application"
# description: >-
#   Thank you for wanting to join. Living near the garden is **not** needed.
#
#
#   About you
#
#   - What is your phone number? (can be left empty)
#
#   - Did a member tell you about us? (yes or no)
#
#   - Who was it? (can be left empty; asked only after “yes” to “Did a member
#   tell you about us?”)
#
#   - Why do you want to be a member? A sentence or two is enough.
#
#   - Which of these interests you most? (Gardening, Building things,
#   or I’m not sure)
#
#   - What else are you good at? (any of Office work, The accounts,
#   and Writing for grants; can be left empty)
#
#
#   What members agree to
#
#   - I understand that members come to the meeting each month.
#   (has to be agreed to)
# entrypoint: true
# custom:
#   kind: statement
#   topic: "membership"
#   terms:
#     - "phone"
#     - "was-referred"
#     - "who-referred"
#     - "why-join"
#     - "most-interested"
#     - "skills"
#     - "comes-to-meetings"
#   standard: "membership.fairgarden.org/policies/application"
decision := {"statement": statement, "terms": terms, "form": form, "unanswered": unanswered}

# What it says, in words.
# METADATA
# description: >-
#   Thank you for wanting to join. Living near the garden is **not** needed.
#
#
#   About you
#
#   - What is your phone number? (can be left empty)
#
#   - Did a member tell you about us? (yes or no)
#
#   - Who was it? (can be left empty; asked only after “yes” to “Did a member
#   tell you about us?”)
#
#   - Why do you want to be a member? A sentence or two is enough.
#
#   - Which of these interests you most? (Gardening, Building things,
#   or I’m not sure)
#
#   - What else are you good at? (any of Office work, The accounts,
#   and Writing for grants; can be left empty)
#
#
#   What members agree to
#
#   - I understand that members come to the meeting each month.
#   (has to be agreed to)
statement := said.description if said := rego.metadata.rule()

# What it settles.
# METADATA
# custom:
#   terms:
#     phone:
#       asks: "What is your phone number?"
#       answer: "phone"
#       required: false
#     "was-referred":
#       asks: "Did a member tell you about us?"
#       answer: "yes-no"
#       required: true
#     "who-referred":
#       asks: "Who was it?"
#       answer: "line"
#       required: false
#       when: {question: "was-referred", is: ["yes"]}
#     "why-join":
#       asks: "Why do you want to be a member?"
#       answer: "paragraph"
#       required: true
#       help: "A sentence or two is enough."
#     "most-interested":
#       asks: "Which of these interests you most?"
#       answer: "one"
#       required: true
#       options:
#         - {id: "gardening", label: "Gardening"}
#         - {id: "building", label: "Building things"}
#         - {id: "not-sure", label: "I’m not sure"}
#     skills:
#       asks: "What else are you good at?"
#       answer: "several"
#       required: false
#       options:
#         - {id: "office-work", label: "Office work"}
#         - {id: "the-accounts", label: "The accounts"}
#         - {id: "grant-writing", label: "Writing for grants"}
#     "comes-to-meetings":
#       asks: "I understand that members come to the meeting each month."
#       answer: "agree"
#       required: true
terms := said.custom.terms if said := rego.metadata.rule()

# The form, from the top of the page to its foot.
form := [
	{"words": "Thank you for wanting to join. Living near the garden is **not** needed."},
	{"heading": "About you"},
	{"question": "phone"},
	{"question": "was-referred"},
	{"question": "who-referred"},
	{"question": "why-join"},
	{"question": "most-interested"},
	{"question": "skills"},
	{"heading": "What members agree to"},
	{"question": "comes-to-meetings"},
]

# The questions that need an answer and have none, of those that are asked.
unanswered contains id if {
	some id, question in terms
	question.required
	is_asked(question)
	not id in answered
}

is_asked(question) if not question.when

is_asked(question) if input.facts[question.when.question] in question.when.is

# The questions that have one, each as it is answered.
answered contains id if {
	some id, question in terms
	is_answer(question, input.facts[id])
}

is_answer(question, said) if {
	question.answer in {"line", "paragraph", "phone", "address"}
	is_string(said)
	said != ""
}

is_answer(question, said) if {
	question.answer == "yes-no"
	said in {"yes", "no"}
}

is_answer(question, "yes") if question.answer == "agree"

is_answer(question, said) if {
	question.answer == "one"
	some option in question.options
	option.id == said
}

is_answer(question, said) if {
	question.answer == "several"
	some option in question.options
	option.id in said
}
