ask-first = Antes de que un miembro se una a un comité
not-yet = Todavía no puede unirse a un comité.
unchecked = Ahora no se puede comprobar si puede unirse a un comité. Inténtelo más tarde.
no-names = No puede ver la lista de miembros, así que aquí no aparecen nombres.
who-decides = La organización decide qué comités hay y cómo se entra en ellos.
yours = Está en este comité.
yours-since = Está en este comité desde el { $day }.
you-head = Dirige este comité.
you-hold = Tiene un cargo en este comité.
ends-at-meeting = Para dejar el cargo, avise a los demás en una reunión.
ends-by-keeper = Para dejar el cargo, avise a quien lleva el registro de los cargos.
head = Dirección
nobody-heads-it = Nadie todavía
members = Miembros
nobody-on-it = Nadie todavía
name-you = { $name } (usted)
when-it-meets = Cuándo se reúne
meets = { $often ->
    [weekly]
        Todos los { $day ->
            [monday] lunes
            [tuesday] martes
            [wednesday] miércoles
            [thursday] jueves
            [friday] viernes
            [saturday] sábados
           *[sunday] domingos
        }
   *[other]
        { $week ->
            [first] El primer
            [second] El segundo
            [third] El tercer
            [fourth] El cuarto
            [first-and-third] El primer y el tercer
            [second-and-fourth] El segundo y el cuarto
           *[last] El último
        } { $day ->
            [monday] lunes
            [tuesday] martes
            [wednesday] miércoles
            [thursday] jueves
            [friday] viernes
            [saturday] sábado
           *[sunday] domingo
        }{ $often ->
            [every-two-months] {" "}del mes, cada dos meses a partir de enero
            [quarterly] {" "}de enero, abril, julio y octubre
            [yearly] {" "}de enero, una vez al año
           *[monthly] {" "}de cada mes
        }
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = Cómo unirse
by-yourself = Puede unirse cualquier miembro.
by-head = Pídalo, y decide quien dirige el comité.
by-list = Pídalo, y decide alguien que puede admitir a nuevos miembros.
by-vote = El comité lo vota. Vaya a una de sus reuniones y pídalo.
by-asking = Pregunte a quien lo dirige.
by-asking-officer = Pregunte a alguien de la directiva.
by-office = Tiene el nombre de un cargo, así que aquí nadie se une a él.
means-meetings = Estar en un comité significa ir a sus reuniones.
see-meetings = Ver las reuniones
join = Unirse
ask-to-join = Pedir unirse
ask-again = Pedirlo otra vez
take-back = Retirar mi solicitud
you-asked = Pidió unirse. Nadie ha respondido todavía.
you-asked-no = Pidió unirse, y por ahora la respuesta fue que no.
who-asks = Quién pide unirse
make-sure = Antes de decir que sí
cannot-join = Todavía no puede unirse:
let-in = Añadir al comité
leave = Salir
leave-question = ¿Salir de { $committee }?
leave-note = Si hace algo para el comité, avise primero a los demás.
leave-back = { $joining ->
    [open] Puede volver a unirse cuando quiera.
    [head] Para volver, tendrá que pedirlo otra vez.
    [vote] Para volver, el comité tendrá que votarlo.
   *[unsaid] Para volver, tendrá que pedirlo.
}
leave-last = Usted es la única persona aquí que puede admitir a nuevos miembros, y lo puede por estar en este comité. Para salir, antes tiene que entrar otra persona.
stay = Seguir en él
