hours-in-year = Ehrenamtliche Stunden { $year }
other-years = Andere Jahre

## How the hours stand against what the organization's documents ask

what-is-asked = Was Ihre Organisation erwartet
so-far = { $done } von { $needed }
so-far-alone = { $done } bisher
over = Das ist mehr, als erwartet wird.
depends-on = Das hängt auch von etwas ab, das hier nicht festgehalten wird: { $facts }.
depends-on-something = Das hängt auch von etwas ab, das hier nicht festgehalten wird.
no-reason = Die Dokumente sagen Nein. Einen Grund nennen sie nicht.
hours-asked = Die erwarteten Stunden
not-kept = Auch erwartet, aber hier nicht festgehalten
not-kept-note = Ob Sie das getan haben, ist hier nicht zu sehen.
not-kept-note-theirs = Ob diese Person das getan hat, ist hier nicht zu sehen.
who-asks = Was erwartet wird, entscheidet die Organisation.
unchecked = Was Ihre Organisation erwartet, lässt sich gerade nicht prüfen. Versuchen Sie es später noch einmal.

## What somebody is asked, whom another member says was there

worked-together = Haben Sie zusammen gearbeitet?
they-say = { $name } sagt, Sie haben am { $day } zusammen gearbeitet.
somebody-says = Ein anderes Mitglied sagt, Sie haben am { $day } zusammen gearbeitet.
change-length-note = Waren Sie länger da oder nicht so lange? Ändern Sie das zuerst.
add-to-mine = Zu meinen Stunden hinzufügen
was-not-there = Ich war nicht da
added = Zu Ihren Stunden hinzugefügt.
not-added = Für Sie wurde nichts eingetragen.
already-added = Sie haben das schon früher zu Ihren Stunden hinzugefügt.

## The form

log-hours = Ehrenamtliche Stunden eintragen
what = Was haben Sie getan?
what-they-did = Was hat diese Person getan?
what-note = Zum Beispiel: Beete gegossen und den Weg gefegt
hours = Stunden
minutes = Minuten
day = Tag
start = Beginn
kind = Welche Art von Arbeit war es?
other-work-note = Putzen, Reparieren, Planen, Arbeit eines Ausschusses oder Hilfe bei einer Veranstaltung.
keeping-open-note = Da sein, damit andere hereinkommen konnten.
who-was-there = Wer war mit Ihnen da?
who-was-there-note = Alle werden auf ihrer eigenen Seite gefragt. Für niemanden wird etwas eingetragen, der nicht Ja sagt.
save-hours = Stunden speichern
save-changes = Änderungen speichern
logged = { $asked ->
    [0] Eingetragen.
    [one] Eingetragen. Eine Person wird gefragt, ob sie mit Ihnen da war.
   *[other] Eingetragen. { $asked } Personen werden gefragt, ob sie mit Ihnen da waren.
}
logged-in = Es steht bei Ihren Stunden von { $year }.
changed = Dieser Eintrag wurde an anderer Stelle geändert, nachdem Sie diese Seite geöffnet haben.
gone = Diesen Eintrag gibt es nicht mehr oder er zählt nicht mehr, deshalb wurde nichts gespeichert.
sent-before = Das wurde schon einmal gespeichert und seitdem geändert, gelöscht oder aus der Zählung genommen. Deshalb wurde jetzt nichts gespeichert. Um es als neuen Eintrag einzutragen, speichern Sie noch einmal.
on-hold = Solange Ihre Mitgliedschaft ruht, können Sie keine Stunden eintragen. Was Sie vorher eingetragen haben, ist noch da.
day-missing = Geben Sie den Tag an.
day-unread = Geben Sie den Tag noch einmal an.
day-long-ago = Geben Sie einen Tag ab { $year } an.
day-future = Dieser Tag ist noch nicht gekommen. Geben Sie heute oder einen früheren Tag an.
start-unread = Geben Sie den Beginn noch einmal an oder lassen Sie das Feld leer.
start-future = Dieser Beginn ist noch nicht gekommen. Geben Sie einen früheren an.
length-missing = Geben Sie an, wie lange es gedauert hat.
length-unread = Geben Sie die Dauer als Zahl an, zum Beispiel 2 oder 1,5.
length-too-long = Geben Sie höchstens 24 Stunden an. Tragen Sie den Rest an einem anderen Tag ein.
length-past-midnight = Das geht über Mitternacht hinaus. Tragen Sie am nächsten Tag ein, was danach kam.
length-future = Das ist noch nicht vorbei. Geben Sie eine kürzere Zeit an oder tragen Sie es später ein.
what-missing = Schreiben Sie, was getan wurde.

