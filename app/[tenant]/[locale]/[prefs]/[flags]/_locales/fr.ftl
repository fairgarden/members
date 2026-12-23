members = Membres
members-description = Votre adhésion, et ce que vous partagez avec la communauté.

## Said in more than one place

optional = (facultatif)
yes = Oui
no = Non
status-error = Erreur
status-information = Information
status-warning = Attention
saving = Enregistrement…
loading = Chargement…
sign-out = Se déconnecter
read-the-policy = Lire les conditions d’adhésion
policy = Conditions d’adhésion
terms-lede = Qui peut devenir membre, et ce que l’adhésion signifie ici.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Aller au contenu principal
menu = Menu
close = Fermer
account-menu = Compte
site-home = Accueil de { $name }
notifications = Notifications
status-success = Terminé
your-services = Vos services

## Signing in

welcome = Bienvenue
welcome-lede = Connectez-vous pour voir votre adhésion et votre profil.
welcome-referred-lede = Un membre vous invite à nous rejoindre. Connectez-vous pour voir ce qu’il faut pour devenir membre.
sign-in = Se connecter

## What went wrong, above the page

error-title = Cela n’a pas marché.
error-access-denied = Vous avez annulé la connexion.
error-expired = La connexion a pris trop de temps. Réessayez.
error-sign-in-failed = La connexion a échoué. Réessayez.
error-referral-unavailable = Ce lien de recommandation a déjà été utilisé, ou il a expiré. Demandez-en un autre.
error-kept-for-later = Ce que vous avez écrit est conservé. Il n’est pas possible de devenir membre pour le moment : remettez votre demande plus tard.
error-unknown = Un problème est survenu. Réessayez.

## Becoming a member

become-a-member = Devenir membre
join-lede = { $status ->
    [probationary] Vous pouvez devenir membre dès maintenant, avec une période d’essai.
   *[active] Vous pouvez devenir membre dès maintenant.
}
join-blocked-lede = Avant de pouvoir devenir membre :
join-email-unverified = Confirmez votre adresse e-mail : ouvrez le lien que nous vous avons envoyé. Vous pouvez en demander un autre depuis votre compte.
join-email-unshared = Partagez votre adresse e-mail avec Membres, pour que nous puissions vous écrire.
referred-by = { $name } vous recommande.
referred-by-someone = Un membre vous recommande.
join = Devenir membre
share-more = Partager plus d’informations avec Membres
go-to-account = Aller à votre compte
check-again = Vérifier à nouveau
check-again-note = Vous avez changé quelque chose dans votre compte ? Vérifiez à nouveau pour que le service Membres voie le changement.
who-may-join = L’organisation décide qui peut devenir membre.
signed-in-as = { $gender ->
    [female] Vous êtes connectée avec le compte { $who }.
    [male] Vous êtes connecté avec le compte { $who }.
   *[other] Vous utilisez le compte { $who }.
}

## Membership

join-asks-lede = Voici ce qu’il faut pour devenir membre ici.
requirement-done = Fait
requirement-left = À faire
ask-to-join = Demander à devenir membre
ask-to-join-note = Une personne de l’organisation passe ensuite ces points en revue avec vous et indique ceux qui sont faits. Quand tout est fait, vous devenez membre.
asked-to-join = Vous avez demandé à devenir membre le { DATETIME($applied, dateStyle: "long") }.
asked-to-join-note = Une personne de l’organisation indique au fur et à mesure ce qui est fait. Quand tout est fait, vous devenez membre.
who-to-ask = À qui s’adresser : { $who }.
add-referral = Ajouter sa recommandation
withdraw-request = Retirer ma demande
turned-down = Votre demande n’a pas été acceptée. Cela a été décidé le { DATETIME($declined, dateStyle: "long") }.
turned-down-note = Vous pouvez refaire une demande.
joining-unavailable = Il n’est pas possible de devenir membre pour le moment. Réessayez plus tard.
membership = Adhésion
member-status-probationary = En période d’essai
member-status-active = { $gender ->
    [female] Active
    [male] Actif
   *[other] Adhésion active
}
member-status-lapsed = Adhésion expirée
member-status-suspended = { $gender ->
    [female] Suspendue
    [male] Suspendu
   *[other] Adhésion suspendue
}
membership-status = Statut
member-since = Membre depuis
member-roles = Rôles
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Les services avec lesquels vous partagez votre adhésion voient cette information et votre surnom.

## Their profile

your-profile = Votre profil
nickname = Surnom
about-you = À propos de vous
about-you-note = Les autres membres voient ceci.
save-profile = Enregistrer le profil
saved = C’est enregistré.
save-failed = L’enregistrement a échoué.
session-ended = Votre session est terminée. Reconnectez-vous.

## Referring someone

refer-someone = Recommander quelqu’un
refer-note = Donnez un lien à une personne en qui vous avez confiance. Il fonctionne une seule fois, pendant 30 jours. L’organisation décide si la recommandation compte.
referral-until = Jusqu’au { DATETIME($expires, dateStyle: "medium") }
create-referral = Créer un lien de recommandation

## Their account, kept by the id service

applicants = Demandes d’adhésion
people-waiting = { $waiting ->
    [one] { $waiting } personne demande à devenir membre.
   *[other] { $waiting } personnes demandent à devenir membres.
}
see-applicants = Voir les demandes
your-account = Votre compte
your-account-note = Votre adresse e-mail, votre nom, votre genre, votre langue, votre numéro de téléphone et vos adresses sont conservés dans votre compte. C’est là que se décide qui d’autre peut les voir.
manage-account = Gérer votre compte

