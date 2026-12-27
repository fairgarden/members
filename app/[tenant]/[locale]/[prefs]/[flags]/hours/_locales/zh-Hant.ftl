hours-in-year = { $year }年的志工服務時間
other-years = 其他年份

## How the hours stand against what the organization's documents ask

what-is-asked = 您的組織有哪些要求
so-far = { $done }，共需{ $needed }
so-far-alone = 目前{ $done }
over = 這超過了所要求的時間。
depends-on = 這還取決於一件這裡沒有記錄的事：{ $facts }。
depends-on-something = 這還取決於一件這裡沒有記錄的事。
no-reason = 文件的答覆是「否」，沒有說明原因。
hours-asked = 所要求的時間
not-kept = 也有要求，但這裡沒有記錄
not-kept-note = 這裡看不到您是否已經做到。
not-kept-note-theirs = 這裡看不到這個人是否已經做到。
who-asks = 有哪些要求由組織決定。
unchecked = 目前無法查看您的組織有哪些要求。請稍後再試。

## What somebody is asked, whom another member says was there

worked-together = 你們一起工作過嗎？
they-say = { $name }說，你們在{ $day }一起工作過。
somebody-says = 另一位會員說，你們在{ $day }一起工作過。
change-length-note = 您待的時間更長或更短？請先修改。
add-to-mine = 加到我的時間裡
was-not-there = 我不在場
added = 已加到您的時間裡。
not-added = 沒有為您記錄任何內容。
already-added = 您之前已經把它加到您的時間裡了。

## The form

log-hours = 記錄志工服務時間
what = 您做了什麼？
what-they-did = 這個人做了什麼？
what-note = 例如：替花圃澆水，打掃小路
hours = 小時
minutes = 分鐘
day = 日期
start = 開始時間
kind = 是哪種工作？
other-work-note = 清潔、修理、籌劃、委員會的工作，或在活動中幫忙。
keeping-open-note = 在場看守，讓其他人可以進來。
who-was-there = 誰和您在一起？
who-was-there-note = 每個人都會在自己的頁面上被問到。沒有回答「是」的人，不會為其記錄任何內容。
save-hours = 儲存時間
save-changes = 儲存變更
logged = { $asked ->
    [0] 已記錄。
   *[other] 已記錄。會詢問 { $asked } 個人當時是否和您在一起。
}
logged-in = 它在您{ $year }年的時間裡。
changed = 您開啟此頁面之後，這筆紀錄在別處被變更了。
gone = 這筆紀錄已不存在或不再計入，因此沒有儲存任何內容。
sent-before = 這筆內容之前已經儲存過，後來被變更、刪除或不再計入，因此這次沒有儲存任何內容。如果要作為新紀錄，請再次儲存。
on-hold = 您的會員資格目前無效期間，不能記錄時間。您以前記錄的內容還在。
day-missing = 請填寫日期。
day-unread = 請重新填寫日期。
day-long-ago = 請填寫{ $year }年或之後的日期。
day-future = 那一天還沒有到。請填寫今天或更早的日期。
start-unread = 請重新填寫開始時間，或留空。
start-future = 那個開始時間還沒有到。請填寫更早的時間。
length-missing = 請填寫用了多長時間。
length-unread = 請用數字填寫時長，例如 2 或 1.5。
length-too-long = 最多填寫 24 小時。其餘的請記錄在另一天。
length-past-midnight = 這樣就過了午夜。請把午夜之後的部分記錄在隔天。
length-future = 這還沒有結束。請填寫較短的時間，或稍後再記錄。
what-missing = 請寫下做了什麼。

## What was logged, by month, newest first

what-you-logged = 您記錄的內容
what-was-logged = 已記錄的內容
nothing-yet = 今年還沒有紀錄。請從表單開始。
nothing-then = 沒有任何紀錄。
with = 和{ $name }一起
with-somebody = 和另一位會員一起
logged-by = 由{ $name }記錄
logged-by-somebody = 由可以接納新會員的人記錄
changed-since = 後來有變更
does-not-count = 不計入
struck-by = { $name }於{ DATETIME($struck, dateStyle: "long") }將其從合計中去除：
struck-by-somebody = 已於{ DATETIME($struck, dateStyle: "long") }從合計中去除：
put-back-by = { $name }於{ DATETIME($back, dateStyle: "long") }將其重新計入。
put-back-by-somebody = 已於{ DATETIME($back, dateStyle: "long") }重新計入。
struck-lately = { $struck ->
   *[other] 您有 { $struck } 筆紀錄不再計入。
}
back-lately = { $back ->
   *[other] 您有 { $back } 筆紀錄重新計入。
}

## The page of one entry

entry = 已記錄的時間
entry-what = 做了什麼
entry-length = 多長時間
change-entry = 變更這筆紀錄
delete-note = 刪除的紀錄不再計入，也無法復原。
delete-entry = 刪除這筆紀錄
is-wrong = 這筆紀錄有問題嗎？
strike-reason = 為什麼不計入？
strike-note = 這筆紀錄會保留在對方的紀錄中。對方會看到您的名字和這個原因。
strike = 不計入合計
reason-missing = 請寫下為什麼不計入。
changed-by-them = 您開啟此頁面之後，這筆紀錄被變更了。現在顯示的是最新內容：請先重新查看。
should-count = 這筆紀錄還是應該計入嗎？
put-back-note = 它會按原樣重新計入。對方會看到您的名字，以及是您將其重新計入的。
put-back = 重新計入

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = 替這個人記錄時間
log-for-them-note = 這是為不自己記錄時間的會員準備的。紀錄上會寫明是您記錄的，對方可以變更或刪除它。
theirs-on-hold = 這個會員資格目前無效，因此不能為其記錄時間。
name = 姓名
open-short = 場地開放
share = 今年應盡的份額
left-first = 還有事情未完成的會員排在前面。
share-unknown = 「—」表示從這裡的時間無法判斷。
share-note = 今年應盡的份額只按這裡記錄的時間計算。以下內容還取決於這裡沒有記錄的事：
as-of = 截至{ $day }
print-note = 如果要把這張表帶到會議上，請列印此頁面。
