members = الأعضاء
members-description = عضويتك، وما شاركته مع المجتمع.

## Said in more than one place

optional = (اختياري)
yes = نعم
no = لا
status-error = خطأ
status-information = معلومات
status-warning = تنبيه
saving = جارٍ الحفظ…
loading = جارٍ التحميل…
sign-out = تسجيل الخروج
read-the-policy = قراءة شروط العضوية
policy = شروط العضوية
terms-lede = من يمكنه الانضمام، وما الذي تعنيه العضوية هنا.

## The bar over every page, and the sidebar beside a member's

skip-to-content = الانتقال إلى المحتوى الرئيسي
menu = القائمة
close = إغلاق
account-menu = الحساب
site-home = الصفحة الرئيسية في { $name }
notifications = الإشعارات
status-success = تم
your-services = خدماتك

## Signing in

welcome = مرحبًا بك
welcome-lede = يرجى تسجيل الدخول لرؤية عضويتك وملفك الشخصي.
welcome-referred-lede = وصلتك دعوة للانضمام من أحد الأعضاء. يرجى تسجيل الدخول لمعرفة ما يلزم للانضمام.
sign-in = تسجيل الدخول

## What went wrong, above the page

error-title = لم ينجح ذلك.
error-access-denied = لقد ألغيت تسجيل الدخول.
error-expired = استغرق تسجيل الدخول وقتًا طويلًا. يرجى المحاولة مرة أخرى.
error-sign-in-failed = لم ينجح تسجيل الدخول. يرجى المحاولة مرة أخرى.
error-referral-unavailable = تم استخدام رابط الدعوة هذا من قبل، أو انتهت صلاحيته. يرجى طلب رابط آخر.
error-kept-for-later = ما كتبته محفوظ. الانضمام غير متاح الآن: يرجى تسليم الطلب مرة أخرى لاحقًا.
error-unknown = حدث خطأ ما. يرجى المحاولة مرة أخرى.

## Becoming a member

become-a-member = الحصول على العضوية
join-lede = { $status ->
    [probationary] يمكنك الانضمام الآن بعضوية تحت التجربة.
   *[active] يمكنك الانضمام الآن.
}
join-blocked-lede = قبل الانضمام، يلزم ما يلي:
join-email-unverified = تأكيد عنوان بريدك الإلكتروني: يرجى فتح الرابط الذي أرسلناه إليك. يمكنك طلب رابط آخر من حسابك.
join-email-unshared = مشاركة عنوان بريدك الإلكتروني مع خدمة «الأعضاء»، لنتمكن من مراسلتك.
referred-by = وصلتك دعوة من { $name }.
referred-by-someone = وصلتك دعوة من أحد الأعضاء.
join = انضمام
share-more = مشاركة المزيد مع خدمة «الأعضاء»
go-to-account = الانتقال إلى حسابك
check-again = إعادة التحقق
check-again-note = هل غيّرت شيئًا في حسابك؟ بعد الضغط على «إعادة التحقق» سيظهر التغيير هنا.
who-may-join = المنظمة هي التي تحدد من يمكنه الانضمام.
signed-in-as = تم تسجيل الدخول باسم { $who }.

## Membership

join-asks-lede = هذا ما يلزم للانضمام هنا.
requirement-done = تم
requirement-left = لم يتم بعد
ask-to-join = طلب الانضمام
ask-to-join-note = بعد ذلك يراجع أحد أفراد المنظمة هذه النقاط معك ويحدد ما تم منها. عند اكتمالها كلها تصبح العضوية لك.
asked-to-join = قدّمت طلب الانضمام في { DATETIME($applied, dateStyle: "long") }.
asked-to-join-note = يحدد أحد أفراد المنظمة ما تم من هذه النقاط أولًا بأول. عند اكتمالها كلها تصبح العضوية لك.
who-to-ask = لمن يمكن التوجه بالسؤال: { $who }.
add-referral = إضافة هذه الدعوة
withdraw-request = سحب طلبي
turned-down = لم يُقبل طلب انضمامك، وكان القرار في { DATETIME($declined, dateStyle: "long") }.
turned-down-note = يمكنك تقديم الطلب مرة أخرى.
joining-unavailable = الانضمام غير متاح الآن. يرجى المحاولة لاحقًا.
membership = العضوية
member-status-probationary = عضوية تحت التجربة
member-status-active = عضوية نشطة
member-status-lapsed = عضوية منتهية
member-status-suspended = عضوية معلّقة
membership-status = الحالة
member-since = تاريخ بدء العضوية
member-roles = الأدوار
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = الخدمات التي اخترت مشاركة عضويتك معها ترى ذلك، وترى اسمك المستعار.

## Their profile