## How this browser shows the site, at the foot of the account menu

language = Langue
language-note = Pour cet appareil seulement, par exemple pour montrer une page à quelqu’un qui lit une autre langue. La langue que vous préférez est dans votre compte.
theme = Thème
theme-system = Auto
theme-light = Clair
theme-dark = Sombre
set-up = Mettre en place votre organisation
set-up-lede = Personne ne peut encore devenir membre. Dès que vos règles sont en vigueur, toutes les personnes de votre liste sont invitées.
kind-question = A-t-elle déjà des membres ?
kind-existing = Oui, c’est un groupe qui existe
kind-existing-note = Inscrivez toutes les personnes qui sont membres aujourd’hui. Elles gardent leur place et n’ont rien à demander.
kind-new = Non, elle commence
kind-new-note = Rédigez un accord de fondation. Il nomme les premiers membres et leurs fonctions, comme le font des statuts constitutifs, que vous enregistriez ou non l’organisation.
continue = Continuer
said-exists = Vous avez dit qu’elle a déjà des membres.
said-new = Vous avez dit qu’elle commence.
change-answer = Changer la réponse
rules = Vos règles
rules-existing-note = Mettez dans Procedure les statuts, les règles et les procédures que vous avez, ou rédigez-les là. Cette étape est faite quand ils sont en vigueur et disent qui peut devenir membre.
rules-new-note = Rédigez dans Procedure votre accord de fondation et vos statuts. Cette étape est faite quand ils sont en vigueur : ils nomment les premiers membres et disent qui peut le devenir ensuite.
open-procedure = Ouvrir Procedure
your-members = Vos membres
people-listed = { $listed ->
    [0] Personne n’est encore sur la liste.
    [one] Une personne est sur la liste.
   *[other] { $listed } personnes sont sur la liste.
}
without-address = { $missing ->
    [one] L’une n’a pas d’adresse e-mail et ne peut pas encore être invitée.
   *[other] { $missing } n’ont pas d’adresse e-mail et ne peuvent pas encore être invitées.
}
founders-named = { $named ->
    [one] Votre accord de fondation nomme une personne qui n’est pas sur la liste.
   *[other] Votre accord de fondation nomme { $named } personnes qui ne sont pas sur la liste.
}
bring-founders = Les ajouter à la liste
nobody-confirms = Personne sur la liste ne pourrait accepter de nouveaux membres. À côté de chaque responsable, indiquez sa fonction, comme vos statuts l’appellent.
who-confirms = Vos statuts en chargent : { $who }.
see-list = Voir la liste
invitations = Invitations
invitations-note = Chaque personne qui a une adresse e-mail reçoit un lien pour se connecter, et vous aussi, pour voir ce qu’elle a reçu. Dès lors, tout le monde peut demander à devenir membre.
invite-everyone = Inviter tout le monde
invite-later = Vous pourrez les envoyer quand le reste sera fait.
invited-people = { $sent ->
    [one] Une personne a été invitée.
   *[other] { $sent } personnes ont été invitées.
}
not-invited = { $failed ->
    [one] Une invitation n’a pas pu être envoyée. Réessayez.
   *[other] { $failed } invitations n’ont pas pu être envoyées. Réessayez.
}
not-open = Pas encore ouvert
not-open-lede = Cette organisation se met encore en place. Vous pourrez en devenir membre ensuite.
not-here-yet = Personnes invitées, pas encore là
people-not-here = { $waiting ->
    [one] Une personne invitée ne s’est pas encore connectée.
   *[other] { $waiting } personnes invitées ne se sont pas encore connectées.
}
see-who = Voir qui
fill-in-application = Remplir la demande
go-on-with-application = Continuer ma demande
fill-in-application-note = C’est ainsi que l’on demande à devenir membre. Vous pouvez vous arrêter et reprendre plus tard.
change-my-answers = Modifier mes réponses
delete-my-answers = Supprimer mes réponses
needs-answer = Il faut une réponse ici.
needs-agreement = Il faut accepter ceci pour devenir membre.
only-after = Seulement si vous avez répondu « { $answer } » à « { $question } ».
application-form = Formulaire d’adhésion
whose-question = Pour qui est-elle ?
whose-own = Un groupe dont je fais partie
whose-own-note = Vous êtes sur la liste des membres dès le début.
whose-other = Un groupe que j’aide
whose-other-note = Dès que ses membres sont invités, vous conseillez le groupe. Vous pouvez lire ce que lisent les membres et rédiger des brouillons, mais pas voter ni approuver, et le groupe peut y mettre fin à tout moment.
said-own = Vous avez dit que vous faites partie du groupe.
said-other = Vous avez dit que vous aidez le groupe.
invitations-note-advisor = Chaque personne qui a une adresse e-mail reçoit un lien pour se connecter. Dès lors, vous conseillez le groupe, et tout le monde peut demander à devenir membre.
from-organization = Votre organisation
from-organization-note = Les membres la voient à côté de votre nom.
advisors = Conseil
advisors-note = Ces personnes aident l’organisation de l’extérieur. Elles lisent ce que lisent les membres et rédigent des brouillons, et n’ont pas de vote.
you-advise = Vous conseillez l’organisation
you-advise-lede = Vous lisez ce que lisent les membres et rédigez des brouillons. Les membres décident de ce qu’ils deviennent.
you-keep-list = Vous pouvez corriger cette liste jusqu’à ce qu’une personne qui peut accepter des membres se soit connectée.
stop-advising = Ne plus conseiller
stop-advising-note = Pour devenir membre, cessez d’abord de conseiller, puis demandez à le devenir.
