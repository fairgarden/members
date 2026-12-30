ask-first = 회원이 위원회에 들어가기 전에
not-yet = 아직 위원회에 들어가실 수 없습니다.
unchecked = 위원회에 들어가실 수 있는지 지금은 확인할 수 없습니다. 나중에 다시 시도해 주세요.
no-names = 회원 명단을 보실 수 없어 여기에 이름이 나오지 않습니다.
who-decides = 어떤 위원회를 두고 어떻게 들어가는지는 단체가 정합니다.
yours = 이 위원회에 속해 계십니다.
yours-since = { $day }부터 이 위원회에 속해 계십니다.
you-head = 이 위원회를 이끌고 계십니다.
you-hold = 이 위원회에서 직책을 맡고 계십니다.
ends-at-meeting = 직책을 내려놓으시려면 모임에서 다른 분들께 알려 주세요.
ends-by-keeper = 직책을 내려놓으시려면 직책을 관리하는 분께 알려 주세요.
head = 위원장
nobody-heads-it = 아직 없음
members = 위원
nobody-on-it = 아직 없음
name-you = { $name }(본인)
when-it-meets = 모임 시간
meets = { $often ->
    [weekly]
        매주 { $day ->
            [monday] 월요일
            [tuesday] 화요일
            [wednesday] 수요일
            [thursday] 목요일
            [friday] 금요일
            [saturday] 토요일
           *[sunday] 일요일
        }
   *[other]
        { $often ->
            [every-two-months] 1월부터 두 달에 한 번,
            [quarterly] 1월, 4월, 7월, 10월
            [yearly] 매년 1월
           *[monthly] 매월
        } { $week ->
            [first] 첫째
            [second] 둘째
            [third] 셋째
            [fourth] 넷째
            [first-and-third] 첫째와 셋째
            [second-and-fourth] 둘째와 넷째
           *[last] 마지막
        } { $day ->
            [monday] 월요일
            [tuesday] 화요일
            [wednesday] 수요일
            [thursday] 목요일
            [friday] 금요일
            [saturday] 토요일
           *[sunday] 일요일
        }
}{ $time ->
    [none] {""}
   *[at] , { $time }
}
how-to-join = 들어가는 방법
by-yourself = 회원이면 누구나 들어갈 수 있습니다.
by-head = 신청하시면 위원장이 정합니다.
by-list = 신청하시면 새 회원을 받을 수 있는 사람이 정합니다.
by-vote = 위원회가 투표로 정합니다. 모임에 와서 말씀해 주세요.
by-asking = 위원장에게 물어보세요.
by-asking-officer = 임원에게 물어보세요.
by-office = 직책과 이름이 같아서 여기서는 아무도 들어갈 수 없습니다.
means-meetings = 위원회에 들어가면 위원회 모임에 참석하게 됩니다.
see-meetings = 모임 보기
join = 들어가기
ask-to-join = 신청하기
ask-again = 다시 신청하기
take-back = 신청 취소하기
you-asked = 신청하셨습니다. 아직 아무도 답하지 않았습니다.
you-asked-no = 신청하셨으나 지금은 어렵다는 답을 받으셨습니다.
who-asks = 신청한 사람
make-sure = 수락하기 전에
cannot-join = 이 회원은 아직 들어갈 수 없습니다.
let-in = 위원회에 추가하기
leave = 나가기
leave-question = { $committee }에서 나가시겠어요?
leave-note = 위원회에서 맡은 일이 있으면 먼저 다른 위원에게 알려 주세요.
leave-back = { $joining ->
    [open] 언제든지 다시 들어오실 수 있습니다.
    [head] 다시 들어오시려면 새로 신청하셔야 합니다.
    [vote] 다시 들어오시려면 위원회가 투표해야 합니다.
   *[unsaid] 다시 들어오시려면 신청하셔야 합니다.
}
leave-last = 이곳에서 새 회원을 받을 수 있는 분은 이 위원회에 속한 본인뿐입니다. 나가시기 전에 다른 분이 위원회에 들어와야 합니다.
stay = 계속 있기
