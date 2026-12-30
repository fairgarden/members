ask-first = Prima che un membro entri in un comitato
not-yet = Non può ancora entrare in un comitato.
unchecked = Ora non è possibile verificare se può entrare in un comitato. Riprovi più tardi.
no-names = Non può vedere l’elenco dei membri, quindi qui non compaiono nomi.
who-decides = L’organizzazione decide quali comitati ci sono e come vi si entra.
yours = Fa parte di questo comitato.
yours-since = Fa parte di questo comitato dal { $day }.
you-head = Dirige questo comitato.
you-hold = Ha un incarico in questo comitato.
ends-at-meeting = Per lasciare l’incarico, avvisi gli altri in una riunione.
ends-by-keeper = Per lasciare l’incarico, avvisi chi tiene l’elenco degli incarichi.
head = Direzione
nobody-heads-it = Ancora nessuno
members = Membri
nobody-on-it = Ancora nessuno
name-you = { $name } (Lei)
when-it-meets = Quando si riunisce
meets = { $day ->
    [sunday]
        { $week ->
            [first] La prima
            [second] La seconda
            [third] La terza
            [fourth] La quarta
            [first-and-third] La prima e la terza
            [second-and-fourth] La seconda e la quarta
            [none] Ogni
           *[last] L’ultima
        }
   *[other]
        { $week ->
            [first] Il primo
            [second] Il secondo
            [third] Il terzo
            [fourth] Il quarto
            [first-and-third] Il primo e il terzo
            [second-and-fourth] Il secondo e il quarto
            [none] Ogni
           *[last] L’ultimo
        }
} { $day ->
    [monday] lunedì
    [tuesday] martedì
    [wednesday] mercoledì
    [thursday] giovedì
    [friday] venerdì
    [saturday] sabato
   *[sunday] domenica
}{ $often ->
    [weekly] {""}
    [every-two-months] {" "}del mese, ogni due mesi a partire da gennaio
    [quarterly] {" "}di gennaio, aprile, luglio e ottobre
    [yearly] {" "}di gennaio, una volta all’anno
   *[monthly] {" "}di ogni mese
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = Come entrare
by-yourself = Può entrare qualsiasi membro.
by-head = Lo chieda, e decide chi dirige il comitato.
by-list = Lo chieda, e decide qualcuno che può ammettere nuovi membri.
by-vote = Il comitato vota. Venga a una delle sue riunioni e lo chieda.
by-asking = Chieda a chi lo dirige.
by-asking-officer = Chieda a qualcuno del direttivo.
by-office = Ha il nome di un incarico, quindi qui non vi entra nessuno.
means-meetings = Far parte di un comitato significa andare alle sue riunioni.
see-meetings = Vedi le riunioni
join = Entra
ask-to-join = Chiedi di entrare
ask-again = Chiedi di nuovo
take-back = Ritira la richiesta
you-asked = Ha chiesto di entrare. Nessuno ha ancora risposto.
you-asked-no = Ha chiesto di entrare, e per ora la risposta è stata no.
who-asks = Chi chiede di entrare
make-sure = Prima di dire di sì
cannot-join = Non può ancora entrare:
let-in = Aggiungi al comitato
leave = Esci
leave-question = Uscire da { $committee }?
leave-note = Se fa qualcosa per il comitato, avvisi prima gli altri.
leave-back = { $joining ->
    [open] Può rientrare quando vuole.
    [head] Per rientrare dovrà chiederlo di nuovo.
    [vote] Per rientrare il comitato dovrà votare.
   *[unsaid] Per rientrare dovrà chiederlo.
}
leave-last = Lei è l’unica persona qui che può accogliere nuovi membri, e lo può perché fa parte di questo comitato. Prima di uscirne, deve entrarci qualcun altro.
stay = Resta
