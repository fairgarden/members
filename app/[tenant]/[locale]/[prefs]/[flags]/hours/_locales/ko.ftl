hours-in-year = { $year }년 자원봉사 시간
other-years = 다른 해

## How the hours stand against what the organization's documents ask

what-is-asked = 단체에서 요청하는 것
so-far = { $needed } 중 { $done }
so-far-alone = 지금까지 { $done }
over = 요청된 것보다 많습니다.
depends-on = 여기에 기록되지 않는 것에 따라서도 달라집니다: { $facts }.
depends-on-something = 여기에 기록되지 않는 것에 따라서도 달라집니다.
no-reason = 문서에 따르면 아니요입니다. 이유는 나와 있지 않습니다.
hours-asked = 요청된 시간
not-kept = 요청되지만 여기에는 기록되지 않는 것
not-kept-note = 이것을 하셨는지는 여기에서 알 수 없습니다.
not-kept-note-theirs = 이 사람이 이것을 했는지는 여기에서 알 수 없습니다.
who-asks = 무엇을 요청할지는 단체에서 정합니다.
unchecked = 지금은 단체에서 무엇을 요청하는지 확인할 수 없습니다. 나중에 다시 시도해 주세요.

## What somebody is asked, whom another member says was there

worked-together = 함께 일하셨나요?
they-say = { $name } 님이 { $day }에 함께 일했다고 합니다.
somebody-says = 다른 회원이 { $day }에 함께 일했다고 합니다.
change-length-note = 더 오래 또는 더 짧게 계셨나요? 먼저 시간을 바꿔 주세요.
add-to-mine = 내 시간에 추가
was-not-there = 저는 없었습니다
added = 회원님의 시간에 추가되었습니다.
not-added = 회원님 앞으로 기록된 것은 없습니다.
already-added = 전에 이미 회원님의 시간에 추가하셨습니다.

## The form

log-hours = 자원봉사 시간 기록하기
what = 무엇을 하셨나요?
what-they-did = 이 사람이 무엇을 했나요?
what-note = 예: 화단에 물 주기, 길 쓸기
hours = 시간
minutes = 분
day = 날짜
start = 시작 시각
kind = 어떤 일이었나요?
other-work-note = 청소, 수리, 계획, 위원회 일 또는 행사 돕기.
keeping-open-note = 다른 사람들이 들어올 수 있도록 자리를 지키는 일.
who-was-there = 누가 함께 있었나요?
who-was-there-note = 각자 자신의 페이지에서 질문을 받습니다. 그렇다고 답하지 않은 사람 앞으로는 아무것도 기록되지 않습니다.
save-hours = 시간 저장
save-changes = 변경 내용 저장
logged = { $asked ->
    [0] 기록되었습니다.
   *[other] 기록되었습니다. { $asked }명에게 함께 있었는지 묻습니다.
}
logged-in = { $year }년 시간에 들어 있습니다.
changed = 이 페이지를 여신 뒤에 다른 곳에서 이 기록이 변경되었습니다.
gone = 그 기록은 더 이상 없거나 합계에 들어가지 않으므로 아무것도 저장되지 않았습니다.
sent-before = 이 내용은 전에 저장된 뒤 변경되거나 삭제되거나 합계에서 빠졌기 때문에 이번에는 아무것도 저장되지 않았습니다. 새 기록으로 남기려면 다시 저장해 주세요.
on-hold = 회원 자격이 보류된 동안에는 시간을 기록할 수 없습니다. 전에 기록하신 내용은 그대로 있습니다.
day-missing = 날짜를 입력해 주세요.
day-unread = 날짜를 다시 입력해 주세요.
day-long-ago = { $year }년 이후의 날짜를 입력해 주세요.
day-future = 아직 오지 않은 날입니다. 오늘이나 그 전 날짜를 입력해 주세요.
start-unread = 시작 시각을 다시 입력하거나 비워 두세요.
start-future = 아직 오지 않은 시각입니다. 더 이른 시각을 입력해 주세요.
length-missing = 얼마나 걸렸는지 입력해 주세요.
length-unread = 걸린 시간을 2나 1.5처럼 숫자로 입력해 주세요.
length-too-long = 24시간 이하로 입력해 주세요. 나머지는 다른 날에 기록해 주세요.
length-past-midnight = 자정을 넘깁니다. 자정 이후는 다음 날에 기록해 주세요.
length-future = 아직 끝나지 않았습니다. 더 짧은 시간을 입력하거나 나중에 기록해 주세요.
what-missing = 무엇을 했는지 써 주세요.

