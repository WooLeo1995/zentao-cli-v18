# zentao-cli-v18

适配禅道 18.0 的命令行工具，基于禅道 v1 REST API（`/api.php/v1/`）。

> 如果你使用的是禅道 21+，请使用官方 [zentao-cli](https://github.com/easysoft/zentao-cli)。

## 功能

- 覆盖 18 个模块：产品、项目、执行、需求、Bug、任务、测试用例、测试单、产品计划、版本、发布、反馈、工单、用户、部门、待办、附件、项目集
- 支持增删改查及状态流转（Bug 解决/关闭/激活/添加备注，任务完成/关闭等）
- 数据过滤、排序、分页、模糊搜索、字段摘取
- MCP 服务支持（供 AI 助手调用）
- 内置 AI 技能（`zentao-cli`、`zentao-tour`）

## 与 zentao-cli 的区别

| 项目 | zentao-cli | zentao-cli-v18 |
|------|-----------|----------------|
| 适配版本 | 禅道 21+ | 禅道 18.0 |
| API 版本 | v2 (`/api.php/v2/`) | v1 (`/api.php/v1/`) |
| 配置路径 | `~/.config/zentao/` | `~/.config/zentao-v18/` |
| 支持模块 | 19 个（含 requirement/epic） | 18 个 |

## 安装

### 方式一：从源码运行

```bash
git clone <repo>
cd zentao-cli-v18
bun install
bun run dev <命令>
```

## 快速开始

```bash
# 登录（注意：禅道 18.0 地址需包含子路径）
zentao login -s http://zentao.example.com/zentao -u admin -p 123456

# 查看产品列表
zentao product --pick=id,name

# 查看 Bug 列表
zentao bug --product=1

# 创建 Bug
zentao bug create --product=1 --title="登录失败" --openedBuild=trunk

# 解决 Bug
zentao bug resolve 42 --resolution=fixed

# 给 Bug 添加纯文本备注
zentao bug comment 42 --comment="复现信息已补充"

# 查看帮助
zentao help
zentao bug help
```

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

## 支持的模块

| 模块 | 中文 | 主要操作 |
|------|------|---------|
| `product` | 产品 | CRUD |
| `project` | 项目 | CRUD |
| `execution` | 执行/迭代 | CRUD |
| `story` | 需求 | CRUD |
| `bug` | Bug | CRUD + resolve/close/activate/comment |
| `task` | 任务 | CRUD + finish/close |
| `testcase` | 测试用例 | CRUD |
| `testtask` | 测试单 | CRU |
| `productplan` | 产品计划 | CRU |
| `release` | 发布 | CRU |
| `build` | 版本 | CR |
| `user` | 用户 | CRU |
| `department` | 部门 | R |
| `todo` | 待办 | CRUD |
| `feedback` | 反馈 | CRU |
| `ticket` | 工单 | CRU |
| `file` | 附件 | R + 删除 |
| `program` | 项目集 | CRU |

## 数据处理

```bash
# 摘取字段
zentao product --pick=id,name,status

# 过滤
zentao bug --product=1 --filter='status:active'
zentao bug --product=1 --filter='severity<=2,pri<=2'

# 搜索
zentao bug --product=1 --search=登录

# 排序
zentao bug --product=1 --sort=pri_asc

# 分页
zentao bug --product=1 --page=2 --recPerPage=50

# JSON 输出
zentao product --format=json
```

## AI 集成

### 安装 AI 技能

```bash
# 安装到 Claude Code
zentao add-skill claude-code

# 安装到 Cursor
zentao add-skill cursor
```

### 配置 MCP 服务

```bash
# 自动配置到 Claude Code
zentao add-mcp claude-code

# 手动配置（在 AI 工具的 MCP 配置文件中添加）
{
  "mcpServers": {
    "zentao-cli-v18": {
      "command": "zentao",
      "args": ["mcp"],
      "env": {
        "ZENTAO_URL": "http://zentao.example.com/zentao",
        "ZENTAO_ACCOUNT": "admin",
        "ZENTAO_PASSWORD": "123456"
      }
    }
  }
}
```

## 环境变量

| 变量 | 说明 |
|------|------|
| `ZENTAO_URL` | 禅道服务地址（含子路径） |
| `ZENTAO_ACCOUNT` | 用户账号 |
| `ZENTAO_PASSWORD` | 密码 |
| `ZENTAO_TOKEN` | 直接指定 Token |
| `ZENTAO_CONFIG_FILE` | 自定义配置文件路径 |

CLI 或 MCP 使用 `ZENTAO_PASSWORD` 登录时，如果服务端明确返回 Token 已失效，客户端会自动重新登录并保存新 Token。读操作会使用新 Token 重试一次；写操作会在发送前校验并恢复登录态，然后只发送一次，避免重复创建或重复备注。仅配置 `ZENTAO_TOKEN` 时无法自动刷新，非鉴权错误不会触发自动登录。


## 开发

```bash
bun install
bun run dev --help       # 开发模式运行
bun test                 # 运行测试
bun run typecheck        # 类型检查
bun run build            # 构建 dist/index.js
bun run build:sf         # 构建当前平台独立二进制
bun run build:sf:all     # 构建所有平台独立二进制
```

## License

MIT
