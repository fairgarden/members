ask-first = Avant qu’un membre rejoigne un comité
not-yet = Vous ne pouvez pas encore rejoindre un comité.
unchecked = Impossible de vérifier pour le moment si vous pouvez rejoindre un comité. Réessayez plus tard.
no-names = Vous ne pouvez pas voir la liste des membres : aucun nom n’est donc affiché ici.
who-decides = L’organisation décide quels comités existent et comment on les rejoint.
yours = Vous faites partie de ce comité.
yours-since = Vous faites partie de ce comité depuis le { $day }.
you-head = Vous dirigez ce comité.
you-hold = Vous avez une fonction dans ce comité.
ends-at-meeting = Pour quitter cette fonction, prévenez les autres lors d’une réunion.
ends-by-keeper = Pour quitter cette fonction, prévenez la personne qui tient la liste des fonctions.
head = Direction
nobody-heads-it = Personne pour le moment
members = Membres
nobody-on-it = Personne pour le moment
name-you = { $name } (vous)
when-it-meets = Quand il se réunit
meets = { $often ->
    [weekly]
        Tous les { $day ->
            [monday] lundis
            [tuesday] mardis
            [wednesday] mercredis
            [thursday] jeudis
            [friday] vendredis
            [saturday] samedis
           *[sunday] dimanches
        }
   *[other]
        { $week ->
            [first] Le premier
            [second] Le deuxième
            [third] Le troisième
            [fourth] Le quatrième
            [first-and-third] Le premier et le troisième
            [second-and-fourth] Le deuxième et le quatrième
           *[last] Le dernier
        } { $day ->
            [monday] lundi
            [tuesday] mardi
            [wednesday] mercredi
            [thursday] jeudi
            [friday] vendredi
            [saturday] samedi
           *[sunday] dimanche
        }{ $often ->
            [every-two-months] {" "}du mois, tous les deux mois à partir de janvier
            [quarterly] {" "}de janvier, avril, juillet et octobre
            [yearly] {" "}de janvier, une fois par an
           *[monthly] {" "}de chaque mois
        }
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = Comment le rejoindre
by-yourself = Tout membre peut le rejoindre.
by-head = Demandez, et la personne qui le dirige décide.
by-list = Demandez, et une personne qui peut admettre de nouveaux membres décide.
by-vote = Le comité vote. Venez à l’une de ses réunions et demandez.
by-asking = Demandez à la personne qui le dirige.
by-asking-officer = Demandez à une personne du bureau.
by-office = Il porte le nom d’une fonction : personne ne le rejoint ici.
means-meetings = Faire partie d’un comité, c’est venir à ses réunions.
see-meetings = Voir les réunions
join = Rejoindre
ask-to-join = Demander à rejoindre
ask-again = Demander à nouveau
take-back = Retirer ma demande
you-asked = Vous avez demandé à rejoindre ce comité. Personne n’a encore répondu.
you-asked-no = Vous avez demandé à rejoindre ce comité, et la réponse est non pour le moment.
who-asks = Qui demande à rejoindre
make-sure = Avant de dire oui
cannot-join = Cette personne ne peut pas encore le rejoindre :
let-in = Ajouter au comité
leave = Quitter
leave-question = Quitter { $committee } ?
leave-note = Si vous faites quelque chose pour le comité, prévenez d’abord les autres.
leave-back = { $joining ->
    [open] Vous pourrez le rejoindre à nouveau quand vous voudrez.
    [head] Pour revenir, il faudra demander à nouveau.
    [vote] Pour revenir, il faudra un vote du comité.
   *[unsaid] Pour revenir, il faudra demander.
}
leave-last = Vous êtes la seule personne ici à pouvoir accueillir de nouveaux membres, et vous le pouvez parce que vous êtes dans ce comité. Pour le quitter, il faut d’abord qu’une autre personne le rejoigne.
stay = Rester
