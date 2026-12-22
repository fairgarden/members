members = ممبران
members-description = آپ کی ممبرشپ، اور جو کچھ آپ نے کمیونٹی کے ساتھ شیئر کیا ہے۔

## Said in more than one place

optional = (اختیاری)
status-error = خرابی
status-information = معلومات
status-warning = انتباہ
saving = محفوظ ہو رہا ہے…
loading = لوڈ ہو رہا ہے…
sign-out = سائن آؤٹ کریں
read-the-policy = ممبرشپ کی شرائط پڑھیں
policy = ممبرشپ کی شرائط
terms-lede = کون شامل ہو سکتا ہے، اور یہاں ممبر ہونے کا کیا مطلب ہے۔

## The bar over every page, and the sidebar beside a member's

skip-to-content = مرکزی مواد پر جائیں
menu = مینو
close = بند کریں
account-menu = اکاؤنٹ
site-home = { $name } کا ہوم پیج
notifications = اطلاعات
status-success = مکمل
your-services = آپ کی سروسز

## Signing in

welcome = خوش آمدید
welcome-lede = اپنی ممبرشپ اور پروفائل دیکھنے کے لیے سائن ان کریں۔
welcome-referred-lede = ایک ممبر نے آپ کو شامل ہونے کی دعوت دی ہے۔ سائن ان کر کے دیکھیں کہ شامل ہونے کے لیے کیا ضروری ہے۔
sign-in = سائن ان کریں

## What went wrong, above the page

error-title = یہ نہیں ہو سکا۔
error-access-denied = آپ نے سائن ان منسوخ کر دیا۔
error-expired = سائن ان میں بہت دیر لگ گئی۔ دوبارہ کوشش کریں۔
error-sign-in-failed = سائن ان نہیں ہو سکا۔ دوبارہ کوشش کریں۔
error-referral-unavailable = دعوت کا یہ لنک استعمال ہو چکا ہے، یا اس کا وقت ختم ہو گیا ہے۔ نیا لنک مانگیں۔
error-unknown = کچھ غلط ہو گیا۔ دوبارہ کوشش کریں۔

## Becoming a member

become-a-member = ممبر بنیں
join-lede = { $status ->
    [probationary] آپ ابھی آزمائشی ممبر بننے کے اہل ہیں۔
   *[active] آپ ابھی ممبر بننے کے اہل ہیں۔
}
join-blocked-lede = شامل ہونے سے پہلے یہ ضروری ہے:
join-email-unverified = اپنے ای میل ایڈریس کی تصدیق کریں: ہمارا بھیجا ہوا لنک کھولیں۔ آپ کے اکاؤنٹ سے دوسرا لنک بھی مل سکتا ہے۔
join-email-unshared = اپنا ای میل ایڈریس “ممبران” سروس کے ساتھ شیئر کریں، تاکہ ہم آپ کو لکھ سکیں۔
referred-by = { $name } نے آپ کو دعوت دی ہے۔
referred-by-someone = ایک ممبر نے آپ کو دعوت دی ہے۔
join = شامل ہوں
share-more = “ممبران” سروس کے ساتھ مزید شیئر کریں
go-to-account = اپنے اکاؤنٹ پر جائیں
check-again = دوبارہ چیک کریں
check-again-note = اپنے اکاؤنٹ میں کچھ بدلا ہے؟ “دوبارہ چیک کریں” دبائیں، تبدیلی یہاں نظر آ جائے گی۔
who-may-join = کون شامل ہو سکتا ہے، یہ تنظیم طے کرتی ہے۔
signed-in-as = آپ بطور { $who } سائن ان ہیں۔

## Membership

membership = ممبرشپ
member-status-probationary = آزمائشی ممبر
member-status-active = فعال ممبر
member-status-lapsed = ممبرشپ ختم
member-status-suspended = ممبرشپ معطل
membership-status = حیثیت
member-since = ممبرشپ کی تاریخ
member-roles = ذمہ داریاں
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = جن سروسز کے ساتھ آپ اپنی ممبرشپ شیئر کریں، وہ یہ اور آپ کا عرفی نام دیکھ سکتی ہیں۔

## Their profile

your-profile = آپ کی پروفائل
nickname = عرفی نام
about-you = آپ کے بارے میں
about-you-note = دوسرے ممبران اسے دیکھ سکتے ہیں۔
save-profile = پروفائل محفوظ کریں
saved = محفوظ ہو گیا۔
save-failed = محفوظ نہیں ہو سکا۔
session-ended = آپ کا سیشن ختم ہو گیا ہے۔ دوبارہ سائن ان کریں۔

## Referring someone

refer-someone = کسی کو شامل ہونے کی دعوت دیں
refer-note = ایسے شخص کو لنک دیں جس پر آپ کو بھروسہ ہو۔ یہ لنک صرف ایک بار، 30 دن کے اندر کام کرے گا۔ دعوت مانی جائے گی یا نہیں، یہ تنظیم طے کرتی ہے۔
referral-until = { DATETIME($expires, dateStyle: "medium") } تک
create-referral = دعوت کا لنک بنائیں

## Their account, kept by the id service

your-account = آپ کا اکاؤنٹ
your-account-note = آپ کا نام، ای میل، جنس، زبان، فون نمبر اور پتے آپ کے اکاؤنٹ میں رہتے ہیں، اور وہیں طے ہوتا ہے کہ انہیں اور کون دیکھ سکتا ہے۔
manage-account = اپنے اکاؤنٹ کا انتظام کریں

## How this browser shows the site, at the foot of the account menu

language = زبان
language-note = صرف اس ڈیوائس کے لیے، تاکہ کوئی صفحہ ایسے شخص کو دکھایا جا سکے جو کوئی اور زبان پڑھتا ہو۔ آپ کی پسند کی زبان آپ کے اکاؤنٹ میں ہے۔
theme = تھیم
theme-system = خودکار
theme-light = ہلکے رنگ
theme-dark = گہرے رنگ
