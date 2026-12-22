members = Membres
members-description = Votre adhésion, et ce que vous partagez avec la communauté.

## Said in more than one place

optional = (facultatif)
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
