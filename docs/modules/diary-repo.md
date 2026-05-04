# Diary Repo（本地存储与索引）模块设计文档

## 1. 模块名称
- 中文名称：本地存储与索引（Diary Repo）
- 英文/代号（用于目录/包名/命名空间）：diary-repo
- Owner（唯一写权限团队/负责人）：数据组

## 2. 功能描述
- 业务目标：实现“离线优先”的日记本地持久化存储、索引维护与迁移，向上提供稳定的 DiaryRepository 契约实现，屏蔽 Storage 细节。
- 主要能力边界（做什么 / 不做什么）：
  - 做：日记 CRUD、草稿管理、按日/按月索引、墓碑删除（tombstone）、数据迁移、查询聚合（DaySummary）。
  - 不做：UI 展示（编辑/日历）、云同步协议、胶囊加密算法（由 capsule/crypto 负责）。
- 典型用户路径（可选）：离线新建 → 自动保存 → 发布 → 日历按日期聚合显示

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：Storage Schema v1 定义（key 命名空间、数据结构、容量评估）
  - T2：DiaryRepository 实现（createDraft/upsert/get/listByDate/queryMonth/markDeleted/search）
  - T3：索引维护策略（byDate、byUpdatedAt、monthSummary 缓存）
  - T4：数据迁移（v1→v2 预留；幂等迁移）
  - T5：本地一致性与崩溃恢复（写入原子性、部分写入回滚）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - 本地数据 schema 文档（字段含义、升级规则）
  - 高覆盖的单元测试（索引与聚合）

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 使用 Storage API（wx.setStorage/getStorage 等）实现持久化。
  - 必须考虑 Storage 容量限制与单条 value 体积限制（大内容需拆分或压缩策略预留）。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - 写入策略：先写实体，再更新索引；失败时可重建索引（提供 rebuildIndex）。
  - 聚合策略：queryMonth 返回按天的 DaySummary，避免日历页全量遍历。
  - 删除策略：markDeleted 写 tombstone，供 sync 上行删除。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - Storage 写入失败：返回 REPO_STORAGE_WRITE_FAILED；上层提示“本地空间不足/保存失败”。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 不在日志中输出 contentText/contentDelta；只输出 diaryId 与错误码。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - DiaryDTO-like（含 title、contentDelta、contentText、moods、status、timestamps）
- 输出（UI输出/事件输出/服务返回值）：
  - DiaryDTO（对 UI 暴露的字段）；DaySummary（按天聚合结果）
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - title 可为空但建议限制长度（如 0~50）
  - moods：tag 去重；type 必须在枚举内
  - timestamps：createdAt<=updatedAt

## 6. 接口定义（契约）
- 依赖的 contracts：
  - DiaryRepository、DiaryDTO、DaySummary、DiaryStatus、ErrorCodes、Events
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - 实现 contracts.DiaryRepository 并注册到 ServiceContainer
- 发布/订阅的事件（EventBus）：
  - 发布：DIARY_UPSERTED、DIARY_DELETED（payload 只含 diaryId 与 ISODate）
  - 订阅：无（repo 不依赖 UI 事件）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：无（由 sync 模块负责）

## 7. 性能指标
- 启动与页面响应：
  - get/listByDate/queryMonth 为 O(索引规模) 级别，不遍历全量日记。
- 渲染与内存：
  - 返回给 UI 的列表只包含必要字段（预览不返回 contentDelta 全量可选）。
- 存储与同步：
  - 单次 upsert 写入耗时在可感知阈值内；必要时采用批量写/延迟索引更新。
- 电量与网络：无（纯本地）

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - byDate 索引更新：新增/修改日期变更/删除 tombstone
  - queryMonth 聚合：正负情绪优先级、无日记为 none
  - 迁移幂等：重复执行不改变结果
- 集成测试（与 repo/sync/capsule 等的联动）：
  - capsule seal 后正文不可读（repo 仅保存锁定状态 + 加密 blob 引用）
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - 断网写入多篇 → 重启小程序仍存在 → 日历当天颜色正确
- 回归点（易碎功能清单）：
  - 大文本/富文本 delta 体积边界；Storage 满额处理

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 完整实现 DiaryRepository 契约 + 索引 + 迁移 + 错误码。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 其他模块不得直接读写 Storage key；仅调用仓储接口。
- 可观测性（必要日志/指标，不含隐私）：
  - 关键失败路径记录 errorCode 与 diaryId。
- 文档与示例（使用方式、限制、已知风险）：
  - 说明 schema、索引策略、重建索引流程与容量风险。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts、core-runtime（storageAdapter/clock/uuid/eventBus）
- 下游依赖（本模块完成后解锁的模块能力）：
  - editor/calendar/sync/export/capsule 的数据读写与聚合能力
- 版本与兼容策略（契约变更、降级方案）：
  - schema 版本升级通过 migrate() 管控；旧数据必须可读取并平滑升级。
