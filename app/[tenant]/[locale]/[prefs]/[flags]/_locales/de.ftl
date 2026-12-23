members = Mitglieder
members-description = Ihre Mitgliedschaft und was Sie mit der Gemeinschaft teilen.

## Said in more than one place

optional = (freiwillig)
yes = Ja
no = Nein
status-error = Fehler
status-information = Hinweis
status-warning = Achtung
saving = Wird gespeichert …
loading = Wird geladen …
sign-out = Abmelden
read-the-policy = Bedingungen der Mitgliedschaft lesen
policy = Bedingungen der Mitgliedschaft
terms-lede = Wer beitreten darf und was eine Mitgliedschaft hier bedeutet.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Zum Hauptinhalt springen
menu = Menü
close = Schließen
account-menu = Konto
site-home = Startseite von { $name }
notifications = Benachrichtigungen
status-success = Erledigt
your-services = Ihre Dienste

## Signing in

welcome = Willkommen
welcome-lede = Melden Sie sich an, um Ihre Mitgliedschaft und Ihr Profil zu sehen.
welcome-referred-lede = Ein Mitglied lädt Sie ein, beizutreten. Melden Sie sich an, um zu sehen, was Sie dafür brauchen.
sign-in = Anmelden

## What went wrong, above the page

error-title = Das hat nicht geklappt.
error-access-denied = Sie haben die Anmeldung abgebrochen.
error-expired = Die Anmeldung hat zu lange gedauert. Versuchen Sie es noch einmal.
error-sign-in-failed = Die Anmeldung hat nicht geklappt. Versuchen Sie es noch einmal.
error-referral-unavailable = Dieser Empfehlungslink wurde schon benutzt oder ist abgelaufen. Bitten Sie um einen neuen.
error-kept-for-later = Was Sie geschrieben haben, ist gespeichert. Ein Beitritt ist gerade nicht möglich: Geben Sie den Antrag später noch einmal ab.
error-unknown = Etwas ist schiefgegangen. Versuchen Sie es noch einmal.

## Becoming a member

become-a-member = Mitglied werden
join-lede = { $status ->
    [probationary] Sie können jetzt beitreten, zuerst als Mitglied auf Probe.
   *[active] Sie können jetzt beitreten.
}
join-blocked-lede = Bevor Sie beitreten können:
join-email-unverified = Bestätigen Sie Ihre E-Mail-Adresse: Öffnen Sie den Link, den wir Ihnen geschickt haben. In Ihrem Konto können Sie sich einen neuen senden lassen.
join-email-unshared = Teilen Sie Ihre E-Mail-Adresse mit dem Dienst „Mitglieder“, damit wir Ihnen schreiben können.
referred-by = { $name } hat Sie empfohlen.
referred-by-someone = Ein Mitglied hat Sie empfohlen.
join = Beitreten
share-more = Mehr Daten teilen
go-to-account = Zum Konto
check-again = Erneut prüfen
check-again-note = Haben Sie in Ihrem Konto etwas geändert? Wählen Sie „Erneut prüfen“, damit der Dienst „Mitglieder“ die Änderung sieht.
who-may-join = Wer beitreten darf, legt die Organisation fest.
signed-in-as = Angemeldet als { $who }.

## Membership

join-asks-lede = Das gehört hier zum Beitritt.
requirement-done = Erledigt
requirement-left = Offen
ask-to-join = Beitritt anfragen
ask-to-join-note = Danach geht jemand aus der Organisation diese Punkte mit Ihnen durch und hakt ab, was erledigt ist. Ist alles erledigt, sind Sie Mitglied.
asked-to-join = Sie haben am { DATETIME($applied, dateStyle: "long") } angefragt, ob Sie beitreten können.
asked-to-join-note = Jemand aus der Organisation hakt nach und nach ab, was erledigt ist. Ist alles erledigt, sind Sie Mitglied.
who-to-ask = Ansprechpartner: { $who }.
add-referral = Empfehlung hinzufügen
withdraw-request = Anfrage zurückziehen
turned-down = Ihre Anfrage wurde am { DATETIME($declined, dateStyle: "long") } abgelehnt.
turned-down-note = Sie können noch einmal anfragen.
joining-unavailable = Ein Beitritt ist gerade nicht möglich. Versuchen Sie es später noch einmal.
membership = Mitgliedschaft
member-status-probationary = Auf Probe
member-status-active = Aktiv
member-status-lapsed = Abgelaufen
member-status-suspended = Gesperrt
membership-status = Status
member-since = Mitglied seit
member-roles = Rollen
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Dienste, mit denen Sie Ihre Mitgliedschaft teilen, sehen das und Ihren Spitznamen.

