hours-in-year = Heures de bénévolat en { $year }
other-years = Autres années

## How the hours stand against what the organization's documents ask

what-is-asked = Ce que demande votre organisation
so-far = { $done } sur { $needed }
so-far-alone = { $done } jusqu’ici
over = C’est plus que ce qui est demandé.
depends-on = Cela dépend aussi d’une chose qui n’est pas conservée ici : { $facts }.
depends-on-something = Cela dépend aussi d’une chose qui n’est pas conservée ici.
no-reason = Les documents disent non. Ils ne disent pas pourquoi.
hours-asked = Les heures demandées
not-kept = Également demandé, mais pas conservé ici
not-kept-note = On ne peut pas voir ici si vous l’avez fait.
not-kept-note-theirs = On ne peut pas voir ici si cette personne l’a fait.
who-asks = L’organisation décide de ce qu’elle demande.
unchecked = Impossible de vérifier pour l’instant ce que demande votre organisation. Réessayez plus tard.

## What somebody is asked, whom another member says was there

worked-together = Avez-vous travaillé ensemble ?
they-say = { $name } dit que vous avez travaillé ensemble le { $day }.
somebody-says = Un autre membre dit que vous avez travaillé ensemble le { $day }.
change-length-note = Êtes-vous resté plus longtemps, ou moins ? Modifiez d’abord la durée.
add-to-mine = Ajouter à mes heures
was-not-there = Je n’étais pas là
added = Ajouté à vos heures.
not-added = Rien n’a été noté pour vous.
already-added = Vous aviez déjà ajouté cela à vos heures.

## The form

log-hours = Noter des heures de bénévolat
what = Qu’avez-vous fait ?
what-they-did = Qu’a fait cette personne ?
what-note = Par exemple : Arrosé les parterres et balayé l’allée
hours = Heures
minutes = Minutes
day = Jour
start = Heure de début
kind = Quel type de travail était-ce ?
other-work-note = Nettoyage, réparations, organisation, travail d’un comité ou aide lors d’un événement.
keeping-open-note = Être là pour que d’autres puissent entrer.
who-was-there = Qui était avec vous ?
who-was-there-note = La question est posée à chaque personne sur sa propre page. Rien n’est noté pour quelqu’un qui ne dit pas oui.
save-hours = Enregistrer les heures
save-changes = Enregistrer les modifications
logged = { $asked ->
    [0] C’est noté.
    [one] C’est noté. On demande à une personne si elle était avec vous.
   *[other] C’est noté. On demande à { $asked } personnes si elles étaient avec vous.
}
logged-in = C’est avec vos heures de { $year }.
changed = Cette entrée a été modifiée ailleurs après l’ouverture de cette page.
gone = Cette entrée n’existe plus ou ne compte plus : rien n’a donc été enregistré.
sent-before = Cette entrée avait déjà été enregistrée, puis elle a été modifiée, supprimée ou retirée du compte : rien n’a donc été enregistré cette fois. Pour la noter comme une nouvelle entrée, enregistrez de nouveau.
on-hold = Tant que votre adhésion est en suspens, vous ne pouvez pas noter d’heures. Ce que vous avez noté avant est toujours là.
day-missing = Indiquez le jour.
day-unread = Indiquez de nouveau le jour.
day-long-ago = Indiquez un jour de { $year } ou d’après.
day-future = Ce jour n’est pas encore arrivé. Indiquez aujourd’hui ou un jour précédent.
start-unread = Indiquez de nouveau l’heure de début, ou laissez-la vide.
start-future = Cette heure de début n’est pas encore arrivée. Indiquez-en une plus tôt.
length-missing = Indiquez combien de temps cela a pris.
length-unread = Indiquez la durée par un nombre, comme 2 ou 1,5.
length-too-long = Indiquez 24 heures au plus. Notez le reste un autre jour.
length-past-midnight = Cela dépasse minuit. Notez au jour suivant ce qui est venu après minuit.
length-future = Ce n’est pas encore terminé. Indiquez une durée plus courte, ou notez-le plus tard.
what-missing = Écrivez ce qui a été fait.

## What was logged, by month, newest first

what-you-logged = Ce que vous avez noté
what-was-logged = Ce qui a été noté
nothing-yet = Rien n’est encore noté cette année. Commencez par le formulaire.
nothing-then = Rien n’a été noté.
with = Avec { $name }
with-somebody = Avec un autre membre
logged-by = Noté par { $name }
logged-by-somebody = Noté par une personne qui peut admettre de nouveaux membres
changed-since = Modifié depuis
does-not-count = Ne compte pas
struck-by = { $name } l’a retiré du compte le { DATETIME($struck, dateStyle: "long") } :
struck-by-somebody = Retiré du compte le { DATETIME($struck, dateStyle: "long") } :
put-back-by = { $name } l’a remis dans le compte le { DATETIME($back, dateStyle: "long") }.
put-back-by-somebody = Remis dans le compte le { DATETIME($back, dateStyle: "long") }.
struck-lately = { $struck ->
    [one] Une de vos entrées ne compte plus.
   *[other] { $struck } de vos entrées ne comptent plus.
}
back-lately = { $back ->
    [one] Une de vos entrées compte de nouveau.
   *[other] { $back } de vos entrées comptent de nouveau.
}

## The page of one entry

entry = Heures notées
entry-what = Ce qui a été fait
entry-length = Durée
change-entry = Modifier cette entrée
delete-note = Une entrée supprimée ne compte plus et ne peut pas être rétablie.
delete-entry = Supprimer cette entrée
is-wrong = Y a-t-il une erreur dans cette entrée ?
strike-reason = Pourquoi ne compte-t-elle pas ?
strike-note = L’entrée reste dans le relevé de cette personne, qui voit votre nom et cette raison.
strike = Retirer du compte
reason-missing = Écrivez pourquoi elle ne compte pas.
changed-by-them = Cette entrée a été modifiée après l’ouverture de cette page. Elle est affichée telle qu’elle est maintenant : vérifiez-la d’abord.
should-count = Cette entrée devrait-elle compter finalement ?
put-back-note = Elle compte de nouveau telle qu’elle était. La personne voit votre nom et que vous l’avez remise.
put-back = Compter de nouveau

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Noter des heures à sa place
log-for-them-note = C’est pour un membre qui ne note pas ses propres heures. L’entrée dit que vous l’avez notée, et cette personne peut la modifier ou la supprimer.
theirs-on-hold = Cette adhésion est en suspens : aucune heure ne peut donc y être notée.
name = Nom
open-short = Lieu ouvert
share = La part de cette année
left-first = Les membres à qui il reste quelque chose à faire viennent en premier.
share-unknown = « — » signifie que les heures notées ici ne permettent pas de le savoir.
share-note = La part de cette année ne tient compte que des heures notées ici. Ceci dépend aussi d’une chose qui n’est pas conservée ici :
as-of = Au { $day }
print-note = Pour apporter ce tableau à une réunion, imprimez cette page.
