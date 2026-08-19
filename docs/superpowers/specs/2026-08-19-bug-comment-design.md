# Bug 备注兼容设计

## 目标

为禅道 17.6 增加纯备注能力，同时保持现有 RESTful v1 命令行为不变。

- CLI：`zentao bug comment <id> --comment="备注内容"`
- MCP：`zentao_bug` 增加 `comment` 动作，通过 `id` 和 `params.comment` 调用
- 禅道操作历史新增 `Commented` 记录，不修改 Bug 状态、负责人或指派时间

## 官方接口依据

禅道 17.6 的 RESTful v1 路由没有独立的 Bug 备注接口，但同版本保留了官方旧式 API：

- [RESTful v1 路由表](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/config/routes.php)没有 `comment` 路由。
- [`POST /api.php/v1/tokens`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/api/v1/entries/tokens.php) 返回的 token 是 `session_id()`。
- [`baseRouter::startSession()`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/framework/base/router.class.php) 收到 `Token` 请求头后，将其作为 PHP Session ID 进行认证。
- [`action::comment($objectType, $objectID)`](https://raw.githubusercontent.com/easysoft/zentaopms/zentaopms_17.6/module/action/control.php) 创建 `Commented` 记录，备注内容来自表单字段 `comment`。
- 旧式接口运行在 API 模式下，不要求浏览器来源，但请求体必须使用表单编码。

因此调用：

```text
POST <server>/api.php?m=action&f=comment&objectType=bug&objectID=<id>
Token: <现有 v1 token>
Content-Type: application/x-www-form-urlencoded

comment=<URL 编码后的备注>
```

## 设计

### 模块动作

在 Bug 模块注册 `comment` 扩展动作：

- 方法：`POST`
- 路径：`/api.php?m=action&f=comment&objectType=bug&objectID={bugID}`
- 请求基址：禅道服务器根地址，而非 `/api.php/v1`
- 请求编码：`application/x-www-form-urlencoded`
- 必填字段：非空字符串 `comment`
- 输出：沿用动作成功渲染；原始响应保留 `status` 和操作记录 ID

CLI 帮助和 MCP 动作枚举继续由模块注册表生成，不增加独立命令分支。

### API 客户端

为请求元数据增加两个可选项：

- `endpointBase: 'v1' | 'server'`，默认 `v1`
- `bodyEncoding: 'json' | 'form'`，默认 `json`

客户端保留现有 `baseUrl`，并保存规范化后的服务器根地址。`server` 基址用于旧式 API；`form` 编码使用 `URLSearchParams`，正确处理中文以及 `&`、`+`、`=` 等字符。未声明新元数据的所有动作保持当前 URL、请求头和 JSON 请求体不变。

模块执行器只负责把动作元数据传给客户端，不包含 Bug 专用网络逻辑。

### 参数校验

请求体 schema 支持字符串 `minLength` 校验。`comment` 缺失、为空或仅包含空白字符时，在发出网络请求前返回参数错误。

### 错误处理

- HTTP 401、403、404 和其他非成功状态沿用现有错误映射。
- 旧式接口返回空响应、HTML、跳转脚本或非法 JSON 时，按服务端响应异常处理，并保留状态和响应摘要。
- 不在日志或错误信息中输出 Token。
- 网络超时、TLS 和连接失败继续使用现有错误类型。

## 测试

自动化测试覆盖：

1. Bug 注册表包含 `comment`，方法、路径、基址和编码正确。
2. `zentao bug comment 42 --comment=...` 解析出 Bug ID 和表单数据。
3. 缺失、空字符串和纯空白备注在请求前失败。
4. 客户端使用服务器根地址、`Token` 请求头和表单 Content-Type。
5. 中文及特殊字符经过表单编码后可无损还原。
6. 默认 RESTful v1 JSON 请求行为不变。
7. CLI 帮助和 MCP 动作枚举包含 `comment`。
8. 全量测试、类型检查和构建通过。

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
