members = 会员中心
members-description = 您的会员资格，以及您与社区分享的信息。

## Said in more than one place

optional = （选填）
yes = 是
no = 否
status-error = 错误
status-information = 提示
status-warning = 注意
saving = 正在保存……
loading = 正在加载……
sign-out = 退出登录
read-the-policy = 查看会员条款
policy = 会员条款
terms-lede = 哪些人可以加入，以及成为会员意味着什么。

## The bar over every page, and the sidebar beside a member's

skip-to-content = 跳转到主要内容
menu = 菜单
close = 关闭
account-menu = 账户
site-home = { $name } 首页
notifications = 通知
status-success = 完成
your-services = 您的服务

## Signing in

welcome = 欢迎
welcome-lede = 登录后可以查看您的会员资格和个人资料。
welcome-referred-lede = 有一位会员邀请您加入。登录后可以了解加入需要什么条件。
sign-in = 登录

## What went wrong, above the page

error-title = 操作没有成功。
error-access-denied = 您取消了登录。
error-expired = 登录用时太长。请重试。
error-sign-in-failed = 登录没有成功。请重试。
error-referral-unavailable = 该推荐链接已经使用过，或已过期。请向对方再要一个。
error-kept-for-later = 您填写的内容已保存。目前无法加入，请稍后再次提交。
error-unknown = 出了点问题。请重试。

## Becoming a member

become-a-member = 成为会员
join-lede = { $status ->
    [probationary] 您现在可以加入，先成为见习会员。
   *[active] 您现在可以加入。
}
join-blocked-lede = 加入之前，请先处理以下事项：
join-email-unverified = 请验证您的电子邮箱地址：打开我们发给您的链接。您可以在账户中重新发送。
join-email-unshared = 请与会员中心分享您的电子邮箱地址，方便我们给您写信。
referred-by = { $name } 推荐了您。
referred-by-someone = 一位会员推荐了您。
join = 加入
share-more = 与会员中心分享更多信息
go-to-account = 前往您的账户
check-again = 重新检查
check-again-note = 在账户中做了更改？请重新检查，会员中心就会看到更新。
who-may-join = 哪些人可以加入，由本机构决定。
signed-in-as = 当前登录的账户：{ $who }

## Membership

join-asks-lede = 在这里加入需要满足以下条件。
requirement-done = 已完成
requirement-left = 待完成
ask-to-join = 申请加入
ask-to-join-note = 之后，本机构会有人与您逐项核对，并标记已完成的项目。全部完成后，您就成为会员。
asked-to-join = 您于{ DATETIME($applied, dateStyle: "long") }申请加入。
asked-to-join-note = 本机构会有人逐项标记已完成的项目。全部完成后，您就成为会员。
who-to-ask = 可以询问：{ $who }。
add-referral = 添加这份推荐
withdraw-request = 撤回我的申请
turned-down = 您的加入申请于{ DATETIME($declined, dateStyle: "long") }未获接受。
turned-down-note = 您可以再次申请。
joining-unavailable = 目前无法加入。请稍后再试。
membership = 会员资格
member-status-probationary = 见习
member-status-active = 有效
member-status-lapsed = 已过期
member-status-suspended = 已暂停
membership-status = 状态
member-since = 入会日期
member-roles = 职务
joined-on = { DATETIME($joined, dateStyle: "long") }
membership-note = 您选择分享会员资格的服务，可以看到此信息和您的昵称。

## Their profile

your-profile = 您的个人资料
nickname = 昵称
about-you = 关于您
about-you-note = 其他会员可以看到。
save-profile = 保存个人资料
saved = 已保存。
save-failed = 无法保存。
session-ended = 您的登录已失效。请重新登录。

## Referring someone

refer-someone = 推荐他人加入
refer-note = 请把链接发给您了解并信任的人。链接只能使用一次，30 天内有效。推荐是否算数，由本机构决定。
referral-until = 有效期至{ DATETIME($expires, dateStyle: "medium") }
create-referral = 创建推荐链接

## Their account, kept by the id service

applicants = 加入申请
people-waiting = { $waiting ->
   *[other] 有 { $waiting } 人申请加入。
}
see-applicants = 查看申请
your-account = 您的账户
your-account-note = 您的电子邮箱地址、姓名、性别、语言、电话号码和地址都保存在您的账户中。还有谁可以看到，也在账户中决定。
manage-account = 管理您的账户

