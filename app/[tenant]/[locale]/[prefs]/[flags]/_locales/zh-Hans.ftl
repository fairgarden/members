members = 会员中心
members-description = 您的会员资格，以及您与社区分享的信息。

## Said in more than one place

optional = （选填）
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
