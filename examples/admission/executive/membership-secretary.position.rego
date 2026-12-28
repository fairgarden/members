# METADATA
# title: "Membership Secretary"
# custom:
#   position:
#     id: "membership-secretary"
#     title: "Membership Secretary"
#     "on": ["officers"]
package handbook["maple-street-community-garden"].positions["membership-secretary"]

import rego.v1

# The position, as the METADATA above says it.
record := found if {
	some entry in rego.metadata.chain()
	found := entry.annotations.custom.position
}

id := record.id
title := record.title
on := record.on
