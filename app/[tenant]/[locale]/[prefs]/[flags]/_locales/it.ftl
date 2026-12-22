members = Membri
members-description = La sua iscrizione e ciò che condivide con la comunità.

## Said in more than one place

optional = (facoltativo)
status-error = Errore
status-information = Informazione
status-warning = Attenzione
saving = Salvataggio…
loading = Caricamento…
sign-out = Esci
read-the-policy = Leggi le condizioni di iscrizione
policy = Condizioni di iscrizione
terms-lede = Chi può iscriversi e che cosa comporta l’iscrizione qui.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Vai al contenuto principale
menu = Menu
close = Chiudi
account-menu = Account
site-home = Pagina iniziale di { $name }
notifications = Notifiche
status-success = Fatto
your-services = I suoi servizi

## Signing in

welcome = { $gender ->
    [female] Benvenuta
    [male] Benvenuto
   *[other] Le diamo il benvenuto
}
welcome-lede = Acceda per vedere la sua iscrizione e il suo profilo.
welcome-referred-lede = Un membro l’ha invitata a iscriversi. Acceda per vedere che cosa serve.
sign-in = Accedi

## What went wrong, above the page

error-title = Non ha funzionato.
error-access-denied = Ha annullato l’accesso.
error-expired = L’accesso ha richiesto troppo tempo. Riprovi.
error-sign-in-failed = L’accesso non è riuscito. Riprovi.
error-referral-unavailable = Questo link di invito è già stato usato o è scaduto. Ne chieda un altro.
error-unknown = Qualcosa è andato storto. Riprovi.

## Becoming a member

become-a-member = Iscriversi
join-lede = { $status ->
    [probationary] Può iscriversi adesso, con un periodo di prova.
   *[active] Può iscriversi adesso.
}
join-blocked-lede = Prima di potersi iscrivere:
join-email-unverified = Confermi il suo indirizzo email: apra il link che le abbiamo inviato. Dal suo account può chiederne un altro.
join-email-unshared = Condivida il suo indirizzo email con il servizio Membri, così possiamo scriverle.
referred-by = Invito di { $name }.
referred-by-someone = L’invito viene da un membro.
join = Mi iscrivo
share-more = Condividi altri dati con Membri
go-to-account = Vai all’account
check-again = Controlla di nuovo
check-again-note = Ha cambiato qualcosa nel suo account? Controlli di nuovo e il servizio Membri vedrà la modifica.
who-may-join = L’organizzazione stabilisce chi può iscriversi.
signed-in-as = Accesso effettuato come { $who }.

## Membership

membership = Iscrizione
member-status-probationary = In prova
member-status-active = Attiva
member-status-lapsed = Scaduta
member-status-suspended = Sospesa
membership-status = Stato
member-since = Data di iscrizione
member-roles = Ruoli
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = I servizi con cui condivide l’iscrizione vedono questa data e il suo soprannome.

## Their profile

your-profile = Il suo profilo
nickname = Soprannome
about-you = Su di lei
about-you-note = Lo vedono gli altri membri.
save-profile = Salva il profilo
saved = Salvato.
save-failed = Salvataggio non riuscito.
session-ended = La sessione è terminata. Acceda di nuovo.

## Referring someone

refer-someone = Invitare qualcuno
refer-note = Dia un link a una persona di cui si fida; funziona una volta sola, per 30 giorni. Se l’invito conta o no lo stabilisce l’organizzazione.
referral-until = Fino al { DATETIME($expires, dateStyle: "medium") }
create-referral = Crea un link di invito

## Their account, kept by the id service

your-account = Il suo account
your-account-note = Email, nome, genere, lingua, numero di telefono e indirizzi sono conservati nel suo account, dove decide chi altro può vederli.
manage-account = Gestisci l’account

## How this browser shows the site, at the foot of the account menu

language = Lingua
language-note = Solo per questo dispositivo, così può mostrare una pagina a chi legge un’altra lingua. La lingua che preferisce è nel suo account.
theme = Tema
theme-system = Auto
theme-light = Chiaro
theme-dark = Scuro
