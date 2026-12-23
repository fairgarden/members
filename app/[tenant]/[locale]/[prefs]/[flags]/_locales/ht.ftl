members = Manm
members-description = Estati manm ou, ak sa w pataje ak kominote a.

## Said in more than one place

optional = (si w vle)
yes = Wi
no = Non
status-error = Erè
status-information = Enfòmasyon
status-warning = Atansyon
saving = N ap anrejistre…
loading = Ap chaje…
sign-out = Dekonekte
read-the-policy = Li kondisyon pou manm yo
policy = Kondisyon pou manm
terms-lede = Ki moun ki ka vin manm, ak sa sa vle di pou w manm isit la.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Ale nan kontni prensipal la
menu = Meni
close = Fèmen
account-menu = Kont
site-home = Paj akèy { $name }
notifications = Notifikasyon
status-success = Fini
your-services = Sèvis ou yo

## Signing in

welcome = Byenveni
welcome-lede = Konekte pou w wè estati manm ou ak pwofil ou.
welcome-referred-lede = Yon manm envite w vin manm tou. Konekte pou w wè sa w bezwen pou sa.
sign-in = Konekte

## What went wrong, above the page

error-title = Sa pa mache.
error-access-denied = Ou anile koneksyon an.
error-expired = Koneksyon an pran twòp tan. Eseye ankò.
error-sign-in-failed = Nou pa rive konekte w. Eseye ankò.
error-referral-unavailable = Yon moun gentan sèvi ak lyen rekòmandasyon sa a, oswa li ekspire. Mande yon lòt.
error-kept-for-later = Sa ou te ekri a la toujou. Ou pa ka vin manm kounye a: remèt li ankò pita.
error-unknown = Gen yon bagay ki pa mache. Eseye ankò.

## Becoming a member

become-a-member = Vin manm
join-lede = { $status ->
    [probationary] Ou ka vin manm kounye a, ak yon peryòd esè.
   *[active] Ou ka vin manm kounye a.
}
join-blocked-lede = Anvan ou ka vin manm:
join-email-unverified = Konfime adrès imèl ou: louvri lyen nou te voye ba ou a. Ou ka mande yon lòt nan kont ou.
join-email-unshared = Pataje adrès imèl ou ak sèvis Manm nan, pou nou ka ekri w.
referred-by = { $name } rekòmande w.
referred-by-someone = Yon manm rekòmande w.
join = Vin manm
share-more = Pataje plis enfòmasyon ak sèvis Manm nan
go-to-account = Ale sou kont ou
check-again = Tcheke ankò
check-again-note = Ou chanje yon bagay nan kont ou? Tcheke ankò pou sèvis Manm nan ka wè chanjman an.
who-may-join = Se òganizasyon an ki deside ki moun ki ka vin manm.
signed-in-as = Ou konekte kòm { $who }.

## Membership

join-asks-lede = Men sa ou bezwen fè pou w vin manm isit la.
requirement-done = Fèt
requirement-left = Poko fèt
ask-to-join = Mande pou w vin manm
ask-to-join-note = Apre sa, yon moun nan òganizasyon an ap gade pwen sa yo avèk ou epi make sa ki fèt. Lè tout fèt, ou vin manm.
asked-to-join = Ou te mande pou w vin manm { DATETIME($applied, dateStyle: "long") }.
asked-to-join-note = Yon moun nan òganizasyon an make sa ki fèt ofiramezi. Lè tout fèt, ou vin manm.
who-to-ask = Ki moun pou w mande: { $who }.
add-referral = Ajoute rekòmandasyon sa a
withdraw-request = Retire demann mwen an
turned-down = Ou te mande pou w vin manm, epi yo pa t aksepte demann ou an { DATETIME($declined, dateStyle: "long") }.
turned-down-note = Ou ka mande ankò.
joining-unavailable = Ou pa ka vin manm kounye a. Eseye ankò pita.
membership = Estati manm
member-status-probationary = Nan peryòd esè
member-status-active = Aktif
member-status-lapsed = Ekspire
member-status-suspended = Sispandi
membership-status = Estati
member-since = Manm depi
member-roles = Wòl
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Sèvis ou pataje estati manm ou avèk yo ap wè sa, ansanm ak ti non w.

## Their profile

your-profile = Pwofil ou
nickname = Ti non
about-you = Pale de ou menm
about-you-note = Lòt manm yo ap wè sa.
save-profile = Anrejistre pwofil la
saved = Li anrejistre.
save-failed = Nou pa rive anrejistre l.
session-ended = Sesyon w fini. Konekte ankò.

## Referring someone

refer-someone = Rekòmande yon moun
refer-note = Bay yon moun ou fè konfyans yon lyen. L ap mache yon sèl fwa, pandan 30 jou. Se òganizasyon an ki deside si rekòmandasyon an konte.
referral-until = Jiska { DATETIME($expires, dateStyle: "medium") }
create-referral = Kreye yon lyen rekòmandasyon

## Their account, kept by the id service

applicants = Demann pou vin manm
people-waiting = { $waiting ->
   *[other] { $waiting } moun mande pou yo vin manm.
}
see-applicants = Gade demann yo
your-account = Kont ou
your-account-note = Se nan kont ou nou konsève imèl ou, non w, sèks ou, lang ou, nimewo telefòn ou ak adrès ou yo. Se la tou yo deside ki lòt moun ki ka wè yo.
manage-account = Jere kont ou

