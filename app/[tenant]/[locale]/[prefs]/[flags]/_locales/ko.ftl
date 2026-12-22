members = 회원 서비스
members-description = 내 회원 자격과 커뮤니티에 공유하는 정보입니다.

## Said in more than one place

optional = (선택 사항)
status-error = 오류
status-information = 안내
status-warning = 주의
saving = 저장 중…
loading = 불러오는 중…
sign-out = 로그아웃
read-the-policy = 회원 약관 보기
policy = 회원 약관
terms-lede = 누가 가입할 수 있는지, 이곳의 회원이 된다는 것이 무엇을 뜻하는지 알려 드립니다.

## The bar over every page, and the sidebar beside a member's

skip-to-content = 본문으로 바로가기
menu = 메뉴
close = 닫기
account-menu = 계정
site-home = { $name } 홈
notifications = 알림
status-success = 완료
your-services = 내 서비스

## Signing in

welcome = 환영합니다
welcome-lede = 로그인하시면 회원 자격과 프로필을 보실 수 있습니다.
welcome-referred-lede = 회원 한 분이 가입 초대를 보내셨습니다. 로그인하시면 가입에 필요한 사항을 확인하실 수 있습니다.
sign-in = 로그인

## What went wrong, above the page

error-title = 처리하지 못했습니다.
error-access-denied = 로그인을 취소하셨습니다.
error-expired = 로그인하는 데 시간이 너무 오래 걸렸습니다. 다시 시도해 주세요.
error-sign-in-failed = 로그인하지 못했습니다. 다시 시도해 주세요.
error-referral-unavailable = 이 추천 링크는 이미 사용되었거나 만료되었습니다. 새 링크를 요청해 주세요.
error-unknown = 문제가 발생했습니다. 다시 시도해 주세요.

## Becoming a member

become-a-member = 회원 되기
join-lede = { $status ->
    [probationary] 지금 수습 회원으로 가입하실 수 있습니다.
   *[active] 지금 가입하실 수 있습니다.
}
join-blocked-lede = 가입하시기 전에 다음 사항을 먼저 해결해 주세요.
join-email-unverified = 이메일 주소를 인증해 주세요. 보내 드린 링크를 열어 주세요. 내 계정에서 링크를 다시 받으실 수 있습니다.
join-email-unshared = 연락을 드릴 수 있도록 회원 서비스에 이메일 주소를 공유해 주세요.
referred-by = { $name } 님이 추천하셨습니다.
referred-by-someone = 회원 한 분이 추천하셨습니다.
join = 가입하기
share-more = 회원 서비스에 정보 더 공유하기
go-to-account = 내 계정으로 이동
check-again = 다시 확인
check-again-note = 계정에서 바꾸신 내용이 있나요? 다시 확인을 누르시면 회원 서비스에 반영됩니다.
who-may-join = 가입할 수 있는 사람은 단체에서 정합니다.
signed-in-as = 로그인한 계정: { $who }

## Membership

membership = 회원 자격
member-status-probationary = 수습
member-status-active = 활동 중
member-status-lapsed = 만료됨
member-status-suspended = 정지됨
membership-status = 상태
member-since = 가입일
member-roles = 역할
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = 회원 자격을 공유하시는 서비스에서는 이 정보와 닉네임을 볼 수 있습니다.

## Their profile

your-profile = 내 프로필
nickname = 닉네임
about-you = 자기소개
about-you-note = 다른 회원이 볼 수 있습니다.
save-profile = 프로필 저장
saved = 저장되었습니다.
save-failed = 저장하지 못했습니다.
session-ended = 로그인이 만료되었습니다. 다시 로그인해 주세요.

## Referring someone

refer-someone = 다른 사람 추천하기
refer-note = 잘 알고 믿을 수 있는 분에게 링크를 보내 주세요. 링크는 30일 동안 한 번만 사용할 수 있습니다. 추천이 인정되는지는 단체에서 정합니다.
referral-until = { DATETIME($expires, dateStyle: "medium") }까지
create-referral = 추천 링크 만들기

## Their account, kept by the id service

your-account = 내 계정
your-account-note = 이메일 주소, 이름, 성별, 언어, 전화번호, 주소는 계정에 보관됩니다. 이 정보를 누가 더 볼 수 있는지도 계정에서 정합니다.
manage-account = 내 계정 관리

## How this browser shows the site, at the foot of the account menu

language = 언어
language-note = 이 기기에만 적용되므로, 다른 언어를 쓰는 분에게 페이지를 보여 주실 때 편리합니다. 원하시는 언어는 계정에서 설정하실 수 있습니다.
theme = 테마
theme-system = 자동
theme-light = 밝게
theme-dark = 어둡게
