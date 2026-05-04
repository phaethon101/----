# 模块文档总览

本目录为“胶囊日记”项目的模块级设计文档集合。每个模块文档使用统一模板结构，便于并行开发、按契约集成与验收。

关联文档：
- 单写权限目录规划：[ownership-map.md](../ownership-map.md)
- 模块开发优先级计划：[module-priority-plan.md](../module-priority-plan.md)

## 模块列表（按层次）
- 基础层
  - AppShell（集成壳层）：[app-shell.md](./app-shell.md)
  - Contracts（契约与类型）：[contracts.md](./contracts.md)
  - Core Runtime（运行时与通信）：[core-runtime.md](./core-runtime.md)
  - UI Kit（通用组件与主题）：[ui-kit.md](./ui-kit.md)
- 数据与服务层（客户端）
  - Diary Repo（本地存储与索引）：[diary-repo.md](./diary-repo.md)
  - Sync（云备份与多端同步-客户端）：[sync.md](./sync.md)
  - Export（数据导出 PDF/TXT-客户端）：[export.md](./export.md)
- 业务 UI 层（客户端）
  - Mood Tags（情绪标签）：[mood-tags.md](./mood-tags.md)
  - Diary Editor（日记编辑）：[diary-editor.md](./diary-editor.md)
  - Calendar（日历可视化）：[calendar.md](./calendar.md)
  - Capsule（时间胶囊封存）：[capsule.md](./capsule.md)
- 云端能力
  - Cloud Sync（云端同步服务）：[cloud-sync.md](./cloud-sync.md)
  - Cloud Notify（到期解锁提醒服务）：[cloud-notify.md](./cloud-notify.md)
  - Cloud Export（PDF 渲染服务）：[cloud-export.md](./cloud-export.md)

## 模块间依赖矩阵（允许依赖）
- 所有业务模块仅允许依赖：Contracts、Core Runtime、UI Kit，以及通过 ServiceContainer 注入的服务接口。
- 禁止跨业务模块直接引用内部实现（例如 calendar 直接 import diary-editor 内部文件）。

| 模块 | 允许依赖 | 禁止依赖 |
|---|---|---|
| AppShell | contracts, core-runtime | 任何业务实现细节 |
| contracts | 无 | 任何运行时代码 |
| core-runtime | contracts | 业务模块 |
| ui-kit | （可选）contracts 基础类型 | 业务模块、repo/sync |
| diary-repo | contracts, core-runtime | UI/云端模块 |
| mood-tags | contracts, ui-kit, core-runtime(可选) | diary-repo 内部实现 |
| diary-editor | contracts, ui-kit, core-runtime, diary-repo, mood-tags(仅通过接口) | sync/capsule 内部实现 |
| calendar | contracts, ui-kit, core-runtime, diary-repo | diary-editor 内部实现 |
| capsule | contracts, ui-kit, core-runtime, diary-repo | cloud-notify 内部实现 |
| sync | contracts, core-runtime, diary-repo, cloud-sync(协议) | UI 内部实现 |
| export | contracts, ui-kit, core-runtime, diary-repo, cloud-export(协议) | cloud-sync 内部实现 |
| cloud-sync | contracts | 客户端实现细节 |
| cloud-notify | contracts(错误码/配置) | 日记正文处理 |
| cloud-export | contracts | 客户端实现细节 |

## 单写权限（冲突规避）规则
- 每个模块对应一个独立目录（或目录组），仅该模块 Owner 有写权限。
- `contracts/`、`core-runtime/`、`ui-kit/` 为“共享只读”目录：除 Owner 外所有人只读。
- `app.json/app.js/app.wxss` 等全局文件仅 AppShell Owner 可写。

## 集成验证标准（模块级最小验收）
- 编译/运行：AppShell 可注册并加载所有模块路由（或占位页），不出现运行时崩溃。
- 契约一致：模块不直接读写非本模块 Storage key；模块间通信仅通过 contracts + EventBus + ServiceContainer。
- 端到端用例：离线编辑保存、日历可视化、胶囊封存与到期提醒（联调环境）、TXT/PDF 导出各 1 条用例通过。
