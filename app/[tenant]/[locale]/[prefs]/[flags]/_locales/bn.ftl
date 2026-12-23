members = সদস্য
members-description = আপনার সদস্যপদ, আর কমিউনিটির সঙ্গে আপনি যা শেয়ার করেন।

## Said in more than one place

optional = (ঐচ্ছিক)
yes = হ্যাঁ
no = না
status-error = সমস্যা
status-information = তথ্য
status-warning = সতর্কতা
saving = সেভ হচ্ছে…
loading = লোড হচ্ছে…
sign-out = সাইন আউট করুন
read-the-policy = সদস্যপদের শর্তাবলি পড়ুন
policy = সদস্যপদের শর্তাবলি
terms-lede = কে যোগ দিতে পারবেন, আর এখানে সদস্য হওয়ার মানে কী।

## The bar over every page, and the sidebar beside a member's

skip-to-content = মূল অংশে যান
menu = মেনু
close = বন্ধ করুন
account-menu = অ্যাকাউন্ট
site-home = { $name } হোম পেজ
notifications = বিজ্ঞপ্তি
status-success = সম্পন্ন
your-services = আপনার সেবাগুলো

## Signing in

welcome = স্বাগতম
welcome-lede = আপনার সদস্যপদ ও প্রোফাইল দেখতে সাইন ইন করুন।
welcome-referred-lede = একজন সদস্য আপনাকে যোগ দিতে আমন্ত্রণ জানিয়েছেন। যোগ দিতে কী কী লাগে, তা দেখতে সাইন ইন করুন।
sign-in = সাইন ইন করুন

## What went wrong, above the page

error-title = কাজ হয়নি।
error-access-denied = আপনি সাইন ইন বাতিল করেছেন।
error-expired = সাইন ইন করতে বেশি সময় লেগে গেছে। আবার চেষ্টা করুন।
error-sign-in-failed = সাইন ইন করা যায়নি। আবার চেষ্টা করুন।
error-referral-unavailable = এই আমন্ত্রণ লিংকটি আগেই ব্যবহার করা হয়েছে, অথবা এর মেয়াদ শেষ হয়ে গেছে। নতুন একটি চেয়ে নিন।
error-kept-for-later = আপনি যা লিখেছেন তা রাখা আছে। এখন যোগ দেওয়া যাচ্ছে না: পরে আবার জমা দিন।
error-unknown = কোনো একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।

## Becoming a member

become-a-member = সদস্য হোন
join-lede = { $status ->
    [probationary] আপনি এখনই যোগ দিতে পারেন। শুরুতে আপনি পরীক্ষামূলক সদস্য থাকবেন।
   *[active] আপনি এখনই যোগ দিতে পারেন।
}
join-blocked-lede = যোগ দেওয়ার আগে:
join-email-unverified = আপনার ইমেইল ঠিকানা যাচাই করুন: আমাদের পাঠানো লিংকটি খুলুন। আপনার অ্যাকাউন্ট থেকে আবার লিংক পাঠানো যায়।
join-email-unshared = এই সেবার সঙ্গে আপনার ইমেইল ঠিকানা শেয়ার করুন, যাতে আমরা আপনাকে লিখতে পারি।
referred-by = { $name } আপনাকে আমন্ত্রণ জানিয়েছেন।
referred-by-someone = একজন সদস্য আপনাকে আমন্ত্রণ জানিয়েছেন।
join = যোগ দিন
share-more = এই সেবার সঙ্গে আরও তথ্য শেয়ার করুন
go-to-account = আপনার অ্যাকাউন্টে যান
check-again = আবার যাচাই করুন
check-again-note = আপনার অ্যাকাউন্টে কিছু বদলেছেন? “আবার যাচাই করুন” চাপুন, তাহলে এই সেবা পরিবর্তনটি দেখতে পাবে।
who-may-join = কে যোগ দিতে পারবেন, তা সংগঠন ঠিক করে।
signed-in-as = আপনি { $who } হিসেবে সাইন ইন করেছেন।

## Membership

join-asks-lede = এখানে যোগ দিতে যা যা লাগে।
requirement-done = হয়েছে
requirement-left = বাকি আছে
ask-to-join = যোগ দেওয়ার আবেদন করুন
ask-to-join-note = এরপর সংগঠনের কেউ আপনার সঙ্গে এগুলো দেখবেন এবং যেগুলো হয়েছে সেগুলো চিহ্নিত করবেন। সব হয়ে গেলে আপনি সদস্য হবেন।
asked-to-join = আপনি { DATETIME($applied, dateStyle: "long") } তারিখে যোগ দেওয়ার আবেদন করেছেন।
asked-to-join-note = কোনটি হয়েছে, সংগঠনের কেউ তা একে একে চিহ্নিত করেন। সব হয়ে গেলে আপনি সদস্য হবেন।
who-to-ask = কাকে জিজ্ঞাসা করবেন: { $who }।
add-referral = এই আমন্ত্রণ যোগ করুন
withdraw-request = আমার আবেদন ফিরিয়ে নিন
turned-down = আপনি যোগ দেওয়ার আবেদন করেছিলেন, কিন্তু { DATETIME($declined, dateStyle: "long") } তারিখে তা গৃহীত হয়নি।
turned-down-note = আপনি আবার আবেদন করতে পারেন।
joining-unavailable = এখন যোগ দেওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।
membership = সদস্যপদ
member-status-probationary = পরীক্ষামূলক
member-status-active = সক্রিয়
member-status-lapsed = মেয়াদ শেষ
member-status-suspended = স্থগিত
membership-status = অবস্থা
member-since = সদস্য হওয়ার তারিখ
member-roles = দায়িত্ব
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = যেসব সেবার সঙ্গে আপনি সদস্যপদের তথ্য শেয়ার করেন, সেগুলো এটি ও আপনার ডাকনাম দেখতে পায়।

