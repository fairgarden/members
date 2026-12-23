members = Miembros
members-description = Su membresía y lo que comparte con la comunidad.

## Said in more than one place

optional = (opcional)
yes = Sí
no = No
status-error = Error
status-information = Información
status-warning = Advertencia
saving = Guardando…
loading = Cargando…
sign-out = Cerrar sesión
read-the-policy = Leer las condiciones de membresía
policy = Condiciones de membresía
terms-lede = Quién puede unirse y qué significa ser miembro aquí.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Saltar al contenido principal
menu = Menú
close = Cerrar
account-menu = Cuenta
site-home = Inicio de { $name }
notifications = Notificaciones
status-success = Listo
your-services = Sus servicios

## Signing in

welcome = { $gender ->
    [female] Bienvenida
    [male] Bienvenido
   *[other] Le damos la bienvenida
}
welcome-lede = Inicie sesión para ver su membresía y su perfil.
welcome-referred-lede = Un miembro le envió una invitación para unirse. Inicie sesión para ver qué se necesita.
sign-in = Iniciar sesión

## What went wrong, above the page

error-title = Eso no funcionó.
error-access-denied = Usted canceló el inicio de sesión.
error-expired = El inicio de sesión tardó demasiado. Inténtelo de nuevo.
error-sign-in-failed = No se pudo iniciar sesión. Inténtelo de nuevo.
error-referral-unavailable = Ese enlace de recomendación ya se usó o ya venció. Pida otro.
error-kept-for-later = Lo que escribió se guardó. Ahora no es posible unirse: entregue la solicitud de nuevo más tarde.
error-unknown = Algo salió mal. Inténtelo de nuevo.

## Becoming a member

become-a-member = Hágase miembro
join-lede = { $status ->
    [probationary] Puede unirse ahora, como miembro en período de prueba.
   *[active] Puede unirse ahora.
}
join-blocked-lede = Antes de poder unirse:
join-email-unverified = Confirme su correo electrónico: abra el enlace que le enviamos. Desde su cuenta puede pedir otro.
join-email-unshared = Comparta su correo electrónico con el servicio Miembros, para que podamos escribirle.
referred-by = Tiene la recomendación de { $name }.
referred-by-someone = Tiene la recomendación de un miembro.
join = Unirse
share-more = Compartir más datos con Miembros
go-to-account = Ir a su cuenta
check-again = Revisar de nuevo
check-again-note = ¿Cambió algo en su cuenta? Revise de nuevo para que el servicio Miembros vea el cambio.
who-may-join = La organización decide quién puede unirse.
signed-in-as = Sesión iniciada como { $who }.

## Membership

join-asks-lede = Esto es lo que se necesita para unirse aquí.
requirement-done = Hecho
requirement-left = Pendiente
ask-to-join = Pedir unirse
ask-to-join-note = Después, alguien de la organización repasa estos puntos con usted y marca los que ya están hechos. Cuando lo estén todos, será miembro.
asked-to-join = Pidió unirse el { DATETIME($applied, dateStyle: "long") }.
asked-to-join-note = Alguien de la organización va marcando lo que ya está hecho. Cuando lo esté todo, será miembro.
who-to-ask = A quién preguntar: { $who }.
add-referral = Añadir su recomendación
withdraw-request = Retirar mi solicitud
turned-down = Pidió unirse, y su solicitud no se aceptó. Se decidió el { DATETIME($declined, dateStyle: "long") }.
turned-down-note = Puede volver a pedirlo.
joining-unavailable = Ahora no es posible unirse. Inténtelo de nuevo más tarde.
membership = Membresía
member-status-probationary = En período de prueba
member-status-active = { $gender ->
    [female] Activa
    [male] Activo
   *[other] Membresía activa
}
member-status-lapsed = Membresía vencida
member-status-suspended = { $gender ->
    [female] Suspendida
    [male] Suspendido
   *[other] Membresía suspendida
}
membership-status = Estado
member-since = Miembro desde
member-roles = Funciones
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Los servicios con los que comparta su membresía ven esto y su apodo.

## Their profile

your-profile = Su perfil
nickname = Apodo
about-you = Acerca de usted
about-you-note = Otros miembros ven esto.
save-profile = Guardar perfil
saved = Guardado.
save-failed = No se pudo guardar.
session-ended = Su sesión terminó. Vuelva a iniciar sesión.

## Referring someone

refer-someone = Recomendar a alguien
refer-note = Dé un enlace a una persona de su confianza. Funciona una sola vez, durante 30 días. La organización decide si la recomendación cuenta.
referral-until = Hasta el { DATETIME($expires, dateStyle: "medium") }
create-referral = Crear un enlace de recomendación

## Their account, kept by the id service

applicants = Solicitudes para unirse
people-waiting = { $waiting ->
    [one] { $waiting } persona pide unirse.
   *[other] { $waiting } personas piden unirse.
}
see-applicants = Ver las solicitudes
your-account = Su cuenta
your-account-note = Su correo electrónico, nombre, género, idioma, número de teléfono y direcciones se guardan en su cuenta. Es allí donde se decide quién más puede verlos.
manage-account = Administrar su cuenta

## How this browser shows the site, at the foot of the account menu

