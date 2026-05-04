# 单写权限目录规划（Ownership Map）

本文件将模块设计映射到当前仓库的实际目录结构，作为“无共享文件写入权限”的约束依据。

约定：
- Owner 目录下文件仅 Owner 可写，其他模块只读引用
- 模块间只允许通过 `miniprogram/modules/<module>/public-api.js` 与 `routes.json` 进行集成装配
- 全局文件（如 `miniprogram/app.json`）仅 AppShell Owner 可写

## 小程序端（miniprogram）

### AppShell（Owner：Shell组）
- 写入范围：
  - `miniprogram/app.json`
  - `miniprogram/app.js`
  - `miniprogram/app.wxss`
  - `miniprogram/config.js`
- 集成装配只读入口：
  - `miniprogram/modules/**/public-api.js`
  - `miniprogram/modules/**/routes.json`

### Modules Registry（Owner：各模块）
- 写入范围：
  - `miniprogram/modules/<moduleId>/**`
- 当前已落地模块入口：
  - app-shell / contracts / core-runtime / ui-kit / diary-repo / mood-tags / diary-editor / calendar / capsule / sync / export

### CapsuleDiary 子包（Owner：按页面归属拆分）
该目录作为“业务功能页面壳层”的承载处，页面文件必须进一步拆分 Owner，避免多个模块写同一页面。

建议映射规则：
- Calendar 模块写入：
  - `miniprogram/capsuleDiary/pages/calendar/**`
- Diary Editor 模块写入：
  - `miniprogram/capsuleDiary/pages/editor/**`
- Capsule 模块写入：
  - `miniprogram/capsuleDiary/pages/capsule/**`
- Export 模块写入：
  - `miniprogram/capsuleDiary/pages/export/**`

当前仓库中上述页面为“集成占位页”，后续由对应 Owner 接管并替换实现。

## 云端（cloudfunctions）

### Cloud Sync（Owner：同步组）
- 写入范围：
  - `cloudfunctions/syncPush/**`
  - `cloudfunctions/syncPull/**`

### Cloud Notify（Owner：胶囊组或通知组）
- 写入范围：
  - `cloudfunctions/capsuleScanAndNotify/**`

### Cloud Export（Owner：导出组）
- 写入范围：
  - `cloudfunctions/renderPdf/**`

## 冲突规避执行规则
- 禁止两个模块共同写入同一个目录（包括页面目录与云函数目录）
- 契约变更只允许改 `docs/modules/contracts.md` 与后续实际 `miniprogram/contracts/**`（由契约 Owner 统一维护）
- 任何跨模块需求优先通过新增/扩展 contracts 的接口与事件完成，不直接“借用”对方内部文件