## Their profile

your-profile = আপনার প্রোফাইল
nickname = ডাকনাম
about-you = আপনার সম্পর্কে
about-you-note = অন্য সদস্যরা এটি দেখতে পান।
save-profile = প্রোফাইল সেভ করুন
saved = সেভ হয়েছে।
save-failed = সেভ করা যায়নি।
session-ended = আপনার সেশন শেষ হয়ে গেছে। আবার সাইন ইন করুন।

## Referring someone

refer-someone = কাউকে আমন্ত্রণ জানান
refer-note = যাঁকে আপনি ভালোভাবে চেনেন ও বিশ্বাস করেন, তাঁকে একটি লিংক দিন। লিংকটি ৩০ দিনের মধ্যে একবারই কাজ করবে। আমন্ত্রণটি ধরা হবে কি না, তা সংগঠন ঠিক করে।
referral-until = { DATETIME($expires, dateStyle: "medium") } পর্যন্ত
create-referral = আমন্ত্রণ লিংক তৈরি করুন

## Their account, kept by the id service

applicants = যোগ দেওয়ার আবেদন
people-waiting = { $waiting ->
    [one] { $waiting } জন যোগ দিতে চান।
   *[other] { $waiting } জন যোগ দিতে চান।
}
see-applicants = আবেদন দেখুন
your-account = আপনার অ্যাকাউন্ট
your-account-note = আপনার ইমেইল, নাম, লিঙ্গ, ভাষা, ফোন নম্বর ও ঠিকানা আপনার অ্যাকাউন্টে রাখা থাকে। আর কে কে এগুলো দেখতে পাবে, তা-ও সেখানে ঠিক হয়।
manage-account = আপনার অ্যাকাউন্ট পরিচালনা করুন

## How this browser shows the site, at the foot of the account menu

