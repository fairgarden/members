hours-in-year = Godziny wolontariatu w { $year } r.
other-years = Inne lata

## How the hours stand against what the organization's documents ask

what-is-asked = O co prosi Twoja organizacja
so-far = { $done } z { $needed }
so-far-alone = { $done } do tej pory
over = To więcej, niż potrzeba.
depends-on = Zależy to także od czegoś, czego tu nie zapisujemy: { $facts }.
depends-on-something = Zależy to także od czegoś, czego tu nie zapisujemy.
no-reason = Według dokumentów: nie. Powodu nie podają.
hours-asked = Potrzebne godziny
not-kept = Też potrzebne, ale nie zapisujemy tego tutaj
not-kept-note = Nie widać tutaj, czy to już zrobione.
not-kept-note-theirs = Nie widać tutaj, czy ta osoba już to zrobiła.
who-asks = O tym, o co prosi, decyduje organizacja.
unchecked = Nie można teraz sprawdzić, o co prosi Twoja organizacja. Spróbuj później.

## What somebody is asked, whom another member says was there

worked-together = Czy pracowaliście razem?
they-say = { $name } mówi, że pracowaliście razem: { $day }.
somebody-says = Inna osoba mówi, że pracowaliście razem: { $day }.
change-length-note = Trwało to dla Ciebie dłużej lub krócej? Najpierw to zmień.
add-to-mine = Dodaj do moich godzin
was-not-there = Nie było mnie tam
added = Dodano do Twoich godzin.
not-added = Nic nie zapisano na Twoje konto.
already-added = To już wcześniej trafiło do Twoich godzin.

## The form

log-hours = Zapisz godziny wolontariatu
what = Co zostało zrobione?
what-they-did = Co zrobiła ta osoba?
what-note = Na przykład: Podlewanie grządek i zamiatanie ścieżki
hours = Godziny
minutes = Minuty
day = Dzień
start = Godzina rozpoczęcia
kind = Jaki to był rodzaj pracy?
other-work-note = Sprzątanie, naprawy, planowanie, praca komitetu lub pomoc przy wydarzeniu.
keeping-open-note = Obecność na miejscu, żeby inni mogli wejść.
who-was-there = Kto był z Tobą?
who-was-there-note = Każda z tych osób zobaczy pytanie na swojej stronie. Nic nie zapisujemy za nikogo, kto nie powie „tak”.
save-hours = Zapisz godziny
save-changes = Zapisz zmiany
logged = { $asked ->
    [0] Zapisano.
    [one] Zapisano. Pytamy jedną osobę, czy była z Tobą.
    [few] Zapisano. Pytamy { $asked } osoby, czy były z Tobą.
   *[other] Zapisano. Pytamy { $asked } osób, czy były z Tobą.
}
logged-in = Ten wpis jest wśród Twoich godzin z { $year } r.
changed = Ten wpis zmieniono w innym miejscu już po otwarciu tej strony.
gone = Tego wpisu już nie ma albo się nie liczy, więc nic nie zapisano.
sent-before = Ten wpis był już zapisany, a potem został zmieniony, usunięty albo przestał się liczyć, więc teraz nic nie zapisano. Aby zapisać go jako nowy wpis, zapisz jeszcze raz.
on-hold = Dopóki Twoje członkostwo jest wstrzymane, nie możesz zapisywać godzin. To, co było zapisane wcześniej, nadal tu jest.
day-missing = Podaj dzień.
day-unread = Podaj dzień jeszcze raz.
day-long-ago = Podaj dzień z { $year } r. lub późniejszy.
day-future = Ten dzień jeszcze nie nadszedł. Podaj dzisiejszy lub wcześniejszy.
start-unread = Podaj godzinę rozpoczęcia jeszcze raz albo zostaw puste pole.
start-future = Ta godzina jeszcze nie nadeszła. Podaj wcześniejszą.
length-missing = Podaj, ile to trwało.
length-unread = Podaj czas jako liczbę, na przykład 2 lub 1,5.
length-too-long = Podaj najwyżej 24 godziny. Resztę zapisz pod innym dniem.
length-past-midnight = To wykracza poza północ. To, co było po północy, zapisz pod następnym dniem.
length-future = To się jeszcze nie skończyło. Podaj krótszy czas albo zapisz to później.
what-missing = Napisz, co zostało zrobione.

## What was logged, by month, newest first

what-you-logged = Twoje wpisy
what-was-logged = Wpisy tej osoby
nothing-yet = W tym roku nie ma jeszcze żadnych wpisów. Zacznij od formularza.
nothing-then = Nie ma żadnych wpisów.
with = Razem z: { $name }
with-somebody = Razem z inną osobą
logged-by = Zapisane przez: { $name }
logged-by-somebody = Zapisane przez kogoś, kto może przyjmować nowych członków
changed-since = Później zmienione
does-not-count = Nie liczy się
struck-by = { $name }, { DATETIME($struck, dateStyle: "long") } – wpis przestał się liczyć. Powód:
struck-by-somebody = { DATETIME($struck, dateStyle: "long") } ten wpis przestał się liczyć. Powód:
put-back-by = { $name }, { DATETIME($back, dateStyle: "long") } – wpis znów się liczy.
put-back-by-somebody = { DATETIME($back, dateStyle: "long") } ten wpis znów zaczął się liczyć.
struck-lately = { $struck ->
    [one] Jeden z Twoich wpisów już się nie liczy.
    [few] { $struck } Twoje wpisy już się nie liczą.
   *[other] { $struck } Twoich wpisów już się nie liczy.
}
back-lately = { $back ->
    [one] Jeden z Twoich wpisów znów się liczy.
    [few] { $back } Twoje wpisy znów się liczą.
   *[other] { $back } Twoich wpisów znów się liczy.
}

## The page of one entry

entry = Zapisane godziny
entry-what = Co zostało zrobione
entry-length = Jak długo
change-entry = Zmień ten wpis
delete-note = Usunięty wpis się nie liczy i nie można go przywrócić.
delete-entry = Usuń ten wpis
is-wrong = Czy coś się nie zgadza w tym wpisie?
strike-reason = Dlaczego się nie liczy?
strike-note = Wpis pozostaje wśród wpisów tej osoby. Zobaczy ona Twoje imię i ten powód.
strike = Nie licz tego wpisu
reason-missing = Napisz, dlaczego się nie liczy.
changed-by-them = Ten wpis zmieniono już po otwarciu tej strony. Widać go w obecnej postaci: najpierw sprawdź go jeszcze raz.
should-count = Czy ten wpis powinien się jednak liczyć?
put-back-note = Wpis znów się liczy, tak jak przedtem. Ta osoba zobaczy Twoje imię i to, że wpis wrócił dzięki Tobie.
put-back = Licz go znowu

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Zapisz godziny za tę osobę
log-for-them-note = To dla osoby, która nie zapisuje swoich godzin sama. We wpisie widać, że pochodzi od Ciebie, a ta osoba może go zmienić lub usunąć.
theirs-on-hold = To członkostwo jest wstrzymane, więc nie można zapisać dla niego godzin.
name = Imię i nazwisko
open-short = Otwarte miejsce
share = Udział w tym roku
left-first = Najpierw są osoby, którym zostało jeszcze coś do zrobienia.
share-unknown = „—” oznacza, że nie da się tego stwierdzić na podstawie godzin zapisanych tutaj.
share-note = Udział w tym roku zależy tylko od godzin zapisanych tutaj. To zależy także od czegoś, czego tu nie zapisujemy:
as-of = Stan na: { $day }
print-note = Aby zabrać tę tabelę na spotkanie, wydrukuj tę stronę.
