# 模块开发优先级计划（按依赖、架构层次与资源并行）

本计划给出模块开发顺序、前置依赖、并行开发窗口与关键路径。时间点采用“里程碑编号（M0/M1/…）”表达，用于进度对齐与验收门槛定义。

## 1. 资源分配假设（可并行团队）
- Shell组：AppShell 与全局装配
- 架构组：Contracts
- 平台组：Core Runtime
- UI组：UI Kit
- 数据组：Diary Repo
- 情绪组：Mood Tags
- 编辑组：Diary Editor
- 日历组：Calendar
- 胶囊组：Capsule + Cloud Notify（或通知组）
- 同步组：Sync + Cloud Sync
- 导出组：Export + Cloud Export

## 2. 总体关键路径（Critical Path）
关键路径以“可交付最小闭环（离线记录→日历可视化→封存→到期提醒→导出）”为目标：
1) Contracts → 2) Core Runtime → 3) Diary Repo → 4) Diary Editor → 5) Calendar → 6) Capsule → 7) Cloud Notify

说明：
- Sync 与 Export 不在最小闭环关键路径上，但属于“高价值增强能力”，可并行推进并在后续里程碑纳入验收。

## 3. 里程碑定义（交付门槛）

### M0：项目骨架与单写权限落地
- 交付内容：
  - Ownership Map 固化（目录归属与写权限边界）
  - `miniprogram/modules/**` 模块入口与 routes 清单（占位即可）
  - `miniprogram/app.json` 完成子包路由挂载（至少可打开占位页）
- 验收标准：
  - 开发者工具可编译运行；可通过路径打开 calendar/editor/capsule/export 占位页

### M1：基础层可用（契约 + 运行时 + UI 基座）
- 开发顺序：
  - Contracts（v1）→ Core Runtime（EventBus/Container/Adapters）→ UI Kit（主题 token + 基础组件）
- 并行开发可能性：
  - UI Kit 可与 Core Runtime 并行；Contracts 与两者并行但需先冻结 v1 基础接口
- 验收标准：
  - 核心接口定义齐全；各业务模块可用 stub 编译通过

### M2：离线数据闭环（本地存储与索引）
- 开发顺序：
  - Diary Repo（schema v1 + DiaryRepository + queryMonth/listByDate）
- 前置依赖：
  - Contracts v1（DiaryDTO/DaySummary/错误码/事件名）
  - Core Runtime（storageAdapter/clock/uuid/eventBus）
- 并行开发可能性：
  - Diary Editor/Calendar 可使用 repo mock 并行推进 UI；待 M2 完成后切换到真实 repo
- 验收标准：
  - 断网情况下创建/更新/删除日记可持久化；按月聚合查询性能达标

### M3：编辑能力闭环（编辑 + 情绪标签）
- 开发顺序：
  - Mood Tags（MoodService + 组件）与 Diary Editor（富文本/草稿/发布）并行
- 前置依赖：
  - UI Kit（TagChip/Modal/Toast）
  - Diary Repo（upsert、draft 语义）
- 关键集成点：
  - Diary Editor 写入 repo 后触发事件（DIARY_UPSERTED）以驱动日历刷新
- 验收标准：
  - 自动保存草稿、字数统计、情绪选择可用；离线保存不丢失

### M4：日历可视化闭环（主入口）
- 开发顺序：
  - Calendar（month view + 预览浮层 + 情绪着色 + 胶囊倒计时占位）
- 前置依赖：
  - Diary Repo（queryMonth/listByDate）
  - UI Kit（弹层/徽标）
- 验收标准：
  - 月历切月流畅；点击日期浮层展示标题+情绪摘要；颜色映射符合要求

### M5：时间胶囊闭环（封存/解锁/提醒）
- 开发顺序：
  - Capsule（客户端封存/解锁/加密存储）与 Cloud Notify（到期提醒）并行
- 前置依赖：
  - Diary Repo（支持 locked 状态与密文元数据存储）
  - Core Runtime（CryptoProvider/clock）
- 关键路径识别：
  - “到期提醒”依赖云端定时任务能力与订阅消息配置，是上线前的外部阻塞点
- 验收标准：
  - 封存期间正文不可查看；到期后可解锁；云端提醒在联调环境可触发（至少一次）

### M6：增强能力（同步 + 导出）
- 开发顺序（建议并行两条线）：
  - Sync（客户端）⇄ Cloud Sync（push/pull）
  - Export（客户端）⇄ Cloud Export（renderPdf）
- 前置依赖：
  - Diary Repo（tombstone/版本字段策略确定）
  - Contracts（Cloud API schema 冻结）
- 并行开发可能性：
  - Sync 与 Export 完全可并行；两者与 Capsule 并行，但需明确“锁定胶囊导出/同步”规则
- 验收标准：
  - 多端同步至少完成“增量拉取 + 推送幂等 + 冲突策略一种”
  - TXT 导出离线可用；PDF 导出云端生成并可下载

## 4. 模块开发顺序（推荐执行序列）
1) Contracts（冻结 v1：DTO/事件/错误码/Cloud schema 初版）
2) Core Runtime（容器+事件总线+adapters）
3) UI Kit（主题与基础组件）
4) Diary Repo（本地 schema+索引+聚合）
5) Mood Tags + Diary Editor（并行）
6) Calendar（主入口）
7) Capsule + Cloud Notify（并行，关键路径偏云端配置）
8) Sync + Cloud Sync（并行）
9) Export + Cloud Export（并行）
10) AppShell（贯穿式集成/路由装配/全局兜底，持续迭代）

## 5. 前置依赖条件清单（可作为开工门槛）
- 开发前必须明确并冻结：
  - DiaryDTO/DaySummary 的字段集合与兼容策略
  - 胶囊锁定态的数据边界（哪些字段明文可见、哪些必须密文）
  - 同步冲突策略（LWW vs 冲突副本 vs 人工选择）
  - 导出策略（锁定胶囊默认不导出正文）

## 6. 并行开发策略（降低等待）
- UI 先行：Calendar/Editor 在 M2 前可使用 mock Repository（只要 contracts 冻结）
- 云端先行：Cloud Sync/Cloud Export 可先实现 schema 校验与幂等框架，后接入真实数据与渲染
- 集成持续化：每个里程碑结束时由 AppShell 拉通一次“最小可运行路径”回归
