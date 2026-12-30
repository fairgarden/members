ask-first = Zanim członek dołączy do komitetu
not-yet = Nie możesz jeszcze dołączyć do komitetu.
unchecked = Nie da się teraz sprawdzić, czy możesz dołączyć do komitetu. Spróbuj później.
no-names = Nie widzisz listy członków, więc nie ma tu nazwisk.
who-decides = Organizacja decyduje, jakie są komitety i jak się do nich dołącza.
yours = Należysz do tego komitetu.
yours-since = Należysz do tego komitetu od { $day }.
you-head = Kierujesz tym komitetem.
you-hold = Pełnisz funkcję w tym komitecie.
ends-at-meeting = Aby zrezygnować z funkcji, powiedz o tym pozostałym na zebraniu.
ends-by-keeper = Aby zrezygnować z funkcji, powiedz o tym osobie, która prowadzi listę funkcji.
head = Kieruje
nobody-heads-it = Jeszcze nikt
members = Członkowie
nobody-on-it = Jeszcze nikt
name-you = { $name } (Ty)
when-it-meets = Kiedy się spotyka
meets = { $day ->
    [wednesday]
        { $week ->
            [first] Pierwsza
            [second] Druga
            [third] Trzecia
            [fourth] Czwarta
            [first-and-third] Pierwsza i trzecia
            [second-and-fourth] Druga i czwarta
            [none] Każda
           *[last] Ostatnia
        }
    [saturday]
        { $week ->
            [first] Pierwsza
            [second] Druga
            [third] Trzecia
            [fourth] Czwarta
            [first-and-third] Pierwsza i trzecia
            [second-and-fourth] Druga i czwarta
            [none] Każda
           *[last] Ostatnia
        }
    [sunday]
        { $week ->
            [first] Pierwsza
            [second] Druga
            [third] Trzecia
            [fourth] Czwarta
            [first-and-third] Pierwsza i trzecia
            [second-and-fourth] Druga i czwarta
            [none] Każda
           *[last] Ostatnia
        }
   *[other]
        { $week ->
            [first] Pierwszy
            [second] Drugi
            [third] Trzeci
            [fourth] Czwarty
            [first-and-third] Pierwszy i trzeci
            [second-and-fourth] Drugi i czwarty
            [none] Każdy
           *[last] Ostatni
        }
} { $day ->
    [monday] poniedziałek
    [tuesday] wtorek
    [wednesday] środa
    [thursday] czwartek
    [friday] piątek
    [saturday] sobota
   *[sunday] niedziela
}{ $often ->
    [weekly] {""}
    [every-two-months] {" "}miesiąca, co dwa miesiące, począwszy od stycznia
    [quarterly] {" "}stycznia, kwietnia, lipca i października
    [yearly] {" "}stycznia, raz w roku
   *[monthly] {" "}każdego miesiąca
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = Jak dołączyć
by-yourself = Może dołączyć każdy członek.
by-head = Poproś, a zdecyduje osoba, która nim kieruje.
by-list = Poproś, a zdecyduje ktoś, kto może przyjmować nowych członków.
by-vote = Komitet głosuje. Przyjdź na jego zebranie i poproś.
by-asking = Zapytaj osobę, która nim kieruje.
by-asking-officer = Zapytaj kogoś z zarządu.
by-office = Nazywa się tak jak funkcja, więc nikt tu do niego nie dołącza.
means-meetings = Być w komitecie to przychodzić na jego zebrania.
see-meetings = Zobacz zebrania
join = Dołącz
ask-to-join = Poproś o przyjęcie
ask-again = Poproś ponownie
take-back = Wycofaj prośbę
you-asked = Prośba o przyjęcie wysłana. Nikt jeszcze nie odpowiedział.
you-asked-no = Na prośbę o przyjęcie odpowiedź brzmi na razie: nie.
who-asks = Kto chce dołączyć
make-sure = Zanim się zgodzisz
cannot-join = Ta osoba nie może jeszcze dołączyć:
let-in = Dodaj do komitetu
leave = Opuść
leave-question = Opuścić { $committee }?
leave-note = Jeśli robisz coś dla komitetu, najpierw powiedz o tym pozostałym.
leave-back = { $joining ->
    [open] Możesz dołączyć ponownie w każdej chwili.
    [head] Aby wrócić, trzeba poprosić ponownie.
    [vote] Aby wrócić, potrzebne jest głosowanie komitetu.
   *[unsaid] Aby wrócić, trzeba poprosić.
}
leave-last = Tylko Ty możesz tu przyjmować nowych członków, i to dlatego, że należysz do tego komitetu. Zanim z niego odejdziesz, musi dołączyć ktoś inny.
stay = Zostań
