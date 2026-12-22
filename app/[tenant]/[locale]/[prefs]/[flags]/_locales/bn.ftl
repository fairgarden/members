members = সদস্য
members-description = আপনার সদস্যপদ, আর কমিউনিটির সঙ্গে আপনি যা শেয়ার করেন।

## Said in more than one place

optional = (ঐচ্ছিক)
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
