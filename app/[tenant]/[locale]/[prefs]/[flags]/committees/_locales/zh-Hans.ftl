ask-first = 成员加入委员会之前
not-yet = 您现在还不能加入委员会。
unchecked = 暂时无法确认您能否加入委员会。请稍后再试。
no-names = 您看不到成员名单，因此这里不显示姓名。
who-decides = 设哪些委员会、如何加入，由组织决定。
yours = 您在这个委员会里。
yours-since = 您自{ $day }起在这个委员会里。
you-head = 您负责这个委员会。
you-hold = 您在这个委员会担任职务。
ends-at-meeting = 如要卸任，请在会议上告诉其他人。
ends-by-keeper = 如要卸任，请告诉负责登记职务的人。
head = 负责人
nobody-heads-it = 暂无
members = 成员
nobody-on-it = 暂无
name-you = { $name }（您）
when-it-meets = 开会时间
meets = { $often ->
    [weekly]
        每个{ $day ->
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
            [every-two-months] 从1月起每两个月一次，当月
            [quarterly] 1月、4月、7月和10月的
            [yearly] 每年1月的
           *[monthly] 每月
        }{ $week ->
            [first] 第一个
            [second] 第二个
            [third] 第三个
            [fourth] 第四个
            [first-and-third] 第一个和第三个
            [second-and-fourth] 第二个和第四个
           *[last] 最后一个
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
by-yourself = 任何成员都可以加入。
by-head = 提出申请，由负责人决定。
by-list = 提出申请，由可以接纳新成员的人决定。
by-vote = 由委员会投票决定。请参加一次会议并提出。
by-asking = 请询问负责人。
by-asking-officer = 请询问一位理事。
by-office = 它与某个职务同名，所以没有人能在这里加入。
means-meetings = 加入委员会就要参加它的会议。
see-meetings = 查看会议
join = 加入
ask-to-join = 申请加入
ask-again = 再次申请
take-back = 撤回我的申请
you-asked = 您已申请加入，还没有人答复。
you-asked-no = 您申请过加入，暂时没有获准。
who-asks = 谁想加入
make-sure = 同意之前
cannot-join = 此人还不能加入：
let-in = 加入委员会
leave = 退出
leave-question = 退出{ $committee }？
leave-note = 如果您在委员会里负责什么事，请先告诉其他人。
leave-back = { $joining ->
    [open] 您可以随时再加入。
    [head] 如要回来，需要重新申请。
    [vote] 如要回来，需要委员会投票。
   *[unsaid] 如要回来，需要提出申请。
}
leave-last = 这里只有您可以接纳新成员，而这是因为您在这个委员会里。在您退出之前，需要先有别人加入。
stay = 留下
