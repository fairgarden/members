hours-in-year = { $year }年的志愿服务时间
other-years = 其他年份

## How the hours stand against what the organization's documents ask

what-is-asked = 您的组织有哪些要求
so-far = { $done }，共需{ $needed }
so-far-alone = 目前{ $done }
over = 这超过了所要求的时间。
depends-on = 这还取决于一件这里没有记录的事：{ $facts }。
depends-on-something = 这还取决于一件这里没有记录的事。
no-reason = 文件的答复是“否”，没有说明原因。
hours-asked = 所要求的时间
not-kept = 也有要求，但这里没有记录
not-kept-note = 这里看不到您是否已经做到。
not-kept-note-theirs = 这里看不到这个人是否已经做到。
who-asks = 有哪些要求由组织决定。
unchecked = 目前无法查看您的组织有哪些要求。请稍后再试。

## What somebody is asked, whom another member says was there

worked-together = 你们一起工作过吗？
they-say = { $name }说，你们在{ $day }一起工作过。
somebody-says = 另一位会员说，你们在{ $day }一起工作过。
change-length-note = 您待的时间更长或更短？请先修改。
add-to-mine = 加到我的时间里
was-not-there = 我不在场
added = 已加到您的时间里。
not-added = 没有为您记录任何内容。
already-added = 您之前已经把它加到您的时间里了。

## The form

log-hours = 记录志愿服务时间
what = 您做了什么？
what-they-did = 这个人做了什么？
what-note = 例如：给花坛浇水，打扫小路
hours = 小时
minutes = 分钟
day = 日期
start = 开始时间
kind = 是哪种工作？
other-work-note = 清洁、修理、筹划、委员会的工作，或在活动中帮忙。
keeping-open-note = 在场看守，让其他人可以进来。
who-was-there = 谁和您在一起？
who-was-there-note = 每个人都会在自己的页面上被问到。没有回答“是”的人，不会为其记录任何内容。
save-hours = 保存时间
save-changes = 保存更改
logged = { $asked ->
    [0] 已记录。
   *[other] 已记录。会询问 { $asked } 个人当时是否和您在一起。
}
logged-in = 它在您{ $year }年的时间里。
changed = 您打开此页面之后，这条记录在别处被更改了。
gone = 这条记录已不存在或不再计入，因此没有保存任何内容。
sent-before = 这条内容之前已经保存过，后来被更改、删除或不再计入，因此这次没有保存任何内容。如果要作为新记录，请再次保存。
on-hold = 您的会员资格目前无效期间，不能记录时间。您以前记录的内容还在。
day-missing = 请填写日期。
day-unread = 请重新填写日期。
day-long-ago = 请填写{ $year }年或之后的日期。
day-future = 那一天还没有到。请填写今天或更早的日期。
start-unread = 请重新填写开始时间，或留空。
start-future = 那个开始时间还没有到。请填写更早的时间。
length-missing = 请填写用了多长时间。
length-unread = 请用数字填写时长，例如 2 或 1.5。
length-too-long = 最多填写 24 小时。其余的请记录在另一天。
length-past-midnight = 这样就过了午夜。请把午夜之后的部分记录在第二天。
length-future = 这还没有结束。请填写较短的时间，或稍后再记录。
what-missing = 请写下做了什么。

## What was logged, by month, newest first

what-you-logged = 您记录的内容
what-was-logged = 已记录的内容
nothing-yet = 今年还没有记录。请从表单开始。
nothing-then = 没有任何记录。
with = 和{ $name }一起
with-somebody = 和另一位会员一起
logged-by = 由{ $name }记录
logged-by-somebody = 由可以接纳新会员的人记录
changed-since = 后来有更改
does-not-count = 不计入
struck-by = { $name }于{ DATETIME($struck, dateStyle: "long") }将其从合计中去除：
struck-by-somebody = 已于{ DATETIME($struck, dateStyle: "long") }从合计中去除：
put-back-by = { $name }于{ DATETIME($back, dateStyle: "long") }将其重新计入。
put-back-by-somebody = 已于{ DATETIME($back, dateStyle: "long") }重新计入。
struck-lately = { $struck ->
   *[other] 您有 { $struck } 条记录不再计入。
}
back-lately = { $back ->
   *[other] 您有 { $back } 条记录重新计入。
}

## The page of one entry

entry = 已记录的时间
entry-what = 做了什么
entry-length = 多长时间
change-entry = 更改这条记录
delete-note = 删除的记录不再计入，也无法恢复。
delete-entry = 删除这条记录
is-wrong = 这条记录有问题吗？
strike-reason = 为什么不计入？
strike-note = 这条记录会保留在对方的记录中。对方会看到您的名字和这个原因。
strike = 不计入合计
reason-missing = 请写下为什么不计入。
changed-by-them = 您打开此页面之后，这条记录被更改了。现在显示的是最新内容：请先重新查看。
should-count = 这条记录还是应该计入吗？
put-back-note = 它会按原样重新计入。对方会看到您的名字，以及是您将其重新计入的。
put-back = 重新计入

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = 替这个人记录时间
log-for-them-note = 这是为不自己记录时间的会员准备的。记录上会写明是您记录的，对方可以更改或删除它。
theirs-on-hold = 这个会员资格目前无效，因此不能为其记录时间。
name = 姓名
open-short = 场地开放
share = 今年应尽的份额
left-first = 还有事情未完成的会员排在前面。
share-unknown = “—”表示从这里的时间无法判断。
share-note = 今年应尽的份额只按这里记录的时间计算。以下内容还取决于这里没有记录的事：
as-of = 截至{ $day }
print-note = 如果要把这张表带到会议上，请打印此页面。
