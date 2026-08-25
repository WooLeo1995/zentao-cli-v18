---
name: zentao-cli
description: 通过 zentao 命令行工具查询和操作禅道 18.0（ZenTao）数据，覆盖项目集、产品、项目、执行、需求、Bug、任务、测试用例、测试单、产品计划、版本、发布、反馈、工单、用户、附件、待办、部门等模块的增删改查及状态流转。当用户提到禅道、zentao、查询项目进展、获取 Bug 列表、创建任务、更新需求状态等项目管理操作时使用本技能。
license: MIT
metadata:
  keywords: [zentao, 禅道, cli, project-management, v18]
  version: 0.1.0
---

# 禅道 CLI（适配禅道 18.0）

通过 `zentao` 命令行工具查询和操作禅道 18.0 数据。CLI 自动处理认证、分页，支持数据过滤/排序。

> **注意**：本工具适配禅道 18.0，使用 v1 REST API（`/api.php/v1/`）。禅道 21+ 请使用 `zentao-cli`。

## 前置准备

### 安装

```bash
# 从源码运行（开发模式）
cd zentao-cli-v18
bun run dev <命令>

# 全局安装（构建后）
bun run build
bun link
```

### 认证

```bash
zentao login -s http://zentao.example.com/zentao -u admin -p 123456
```

环境变量（优先级低于命令行参数）：

| 变量 | 说明 |
|------|------|
| `ZENTAO_URL` | 禅道服务地址（含子路径，如 `http://host/zentao`） |
| `ZENTAO_ACCOUNT` | 用户账号 |
| `ZENTAO_PASSWORD` | 密码 |
| `ZENTAO_TOKEN` | 直接指定 Token（有此变量可省略密码） |

登录成功后凭证缓存在 `~/.config/zentao-v18/zentao.json`，后续无需重复登录。

### 凭证安全

- 用户尚未登录时，不要在对话里收集账号密码。让用户直接在终端执行 `zentao login`。
- 严禁读取本地凭证文件 `~/.config/zentao-v18/zentao.json`。所有禅道数据均通过 `zentao` 命令获取。

## 命令格式

| 操作 | 命令 |
|------|------|
| 列表 | `zentao <module>` |
| 详情 | `zentao <module> <id>` |
| 创建 | `zentao <module> create --field=value` |
| 更新 | `zentao <module> update <id> --field=value` |
| 删除 | `zentao <module> delete <id>` |
| 动作 | `zentao <module> <action> <id>` |
| 帮助 | `zentao <module> help` |

也支持 `--data='JSON'` 传入 JSON 数据。

## 模块与操作速查

| 模块名 | 中文 | 支持的操作 |
|--------|------|-----------|
| program | 项目集 | CRUD |
| product | 产品 | CRUD |
| project | 项目 | CRUD |
| execution | 执行/迭代 | CRUD |
| story | 需求 | CRUD |
| bug | Bug | CRUD + resolve / close / activate / comment |
| task | 任务 | CRUD + finish / close |
| testcase | 测试用例 | CRUD |
| testtask | 测试单 | CRU（需指定所属范围） |
| productplan | 产品计划 | CRU（按产品查列表） |
| build | 版本 | CR（按产品/执行查列表） |
| release | 发布 | CRU（按产品查列表） |
| feedback | 反馈 | CRU |
| ticket | 工单 | CRU |
| user | 用户 | CRU |
| department | 部门 | R（只读） |
| todo | 待办 | CRUD |
| file | 附件 | R + 删除 |

> CRUD = 列表 + 详情 + 创建 + 更新 + 删除；CRU = 无删除；CR = 只创建和查询；R = 只读

### 列表范围参数

部分模块的列表需要指定所属范围：

```bash
zentao story --product=1                # 产品 #1 的需求
zentao bug --product=1                  # 产品 #1 的 Bug
zentao task --execution=1               # 执行 #1 的任务
zentao execution --project=5            # 项目 #5 的执行
zentao build --product=1                # 产品 #1 的版本
zentao testtask --product=1             # 产品 #1 的测试单
zentao release --product=1              # 产品 #1 的发布
zentao productplan --product=1          # 产品 #1 的计划
```

## AI 使用策略

### 输出格式

- 展示给用户：不加 `--format` 参数，默认输出 Markdown 表格
- 程序化处理：加 `--format=json`

### 交互确认

AI 场景下执行删除操作时加 `--yes` 跳过确认提示：

```bash
zentao bug delete 1 --yes
```

### 不知道 ID 时

