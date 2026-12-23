members = Membri
members-description = La sua iscrizione e ciò che condivide con la comunità.

## Said in more than one place

optional = (facoltativo)
yes = Sì
no = No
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
error-kept-for-later = Quello che ha scritto è stato conservato. Al momento non è possibile iscriversi: consegni di nuovo la domanda più tardi.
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

join-asks-lede = Ecco che cosa serve per iscriversi qui.
requirement-done = Fatto
requirement-left = Da fare
ask-to-join = Chiedi di iscriverti
ask-to-join-note = Poi una persona dell’organizzazione rivede questi punti con lei e segna quelli già fatti. Quando sono tutti fatti, l’iscrizione è completa.
asked-to-join = Ha chiesto di iscriversi il { DATETIME($applied, dateStyle: "long") }.
asked-to-join-note = Una persona dell’organizzazione segna via via che cosa è fatto. Quando è tutto fatto, l’iscrizione è completa.
who-to-ask = A chi rivolgersi: { $who }.
add-referral = Aggiungi il suo invito
withdraw-request = Ritira la richiesta
turned-down = La Sua richiesta non è stata accettata. Lo si è deciso il { DATETIME($declined, dateStyle: "long") }.
turned-down-note = Può chiedere di nuovo.
joining-unavailable = Al momento non è possibile iscriversi. Riprovi più tardi.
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

applicants = Richieste di iscrizione
people-waiting = { $waiting ->
    [one] { $waiting } persona chiede di iscriversi.
   *[other] { $waiting } persone chiedono di iscriversi.
}
see-applicants = Vedi le richieste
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
set-up = Prepari la sua organizzazione
set-up-lede = Nessuno può ancora iscriversi. Quando le regole saranno in vigore, tutte le persone nell’elenco saranno invitate.
kind-question = Ha già dei membri?
kind-existing = Sì, è un gruppo che esiste già
kind-existing-note = Elenchi tutte le persone che oggi sono membri. Mantengono il loro posto e non devono chiedere di iscriversi.
kind-new = No, sta nascendo ora
kind-new-note = Scriva un accordo di fondazione. Indica i primi membri e le loro cariche, come fa un atto costitutivo, che l’organizzazione venga registrata o no.
continue = Continua
said-exists = Ha indicato che ha già dei membri.
said-new = Ha indicato che sta nascendo ora.
change-answer = Cambia la risposta
rules = Le vostre regole
rules-existing-note = Metta in Procedure lo statuto, le politiche e le procedure che avete, oppure li scriva lì. Questo passo è completo quando sono in vigore e dicono chi può iscriversi.
rules-new-note = Scriva in Procedure l’accordo di fondazione e lo statuto. Questo passo è completo quando sono in vigore: indicano i primi membri e dicono chi può iscriversi dopo.
open-procedure = Apri Procedure
your-members = I vostri membri
people-listed = { $listed ->
    [0] Non c’è ancora nessuno nell’elenco.
    [one] C’è una persona nell’elenco.
   *[other] Ci sono { $listed } persone nell’elenco.
}
without-address = { $missing ->
    [one] Una non ha un indirizzo email, quindi non si può ancora invitare.
   *[other] { $missing } non hanno un indirizzo email, quindi non si possono ancora invitare.
}
founders-named = { $named ->
    [one] L’accordo di fondazione nomina una persona che non è nell’elenco.
   *[other] L’accordo di fondazione nomina { $named } persone che non sono nell’elenco.
}
bring-founders = Aggiungi all’elenco
nobody-confirms = Nessuno nell’elenco potrebbe ammettere nuovi membri. Accanto a chi ha una carica, scriva quale, come la chiama lo statuto.
who-confirms = Lo statuto affida questo compito a: { $who }.
see-list = Vedi l’elenco
invitations = Inviti
invitations-note = Chi ha un indirizzo email riceve un link per accedere, e anche lei, per vedere che cosa è stato inviato. Da quel momento chiunque può chiedere di iscriversi.
invite-everyone = Invita tutti
invite-later = Potrà inviarli quando il resto sarà completo.
invited-people = { $sent ->
    [one] È stata invitata una persona.
   *[other] Sono state invitate { $sent } persone.
}
not-invited = { $failed ->
    [one] Non è stato possibile inviare un invito. Riprovi.
   *[other] Non è stato possibile inviare { $failed } inviti. Riprovi.
}
not-open = Non ancora aperta
not-open-lede = Questa organizzazione è ancora in preparazione. Potrà iscriversi quando sarà pronta.
not-here-yet = Persone invitate, non ancora arrivate
people-not-here = { $waiting ->
    [one] Una persona invitata non ha ancora effettuato l’accesso.
   *[other] { $waiting } persone invitate non hanno ancora effettuato l’accesso.
}
see-who = Vedi chi
fill-in-application = Compila la domanda
go-on-with-application = Continua la domanda
fill-in-application-note = È così che si chiede di iscriversi. Può fermarsi e continuare più tardi.
change-my-answers = Modifica le mie risposte
delete-my-answers = Elimina le mie risposte
needs-answer = Qui serve una risposta.
needs-agreement = Per iscriversi deve accettare questo punto.
only-after = Solo se ha risposto “{ $answer }” a “{ $question }”.
application-form = Modulo di iscrizione
whose-question = Per chi è?
whose-own = Un gruppo di cui faccio parte
whose-own-note = È nell’elenco dei membri fin dall’inizio.
whose-other = Un gruppo che sto aiutando
whose-other-note = Quando i membri saranno invitati, lei farà consulenza al gruppo. Potrà leggere ciò che leggono i membri e scrivere bozze, ma non votare né approvare nulla, e il gruppo potrà interrompere la consulenza in qualsiasi momento.
said-own = Ha indicato che fa parte del gruppo.
said-other = Ha indicato che sta aiutando il gruppo.
invitations-note-advisor = Chi ha un indirizzo email riceve un link per accedere. Da quel momento lei fa consulenza al gruppo, e chiunque altro può chiedere di iscriversi.
from-organization = La sua organizzazione
from-organization-note = I membri la vedono accanto al suo nome.
advisors = Consulenza
advisors-note = Aiutano dall’esterno dell’organizzazione. Leggono ciò che leggono i membri e scrivono bozze, e non hanno diritto di voto.
you-advise = Lei fa consulenza all’organizzazione
you-advise-lede = Legge ciò che leggono i membri e scrive bozze. I membri decidono che cosa farne.
you-keep-list = Può correggere questo elenco finché non accede qualcuno che può accettare nuovi membri.
stop-advising = Smetti di fare consulenza
stop-advising-note = Per iscriversi, smetta prima di fare consulenza e poi chieda di iscriversi.