language = ভাষা
language-note = শুধু এই ডিভাইসের জন্য, যাতে অন্য ভাষা পড়েন এমন কাউকে পেজটি দেখাতে পারেন। আপনার পছন্দের ভাষা আপনার অ্যাকাউন্টে রাখা আছে।
theme = থিম
theme-system = অটো
theme-light = হালকা
theme-dark = গাঢ়
set-up = আপনার সংগঠন প্রস্তুত করুন
set-up-lede = এখনও কেউ যোগ দিতে পারবেন না। আপনাদের নিয়মগুলো কার্যকর হলে তালিকার সবাইকে আমন্ত্রণ জানানো হবে।
kind-question = এর কি আগে থেকেই সদস্য আছে?
kind-existing = হ্যাঁ, দলটি আগে থেকেই আছে
kind-existing-note = এখন যাঁরা সদস্য, তাঁদের সবার নাম লিখুন। তাঁদের সদস্যপদ বহাল থাকবে, আলাদা করে যোগ দেওয়ার আবেদন করতে হবে না।
kind-new = না, সবে শুরু হচ্ছে
kind-new-note = একটি প্রতিষ্ঠা চুক্তি লিখুন। সংগঠনটি নিবন্ধন করুন বা না করুন, নিবন্ধনের দলিলের মতোই এতে প্রথম সদস্যদের নাম ও পদ থাকে।
continue = এগিয়ে যান
said-exists = আপনি জানিয়েছেন, এর আগে থেকেই সদস্য আছে।
said-new = আপনি জানিয়েছেন, এটি সবে শুরু হচ্ছে।
change-answer = উত্তর বদলান
rules = আপনাদের নিয়ম
rules-existing-note = আপনাদের উপবিধি, নীতি ও কার্যপ্রণালি Procedure-এ দিন, অথবা সেখানেই লিখুন। সেগুলো কার্যকর হলে এবং কে যোগ দিতে পারেন তা বলা থাকলে এই ধাপ শেষ।
rules-new-note = Procedure-এ আপনাদের প্রতিষ্ঠা চুক্তি ও উপবিধি লিখুন। সেগুলো কার্যকর হলে এই ধাপ শেষ: সেখানে প্রথম সদস্যদের নাম থাকে, আর পরে কে যোগ দিতে পারেন তা বলা থাকে।
open-procedure = Procedure খুলুন
your-members = আপনাদের সদস্য
people-listed = { $listed ->
    [0] তালিকায় এখনও কেউ নেই।
   *[other] তালিকায় { $listed } জন আছেন।
}
without-address = { $missing } জনের ইমেইল ঠিকানা নেই, তাই এখনও আমন্ত্রণ জানানো যাচ্ছে না।
founders-named = প্রতিষ্ঠা চুক্তিতে নাম আছে এমন { $named } জন তালিকায় নেই।
bring-founders = তালিকায় যোগ করুন
nobody-confirms = তালিকার কেউ নতুন সদস্য নিতে পারবেন না। যাঁদের পদ আছে তাঁদের পাশে পদের নাম লিখুন, উপবিধিতে যেমন আছে।
who-confirms = উপবিধি অনুযায়ী এই দায়িত্ব যাঁর: { $who }।
see-list = তালিকা দেখুন
invitations = আমন্ত্রণ
invitations-note = যাঁদের ইমেইল ঠিকানা আছে তাঁরা সবাই সাইন ইন করার লিংক পাবেন। কী পাঠানো হয়েছে তা দেখার জন্য আপনিও পাবেন। তখন থেকে অন্য যে কেউ যোগ দেওয়ার আবেদন করতে পারবেন।
invite-everyone = সবাইকে আমন্ত্রণ জানান
invite-later = বাকি কাজ শেষ হলে এগুলো পাঠাতে পারবেন।
invited-people = { $sent } জনকে আমন্ত্রণ জানানো হয়েছে।
not-invited = { $failed }টি আমন্ত্রণ পাঠানো যায়নি। আবার চেষ্টা করুন।
not-open = এখনও খোলা হয়নি
not-open-lede = এই সংগঠনটি এখনও প্রস্তুত করা হচ্ছে। প্রস্তুত হলে আপনি যোগ দিতে পারবেন।
not-here-yet = আমন্ত্রিত, কিন্তু এখনও আসেননি
people-not-here = আমন্ত্রিত { $waiting } জন এখনও সাইন ইন করেননি।
see-who = কারা তা দেখুন
fill-in-application = আবেদনপত্র পূরণ করুন
go-on-with-application = আবেদনপত্র পূরণ চালিয়ে যান
fill-in-application-note = এভাবেই যোগ দেওয়ার আবেদন করতে হয়। মাঝখানে থেমে পরে আবার শুরু করতে পারেন।
change-my-answers = আমার উত্তর বদলান
delete-my-answers = আমার উত্তর মুছুন
needs-answer = এখানে উত্তর দরকার।
needs-agreement = যোগ দিতে হলে এতে সম্মত হতে হবে।
only-after = শুধু যদি “{ $question }” প্রশ্নে “{ $answer }” উত্তর দিয়ে থাকেন।
application-form = আবেদনপত্রের ফর্ম
whose-question = এটি কার জন্য?
whose-own = আমি যে দলে আছি
whose-own-note = শুরু থেকেই সদস্য তালিকায় আপনার নাম থাকবে।
whose-other = আমি যে দলকে সাহায্য করছি
whose-other-note = সদস্যদের আমন্ত্রণ জানানোর পর আপনি এর উপদেষ্টা হবেন। সদস্যরা যা পড়েন আপনি তা পড়তে ও খসড়া লিখতে পারবেন, কিন্তু ভোট বা অনুমোদন দিতে পারবেন না। তাঁরা যেকোনো সময় এটি শেষ করতে পারেন।
said-own = আপনি জানিয়েছেন, আপনি এই দলে আছেন।
said-other = আপনি জানিয়েছেন, আপনি এই দলকে সাহায্য করছেন।
invitations-note-advisor = যাঁদের ইমেইল ঠিকানা আছে তাঁরা সবাই সাইন ইন করার লিংক পাবেন। তখন থেকে আপনি তাঁদের উপদেষ্টা, আর অন্য যে কেউ যোগ দেওয়ার আবেদন করতে পারবেন।
from-organization = আপনার সংগঠন
from-organization-note = সদস্যরা এটি আপনার নামের পাশে দেখবেন।
advisors = উপদেষ্টা
advisors-note = তাঁরা সংগঠনের বাইরে থেকে সাহায্য করেন। সদস্যরা যা পড়েন তাঁরা তা পড়েন ও খসড়া লেখেন, কিন্তু তাঁদের ভোট নেই।
you-advise = আপনি একজন উপদেষ্টা
you-advise-lede = সদস্যরা যা পড়েন আপনি তা পড়তে পারেন, খসড়াও লিখতে পারেন। সেগুলোর কী হবে তা সদস্যরা ঠিক করেন।
you-keep-list = সদস্য নিতে পারেন এমন কেউ সাইন ইন না করা পর্যন্ত আপনি এই তালিকা সংশোধন করতে পারবেন।
stop-advising = উপদেষ্টা থাকা বন্ধ করুন
stop-advising-note = সদস্য হতে চাইলে আগে উপদেষ্টা থাকা বন্ধ করুন, তারপর যোগ দেওয়ার আবেদন করুন।