## Their profile

your-profile = Ihr Profil
nickname = Spitzname
about-you = Über Sie
about-you-note = Andere Mitglieder sehen das.
save-profile = Profil speichern
saved = Gespeichert.
save-failed = Das Speichern hat nicht geklappt.
session-ended = Ihre Sitzung ist beendet. Melden Sie sich wieder an.

## Referring someone

refer-someone = Jemanden empfehlen
refer-note = Geben Sie einer Person, der Sie vertrauen, einen Link. Er funktioniert nur einmal und ist 30 Tage gültig. Ob eine Empfehlung zählt, legt die Organisation fest.
referral-until = Bis { DATETIME($expires, dateStyle: "medium") }
create-referral = Empfehlungslink erstellen

## Their account, kept by the id service

applicants = Beitrittsanfragen
people-waiting = { $waiting ->
    [one] { $waiting } Person möchte beitreten.
   *[other] { $waiting } Personen möchten beitreten.
}
see-applicants = Anfragen ansehen
your-account = Ihr Konto
your-account-note = Ihre E-Mail-Adresse, Ihr Name, Ihr Geschlecht, Ihre Sprache, Ihre Telefonnummer und Ihre Anschriften sind in Ihrem Konto gespeichert. Dort wird auch festgelegt, wer sie sonst noch sehen darf.
manage-account = Konto verwalten

## How this browser shows the site, at the foot of the account menu

