ask-first = 成員加入委員會之前
not-yet = 您現在還不能加入委員會。
unchecked = 暫時無法確認您能否加入委員會。請稍後再試。
no-names = 您看不到成員名單，因此這裡不顯示姓名。
who-decides = 設哪些委員會、如何加入，由組織決定。
yours = 您在這個委員會裡。
yours-since = 您自{ $day }起在這個委員會裡。
you-head = 您負責這個委員會。
you-hold = 您在這個委員會擔任職務。
ends-at-meeting = 如要卸任，請在會議上告訴其他人。
ends-by-keeper = 如要卸任，請告訴負責登記職務的人。
head = 負責人
nobody-heads-it = 暫無
members = 成員
nobody-on-it = 暫無
name-you = { $name }（您）
when-it-meets = 開會時間
meets = { $often ->
    [weekly]
        每個{ $day ->
            [monday] 星期一
            [tuesday] 星期二
            [wednesday] 星期三
            [thursday] 星期四
            [friday] 星期五
            [saturday] 星期六
           *[sunday] 星期日
        }
   *[other]
        { $often ->
            [every-two-months] 從1月起每兩個月一次，當月
            [quarterly] 1月、4月、7月和10月的
            [yearly] 每年1月的
           *[monthly] 每月
        }{ $week ->
            [first] 第一個
            [second] 第二個
            [third] 第三個
            [fourth] 第四個
            [first-and-third] 第一個和第三個
            [second-and-fourth] 第二個和第四個
           *[last] 最後一個
        }{ $day ->
            [monday] 星期一
            [tuesday] 星期二
            [wednesday] 星期三
            [thursday] 星期四
            [friday] 星期五
            [saturday] 星期六
           *[sunday] 星期日
        }
}{ $time ->
    [none] {""}
   *[at] ，{ $time }
}
how-to-join = 如何加入
by-yourself = 任何成員都可以加入。
by-head = 提出申請，由負責人決定。
by-list = 提出申請，由可以接納新成員的人決定。
by-vote = 由委員會投票決定。請參加一次會議並提出。
by-asking = 請詢問負責人。
by-asking-officer = 請詢問一位理事。
by-office = 它與某個職務同名，所以沒有人能在這裡加入。
means-meetings = 加入委員會就要參加它的會議。
see-meetings = 查看會議
join = 加入
ask-to-join = 申請加入
ask-again = 再次申請
take-back = 撤回我的申請
you-asked = 您已申請加入，還沒有人答覆。
you-asked-no = 您申請過加入，暫時沒有獲准。
who-asks = 誰想加入
make-sure = 同意之前
cannot-join = 此人還不能加入：
let-in = 加入委員會
leave = 退出
leave-question = 退出{ $committee }？
leave-note = 如果您在委員會裡負責什麼事，請先告訴其他人。
leave-back = { $joining ->
    [open] 您可以隨時再加入。
    [head] 如要回來，需要重新申請。
    [vote] 如要回來，需要委員會投票。
   *[unsaid] 如要回來，需要提出申請。
}
leave-last = 這裡只有您可以接納新成員，而這是因為您在這個委員會裡。在您退出之前，需要先有別人加入。
stay = 留下
