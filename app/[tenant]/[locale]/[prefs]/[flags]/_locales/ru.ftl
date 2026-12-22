members = Участники
members-description = Ваше членство и то, чем вы делитесь с сообществом.

## Said in more than one place

optional = (необязательно)
status-error = Ошибка
status-information = Информация
status-warning = Внимание
saving = Сохраняем…
loading = Загрузка…
sign-out = Выйти
read-the-policy = Прочитать условия членства
policy = Условия членства
terms-lede = Кто может вступить и что здесь означает членство.

## The bar over every page, and the sidebar beside a member's

skip-to-content = Перейти к основному содержанию
menu = Меню
close = Закрыть
account-menu = Аккаунт
site-home = Главная страница { $name }
notifications = Уведомления
status-success = Готово
your-services = Ваши сервисы

## Signing in

welcome = Добро пожаловать
welcome-lede = Войдите, чтобы увидеть сведения о членстве и свой профиль.
welcome-referred-lede = Участник сообщества приглашает вас вступить. Войдите, чтобы узнать, что для этого нужно.
sign-in = Войти

## What went wrong, above the page

error-title = Не получилось.
error-access-denied = Вы отменили вход.
error-expired = Вход занял слишком много времени. Попробуйте ещё раз.
error-sign-in-failed = Не удалось войти. Попробуйте ещё раз.
error-referral-unavailable = Эта ссылка-приглашение уже использована, или её срок истёк. Попросите новую.
error-unknown = Что-то пошло не так. Попробуйте ещё раз.

## Becoming a member

become-a-member = Вступить в сообщество
join-lede = { $status ->
    [probationary] Вы можете вступить уже сейчас, с испытательным сроком.
   *[active] Вы можете вступить уже сейчас.
}
join-blocked-lede = Перед вступлением:
join-email-unverified = Подтвердите адрес электронной почты: откройте ссылку, которую мы вам отправили. Новую можно запросить в аккаунте.
join-email-unshared = Откройте этому сервису адрес электронной почты, чтобы мы могли вам писать.
referred-by = Вас приглашает { $name }.
referred-by-someone = Вас приглашает участник сообщества.
join = Вступить
share-more = Открыть сервису больше данных
go-to-account = Перейти в аккаунт
check-again = Проверить ещё раз
check-again-note = Изменили что-то в аккаунте? Нажмите «Проверить ещё раз», и сервис увидит изменения.
who-may-join = Кто может вступить, решает организация.
signed-in-as = Вы вошли как { $who }.

## Membership

membership = Членство
member-status-probationary = Испытательный срок
member-status-active = Активно
member-status-lapsed = Истекло
member-status-suspended = Приостановлено
membership-status = Статус
member-since = В сообществе с
member-roles = Роли
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = Сервисы, с которыми вы делитесь сведениями о членстве, видят это и ваш псевдоним.

## Their profile

your-profile = Ваш профиль
nickname = Псевдоним
about-you = О себе
about-you-note = Это видят другие участники.
save-profile = Сохранить профиль
saved = Сохранено.
save-failed = Не удалось сохранить.
session-ended = Ваш сеанс завершён. Войдите снова.

## Referring someone

refer-someone = Пригласить человека
refer-note = Дайте ссылку человеку, за которого вы ручаетесь. Она сработает один раз и действует 30 дней. Засчитывается ли приглашение, решает организация.
referral-until = До { DATETIME($expires, dateStyle: "medium") }
create-referral = Создать ссылку-приглашение

## Their account, kept by the id service

your-account = Ваш аккаунт
your-account-note = Ваш адрес электронной почты, имя, пол, язык, номер телефона и адреса хранятся в вашем аккаунте. Там же определяется, кто ещё их видит.
manage-account = Управлять аккаунтом

## How this browser shows the site, at the foot of the account menu

language = Язык
language-note = Только для этого устройства: так можно показать страницу тому, кто читает на другом языке. Язык, который вам удобнее, указан в вашем аккаунте.
theme = Тема
theme-system = Авто
theme-light = Светлая
theme-dark = Тёмная