language = Idioma
language-note = Solo para este dispositivo, por si quiere mostrarle una página a alguien que lee otro idioma. El idioma que usted prefiere está en su cuenta.
theme = Tema
theme-system = Auto
theme-light = Claro
theme-dark = Oscuro
set-up = Prepare su organización
set-up-lede = Todavía no se puede unir nadie. Cuando sus reglas estén en vigor, se invita a todas las personas de su lista.
kind-question = ¿Ya tiene miembros?
kind-existing = Sí, es un grupo que ya existe
kind-existing-note = Anote a todos los que son miembros ahora. Conservan su lugar y no tienen que pedir unirse.
kind-new = No, apenas empieza
kind-new-note = Escriba un acuerdo de fundación. Nombra a los primeros miembros y sus cargos, como lo hace un acta constitutiva, se registre o no la organización ante el estado.
continue = Continuar
said-exists = Dijo que ya tiene miembros.
said-new = Dijo que apenas empieza.
change-answer = Cambiar la respuesta
rules = Sus reglas
rules-existing-note = Ponga en Procedure los estatutos, las políticas y los procedimientos que ya tiene, o redáctelos ahí. Este paso termina cuando estén en vigor y digan quién puede unirse.
rules-new-note = Escriba en Procedure su acuerdo de fundación y sus estatutos. Este paso termina cuando estén en vigor: nombran a los primeros miembros y dicen quién puede unirse después.
open-procedure = Abrir Procedure
your-members = Sus miembros
people-listed = { $listed ->
    [0] Todavía no hay nadie en la lista.
    [one] Hay una persona en la lista.
   *[other] Hay { $listed } personas en la lista.
}
without-address = { $missing ->
    [one] Una no tiene correo electrónico, así que todavía no se la puede invitar.
   *[other] { $missing } no tienen correo electrónico, así que todavía no se las puede invitar.
}
founders-named = { $named ->
    [one] Su acuerdo de fundación nombra a una persona que no está en la lista.
   *[other] Su acuerdo de fundación nombra a { $named } personas que no están en la lista.
}
bring-founders = Agregarlas a la lista
nobody-confirms = Nadie de la lista podría admitir a nuevos miembros. Anote junto a cada directivo qué cargo tiene, como lo llaman sus estatutos.
who-confirms = Sus estatutos se lo encargan a: { $who }.
see-list = Ver la lista
invitations = Invitaciones
invitations-note = Todas las personas con correo electrónico reciben un enlace para iniciar sesión, y usted también, para que vea lo que recibieron. A partir de entonces, cualquiera puede pedir unirse.
invite-everyone = Invitar a todos
invite-later = Podrá enviarlas cuando lo demás esté hecho.
invited-people = { $sent ->
    [one] Se invitó a una persona.
   *[other] Se invitó a { $sent } personas.
}
not-invited = { $failed ->
    [one] No se pudo enviar una invitación. Inténtelo de nuevo.
   *[other] No se pudieron enviar { $failed } invitaciones. Inténtelo de nuevo.
}
not-open = Todavía no está abierta
not-open-lede = Esta organización aún se está preparando. Podrá unirse cuando esté lista.
not-here-yet = Personas invitadas que no han entrado
people-not-here = { $waiting ->
    [one] Una persona invitada todavía no ha iniciado sesión.
   *[other] { $waiting } personas invitadas todavía no han iniciado sesión.
}
see-who = Ver quiénes
fill-in-application = Llenar la solicitud
go-on-with-application = Continuar con la solicitud
fill-in-application-note = Así se pide unirse. Puede dejarla y seguir después.
change-my-answers = Cambiar mis respuestas
delete-my-answers = Eliminar mis respuestas
needs-answer = Falta responder a esto.
needs-agreement = Para unirse tiene que aceptar esto.
only-after = Solo si respondió “{ $answer }” a “{ $question }”.
application-form = Formulario de solicitud
whose-question = ¿Para quién es?
whose-own = Para un grupo del que formo parte
whose-own-note = Está en la lista de miembros desde el principio.
whose-other = Para un grupo al que ayudo
whose-other-note = Cuando se invite a sus miembros, usted pasa a asesorarlo. Puede leer lo que leen los miembros y escribir borradores, pero no votar ni aprobar nada, y el grupo puede ponerle fin en cualquier momento.
said-own = Dijo que forma parte del grupo.
said-other = Dijo que ayuda al grupo.
invitations-note-advisor = Todas las personas con correo electrónico reciben un enlace para iniciar sesión. A partir de entonces usted asesora al grupo, y cualquiera puede pedir unirse.
from-organization = Su organización
from-organization-note = Los miembros la ven junto a su nombre.
advisors = Asesoría
advisors-note = Ayudan desde fuera de la organización. Leen lo que leen los miembros y escriben borradores, y no tienen voto.
you-advise = Usted asesora a la organización
you-advise-lede = Lee lo que leen los miembros y escribe borradores. Los miembros deciden qué se hace con ellos.
you-keep-list = Puede corregir esta lista hasta que inicie sesión alguien que pueda aceptar a miembros nuevos.
stop-advising = Dejar de asesorar
stop-advising-note = Para ser miembro, primero deje de asesorar y después pida unirse.
