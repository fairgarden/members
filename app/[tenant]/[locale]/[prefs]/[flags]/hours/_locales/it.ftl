hours-in-year = Ore di volontariato nel { $year }
other-years = Altri anni

## How the hours stand against what the organization's documents ask

what-is-asked = Che cosa chiede la sua organizzazione
so-far = { $done } su { $needed }
so-far-alone = { $done } finora
over = È più di quanto viene chiesto.
depends-on = Dipende anche da qualcosa che non è registrato qui: { $facts }.
depends-on-something = Dipende anche da qualcosa che non è registrato qui.
no-reason = I documenti dicono di no. Non dicono perché.
hours-asked = Le ore richieste
not-kept = Richiesto, ma non registrato qui
not-kept-note = Qui non si può vedere se lei l’ha già fatto.
not-kept-note-theirs = Qui non si può vedere se questa persona l’ha già fatto.
who-asks = L’organizzazione decide che cosa chiede.
unchecked = Al momento non è possibile verificare che cosa chiede la sua organizzazione. Riprovi più tardi.

## What somebody is asked, whom another member says was there

worked-together = Avete lavorato insieme?
they-say = { $name } dice che avete lavorato insieme il { $day }.
somebody-says = Un altro membro dice che avete lavorato insieme il { $day }.
change-length-note = È rimasto più a lungo, o meno? Cambi prima la durata.
add-to-mine = Aggiungi alle mie ore
was-not-there = Non c’ero
added = Aggiunto alle sue ore.
not-added = Non è stato annotato nulla per lei.
already-added = L’aveva già aggiunto alle sue ore.

## The form

log-hours = Annotare ore di volontariato
what = Che cosa ha fatto?
what-they-did = Che cosa ha fatto questa persona?
what-note = Per esempio: Annaffiato le aiuole e spazzato il vialetto
hours = Ore
minutes = Minuti
day = Giorno
start = Ora di inizio
kind = Che tipo di lavoro era?
other-work-note = Pulizia, riparazioni, organizzazione, lavoro di un comitato o aiuto a un evento.
keeping-open-note = Essere lì perché altri potessero entrare.
who-was-there = Chi era con lei?
who-was-there-note = A ciascuno viene chiesto sulla propria pagina. Non viene annotato nulla per chi non dice di sì.
save-hours = Salva le ore
save-changes = Salva le modifiche
logged = { $asked ->
    [0] Annotato.
    [one] Annotato. Viene chiesto a una persona se era con lei.
   *[other] Annotato. Viene chiesto a { $asked } persone se erano con lei.
}
logged-in = È tra le sue ore del { $year }.
changed = Questa voce è stata modificata altrove dopo che lei ha aperto questa pagina.
gone = Quella voce non c’è più o non conta più, quindi non è stato salvato nulla.
sent-before = Questa voce era già stata salvata, e poi è stata modificata, eliminata o tolta dal conteggio, quindi ora non è stato salvato nulla. Per annotarla come nuova voce, salvi di nuovo.
on-hold = Finché la sua iscrizione è in sospeso, non può annotare ore. Ciò che ha annotato prima è ancora qui.
day-missing = Indichi il giorno.
day-unread = Indichi di nuovo il giorno.
day-long-ago = Indichi un giorno del { $year } o successivo.
day-future = Quel giorno non è ancora arrivato. Indichi oggi o un giorno precedente.
start-unread = Indichi di nuovo l’ora di inizio, o la lasci vuota.
start-future = Quell’ora di inizio non è ancora arrivata. Ne indichi una precedente.
length-missing = Indichi quanto tempo ha richiesto.
length-unread = Indichi la durata con un numero, come 2 o 1,5.
length-too-long = Indichi al massimo 24 ore. Annoti il resto in un altro giorno.
length-past-midnight = Così si supera la mezzanotte. Annoti nel giorno successivo ciò che è venuto dopo.
length-future = Non è ancora finito. Indichi un tempo più breve, o lo annoti più tardi.
what-missing = Scriva che cosa è stato fatto.

## What was logged, by month, newest first

what-you-logged = Che cosa ha annotato
what-was-logged = Che cosa è stato annotato
nothing-yet = Quest’anno non c’è ancora nulla. Cominci dal modulo.
nothing-then = Non è stato annotato nulla.
with = Con { $name }
with-somebody = Con un altro membro
logged-by = Annotato da { $name }
logged-by-somebody = Annotato da chi può ammettere nuovi membri
changed-since = Modificato in seguito
does-not-count = Non conta
struck-by = { $name } l’ha tolto dal conteggio il { DATETIME($struck, dateStyle: "long") }:
struck-by-somebody = Tolto dal conteggio il { DATETIME($struck, dateStyle: "long") }:
put-back-by = { $name } l’ha rimesso nel conteggio il { DATETIME($back, dateStyle: "long") }.
put-back-by-somebody = Rimesso nel conteggio il { DATETIME($back, dateStyle: "long") }.
struck-lately = { $struck ->
    [one] Una sua voce non conta più.
   *[other] { $struck } sue voci non contano più.
}
back-lately = { $back ->
    [one] Una sua voce conta di nuovo.
   *[other] { $back } sue voci contano di nuovo.
}

## The page of one entry

entry = Ore annotate
entry-what = Che cosa è stato fatto
entry-length = Durata
change-entry = Modificare questa voce
delete-note = Una voce eliminata non conta più e non si può recuperare.
delete-entry = Elimina questa voce
is-wrong = C’è qualcosa di sbagliato in questa voce?
strike-reason = Perché non conta?
strike-note = La voce resta nel registro di questa persona, che vede il suo nome e questo motivo.
strike = Togli dal conteggio
reason-missing = Scriva perché non conta.
changed-by-them = Questa voce è stata modificata dopo che lei ha aperto questa pagina. È mostrata com’è ora: prima la ricontrolli.
should-count = Questa voce dovrebbe contare, dopotutto?
put-back-note = Conta di nuovo com’era. La persona vede il suo nome e che lei l’ha rimessa.
put-back = Conta di nuovo

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Annotare ore per questa persona
log-for-them-note = Serve per un membro che non annota le proprie ore. La voce dice che l’ha annotata lei, e questa persona può modificarla o eliminarla.
theirs-on-hold = Questa iscrizione è in sospeso, quindi non si possono annotare ore.
name = Nome
open-short = Spazio aperto
share = La parte di quest’anno
left-first = Per primi vengono i membri a cui resta qualcosa da fare.
share-unknown = “—” significa che dalle ore annotate qui non si può sapere.
share-note = La parte di quest’anno si basa solo sulle ore annotate qui. Questo dipende anche da qualcosa che non è registrato qui:
as-of = Al { $day }
print-note = Per portare questa tabella a una riunione, stampi questa pagina.
