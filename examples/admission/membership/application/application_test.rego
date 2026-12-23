package handbook.club.policies.application_test

import data.handbook.club.policies.application
import rego.v1

answered := {
	"was-referred": "no",
	"why-join": "I like to be outside.",
	"most-interested": "gardening",
	"comes-to-meetings": "yes",
}

test_asks_nothing_more_once_all_it_needs_is_answered if {
	application.decision.unanswered == set() with input.facts as answered
}

test_says_what_is_left if {
	{"was-referred", "why-join", "most-interested", "comes-to-meetings"} == application.decision.unanswered with input.facts as {}
}

test_takes_no_answer_there_is_not_to_pick if {
	{"most-interested"} == application.decision.unanswered with input.facts as object.union(answered, {"most-interested": "swimming"})
}

test_takes_nothing_but_yes_to_what_has_to_be_agreed_to if {
	{"comes-to-meetings"} == application.decision.unanswered with input.facts as object.union(answered, {"comes-to-meetings": "no"})
}