## How this browser shows the site, at the foot of the account menu

language = 语言
language-note = 只在此设备上有效，方便您把页面给使用其他语言的人看。您的首选语言在账户中设置。
theme = 主题
theme-system = 自动
theme-light = 浅色
theme-dark = 深色
set-up = 设置您的机构
set-up-lede = 目前还没有人可以加入。规则生效后，我们会邀请名单上的每一个人。
kind-question = 它已经有会员了吗？
kind-existing = 有，这是已有的团体
kind-existing-note = 请列出现在的所有会员。他们保留会员身份，不需要申请加入。
kind-new = 没有，刚刚开始
kind-new-note = 请写一份创始协议。它像公司章程一样写明首批会员及其职务，无论您是否注册为法人。
continue = 继续
said-exists = 您回答的是：已经有会员。
said-new = 您回答的是：刚刚开始。
change-answer = 更改回答
rules = 你们的规则
rules-existing-note = 请把现有的章程、政策和程序放进 Procedure，或在那里起草。它们生效并说明谁可以加入后，这一步就完成了。
rules-new-note = 请在 Procedure 中写好创始协议和章程。它们生效后，这一步就完成了：其中写明首批会员是谁，以及之后谁可以加入。
open-procedure = 打开 Procedure
your-members = 你们的会员
people-listed = { $listed ->
    [0] 名单上还没有人。
   *[other] 名单上有 { $listed } 人。
}
without-address = 其中 { $missing } 人没有电子邮箱地址，暂时无法邀请。
founders-named = 创始协议中有 { $named } 人不在名单上。
bring-founders = 加入名单
nobody-confirms = 名单上没有人可以接纳新会员。请在每位负责人旁边写明其职务，与章程中的名称一致。
who-confirms = 章程规定由以下人员负责：{ $who }。
see-list = 查看名单
invitations = 邀请
invitations-note = 每位有电子邮箱地址的人都会收到登录链接，您也会收到，以便了解发送的内容。从那时起，其他人都可以申请加入。
invite-everyone = 邀请所有人
invite-later = 其余步骤完成后即可发送。
invited-people = 已邀请 { $sent } 人。
not-invited = 有 { $failed } 份邀请未能发送。请重试。
not-open = 尚未开放
not-open-lede = 本机构仍在设置中。设置完成后，您就可以加入。
not-here-yet = 已邀请但尚未登录
people-not-here = 有 { $waiting } 位受邀的人尚未登录。
see-who = 查看是谁
fill-in-application = 填写申请表
go-on-with-application = 继续填写申请表
fill-in-application-note = 填写申请表就是申请加入。您可以中途停下，稍后再继续。
change-my-answers = 修改我的回答
delete-my-answers = 删除我的回答
needs-answer = 此处需要回答。
needs-agreement = 加入前必须同意这一项。
only-after = 仅当您对“{ $question }”回答“{ $answer }”时填写。
application-form = 申请表
whose-question = 这是为哪个团体设置的？
whose-own = 我所在的团体
whose-own-note = 您从一开始就在会员名单上。
whose-other = 我在帮助的团体
whose-other-note = 会员受邀后，您就成为它的顾问。您可以阅读会员能看到的内容并撰写草案，但不能投票或批准，他们也可以随时终止您的顾问身份。
said-own = 您回答的是：您所在的团体。
said-other = 您回答的是：您在帮助的团体。
invitations-note-advisor = 每位有电子邮箱地址的人都会收到登录链接。从那时起，您就是他们的顾问，其他人都可以申请加入。
from-organization = 您所属的机构
from-organization-note = 会员会在您的姓名旁看到它。
advisors = 顾问
advisors-note = 他们从外部帮助本机构。他们可以阅读会员能看到的内容并撰写草案，但没有投票权。
you-advise = 您是顾问
you-advise-lede = 您可以阅读会员能看到的内容并撰写草案。草案如何处理由会员决定。
you-keep-list = 在有权接纳会员的人登录之前，您可以更正这份名单。
stop-advising = 不再担任顾问
stop-advising-note = 如果想成为会员，请先停止担任顾问，再申请加入。