## What was logged, by month, newest first

what-you-logged = Was Sie eingetragen haben
what-was-logged = Was eingetragen wurde
nothing-yet = Für dieses Jahr ist noch nichts eingetragen. Fangen Sie mit dem Formular an.
nothing-then = Es wurde nichts eingetragen.
with = Mit { $name }
with-somebody = Mit einem anderen Mitglied
logged-by = Eingetragen von { $name }
logged-by-somebody = Eingetragen von jemandem, der neue Mitglieder aufnehmen kann
changed-since = Seitdem geändert
does-not-count = Zählt nicht
struck-by = { $name } hat das am { DATETIME($struck, dateStyle: "long") } aus der Zählung genommen:
struck-by-somebody = Am { DATETIME($struck, dateStyle: "long") } aus der Zählung genommen:
put-back-by = { $name } hat es am { DATETIME($back, dateStyle: "long") } wieder in die Zählung genommen.
put-back-by-somebody = Am { DATETIME($back, dateStyle: "long") } wieder in die Zählung genommen.
struck-lately = { $struck ->
    [one] Einer Ihrer Einträge zählt nicht mehr.
   *[other] { $struck } Ihrer Einträge zählen nicht mehr.
}
back-lately = { $back ->
    [one] Einer Ihrer Einträge zählt wieder.
   *[other] { $back } Ihrer Einträge zählen wieder.
}

## The page of one entry

entry = Eingetragene Stunden
entry-what = Was getan wurde
entry-length = Dauer
change-entry = Diesen Eintrag ändern
delete-note = Ein gelöschter Eintrag zählt nicht mehr und lässt sich nicht zurückholen.
delete-entry = Diesen Eintrag löschen
is-wrong = Stimmt etwas an diesem Eintrag nicht?
strike-reason = Warum zählt er nicht?
strike-note = Der Eintrag bleibt bei dieser Person stehen. Sie sieht Ihren Namen und diesen Grund.
strike = Aus der Zählung nehmen
reason-missing = Schreiben Sie, warum er nicht zählt.
changed-by-them = Dieser Eintrag wurde geändert, nachdem Sie diese Seite geöffnet haben. Er steht hier, wie er jetzt ist: Prüfen Sie ihn zuerst noch einmal.
should-count = Sollte dieser Eintrag doch zählen?
put-back-note = Er zählt wieder, wie er war. Die Person sieht Ihren Namen und dass Sie ihn wieder aufgenommen haben.
put-back = Wieder zählen

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Stunden für diese Person eintragen
log-for-them-note = Das ist für ein Mitglied, das seine Stunden nicht selbst einträgt. Im Eintrag steht, dass Sie ihn gemacht haben, und die Person kann ihn ändern oder löschen.
theirs-on-hold = Diese Mitgliedschaft ruht, deshalb lassen sich keine Stunden eintragen.
name = Name
open-short = Offen halten
share = Anteil dieses Jahr
left-first = Mitglieder, bei denen noch etwas offen ist, stehen zuerst.
share-unknown = „—“ heißt, dass es sich aus den Stunden hier nicht sagen lässt.
share-note = Der Anteil dieses Jahr richtet sich nur nach den Stunden, die hier eingetragen sind. Das hängt auch von etwas ab, das hier nicht festgehalten wird:
as-of = Stand: { $day }
print-note = Drucken Sie diese Seite, um die Tabelle zu einem Treffen mitzunehmen.
