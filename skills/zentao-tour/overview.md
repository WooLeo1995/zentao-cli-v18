# 禅道 18.0 与 zentao-cli-v18 速览

本文档服务于 [SKILL.md](SKILL.md) 的"第 1 步"，用于向用户快速介绍禅道与 zentao-cli-v18，并完成工具就绪检查。

## 什么是禅道

禅道（ZenTao）是一款开源的一站式项目管理平台，覆盖研发团队的完整工作流：

- **需求管理**：记录、评审、变更用户故事
- **项目管理**：组建项目、制定计划、排期执行
- **任务管理**：拆分任务、分派开发、跟踪进度
- **Bug 管理**：提交、指派、解决、回归 Bug
- **测试管理**：编写测试用例、执行测试单、记录缺陷
- **发布管理**：管理版本与发布，沉淀交付记录

核心对象之间的关系：

```
项目集 → 产品 → 需求 / Bug / 测试用例
项目集 → 项目 → 执行 → 任务 / 版本 / 测试单
产品 → 产品计划 → 需求
产品 → 发布
```

简单理解：**产品承载需求**，**项目承载执行（迭代）**，**执行承载任务**；Bug 和测试用例属于产品，测试单属于执行。

## 什么是 zentao-cli-v18

zentao-cli-v18 是适配禅道 18.0 的命令行工具，基于禅道 v1 REST API（`/api.php/v1/`），特点：

- 覆盖 18 个模块（产品、项目、执行、需求、Bug、任务、测试用例、计划、版本、发布、反馈、工单、用户、部门、待办、附件、项目集、测试单）的 CRUD 与状态流转
- 对 AI 友好：默认输出 Markdown 表格，加 `--format=json` 可获取结构化数据
- 内置过滤、排序、分页、模糊搜索、字段摘取

> **与 zentao-cli 的区别**：zentao-cli 适配禅道 21+（v2 API），本工具适配禅道 18.0（v1 API）。两者命令格式相同，但配置文件路径不同（`~/.config/zentao-v18/`）。

## 安装与认证

### 开发模式运行

```bash
cd zentao-cli-v18
bun run dev <命令>
```

### 登录禅道

```bash
zentao login -s http://zentao.example.com/zentao -u <账号> -p <密码>
```

**注意**：禅道 18.0 的服务地址需包含子路径（如 `/zentao`），不能只写 `http://host:81`。

登录成功后凭证缓存在 `~/.config/zentao-v18/zentao.json`，后续无需重复登录。

### 配置为 MCP 服务

若使用支持 MCP 的 AI 工具（Cursor、Claude Desktop 等），可将 zentao-cli-v18 注册为 MCP 服务：

```json
{
  "mcpServers": {
    "zentao": {
      "command": "bun",
      "args": ["run", "/path/to/zentao-cli-v18/src/index.ts", "mcp"],
      "env": {
        "ZENTAO_URL": "http://zentao.example.com/zentao",
        "ZENTAO_ACCOUNT": "<账号>",
        "ZENTAO_TOKEN": "<token>"
      }
    }
  }
}
```

## 就绪自检

正式开始前，跑一下这两条确认账号和连通性：

```bash
zentao profile                               # 确认已登录，显示当前账号
zentao product --pick=id,name               # 能正常拉取产品列表
```

如果返回错误：

- `E1001` / `E1004`：未登录或 Token 失效 → 执行 `zentao login ...`
- 命令找不到 → 确认在 zentao-cli-v18 目录下，用 `bun run dev` 运行
- 网络错误 / `E5001` → 检查禅道服务地址是否包含子路径（如 `/zentao`）
- 返回空数据 → 检查服务地址是否正确（禅道 18.0 需要 `/api.php/v1/` 路径）

通了之后回到 SKILL.md，顺势问用户想从哪个角色切入。
