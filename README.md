# 数学组队系统

数模组队站是一个可独立运行的美赛组队系统。组队页面沿用 Hackbridge × neXus 的样式和组队模板，并按美赛场景设置建模、编程、论文三个分工。名单、登录、队伍和申请保存在本站的 SQLite 数据库。

## 本地演示

需要 Node.js 24 或更新版本。在项目目录运行：

```powershell
npm install
npm run build
npm run demo
```

打开 [本地组队站](http://127.0.0.1:4180/#/team)。点「登录 / 报名」，可以切换成找队友的同学或演示队长。例如以同学身份在「摇队伍」申请编程岗位，然后切换队长，在「我的队伍」同意申请。

演示数据写入 `data/demo.sqlite`，仅监听本机。浏览记录保存在当前浏览器。

## 社团使用

复制 `.env.example` 为 `.env`，配置 `SMTP_URL` 和 `SMTP_FROM`，运行 `npm run start`。如果是通过 HTTPS 域名访问，设置 `PUBLIC_ORIGIN` 为对外地址。可选填 `ALLOWED_EMAIL_DOMAINS` 来限制登录邮箱域名，用英文逗号分隔。真实数据默认写入 `data/club.sqlite`。

真实模式通过邮箱验证码登录。只有同队成员或已同意互换联系方式的双方会看到彼此邮箱。

在 `.env` 中把管理员登录邮箱加入 `ADMIN_EMAILS`，多个邮箱用英文逗号分隔。重启后，通过「管理员登录」进入「组队管理」。该页面提供队伍、成员和未成队统计、学号查阅、报名备注和 Excel 导出。用 `CONTEST_YEAR` 设置导出年份，默认 2027。「参赛队导入表」覆盖所有有效队伍，队友缺位或未填写的字段留空。「未入队同学」只列尚未加入任何队伍的参赛者，也支持单独下载。已满员的队伍在组队大厅标为「已成队」。

同学可在「组队偏好」上传一份 10 MB 以内的 PDF 简历，随时更换或删除。其他登录用户可在公开队友名片或队伍详情中查看。简历保存在站点的 SQLite 数据库中。

使用隔离的虚构数据预览管理后台时，可将演示实例的 `DEMO_DB_PATH` 设为 `:memory:`，并将 `ADMIN_EMAILS` 设为 `admin@mcm.example`。

创建或编辑队伍时可从内置名单选择 11 位老师，也可手动填写名单外的导师。内置名单提供姓名。部署时可把完整的社团导师名录保存到 `data/advisors.json`，或通过 `ADVISORS_PATH` 指定文件位置，重启后生效。字段格式见 `server/advisors.example.json`。完整名录、数据库和 `.env` 保存在本地，供部署实例读取。

## 前端来源

- 原站公开提供的样式表保存在 `src/reference.css`，本地字体及其许可证保存在 `public/fonts`。[参考站](https://app.nexushk.tech/#/prefs)
- `TeamTabs.jsx`、`Market.jsx`、`MyTeam.jsx` 和 `Forms.jsx` 将原站组队页、推荐卡片和偏好表单的结构接入本项目。页面使用独立 API。
- 参考站的黑客松报名、项目提交和主办方管理功能不在本项目范围内。

用 `npm test` 验证邮箱验证码登录、组队审批、导师设置、分工和访问权限。验证码测试使用本地 SMTP 测试服务。
