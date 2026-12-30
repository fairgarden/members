ask-first = Bevor ein Mitglied einem Ausschuss beitritt
not-yet = Sie können noch keinem Ausschuss beitreten.
unchecked = Ob Sie einem Ausschuss beitreten können, lässt sich gerade nicht prüfen. Versuchen Sie es später noch einmal.
no-names = Sie können die Mitgliederliste nicht sehen, deshalb stehen hier keine Namen.
who-decides = Die Organisation entscheidet, welche Ausschüsse es gibt und wie man ihnen beitritt.
yours = Sie sind in diesem Ausschuss.
yours-since = Sie sind seit dem { $day } in diesem Ausschuss.
you-head = Sie leiten diesen Ausschuss.
you-hold = Sie haben ein Amt in diesem Ausschuss.
ends-at-meeting = Um das Amt abzugeben, sagen Sie es den anderen bei einem Treffen.
ends-by-keeper = Um das Amt abzugeben, sagen Sie der Person Bescheid, die die Ämter verwaltet.
head = Leitung
nobody-heads-it = Noch niemand
members = Mitglieder
nobody-on-it = Noch niemand
name-you = { $name } (Sie)
when-it-meets = Wann die Treffen sind
meets = { $week ->
    [first] Am ersten
    [second] Am zweiten
    [third] Am dritten
    [fourth] Am vierten
    [first-and-third] Am ersten und dritten
    [second-and-fourth] Am zweiten und vierten
    [none] Jeden
   *[last] Am letzten
} { $day ->
    [monday] Montag
    [tuesday] Dienstag
    [wednesday] Mittwoch
    [thursday] Donnerstag
    [friday] Freitag
    [saturday] Samstag
   *[sunday] Sonntag
}{ $often ->
    [weekly] {""}
    [every-two-months] {" "}jedes zweiten Monats, ab Januar
    [quarterly] {" "}im Januar, April, Juli und Oktober
    [yearly] {" "}im Januar, einmal im Jahr
   *[monthly] {" "}jedes Monats
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = Beitritt
by-yourself = Jedes Mitglied kann beitreten.
by-head = Fragen Sie an, und die Leitung entscheidet.
by-list = Fragen Sie an, und jemand, der neue Mitglieder aufnehmen kann, entscheidet.
by-vote = Der Ausschuss stimmt ab. Kommen Sie zu einem seiner Treffen und fragen Sie.
by-asking = Fragen Sie die Leitung.
by-asking-officer = Fragen Sie jemanden aus dem Vorstand.
by-office = Er heißt wie ein Amt, deshalb tritt ihm hier niemand bei.
means-meetings = Wer in einem Ausschuss ist, kommt zu dessen Treffen.
see-meetings = Treffen ansehen
join = Beitreten
ask-to-join = Beitritt anfragen
ask-again = Noch einmal anfragen
take-back = Anfrage zurückziehen
you-asked = Sie haben den Beitritt angefragt. Noch hat niemand geantwortet.
you-asked-no = Sie haben den Beitritt angefragt, und die Antwort war vorerst Nein.
who-asks = Wer beitreten möchte
make-sure = Bevor Sie Ja sagen
cannot-join = Diese Person kann noch nicht beitreten:
let-in = In den Ausschuss aufnehmen
leave = Austreten
leave-question = { $committee } verlassen?
leave-note = Wenn Sie etwas für den Ausschuss tun, sagen Sie zuerst den anderen Bescheid.
leave-back = { $joining ->
    [open] Sie können jederzeit wieder beitreten.
    [head] Um zurückzukommen, müssen Sie noch einmal anfragen.
    [vote] Um zurückzukommen, muss der Ausschuss abstimmen.
   *[unsaid] Um zurückzukommen, müssen Sie anfragen.
}
leave-last = Nur Sie können hier neue Mitglieder aufnehmen, und zwar weil Sie in diesem Ausschuss sind. Bevor Sie ihn verlassen, muss ihm jemand anders beitreten.
stay = Dabeibleiben
