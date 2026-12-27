hours-in-year = Horas de voluntariado en { $year }
other-years = Otros años

## How the hours stand against what the organization's documents ask

what-is-asked = Lo que pide su organización
so-far = { $done } de { $needed }
so-far-alone = { $done } hasta ahora
over = Es más de lo que se pide.
depends-on = Esto depende también de algo que no se guarda aquí: { $facts }.
depends-on-something = Esto depende también de algo que no se guarda aquí.
no-reason = Los documentos dicen que no. No dicen por qué.
hours-asked = Las horas que se piden
not-kept = También se pide, pero no se guarda aquí
not-kept-note = Aquí no se puede ver si usted ya cumplió con esto.
not-kept-note-theirs = Aquí no se puede ver si esta persona ya cumplió con esto.
who-asks = La organización decide lo que pide.
unchecked = Ahora mismo no se puede comprobar lo que pide su organización. Inténtelo más tarde.

## What somebody is asked, whom another member says was there

worked-together = ¿Trabajaron juntos?
they-say = { $name } dice que trabajaron juntos el { $day }.
somebody-says = Otro miembro dice que trabajaron juntos el { $day }.
change-length-note = ¿Estuvo más tiempo, o menos? Cámbielo primero.
add-to-mine = Agregar a mis horas
was-not-there = No estuve allí
added = Se agregó a sus horas.
not-added = No se registró nada a su nombre.
already-added = Usted ya había agregado esto a sus horas.

## The form

log-hours = Registrar horas de voluntariado
what = ¿Qué hizo?
what-they-did = ¿Qué hizo esta persona?
what-note = Por ejemplo: Regué los canteros y barrí el sendero
hours = Horas
minutes = Minutos
day = Día
start = Hora de inicio
kind = ¿Qué tipo de trabajo fue?
other-work-note = Limpieza, reparaciones, planificación, trabajo de un comité o ayuda en un evento.
keeping-open-note = Estar allí para que otras personas pudieran entrar.
who-was-there = ¿Quién estuvo con usted?
who-was-there-note = A cada persona se le pregunta en su propia página. No se registra nada a nombre de quien no diga que sí.
save-hours = Guardar las horas
save-changes = Guardar los cambios
logged = { $asked ->
    [0] Registrado.
    [one] Registrado. Se le pregunta a una persona si estuvo con usted.
   *[other] Registrado. Se les pregunta a { $asked } personas si estuvieron con usted.
}
logged-in = Está con sus horas de { $year }.
changed = Esta entrada se cambió en otro lugar después de que usted abrió esta página.
gone = Esa entrada ya no está o ya no cuenta, así que no se guardó nada.
sent-before = Esto ya se guardó antes, y desde entonces se cambió, se eliminó o se quitó de la cuenta, así que ahora no se guardó nada. Para registrarlo como una entrada nueva, guarde de nuevo.
on-hold = Mientras su membresía esté en pausa, usted no puede registrar horas. Lo que registró antes sigue aquí.
day-missing = Indique el día.
day-unread = Indique el día de nuevo.
day-long-ago = Indique un día de { $year } o posterior.
day-future = Ese día todavía no ha llegado. Indique hoy o un día anterior.
start-unread = Indique de nuevo la hora de inicio o déjela vacía.
start-future = Esa hora de inicio todavía no ha llegado. Indique una anterior.
length-missing = Indique cuánto tiempo tomó.
length-unread = Indique el tiempo con un número, como 2 o 1,5.
length-too-long = Indique 24 horas como máximo. Registre el resto en otro día.
length-past-midnight = Eso pasa de la medianoche. Registre en el día siguiente lo que vino después.
length-future = Eso todavía no ha terminado. Indique menos tiempo o regístrelo más tarde.
what-missing = Escriba qué se hizo.

## What was logged, by month, newest first

what-you-logged = Lo que usted registró
what-was-logged = Lo que se registró
nothing-yet = Todavía no hay nada registrado este año. Empiece con el formulario.
nothing-then = No se registró nada.
with = Con { $name }
with-somebody = Con otro miembro
logged-by = Registrado por { $name }
logged-by-somebody = Registrado por alguien que puede admitir a nuevos miembros
changed-since = Cambiado después
does-not-count = No cuenta
struck-by = { $name } lo quitó de la cuenta el { DATETIME($struck, dateStyle: "long") }:
struck-by-somebody = Se quitó de la cuenta el { DATETIME($struck, dateStyle: "long") }:
put-back-by = { $name } volvió a incluirlo el { DATETIME($back, dateStyle: "long") }.
put-back-by-somebody = Se volvió a incluir el { DATETIME($back, dateStyle: "long") }.
struck-lately = { $struck ->
    [one] Una de sus entradas ya no cuenta.
   *[other] { $struck } de sus entradas ya no cuentan.
}
back-lately = { $back ->
    [one] Una de sus entradas vuelve a contar.
   *[other] { $back } de sus entradas vuelven a contar.
}

## The page of one entry

entry = Horas registradas
entry-what = Qué se hizo
entry-length = Cuánto tiempo
change-entry = Cambiar esta entrada
delete-note = Una entrada eliminada ya no cuenta y no se puede recuperar.
delete-entry = Eliminar esta entrada
is-wrong = ¿Hay algo incorrecto en esta entrada?
strike-reason = ¿Por qué no cuenta?
strike-note = La entrada permanece en el registro de esa persona, que ve el nombre de usted y este motivo.
strike = Quitar de la cuenta
reason-missing = Escriba por qué no cuenta.
changed-by-them = Esta entrada se cambió después de que usted abrió esta página. Se muestra como está ahora: revísela de nuevo primero.
should-count = ¿Debería contar esta entrada después de todo?
put-back-note = Vuelve a contar tal como estaba. Esa persona ve el nombre de usted y que la volvió a incluir.
put-back = Volver a contarla

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = Anotarle horas
log-for-them-note = Esto es para un miembro que no registra sus propias horas. La entrada dice que la registró usted, y esa persona puede cambiarla o eliminarla.
theirs-on-hold = Esta membresía está en pausa, así que no se le pueden anotar horas.
name = Nombre
open-short = Abrir el espacio
share = La parte de este año
left-first = Primero aparecen los miembros a quienes todavía les queda algo por hacer.
share-unknown = «—» significa que no se puede saber por las horas de aquí.
share-note = La parte de este año se basa solo en las horas registradas aquí. Esto depende también de algo que no se guarda aquí:
as-of = Al { $day }
print-note = Para llevar esta tabla a una reunión, imprima esta página.
