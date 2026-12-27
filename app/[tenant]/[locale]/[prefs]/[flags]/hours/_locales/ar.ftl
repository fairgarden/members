hours-in-year = ساعات التطوع في { $year }
other-years = سنوات أخرى

## How the hours stand against what the organization's documents ask

what-is-asked = ما تطلبه منظمتك
so-far = { $done } من { $needed }
so-far-alone = { $done } حتى الآن
over = هذا أكثر من المطلوب.
depends-on = يتوقف هذا أيضًا على أمر لا يُسجَّل هنا: { $facts }.
depends-on-something = يتوقف هذا أيضًا على أمر لا يُسجَّل هنا.
no-reason = الوثائق تقول لا، ولا تذكر السبب.
hours-asked = الساعات المطلوبة
not-kept = مطلوب أيضًا، لكنه لا يُسجَّل هنا
not-kept-note = لا يمكن أن يُعرف هنا هل أتممت هذا.
not-kept-note-theirs = لا يمكن أن يُعرف هنا هل أتمّ هذا العضو ذلك.
who-asks = المنظمة هي التي تقرر ما تطلبه.
unchecked = لا يمكن التحقق الآن مما تطلبه منظمتك. حاول مرة أخرى لاحقًا.

## What somebody is asked, whom another member says was there

worked-together = هل عملتما معًا؟
they-say = يقول { $name } إنكما عملتما معًا في { $day }.
somebody-says = يقول عضو آخر إنكما عملتما معًا في { $day }.
change-length-note = هل بقيت مدة أطول أو أقصر؟ غيّرها أولًا.
add-to-mine = إضافة إلى ساعاتي
was-not-there = لم أكن هناك
added = أُضيف إلى ساعاتك.
not-added = لم يُسجَّل شيء باسمك.
already-added = سبق أن أضفت هذا إلى ساعاتك.

## The form

log-hours = تسجيل ساعات التطوع
what = ماذا فعلت؟
what-they-did = ماذا فعل هذا العضو؟
what-note = مثلًا: سقي الأحواض وكنس الممر
hours = الساعات
minutes = الدقائق
day = اليوم
start = وقت البدء
kind = ما نوع هذا العمل؟
other-work-note = تنظيف أو إصلاح أو تخطيط أو عمل لجنة أو مساعدة في فعالية.
keeping-open-note = الحضور كي يتمكن الآخرون من الدخول.
who-was-there = من كان معك؟
who-was-there-note = يُسأل كل واحد منهم في صفحته. ولا يُسجَّل شيء باسم من لا يجيب بنعم.
save-hours = حفظ الساعات
save-changes = حفظ التغييرات
logged = { $asked ->
    [0] تم التسجيل.
    [one] تم التسجيل. يُسأل شخص واحد هل كان معك.
    [two] تم التسجيل. يُسأل شخصان هل كانا معك.
    [few] تم التسجيل. يُسأل { $asked } أشخاص هل كانوا معك.
    [many] تم التسجيل. يُسأل { $asked } شخصًا هل كانوا معك.
   *[other] تم التسجيل. يُسأل { $asked } شخص هل كانوا معك.
}
logged-in = هو ضمن ساعاتك في { $year }.
changed = تغيّر هذا التسجيل في مكان آخر بعد أن فتحت هذه الصفحة.
gone = لم يعد هذا التسجيل موجودًا، أو لم يعد يُحتسب، لذلك لم يُحفظ شيء.
sent-before = سبق حفظ هذا، ثم تغيّر أو حُذف أو أُخرج من الحساب، لذلك لم يُحفظ شيء الآن. لتسجيله تسجيلًا جديدًا، احفظ مرة أخرى.
on-hold = ما دامت عضويتك موقوفة مؤقتًا، لا يمكنك تسجيل ساعات. ما سجّلته من قبل لا يزال هنا.
day-missing = أدخل اليوم.
day-unread = أدخل اليوم مرة أخرى.
day-long-ago = أدخل يومًا في { $year } أو بعدها.
day-future = لم يأتِ ذلك اليوم بعد. أدخل اليوم الحالي أو يومًا قبله.
start-unread = أدخل وقت البدء مرة أخرى، أو اتركه فارغًا.
start-future = لم يأتِ ذلك الوقت بعد. أدخل وقتًا أبكر.
length-missing = أدخل كم استغرق ذلك.
length-unread = أدخل المدة برقم، مثل 2 أو 1.5.
length-too-long = أدخل 24 ساعة على الأكثر. وسجّل الباقي في يوم آخر.
length-past-midnight = هذا يتجاوز منتصف الليل. سجّل ما بعد منتصف الليل في اليوم التالي.
length-future = لم ينتهِ ذلك بعد. أدخل مدة أقصر، أو سجّله لاحقًا.
what-missing = اكتب ما تم فعله.