language = Sprache
language-note = Gilt nur für dieses Gerät. So können Sie eine Seite einer Person zeigen, die eine andere Sprache liest. Ihre bevorzugte Sprache steht in Ihrem Konto.
theme = Design
theme-system = Auto
theme-light = Hell
theme-dark = Dunkel
set-up = Ihre Organisation einrichten
set-up-lede = Noch kann niemand beitreten. Sobald Ihre Regeln in Kraft sind, werden alle auf Ihrer Liste eingeladen.
kind-question = Hat sie schon Mitglieder?
kind-existing = Ja, die Gruppe gibt es schon
kind-existing-note = Tragen Sie alle ein, die jetzt Mitglied sind. Sie bleiben es und müssen keinen Beitritt anfragen.
kind-new = Nein, sie fängt gerade an
kind-new-note = Schreiben Sie eine Gründungsvereinbarung. Sie nennt die ersten Mitglieder und ihre Ämter, wie eine Gründungsurkunde, ob Sie die Organisation eintragen lassen oder nicht.
continue = Weiter
said-exists = Sie haben angegeben, dass sie schon Mitglieder hat.
said-new = Sie haben angegeben, dass sie gerade anfängt.
change-answer = Antwort ändern
rules = Ihre Regeln
rules-existing-note = Bringen Sie die Satzung, die Richtlinien und die Verfahren, die Sie haben, in Procedure ein oder entwerfen Sie sie dort. Das ist erledigt, sobald sie in Kraft sind und sagen, wer beitreten darf.
rules-new-note = Schreiben Sie in Procedure Ihre Gründungsvereinbarung und Ihre Satzung. Das ist erledigt, sobald sie in Kraft sind: Sie nennen die ersten Mitglieder und sagen, wer danach beitreten darf.
open-procedure = Procedure öffnen
your-members = Ihre Mitglieder
people-listed = { $listed ->
    [0] Noch steht niemand auf der Liste.
    [one] Eine Person steht auf der Liste.
   *[other] { $listed } Personen stehen auf der Liste.
}
without-address = { $missing ->
    [one] Eine hat keine E-Mail-Adresse und kann noch nicht eingeladen werden.
   *[other] { $missing } haben keine E-Mail-Adresse und können noch nicht eingeladen werden.
}
founders-named = { $named ->
    [one] Ihre Gründungsvereinbarung nennt eine Person, die nicht auf der Liste steht.
   *[other] Ihre Gründungsvereinbarung nennt { $named } Personen, die nicht auf der Liste stehen.
}
bring-founders = Auf die Liste setzen
nobody-confirms = Niemand auf der Liste könnte neue Mitglieder aufnehmen. Tragen Sie bei allen mit einem Amt ein, wie Ihre Satzung es nennt.
who-confirms = Zuständig laut Ihrer Satzung: { $who }.
see-list = Liste ansehen
invitations = Einladungen
invitations-note = Alle mit einer E-Mail-Adresse bekommen einen Link zum Anmelden, und Sie auch, damit Sie sehen, was verschickt wurde. Von da an kann jeder einen Beitritt anfragen.
invite-everyone = Alle einladen
invite-later = Sie können sie verschicken, sobald der Rest erledigt ist.
invited-people = { $sent ->
    [one] Eine Person wurde eingeladen.
   *[other] { $sent } Personen wurden eingeladen.
}
not-invited = { $failed ->
    [one] Eine Einladung konnte nicht gesendet werden. Versuchen Sie es noch einmal.
   *[other] { $failed } Einladungen konnten nicht gesendet werden. Versuchen Sie es noch einmal.
}
not-open = Noch nicht offen
not-open-lede = Diese Organisation wird noch eingerichtet. Danach können Sie beitreten.
not-here-yet = Eingeladen, noch nicht da
people-not-here = { $waiting ->
    [one] Eine eingeladene Person hat sich noch nicht angemeldet.
   *[other] { $waiting } eingeladene Personen haben sich noch nicht angemeldet.
}
see-who = Ansehen, wer
fill-in-application = Antrag ausfüllen
go-on-with-application = Antrag weiter ausfüllen
fill-in-application-note = So fragen Sie einen Beitritt an. Sie können unterbrechen und später weitermachen.
change-my-answers = Meine Antworten ändern
delete-my-answers = Meine Antworten löschen
needs-answer = Hier fehlt eine Antwort.
needs-agreement = Für den Beitritt müssen Sie dem zustimmen.
only-after = Nur wenn Sie „{ $question }“ mit „{ $answer }“ beantwortet haben.
application-form = Aufnahmeantrag
whose-question = Für wen ist sie?
whose-own = Für eine Gruppe, zu der ich gehöre
whose-own-note = Sie stehen von Anfang an auf der Mitgliederliste.
whose-other = Für eine Gruppe, der ich helfe
whose-other-note = Sobald die Mitglieder eingeladen sind, stehen Sie der Gruppe beratend zur Seite. Sie können lesen, was Mitglieder lesen, und Entwürfe schreiben, aber weder abstimmen noch zustimmen. Die Gruppe kann das jederzeit beenden.
said-own = Sie haben angegeben, dass Sie zu der Gruppe gehören.
said-other = Sie haben angegeben, dass Sie der Gruppe helfen.
invitations-note-advisor = Alle mit einer E-Mail-Adresse bekommen einen Link zum Anmelden. Von da an stehen Sie der Gruppe beratend zur Seite, und jeder andere kann einen Beitritt anfragen.
from-organization = Ihre Organisation
from-organization-note = Mitglieder sehen sie neben Ihrem Namen.
advisors = Beratung
advisors-note = Diese Personen helfen von außerhalb der Organisation. Sie lesen, was Mitglieder lesen, und schreiben Entwürfe, haben aber keine Stimme.
you-advise = Sie beraten die Organisation
you-advise-lede = Sie lesen, was Mitglieder lesen, und schreiben Entwürfe. Was daraus wird, entscheiden die Mitglieder.
you-keep-list = Sie können diese Liste berichtigen, bis sich jemand angemeldet hat, der Mitglieder aufnehmen darf.
stop-advising = Beratung beenden
stop-advising-note = Wenn Sie Mitglied werden möchten, beenden Sie zuerst die Beratung und fragen Sie dann einen Beitritt an.