your-profile = ملفك الشخصي
nickname = الاسم المستعار
about-you = نبذة عنك
about-you-note = يراها الأعضاء الآخرون.
save-profile = حفظ الملف الشخصي
saved = تم الحفظ.
save-failed = تعذّر الحفظ.
session-ended = انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.

## Referring someone

refer-someone = دعوة شخص للانضمام
refer-note = يمكنك إعطاء رابط لشخص محل ثقتك. يمكن استخدام الرابط مرة واحدة فقط، خلال 30 يومًا. والمنظمة هي التي تحدد إن كانت الدعوة تُحتسب.
referral-until = حتى { DATETIME($expires, dateStyle: "medium") }
create-referral = إنشاء رابط دعوة

## Their account, kept by the id service

applicants = طلبات الانضمام
people-waiting = { $waiting ->
    [zero] لا أحد يطلب الانضمام.
    [one] شخص واحد يطلب الانضمام.
    [two] شخصان يطلبان الانضمام.
    [few] { $waiting } أشخاص يطلبون الانضمام.
    [many] { $waiting } شخصًا يطلبون الانضمام.
   *[other] { $waiting } شخص يطلبون الانضمام.
}
see-applicants = عرض الطلبات
your-account = حسابك
your-account-note = بريدك الإلكتروني واسمك وجنسك ولغتك ورقم هاتفك وعناوينك محفوظة في حسابك، وإعدادات حسابك هي التي تحدد من يمكنه رؤيتها.
manage-account = إدارة حسابك

## How this browser shows the site, at the foot of the account menu