## What was logged, by month, newest first

what-you-logged = ما سجّلته
what-was-logged = ما تم تسجيله
nothing-yet = لم يُسجَّل شيء هذه السنة بعد. ابدأ بالنموذج.
nothing-then = لم يُسجَّل شيء.
with = مع { $name }
with-somebody = مع عضو آخر
logged-by = سجّله { $name }
logged-by-somebody = سجّله أحد من يمكنهم قبول أعضاء جدد
changed-since = تغيّر بعد ذلك
does-not-count = لا يُحتسب
struck-by = أخرجه { $name } من الحساب في { DATETIME($struck, dateStyle: "long") }:
struck-by-somebody = أُخرج من الحساب في { DATETIME($struck, dateStyle: "long") }:
put-back-by = أعاده { $name } إلى الحساب في { DATETIME($back, dateStyle: "long") }.
put-back-by-somebody = أُعيد إلى الحساب في { DATETIME($back, dateStyle: "long") }.
struck-lately = { $struck ->
    [one] لم يعد أحد تسجيلاتك يُحتسب.
    [two] لم يعد اثنان من تسجيلاتك يُحتسبان.
    [few] لم تعد { $struck } من تسجيلاتك تُحتسب.
    [many] لم يعد { $struck } من تسجيلاتك يُحتسب.
   *[other] لم يعد { $struck } من تسجيلاتك يُحتسب.
}
back-lately = { $back ->
    [one] عاد أحد تسجيلاتك يُحتسب.
    [two] عاد اثنان من تسجيلاتك يُحتسبان.
    [few] عادت { $back } من تسجيلاتك تُحتسب.
    [many] عاد { $back } من تسجيلاتك يُحتسب.
   *[other] عاد { $back } من تسجيلاتك يُحتسب.
}

## The page of one entry

entry = ساعات مسجّلة
entry-what = ما تم فعله
entry-length = المدة
change-entry = تغيير هذا التسجيل
delete-note = التسجيل المحذوف لا يُحتسب، ولا يمكن استرجاعه.
delete-entry = حذف هذا التسجيل
is-wrong = هل في هذا التسجيل خطأ؟
strike-reason = لماذا لا يُحتسب؟
strike-note = يبقى التسجيل في سجل العضو، ويرى اسمك وهذا السبب.
strike = إخراجه من الحساب
reason-missing = اكتب لماذا لا يُحتسب.
changed-by-them = تغيّر هذا التسجيل بعد أن فتحت هذه الصفحة. وهو معروض كما هو الآن: راجعه مرة أخرى أولًا.
should-count = هل ينبغي احتساب هذا التسجيل رغم ذلك؟
put-back-note = يُحتسب من جديد كما كان. ويرى العضو اسمك وأنك أعدته.
put-back = احتسابه من جديد

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = تسجيل ساعات عن هذا العضو
log-for-them-note = هذا لعضو لا يسجّل ساعاته بنفسه. يُذكر في التسجيل أنك من سجّله، ويمكن للعضو تغييره أو حذفه.
theirs-on-hold = هذه العضوية موقوفة مؤقتًا، لذلك لا يمكن تسجيل ساعات لها.
name = الاسم
open-short = فتح المكان
share = نصيب هذه السنة
left-first = يأتي أولًا الأعضاء الذين بقي عليهم شيء.
share-unknown = تعني «—» أن الساعات المسجّلة هنا لا تكفي لمعرفة ذلك.
share-note = يُحسب نصيب هذه السنة من الساعات المسجّلة هنا فقط. ويتوقف ما يلي أيضًا على أمر لا يُسجَّل هنا:
as-of = حتى { $day }
print-note = لأخذ هذا الجدول إلى اجتماع، اطبع هذه الصفحة.
