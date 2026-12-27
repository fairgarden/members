hours-in-year = Lè travay volontè nan ane { $year }
other-years = Lòt ane

## How the hours stand against what the organization's documents ask

what-is-asked = Sa òganizasyon ou mande
so-far = { $done } sou { $needed }
so-far-alone = { $done } jiska prezan
over = Sa plis pase sa yo mande.
depends-on = Sa depann tou de yon bagay ki pa anrejistre isit la: { $facts }.
depends-on-something = Sa depann tou de yon bagay ki pa anrejistre isit la.
no-reason = Dokiman yo di non. Yo pa di poukisa.
hours-asked = Lè yo mande yo
not-kept = Yo mande sa tou, men li pa anrejistre isit la
not-kept-note = Isit la, nou pa ka wè si ou fè sa deja.
not-kept-note-theirs = Isit la, nou pa ka wè si moun sa a fè sa deja.
who-asks = Se òganizasyon an ki deside sa li mande.
unchecked = Nou pa ka verifye kounye a sa òganizasyon ou mande. Eseye ankò pita.

## What somebody is asked, whom another member says was there

worked-together = Èske nou te travay ansanm?
they-say = { $name } di nou te travay ansanm { $day }.
somebody-says = Yon lòt manm di nou te travay ansanm { $day }.
change-length-note = Èske ou te la pi lontan, oswa mwens tan? Chanje sa anvan.
add-to-mine = Ajoute nan Lè Mwen Yo
was-not-there = Mwen Pa t La
added = Nou ajoute l nan lè ou yo.
not-added = Nou pa anrejistre anyen pou ou.
already-added = Ou te deja ajoute sa nan lè ou yo.

## The form

log-hours = Anrejistre lè travay volontè
what = Kisa ou te fè?
what-they-did = Kisa moun sa a te fè?
what-note = Pa egzanp: Wouze platbann yo epi bale chemen an
hours = Èdtan
minutes = Minit
day = Jou
start = Lè li te kòmanse
kind = Ki kalite travay li te ye?
other-work-note = Netwaye, repare, planifye, travay yon komite, oswa ede nan yon evènman.
keeping-open-note = Rete la pou lòt moun te ka antre.
who-was-there = Ki moun ki te avè ou?
who-was-there-note = N ap mande chak moun sou pwòp paj li. Nou pa anrejistre anyen pou yon moun ki pa di wi.
save-hours = Anrejistre Lè Yo
save-changes = Anrejistre Chanjman Yo
logged = { $asked ->
    [0] Li anrejistre.
    [one] Li anrejistre. N ap mande yon moun si li te avè ou.
   *[other] Li anrejistre. N ap mande { $asked } moun si yo te avè ou.
}
logged-in = Li nan lè ou yo pou ane { $year }.
changed = Yon lòt kote, yo chanje sa a apre ou te louvri paj sa a.
gone = Sa ou t ap gade a pa la ankò, oswa li pa konte ankò, kidonk nou pa anrejistre anyen.
sent-before = Sa a te deja anrejistre, epi apre sa yo chanje l, efase l oswa retire l nan total la, kidonk nou pa anrejistre anyen kounye a. Pou mete l kòm yon nouvo antre, anrejistre ankò.
on-hold = Pandan estati manm ou an poz, ou pa ka anrejistre lè. Sa ou te anrejistre anvan an toujou la.
day-missing = Mete jou a.
day-unread = Mete jou a ankò.
day-long-ago = Mete yon jou nan ane { $year } oswa apre.
day-future = Jou sa a poko rive. Mete jodi a oswa yon jou anvan.
start-unread = Mete lè li te kòmanse a ankò, oswa kite l vid.
start-future = Lè sa a poko rive. Mete yon lè ki pi bonè.
length-missing = Mete konbyen tan sa te pran.
length-unread = Mete konbyen tan ak yon chif, tankou 2 oswa 1.5.
length-too-long = Mete 24 èdtan omaksimòm. Anrejistre rès la nan yon lòt jou.
length-past-midnight = Sa depase minwi. Anrejistre sa ki vini apre minwi nan jou apre a.
length-future = Sa poko fini. Mete mwens tan, oswa anrejistre l pita.
what-missing = Ekri sa ki te fèt.

## What was logged, by month, newest first

what-you-logged = Sa ou anrejistre
what-was-logged = Sa ki anrejistre
nothing-yet = Poko gen anyen ki anrejistre ane sa a. Kòmanse ak fòmilè a.
nothing-then = Pa gen anyen ki te anrejistre.
with = Avèk { $name }
with-somebody = Avèk yon lòt manm
logged-by = Se { $name } ki anrejistre l
logged-by-somebody = Se yon moun ki ka asepte nouvo manm ki anrejistre l
changed-since = Li chanje apre sa
does-not-count = Pa konte
struck-by = { $name } retire sa nan total la { DATETIME($struck, dateStyle: "long") }:
struck-by-somebody = Yo retire sa nan total la { DATETIME($struck, dateStyle: "long") }:
put-back-by = { $name } remete l nan total la { DATETIME($back, dateStyle: "long") }.
put-back-by-somebody = Yo remete l nan total la { DATETIME($back, dateStyle: "long") }.
struck-lately = { $struck ->
    [one] Gen youn nan sa ou anrejistre yo ki pa konte ankò.
   *[other] Gen { $struck } nan sa ou anrejistre yo ki pa konte ankò.
}
back-lately = { $back ->
    [one] Gen youn nan sa ou anrejistre yo ki konte ankò.
   *[other] Gen { $back } nan sa ou anrejistre yo ki konte ankò.
}

## The page of one entry

entry = Lè ki anrejistre
entry-what = Sa ki te fèt
entry-length = Konbyen tan
change-entry = Chanje sa a
delete-note = Si ou efase l, li pa konte ankò, epi ou pa ka fè l tounen.
delete-entry = Efase Sa a
is-wrong = Èske gen yon bagay ki pa bon nan sa a?
strike-reason = Poukisa li pa konte?
strike-note = Li rete nan dosye moun sa a. Moun nan ap wè non ou ak rezon sa a.
strike = Retire nan Total la
reason-missing = Ekri poukisa li pa konte.
changed-by-them = Yo chanje sa a apre ou te louvri paj sa a. Ou wè l jan li ye kounye a: tcheke l ankò anvan.
should-count = Èske sa a ta dwe konte kanmenm?
put-back-note = L ap konte ankò jan li te ye a. Moun nan ap wè non ou ak se ou ki remete l.
put-back = Konte l Ankò

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Anrejistre lè pou moun sa a
log-for-them-note = Sa a se pou yon manm ki pa anrejistre lè li yo limenm. L ap make se ou ki anrejistre l, epi moun nan ka chanje l oswa efase l.
theirs-on-hold = Estati manm sa a an poz, kidonk nou pa ka anrejistre lè pou li.
name = Non
open-short = Espas louvri
share = Pati pa l ane sa a
left-first = Manm ki gen bagay ki rete pou yo fè vini an premye.
share-unknown = “—” vle di nou pa ka konnen sa ak lè ki anrejistre isit la.
share-note = Pati ane sa a baze sèlman sou lè ki anrejistre isit la. Bagay sa yo depann tou de yon bagay ki pa anrejistre isit la:
as-of = Jiska { $day }
print-note = Pou pote tablo sa a nan yon reyinyon, enprime paj sa a.