language = اللغة
language-note = لهذا الجهاز فقط، حتى يمكنك عرض صفحة على شخص يقرأ لغة أخرى. لغتك المفضلة محفوظة في حسابك.
theme = نمط العرض
theme-system = تلقائي
theme-light = فاتح
theme-dark = داكن
set-up = تجهيز منظمتك
set-up-lede = لا يمكن لأحد الانضمام بعد. عندما تصبح قواعدكم سارية تُرسل دعوة إلى كل من في قائمتك.
kind-question = هل لديها أعضاء بالفعل؟
kind-existing = نعم، هي مجموعة قائمة
kind-existing-note = يرجى كتابة أسماء كل الأعضاء الحاليين. تبقى عضويتهم كما هي، ولا حاجة إلى طلب الانضمام.
kind-new = لا، ما زالت في بدايتها
kind-new-note = يرجى كتابة اتفاق تأسيس. يذكر الأعضاء الأوائل ومناصبهم كما يفعل عقد التأسيس، سواء سُجلت المنظمة رسميًا أم لا.
continue = متابعة
said-exists = إجابتك: لديها أعضاء بالفعل.
said-new = إجابتك: ما زالت في بدايتها.
change-answer = تغيير الإجابة
rules = قواعدكم
rules-existing-note = يرجى وضع النظام الداخلي والسياسات والإجراءات الموجودة لديكم في Procedure، أو كتابتها هناك. تكتمل هذه الخطوة عندما تصبح سارية وتحدد من يمكنه الانضمام.
rules-new-note = يرجى كتابة اتفاق التأسيس والنظام الداخلي في Procedure. تكتمل هذه الخطوة عندما يصبحان ساريين: فهما يذكران الأعضاء الأوائل ويحددان من يمكنه الانضمام بعدهم.
open-procedure = فتح Procedure
your-members = أعضاؤكم
people-listed = { $listed ->
    [0] لا يوجد أحد في القائمة.
    [one] في القائمة شخص واحد.
    [two] في القائمة شخصان.
    [few] في القائمة { $listed } أشخاص.
    [many] في القائمة { $listed } شخصًا.
   *[other] في القائمة { $listed } شخص.
}
without-address = { $missing ->
    [one] شخص واحد ليس له عنوان بريد إلكتروني، فلا يمكن دعوته بعد.
    [two] شخصان ليس لهما عنوان بريد إلكتروني، فلا يمكن دعوتهما بعد.
    [few] { $missing } أشخاص ليس لهم عنوان بريد إلكتروني، فلا يمكن دعوتهم بعد.
    [many] { $missing } شخصًا ليس لهم عنوان بريد إلكتروني، فلا يمكن دعوتهم بعد.
   *[other] { $missing } شخص ليس لهم عنوان بريد إلكتروني، فلا يمكن دعوتهم بعد.
}
founders-named = { $named ->
    [one] يذكر اتفاق التأسيس شخصًا واحدًا ليس في القائمة.
    [two] يذكر اتفاق التأسيس شخصين ليسا في القائمة.
    [few] يذكر اتفاق التأسيس { $named } أشخاص ليسوا في القائمة.
    [many] يذكر اتفاق التأسيس { $named } شخصًا ليسوا في القائمة.
   *[other] يذكر اتفاق التأسيس { $named } شخص ليسوا في القائمة.
}
bring-founders = إضافتهم إلى القائمة
nobody-confirms = لا أحد في القائمة يمكنه قبول أعضاء جدد. يرجى كتابة منصب كل مسؤول بجانب اسمه، كما يسميه النظام الداخلي.
who-confirms = يسند النظام الداخلي ذلك إلى: { $who }.
see-list = عرض القائمة
invitations = الدعوات
invitations-note = كل من له عنوان بريد إلكتروني يتلقى رابطًا لتسجيل الدخول، وأنت أيضًا، لمعرفة ما أُرسل. ومن ذلك الحين يمكن لأي شخص آخر طلب الانضمام.
invite-everyone = دعوة الجميع
invite-later = يمكنك إرسالها بعد اكتمال الباقي.
invited-people = { $sent ->
    [one] أُرسلت دعوة إلى شخص واحد.
    [two] أُرسلت دعوة إلى شخصين.
    [few] أُرسلت دعوة إلى { $sent } أشخاص.
    [many] أُرسلت دعوة إلى { $sent } شخصًا.
   *[other] أُرسلت دعوة إلى { $sent } شخص.
}
not-invited = { $failed ->
    [one] تعذر إرسال دعوة واحدة. يرجى المحاولة مرة أخرى.
    [two] تعذر إرسال دعوتين. يرجى المحاولة مرة أخرى.
    [few] تعذر إرسال { $failed } دعوات. يرجى المحاولة مرة أخرى.
    [many] تعذر إرسال { $failed } دعوة. يرجى المحاولة مرة أخرى.
   *[other] تعذر إرسال { $failed } دعوة. يرجى المحاولة مرة أخرى.
}
not-open = لم تُفتح بعد
not-open-lede = ما زال تجهيز هذه المنظمة جاريًا. يمكنك الانضمام عندما تصبح جاهزة.
not-here-yet = مدعوون لم يسجلوا الدخول بعد
people-not-here = { $waiting ->
    [one] شخص مدعو واحد لم يسجل الدخول بعد.
    [two] شخصان مدعوان لم يسجلا الدخول بعد.
    [few] { $waiting } مدعوين لم يسجلوا الدخول بعد.
    [many] { $waiting } مدعوًا لم يسجلوا الدخول بعد.
   *[other] { $waiting } مدعو لم يسجلوا الدخول بعد.
}
see-who = عرض الأسماء
fill-in-application = ملء الطلب
go-on-with-application = متابعة ملء الطلب
fill-in-application-note = هكذا يُطلب الانضمام. يمكنك التوقف والمتابعة لاحقًا.
change-my-answers = تغيير إجاباتي
delete-my-answers = حذف إجاباتي
needs-answer = هذا السؤال يحتاج إلى إجابة.
needs-agreement = الموافقة على هذا شرط للانضمام.
only-after = فقط إذا كانت إجابتك عن «{ $question }» هي «{ $answer }».
application-form = نموذج الطلب
whose-question = لمن هذه المنظمة؟
whose-own = مجموعة أنا من أعضائها
whose-own-note = يكون اسمك في قائمة الأعضاء من البداية.
whose-other = مجموعة أساعدها
whose-other-note = بعد دعوة الأعضاء يصبح دورك استشاريًا: يمكنك قراءة ما يقرؤه الأعضاء وكتابة المسودات، من دون تصويت أو موافقة، ويمكنهم إنهاء ذلك في أي وقت.
said-own = إجابتك: مجموعة أنت من أعضائها.
said-other = إجابتك: مجموعة لست من أعضائها.
invitations-note-advisor = كل من له عنوان بريد إلكتروني يتلقى رابطًا لتسجيل الدخول. ومن ذلك الحين يصبح دورك استشاريًا، ويمكن لأي شخص آخر طلب الانضمام.
from-organization = منظمتك
from-organization-note = تظهر للأعضاء بجانب اسمك.
advisors = المستشارون
advisors-note = يساعدون المنظمة من خارجها. يقرؤون ما يقرؤه الأعضاء ويكتبون المسودات، وليس لهم صوت.
you-advise = دورك استشاري
you-advise-lede = يمكنك قراءة ما يقرؤه الأعضاء وكتابة المسودات. والقرار فيها للأعضاء.
you-keep-list = يمكنك تصحيح هذه القائمة إلى أن يسجل الدخول شخص يحق له قبول الأعضاء.
stop-advising = إنهاء دوري الاستشاري
stop-advising-note = للانضمام كعضو، يجب إنهاء هذا الدور أولًا ثم طلب الانضمام.
