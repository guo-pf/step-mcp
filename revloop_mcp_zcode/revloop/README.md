# RevLoop ZCode 插件

RevLoop 通过 MCP handoff 驱动 `@revloop/core`。ZCode 只负责选择宿主模型、转发 prompt 和回传模型文本；Plan/Dev 状态机、IssueLedger、覆盖门禁、sandbox 补丁应用、验证、预算和报告均由 core 执行。

## 安装

1. 在 ZCode 打开 **Plugin Marketplace → Add → Add Plugin Marketplace**。
2. 粘贴本地市场根目录：

   ```text
   /Users/guopingfang/Documents/test/plugins
   ```

3. 进入 **Personal → revloop-dev → RevLoop**，确认版本 `0.2.0`，点击 **Install**。
4. 已安装插件可在 **Settings → Plugins** 管理。

本次只生成源码、构建产物和市场清单；未注册市场、未安装插件、未修改用户全局配置、未发布。

## 构建

```bash
cd /Users/guopingfang/Documents/test/revloop
npm run build
```

构建产物：

- MCP server：`/Users/guopingfang/Documents/test/plugins/revloop/dist/server.bin`
- 薄工作流桥接 CLI：`/Users/guopingfang/Documents/test/revloop/packages/zcode/dist/bridge.js`

## 使用

1. 启用动态工作流：新消息以 `/workflow` 开头。
2. 调用：

   ```text
   /revloop <需求> | <工作区绝对路径> | <模型A ID> | <模型B ID>
   ```

3. 模型 ID 必须来自当前会话 `ListModels`。命令生成薄 router draft，将 `"__MODEL_A__"`、`"__MODEL_B__"`、`"__BRIDGE_PATH__"` 替换为 JSON 安全字符串字面量，再提交给动态工作流编译器。
4. router 通过本地 HTTP bridge 调用 MCP server；MCP server 驱动唯一 core。

## 安全与完成语义

- 原始工作区不会被补丁修改。
- git 仓库使用 detached worktree；非 git 仓库使用受控副本。
- 每轮 cumulative patch 先重置到 base，再严格校验并原子应用。
- 测试和 B review 都针对应用后的 sandbox 代码。
- `completed` 必须满足完整 coverage、无未解决高/中问题、验证通过。
- 所有终态都有 `final_report.md`、`artifacts.json`、状态事件和 done 事件。

## 验证状态

- ZCode manifest 通过官方校验。
- MCP stdio 端到端 smoke 通过：start → pending → submit → completed。
- HTTP bridge 跨进程 smoke 通过：status、submit --file、最终 completed。
- `workflows/revloop-router.dwf.ts` 仍是 **unvalidated** 模板：作者会话没有动态工作流编译工具。启用 `/workflow` 后必须完成首次编译和真实模型联调。
- 尚未在真实 ZCode 宿主中执行完整双模型运行。

## 组件

- `.mcp.json`：启动 core handoff MCP server。
- `commands/revloop.md`：收集参数并渲染薄 router。
- `skills/revloop/SKILL.md`：core 保证与宿主路由说明。
- `agents/revloop-a.md`、`agents/revloop-b.md`：角色指导，不硬编码模型。
- `workflows/revloop-router.dwf.ts`：仅传输模型调用，不包含第二套业务状态机。
