members = Miembros
members-description = Su membresía y lo que comparte con la comunidad.

## Said in more than one place

optional = (opcional)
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