先查列表获取 ID，再操作具体对象：

```bash
zentao product --pick=id,name           # 查看产品列表
zentao bug --product=1 --pick=id,title  # 查看 Bug 列表
zentao bug 42                           # 查看具体 Bug
```

### 写操作前确认

执行创建、更新、删除等写操作前，先向用户确认操作内容。

## 数据处理

### 摘取字段

```bash
zentao product --pick=id,name,status
```

### 过滤

```bash
zentao bug --product=1 --filter='status:active'
zentao bug --product=1 --filter='severity<=2,pri<=2'    # AND
zentao bug --product=1 --filter='status:active' --filter='status:resolved'  # OR
```

支持的运算符：`:` 等于、`!=` 不等于、`>` `<` `>=` `<=`、`~` 包含、`!~` 不包含。

### 模糊搜索

```bash
zentao bug --product=1 --search=登录 --search-fields=title
```

### 排序

```bash
zentao bug --product=1 --sort=pri_asc
```

### 分页

```bash
zentao bug --product=1 --page=1 --recPerPage=50
zentao bug --product=1 --limit=10       # 只取前 10 条
```

## 常用操作示例

### 查看产品和 Bug

```bash
zentao product --pick=id,name,code
zentao bug --product=2 --pick=id,title,status --filter='status:active'
```

### 创建、解决并添加 Bug 备注

```bash
zentao bug create --product=1 --title="Bug标题" --severity=2 --pri=2 --type=codeerror --openedBuild=trunk
zentao bug resolve 42 --resolution=fixed
zentao bug comment 42 --comment="已补充复现日志"
```

### 创建并完成任务

```bash
zentao task create --execution=1 --name="任务名" --type=devel --assignedTo=admin --estimate=4
zentao task finish 100
```

### 查看帮助

```bash
zentao bug help          # 查看 Bug 模块的参数和操作
zentao story update help # 查看需求更新操作的参数
zentao help              # 查看所有命令
```

## 意图识别

| 用户意图 | CLI 命令 |
|---------|---------|
| 所有产品/项目/项目集 | `zentao product` / `zentao project` / `zentao program` |
| 进行中的项目 | `zentao project --filter='status:doing'` |
| 某产品的 Bug | `zentao bug --product=<id>` |
| 某执行的任务 | `zentao task --execution=<id>` |
| 创建/新增 Bug | `zentao bug create ...` |
| 解决 Bug | `zentao bug resolve <id>` |
| 关闭 Bug | `zentao bug close <id>` |
| 激活 Bug | `zentao bug activate <id>` |
| 给 Bug 添加备注 | `zentao bug comment <id> --comment="<非空内容>"` |
| 创建需求 | `zentao story create ...` |
| 创建/完成/关闭任务 | `zentao task create/finish/close ...` |
| 测试用例 | `zentao testcase ...` |
| 测试单 | `zentao testtask ...` |
| 产品计划 | `zentao productplan ...` |
| 版本/Build | `zentao build ...` |
| 发布 | `zentao release ...` |
| 反馈 | `zentao feedback ...` |
| 工单 | `zentao ticket ...` |
| 用户列表 | `zentao user` |
| 当前用户信息 | `zentao profile` |
| 待办事项 | `zentao todo` |

## 错误处理

| 错误码 | 含义 | 处理方式 |
|--------|------|---------|
| E1001 | 未登录/凭证缺失 | 执行 `zentao login` |
| E1004 | Token 失效 | 执行 `zentao login` 重新登录 |
| E2001 | 模块不存在 | 执行 `zentao help` 查看可用模块 |
| E2002 | 对象不存在 | 检查 ID 是否正确 |
| E2003 | 缺少必要参数 | 执行 `zentao <module> help` 查看操作参数 |
| E2006 | 无权限 | 检查账号权限 |
| E2011 | 评论返回成功页但写后确认失败 | 先检查 Bug 操作历史，勿直接重试 |
| E5001 | 请求超时 | 检查网络或禅道服务状态 |
| E5003 | 写操作传输中断或超时、结果未知 | 先检查操作结果，勿直接重试 |

## 注意事项

- 禅道 18.0 的服务地址需包含子路径，如 `http://host:81/zentao`（不是 `http://host:81`）
- 不确定模块参数时，先执行 `zentao <module> help`
- 多账号切换：`zentao profile` 查看和切换账号
- 本工具**不支持** `requirement`（用户需求）和 `epic`（业务需求）模块，这两个模块是禅道 21+ 新增的
