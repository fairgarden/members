members = 會員中心
members-description = 您的會員資格，以及您與社區分享的資料。

## Said in more than one place

optional = （選填）
status-error = 錯誤
status-information = 提示
status-warning = 注意
saving = 正在儲存……
loading = 正在載入……
sign-out = 登出
read-the-policy = 查看會員條款
policy = 會員條款
terms-lede = 哪些人可以加入，以及成為會員代表什麼。

## The bar over every page, and the sidebar beside a member's

skip-to-content = 跳至主要內容
menu = 選單
close = 關閉
account-menu = 帳戶
site-home = { $name } 首頁
notifications = 通知
status-success = 完成
your-services = 您的服務

## Signing in

welcome = 歡迎
welcome-lede = 登入後可以查看您的會員資格和個人檔案。
welcome-referred-lede = 有一位會員邀請您加入。登入後可以了解加入需要什麼條件。
sign-in = 登入

## What went wrong, above the page

error-title = 操作沒有成功。
error-access-denied = 您取消了登入。
error-expired = 登入花了太長時間。請再試一次。
error-sign-in-failed = 登入沒有成功。請再試一次。
error-referral-unavailable = 該推薦連結已經使用過，或已過期。請向對方再要一個。
error-unknown = 發生問題。請再試一次。

## Becoming a member

become-a-member = 成為會員
join-lede = { $status ->
    [probationary] 您現在可以加入，先成為見習會員。
   *[active] 您現在可以加入。
}
join-blocked-lede = 加入之前，請先處理以下事項：
join-email-unverified = 請驗證您的電子郵件地址：開啟我們寄給您的連結。您可以在帳戶中重新傳送。
join-email-unshared = 請與會員中心分享您的電子郵件地址，方便我們寫信給您。
referred-by = { $name } 推薦了您。
referred-by-someone = 一位會員推薦了您。
join = 加入
share-more = 與會員中心分享更多資料
go-to-account = 前往您的帳戶
check-again = 重新檢查
check-again-note = 在帳戶中做了變更嗎？請重新檢查，會員中心就會看到更新。
who-may-join = 哪些人可以加入，由本機構決定。
signed-in-as = 目前登入的帳戶：{ $who }

## Membership

membership = 會員資格
member-status-probationary = 見習
member-status-active = 有效
member-status-lapsed = 已過期
member-status-suspended = 已暫停
membership-status = 狀態
member-since = 入會日期
member-roles = 職務
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = 您選擇分享會員資格的服務，可以看到這項資料和您的暱稱。

## Their profile

your-profile = 您的個人檔案
nickname = 暱稱
about-you = 關於您
about-you-note = 其他會員可以看到。
save-profile = 儲存個人檔案
saved = 已儲存。
save-failed = 無法儲存。
session-ended = 您的登入已失效。請重新登入。

## Referring someone

refer-someone = 推薦他人加入
refer-note = 請把連結傳給您了解並信任的人。連結只能使用一次，30 天內有效。推薦是否算數，由本機構決定。
referral-until = 有效期限至{ DATETIME($expires, dateStyle: "medium") }
create-referral = 建立推薦連結

## Their account, kept by the id service

your-account = 您的帳戶
your-account-note = 您的電子郵件地址、姓名、性別、語言、電話號碼和地址都保存在您的帳戶中。還有誰可以看到，也在帳戶中決定。
manage-account = 管理您的帳戶

## How this browser shows the site, at the foot of the account menu

language = 語言
language-note = 只在這部裝置上有效，方便您把頁面給使用其他語言的人看。您的慣用語言在帳戶中設定。
theme = 主題
theme-system = 自動
theme-light = 淺色
theme-dark = 深色
