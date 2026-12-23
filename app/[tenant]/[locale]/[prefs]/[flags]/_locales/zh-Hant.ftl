members = 會員中心
members-description = 您的會員資格，以及您與社區分享的資料。

## Said in more than one place

optional = （選填）
yes = 是
no = 否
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
error-kept-for-later = 您填寫的內容已儲存。目前無法加入，請稍後再次提交。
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

join-asks-lede = 在這裡加入需要符合以下條件。
requirement-done = 已完成
requirement-left = 待完成
ask-to-join = 申請加入
ask-to-join-note = 之後，本機構會有人與您逐項核對，並標記已完成的項目。全部完成後，您就成為會員。
asked-to-join = 您於{ DATETIME($applied, dateStyle: "long") }申請加入。
asked-to-join-note = 本機構會有人逐項標記已完成的項目。全部完成後，您就成為會員。
who-to-ask = 可以詢問：{ $who }。
add-referral = 加入這份推薦
withdraw-request = 撤回我的申請
turned-down = 您的加入申請於{ DATETIME($declined, dateStyle: "long") }未獲接受。
turned-down-note = 您可以再次申請。
joining-unavailable = 目前無法加入。請稍後再試。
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

applicants = 加入申請
people-waiting = { $waiting ->
   *[other] 有 { $waiting } 人申請加入。
}
see-applicants = 查看申請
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
set-up = 設定您的機構
set-up-lede = 目前還沒有人可以加入。規則生效後，我們會邀請名單上的每一個人。
kind-question = 它已經有會員了嗎？
kind-existing = 有，這是已有的團體
kind-existing-note = 請列出現在的所有會員。他們保留會員身分，不需要申請加入。
kind-new = 沒有，剛剛開始
kind-new-note = 請寫一份創始協議。它像公司章程一樣寫明首批會員及其職務，無論您是否註冊為法人。
continue = 繼續
said-exists = 您回答的是：已經有會員。
said-new = 您回答的是：剛剛開始。
change-answer = 更改回答
rules = 你們的規則
rules-existing-note = 請把現有的章程、政策和程序放進 Procedure，或在那裡起草。它們生效並說明誰可以加入後，這一步就完成了。
rules-new-note = 請在 Procedure 中寫好創始協議和章程。它們生效後，這一步就完成了：其中寫明首批會員是誰，以及之後誰可以加入。
open-procedure = 開啟 Procedure
your-members = 你們的會員
people-listed = { $listed ->
    [0] 名單上還沒有人。
   *[other] 名單上有 { $listed } 人。
}
without-address = 其中 { $missing } 人沒有電子郵件地址，暫時無法邀請。
founders-named = 創始協議中有 { $named } 人不在名單上。
bring-founders = 加入名單
nobody-confirms = 名單上沒有人可以接納新會員。請在每位負責人旁邊寫明其職務，與章程中的名稱一致。
who-confirms = 章程規定由以下人員負責：{ $who }。
see-list = 查看名單
invitations = 邀請
invitations-note = 每位有電子郵件地址的人都會收到登入連結，您也會收到，以便了解傳送的內容。從那時起，其他人都可以申請加入。
invite-everyone = 邀請所有人
invite-later = 其餘步驟完成後即可傳送。
invited-people = 已邀請 { $sent } 人。
not-invited = 有 { $failed } 份邀請未能傳送。請再試一次。
not-open = 尚未開放
not-open-lede = 本機構仍在設定中。設定完成後，您就可以加入。
not-here-yet = 已邀請但尚未登入
people-not-here = 有 { $waiting } 位受邀的人尚未登入。
see-who = 查看是誰
fill-in-application = 填寫申請表
go-on-with-application = 繼續填寫申請表
fill-in-application-note = 填寫申請表就是申請加入。您可以中途停下，稍後再繼續。
change-my-answers = 修改我的回答
delete-my-answers = 刪除我的回答
needs-answer = 此處需要回答。
needs-agreement = 加入前必須同意這一項。
only-after = 僅當您對「{ $question }」回答「{ $answer }」時填寫。
application-form = 申請表
whose-question = 這是為哪個團體設定的？
whose-own = 我所在的團體
whose-own-note = 您從一開始就在會員名單上。
whose-other = 我在協助的團體
whose-other-note = 會員受邀後，您就成為它的顧問。您可以閱讀會員能看到的內容並撰寫草案，但不能投票或批准，他們也可以隨時終止您的顧問身分。
said-own = 您回答的是：您所在的團體。
said-other = 您回答的是：您在協助的團體。
invitations-note-advisor = 每位有電子郵件地址的人都會收到登入連結。從那時起，您就是他們的顧問，其他人都可以申請加入。
from-organization = 您所屬的機構
from-organization-note = 會員會在您的姓名旁看到它。
advisors = 顧問
advisors-note = 他們從外部協助本機構。他們可以閱讀會員能看到的內容並撰寫草案，但沒有投票權。
you-advise = 您是顧問
you-advise-lede = 您可以閱讀會員能看到的內容並撰寫草案。草案如何處理由會員決定。
you-keep-list = 在有權接納會員的人登入之前，您可以更正這份名單。
stop-advising = 不再擔任顧問
stop-advising-note = 如果想成為會員，請先停止擔任顧問，再申請加入。