## How this browser shows the site, at the foot of the account menu

language = Lang
language-note = Pou aparèy sa a sèlman, pou w ka montre yon paj bay yon moun ki li yon lòt lang. Lang ou pito a nan kont ou.
theme = Tèm
theme-system = Oto
theme-light = Klè
theme-dark = Fonse
set-up = Prepare òganizasyon w lan
set-up-lede = Pèsonn poko ka vin manm. Lè règ nou yo an vigè, n ap envite tout moun ki sou lis ou a.
kind-question = Èske li gen manm deja?
kind-existing = Wi, se yon gwoup ki la deja
kind-existing-note = Ekri tout moun ki manm kounye a. Yo kenbe plas yo, epi yo pa bezwen mande pou yo vin manm.
kind-new = Non, li fèk ap kòmanse
kind-new-note = Ekri yon akò fondasyon. Li bay non premye manm yo ak pòs yo genyen, menm jan ak yon ak kreyasyon, kit ou anrejistre òganizasyon an kit ou pa anrejistre l.
continue = Kontinye
said-exists = Ou di li gen manm deja.
said-new = Ou di li fèk ap kòmanse.
change-answer = Chanje repons lan
rules = Règ nou yo
rules-existing-note = Mete règleman, politik ak pwosedi nou genyen yo nan Procedure, oswa ekri yo la. Etap sa a fini lè yo an vigè epi yo di kiyès ki ka vin manm.
rules-new-note = Ekri akò fondasyon an ak règleman nou yo nan Procedure. Etap sa a fini lè yo an vigè: yo bay non premye manm yo, epi yo di kiyès ki ka vin manm apre.
open-procedure = Louvri Procedure
your-members = Manm nou yo
people-listed = { $listed ->
    [0] Poko gen moun sou lis la.
   *[other] { $listed } moun sou lis la.
}
without-address = { $missing } moun pa gen adrès imèl, kidonk nou poko ka envite yo.
founders-named = Akò fondasyon an bay non { $named } moun ki pa sou lis la.
bring-founders = Mete yo sou lis la
nobody-confirms = Pa gen moun sou lis la ki ka aksepte nouvo manm. Bò kote chak moun ki gen yon pòs, ekri ki pòs, jan règleman nou yo rele l.
who-confirms = Moun règleman nou yo bay travay sa a: { $who }.
see-list = Gade lis la
invitations = Envitasyon
invitations-note = Tout moun ki gen adrès imèl ap resevwa yon lyen pou konekte, epi ou menm tou, pou w ka wè sa yo resevwa. Apre sa, nenpòt moun ka mande pou l vin manm.
invite-everyone = Envite tout moun
invite-later = Ou ka voye yo lè rès la fin fèt.
invited-people = Nou envite { $sent } moun.
not-invited = { $failed } envitasyon pa t ka ale. Eseye ankò.
not-open = Li poko louvri
not-open-lede = Y ap prepare òganizasyon sa a toujou. Ou ka vin manm lè l pare.
not-here-yet = Moun nou envite ki poko antre
people-not-here = { $waiting } moun nou envite poko konekte.
see-who = Gade kiyès
fill-in-application = Ranpli aplikasyon an
go-on-with-application = Kontinye aplikasyon an
fill-in-application-note = Se konsa ou mande pou w vin manm. Ou ka kanpe epi kontinye pita.
change-my-answers = Chanje repons mwen yo
delete-my-answers = Efase repons mwen yo
needs-answer = Fòk ou reponn kesyon sa a.
needs-agreement = Fòk ou dakò ak sa pou w vin manm.
only-after = Sèlman si ou reponn “{ $answer }” pou “{ $question }”.
application-form = Fòm aplikasyon
whose-question = Pou kiyès li ye?
whose-own = Yon gwoup mwen ladan l
whose-own-note = Ou sou lis manm yo depi nan kòmansman.
whose-other = Yon gwoup m ap ede
whose-other-note = Lè nou fin envite manm yo, ou vin konseye gwoup la. Ou ka li sa manm yo li epi ekri bouyon, men ou pa ka vote ni apwouve anyen, epi gwoup la ka mete fen nan sa nenpòt lè.
said-own = Ou di ou nan gwoup la.
said-other = Ou di w ap ede gwoup la.
invitations-note-advisor = Tout moun ki gen adrès imèl ap resevwa yon lyen pou konekte. Apre sa, ou se konseye yo, epi nenpòt lòt moun ka mande pou l vin manm.
from-organization = Òganizasyon ou
from-organization-note = Manm yo wè l bò kote non w.
advisors = Konseye
advisors-note = Yo ede òganizasyon an depi deyò. Yo li sa manm yo li epi yo ekri bouyon, men yo pa gen vòt.
you-advise = Ou se yon konseye
you-advise-lede = Ou li sa manm yo li epi ou ekri bouyon. Se manm yo ki deside sa k ap fèt ak yo.
you-keep-list = Ou ka korije lis sa a jiskaske yon moun ki ka aksepte manm konekte.
stop-advising = Sispann bay konsèy
stop-advising-note = Pou w vin manm, sispann bay konsèy anvan, epi mande pou w vin manm.