## What was logged, by month, newest first

what-you-logged = 회원님이 기록한 내용
what-was-logged = 기록된 내용
nothing-yet = 올해는 아직 기록이 없습니다. 양식부터 시작해 주세요.
nothing-then = 기록이 없습니다.
with = { $name } 님과 함께
with-somebody = 다른 회원과 함께
logged-by = { $name } 님이 기록함
logged-by-somebody = 새 회원을 받을 수 있는 사람이 기록함
changed-since = 이후 변경됨
does-not-count = 합계 제외
struck-by = { $name } 님이 { DATETIME($struck, dateStyle: "long") }에 합계에서 뺐습니다:
struck-by-somebody = { DATETIME($struck, dateStyle: "long") }에 합계에서 빠졌습니다:
put-back-by = { $name } 님이 { DATETIME($back, dateStyle: "long") }에 다시 합계에 넣었습니다.
put-back-by-somebody = { DATETIME($back, dateStyle: "long") }에 다시 합계에 들어갔습니다.
struck-lately = { $struck ->
   *[other] 회원님의 기록 { $struck }건이 더 이상 합계에 들어가지 않습니다.
}
back-lately = { $back ->
   *[other] 회원님의 기록 { $back }건이 다시 합계에 들어갑니다.
}

## The page of one entry

entry = 기록된 시간
entry-what = 한 일
entry-length = 걸린 시간
change-entry = 이 기록 변경하기
delete-note = 삭제한 기록은 합계에 들어가지 않으며 되돌릴 수 없습니다.
delete-entry = 이 기록 삭제
is-wrong = 이 기록에 잘못된 점이 있나요?
strike-reason = 왜 합계에 들어가지 않나요?
strike-note = 기록은 그 사람의 기록에 남습니다. 그 사람은 회원님의 이름과 이 이유를 보게 됩니다.
strike = 합계에서 빼기
reason-missing = 왜 합계에 들어가지 않는지 써 주세요.
changed-by-them = 이 페이지를 여신 뒤에 이 기록이 변경되었습니다. 지금 상태로 표시되어 있으니 먼저 다시 확인해 주세요.
should-count = 이 기록을 다시 합계에 넣어야 하나요?
put-back-note = 원래대로 다시 합계에 들어갑니다. 그 사람은 회원님의 이름과 회원님이 다시 넣었다는 것을 보게 됩니다.
put-back = 다시 합계에 넣기

## The record of one member, and the table of everybody, for whoever may let people in

log-for-them = 이 사람의 시간 기록하기
log-for-them-note = 자기 시간을 직접 기록하지 않는 회원을 위한 것입니다. 기록에는 회원님이 기록했다고 표시되며, 그 사람이 변경하거나 삭제할 수 있습니다.
theirs-on-hold = 이 회원 자격은 보류 중이어서 시간을 기록할 수 없습니다.
name = 이름
open-short = 공간 열기
share = 올해 맡은 몫
left-first = 아직 할 일이 남은 회원이 먼저 나옵니다.
share-unknown = “—”는 여기 기록된 시간만으로는 알 수 없다는 뜻입니다.
share-note = 올해 맡은 몫은 여기에 기록된 시간만으로 계산합니다. 다음은 여기에 기록되지 않는 것에 따라서도 달라집니다:
as-of = { $day } 기준
print-note = 이 표를 회의에 가져가려면 이 페이지를 인쇄하세요.
