<img src="public/brand/mathsoul.png" width="72" height="72" alt="MathSoul 的 π 精灵">

# MathSoul

撕开一包，认识三位正在找队的同学。MathSoul 是为美国大学生数学建模竞赛（MCM/ICM）准备的组队站。报名同学的公开名片组成卡池；看中一位队友，可以从卡面查看技能、发起联系，或邀请对方补上队伍里缺少的分工。

![MathSoul 桌面首页，中央是可从左向右撕开的队友卡包](docs/screenshots/pack.webp)

[运行本地演示](#运行本地演示) · [网页效果图](#网页效果图) · [从报名到组队](#从报名到组队) · [部署社团实例](#部署社团实例) · [开发与测试](#开发与测试)

## 运行本地演示

需要 **Node.js 24 或更高版本**及 npm。在终端运行以下命令。演示模式会建立本地 SQLite 数据库并填入虚构的队伍和参赛者，无需配置邮箱。

```sh
git clone https://github.com/ThreshoLdnnis/math-team-system.git
cd math-team-system
npm ci
npm run build
npm run demo
```

打开 [本地 MathSoul](http://127.0.0.1:4180/)。首次体验可以直接撕包；想体验协作流程时，进入「账号管理」，选择「以找队友的同学登录」或「以演示队长身份登录」。前者可以报名、寻找队友，后者可以看到已有队伍和空缺分工。

## 网页效果图

以下图片均截自运行中的本地演示，图中的队员和队伍使用虚构资料。点击静态截图可查看原图。

| 撕开后 · 三张卡背 | 翻面后 · 三位队友 |
| --- | --- |
| [![三张背面朝上的队友卡，可自行决定先翻哪一张](docs/screenshots/card-backs.webp)](docs/screenshots/card-backs.webp) | [![三张已翻开的名片，卡面标有参赛者姓名、分工和专业](docs/screenshots/teammate-cards.webp)](docs/screenshots/teammate-cards.webp) |

<details>
<summary>播放撕包、出卡和逐张翻牌的实录</summary>

![从拖动封口、彩带喷出，到三张队友卡依次翻面的操作实录](docs/screenshots/opening.gif)

</details>

| 组队大厅 · 队友名册 | 个人主页 · 名片与队伍 |
| --- | --- |
| [![队友名册的搜索、分工筛选和报名卡片](docs/screenshots/lobby.webp)](docs/screenshots/lobby.webp) | [![演示队长的个人名片、参赛偏好和当前队伍](docs/screenshots/profile.webp)](docs/screenshots/profile.webp) |

<details>
<summary>查看账号管理和手机端效果</summary>

**账号管理**集中了同学登录和管理员入口。

![账号管理页面包含同学登录和可展开的管理员登录入口](docs/screenshots/account.webp)

**手机端**保留整页卡包、撕包按钮和底部图鉴入口。

<img src="docs/screenshots/mobile-pack.webp" width="320" alt="手机上的 MathSoul 抽卡首页">

</details>

## 从报名到组队

1. **创建名片。** 在「个人主页 → 编辑个人资料」填写参赛资料，选择建模、编程或论文分工，补上技能、赛题方向、参赛目标和协作方式。勾选「加入队友卡池」并保存。未入队时，其他同学就能在卡包或名册里找到你。
2. **抽取三位队友。** 在「抽卡找队友」向右拖动顶部封口，也可点击「撕开卡包」。三张卡先展示背面，点击或用键盘逐张翻开，也支持按住横扫和一键翻开。再点正面可查看完整名片和对方提供的 PDF 简历。
3. **选择合适的人。** 想直接找会 Python 的同学，或只看对某一道赛题感兴趣的人，可到「组队大厅」搜索姓名、专业或技能，按分工、赛题与目标筛选。名册会标出分工互补、目标一致等推荐理由，也可以查看浏览记录。
4. **联系或组队。** 从名片申请交换手机号、微信号或两者，对方在「个人主页 → 申请与通知」确认。队长还可以直接邀请对方填补空缺。已认识的伙伴，可以通过队长分享的邀请链接或邀请码入队。
5. **管理队伍。** 在「个人主页 → 我的队伍」查看队员、分工和指导老师。队长可调整分工、开放或关闭招募、更新邀请码，也可从导师名录中选择老师或手动填写。登录后从个人主页的「导师介绍」可按姓名、院系或研究方向搜索老师。

### 卡池与收藏规则

| 场景 | 行为 |
| --- | --- |
| 同一包 | 每包恰好三位不同的同学，自动排除自己和已入队的人。符合条件的候选人少于三位时，页面显示缺少的人数或引导报名。 |
| 连续拆包 | 优先抽完当前轮尚未见过的人。若一轮只剩一至两位，则从下一轮补足三张，同包仍然去重。 |
| 加入和退出 | 未入队且公开名片时进入卡池。入队后自动移出；随时可以编辑资料，取消勾选并保存。 |
| 画面与声音 | 摇包可查看封口的稀有度光晕；撕开时有彩虹喷流、纸屑和程序化音效。右上角可切换明暗展台及声音。 |
| 典藏图鉴 | 共 12 款角色外观。三包保底和全闪模式影响卡面工艺，学生的分工、水平和被推荐资格均独立于卡面稀有度。 |

抽取轮次保存在当前浏览器标签页的会话存储里。角色收藏和保底进度使用浏览器本地存储，按账号和演示／正式模式区分。更换设备或清除浏览器数据会影响这些本地记录，报名和队伍数据由服务器保存。

### 哪些资料会展示

| 资料 | 使用位置 |
| --- | --- |
| 真实姓名、专业、年级、分工与技能 | 姓名用于队友名片、队伍名单和报名表。公开名片后，其他参赛同学可在抽卡页和名册中查看公开资料。 |
| 性别、入学年份、学号、报名电话 | 正式报名的必填项。管理员可查学号及导出报名资料；这些字段均不出现在抽卡卡面。学校预设为深圳北理莫斯科大学。 |
| 手机号、微信号 | 微信号选填。交换需双方确认，双方只能看到本次同意交换的项目。选择交换微信号时双方均需先填写。 |
| 邮箱、PDF 简历 | 同队成员可查看彼此的登录邮箱。可在个人资料中上传、更换或删除一份不超过 10 MB 的 PDF 简历，供已登录的同学查看。 |

## 部署社团实例

正式模式使用邮箱验证码登录。首次启动前，完成上面的依赖安装和构建步骤，复制 [.env.example](.env.example) 为 `.env`，填好邮件与域名配置，再运行 `npm start`。若采用反向代理对外提供 HTTPS，请将 `PUBLIC_ORIGIN` 设置为浏览器实际访问的站点地址。

| 环境变量 | 用途与默认值 |
| --- | --- |
| `HOST`、`PORT` | 默认监听 `127.0.0.1:4180`。演示模式固定只监听本机，端口可改。 |
| `SMTP_URL`、`SMTP_FROM` | 邮件服务器连接地址和发件人，用于发送真实登录验证码。 |
| `PUBLIC_ORIGIN` | 正式站对外访问的源地址，例如 `https://team.your-school.example`。 |
| `ALLOWED_EMAIL_DOMAINS` | 可选的登录邮箱域名白名单，多个域名用英文逗号分隔。 |
| `ADMIN_EMAILS` | 可进入后台的邮箱列表，多个邮箱用英文逗号分隔。 |
| `DB_PATH`、`DEMO_DB_PATH` | 分别指定正式库和演示库，默认是 `data/club.sqlite` 与 `data/demo.sqlite`。 |
| `CONTEST_YEAR` | Excel 导出的参赛年份，默认 `2027`。 |
| `ADVISORS_PATH` | 自定义导师名录路径。也可保存为 `data/advisors.json`，重启后生效。字段见 [导师名录示例](server/advisors.example.json)。 |

**管理员入口**在「账号管理 → 管理员登录」。授权邮箱验证后，可查看队伍、成员、缺位和待补资料人数，管理报名备注、查看学号并导出 Excel。「参赛队导入表」覆盖满员及未满员的有效队伍，空缺席位和历史缺项留空；「未入队同学」可单独下载。

要在本机试用后台，可用以下 PowerShell 命令启动独立的临时演示实例。关闭进程后，这个实例的演示数据随之清除。

```powershell
$env:PORT = "4182"
$env:DEMO_DB_PATH = ":memory:"
$env:ADMIN_EMAILS = "admin@mcm.example"
npm run demo
```

打开 [临时演示实例](http://127.0.0.1:4182/#/account)，展开「管理员登录」，选择「以演示管理员身份登录」。要重新使用持久化演示库，可在新的终端运行常规演示命令。

## 开发与测试

前端使用 React、Vite 与 CSS，后端使用 Express、Node.js 内置 SQLite、Nodemailer；拆包声效由 Web Audio API 实时合成。正式服务同时提供构建后的前端和 API。

| 位置 | 内容 |
| --- | --- |
| [src/App.jsx](src/App.jsx)、[src/MemberPages.jsx](src/MemberPages.jsx) | 主导航、个人主页、账号管理及组队操作入口。 |
| [src/pack/](src/pack/)、[public/pack/](public/pack/) | 三人抽取规则、卡面和报名名片对接、封口物理、粒子及声音。 |
| [src/Market.jsx](src/Market.jsx)、[src/MyTeam.jsx](src/MyTeam.jsx) | 队友名册、筛选、空缺分工、邀请和通知。 |
| [server/](server/)、[shared/options.js](shared/options.js) | 登录、数据库、组队流程、报名导出和前后端共用的字段规则。 |

在项目目录运行 `npm test` 可验证登录、入队审批、联系方式授权、报名导出、简历访问、卡池资格与抽取去重；邮件测试使用本地 SMTP 测试服务。开发前端时，一个终端以默认端口运行 `npm run demo`，另一个终端运行 `npm run dev`，打开 Vite 输出的地址；开发服务器将 `/api` 转发到本机 4180 端口。修改后可用 `npm run build` 重新生成正式前端。

## 设计与开源致谢

MathSoul 的标志是一个 π 精灵。方格纸、荧光绿按钮、粉色展台、紫色标签和黑色硬阴影贯穿四个页面。全息包装、角色美术、撕裂模拟与合成音效改编自 SimpleMkt 的 PRISM，卡片内容已接入本系统的真实报名流程。[PRISM 源码版本](https://github.com/Lone3m-tech/prism-holo-pack/tree/5a94862acf3c9dda65fcb928b57d31867312484f) · [上游 MIT 许可证](public/pack/LICENSE.txt)

组队表单和部分基础样式沿用早期项目的参考设计，字体随仓库提供。[原界面参考](https://app.nexushk.tech/#/prefs) · [Inter 字体许可证](public/fonts/Inter-OFL.txt) · [DM Mono 字体许可证](public/fonts/DM-Mono-OFL.txt)
