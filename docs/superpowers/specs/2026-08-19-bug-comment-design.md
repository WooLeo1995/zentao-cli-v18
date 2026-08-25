# Bug 备注兼容设计

## 目标

为禅道 17.6 增加纯备注能力，同时保持现有 RESTful v1 命令的接口与数据行为不变；所有 Token 请求的重定向策略统一收紧为拒绝自动跟随。

- CLI：`zentao bug comment <id> --comment="备注内容"`
- MCP：`zentao_bug` 增加 `comment` 动作，通过 `id` 和 `params.comment` 调用
- 禅道操作历史新增 `Commented` 记录，不修改 Bug 状态、负责人或指派时间

## 官方源码依据

禅道 17.6 没有可供现有 v1 Token 直接调用的 Bug 评论 REST 路由。旧式
`/api.php?m=action&f=comment...` 还要求 legacy API 的 `code` 和签名 `token`，
不能复用本 CLI 的认证模型。Web action 路由可复用同一个 PHP session：

- [`baseRouter::startSession()`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/framework/base/router.class.php) 将 `Token` 请求头作为 PHP Session ID。
- 同一文件的 CSRF 过滤要求非 API 表单请求携带同源 `Referer`，否则会清空 `POST`。
- [`action::comment($objectType, $objectID)`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/module/action/control.php) 从表单字段 `comment` 创建 `Commented` 记录。
- [`js::reload('parent')`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/lib/base/front/front.class.php) 是 Web action 的固定成功响应；登录和无权限响应使用其他跳转脚本。
- `uid` 只用于关联编辑器临时图片，不是纯文本评论的必填字段。

请求契约：

```text
POST <server>/action-comment-bug-<id>.html
Token: <现有 v1 token>
Origin: <server origin>
Referer: <server>/
Content-Type: application/x-www-form-urlencoded

comment=<URL 编码后的备注>
```

## 设计

### 模块动作

在 Bug 模块注册 `comment` 扩展动作：

- 方法：`POST`
- 路径：`/action-comment-bug-{bugID}.html`
- 请求基址：禅道服务器根地址，而非 `/api.php/v1`
- 请求编码：`application/x-www-form-urlencoded`
- 响应模式：ZenTao Web action
- 必填字段：非空字符串 `comment`；精确值 `"0"` 会被 PHP `empty()` 视为空，客户端拒绝该值
- 可选字段 `uid` 不发送，避免错误关联浏览器会话中的临时附件
- schema 拒绝 `comment` 以外的请求字段，防止通过 `--data` 夹带 `uid`
- 输出：沿用动作成功渲染；严格成功响应保留完整 Web 正文，响应不确定但被历史确认时返回确认标记与 action ID

CLI 帮助和 MCP 动作枚举继续由模块注册表生成，不增加独立命令分支。

### API 客户端

为请求元数据增加三个可选项：

- `endpointBase: 'v1' | 'server'`，默认 `v1`
- `bodyEncoding: 'json' | 'form'`，默认 `json`
- `responseType: 'json' | 'web-action'`，默认 `json`

客户端保留现有 `baseUrl`，并保存规范化后的服务器根地址。`server` 基址用于 Web action；`form` 编码使用 `URLSearchParams`，正确处理中文以及 `&`、`+`、`=` 等字符。Web action 不发送 Cookie，自动发送同源 `Origin`/`Referer`，并只在响应严格匹配官方 `parent.location.reload(true)` 成功页面时返回成功。所有携带显式 `Token` 头的请求均禁止自动跟随重定向，避免跨源 Location 接收令牌。未声明新元数据的现有动作继续使用当前 URL、请求头、JSON 请求体和 JSON 响应行为。

模块执行器对常规动作只透传传输元数据；Bug `comment` 额外执行下述可见性和写后确认。

### 可见性与写后确认

ZenTao 17.6 的 Web action 对 Bug 没有对象级可见性检查，且控制器不会检查
`actionModel::create()` 的返回值。执行器因此在 POST 前读取 `/bugs/{id}`，确认当前
Token 可查看目标 Bug，并读取 `/user` 取得当前账号与真实姓名。POST 后再次读取操作
历史，只有恰好发现一条 ID 新增、内容一致、`actor` 与当前用户一致的 `Commented`
记录才报告成功，并把记录 ID 写入 `verifiedActionID`。若 POST 的传输或响应不确定，
执行器仍会进行一次写后读取；历史已经确认时可成功返回，否则保持“结果未知”，绝不
自动重试。

官方 Web 响应不直接返回 action ID，且真实姓名理论上可能重复，因此这是一项尽力而为
的防重复确认，不是事务级证明；同一账号并发提交完全相同的备注仍无法区分。

### 参数校验

请求体 schema 支持字符串 `minLength` 校验。`comment` 缺失、为空或仅包含空白字符时，在发出网络请求前返回参数错误。

### 错误处理

- Web action 的 HTTP 401、403、404 分别映射为认证、权限和对象不存在；其余非成功状态按写入结果未知处理。
- Web action 返回登录或权限跳转时使用对应明确错误；空响应及其他意外页面按写入结果未知处理，并保留状态和响应摘要。
- 不在日志或错误信息中输出 Token。
- 明确的认证、权限、对象不存在、TLS 和连接前失败继续使用对应错误类型。
- 评论 POST 非幂等，不在客户端自动重试或回退到其他入口。
- Web action 超时、传输中断、5xx、重定向或非预期页面都按结果未知处理；执行器写后读取仍无法确认时，要求先检查 Bug 操作历史再决定是否重试。

## 测试

自动化测试覆盖：

1. Bug 注册表包含 `comment`，方法、Web 路径、基址、编码和响应模式正确。
2. `zentao bug comment 42 --comment=...` 解析出 Bug ID 和表单数据。
3. 缺失、空字符串、纯空白、精确值 `"0"`、非字符串和额外字段在请求前失败。
4. 客户端使用服务器根地址、`Token` 请求头、同源 Referer 和表单 Content-Type。
5. 中文及特殊字符经过表单编码后可无损还原。
6. 官方成功页面被严格识别，HTTP 200 登录页、权限页、空响应、近似脚本和重定向被拒绝。
7. 默认 RESTful v1 JSON 请求行为不变。
8. CLI 帮助和 MCP 动作枚举包含 `comment`。
9. 写前可见性检查、当前用户读取和写后 `Commented` 记录确认通过；不同 actor、多个候选或内容不同的并发评论不能冒充确认结果。
10. 全量测试、类型检查和构建通过。

## 验收标准

- 命令和 MCP 均能向指定 Bug 添加非空备注。
- 禅道操作历史显示 `Commented`，备注内容完整。
- Bug 状态、负责人和指派时间不变。
- 原有 RESTful v1 动作无回归。

真实环境验收需要用户提供可写的测试 Bug，并明确授权一次备注写入；自动化测试不得连接或修改真实禅道数据。

## 不在本次范围

- 修正其他 Bug 状态流转接口的 17.6 兼容问题
- 上传备注附件
- 修改禅道服务端路由或源码
- 为其他业务对象增加备注动作
