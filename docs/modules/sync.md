# Sync（云备份与多端同步-客户端）模块设计文档

## 1. 模块名称
- 中文名称：云备份与多端同步（客户端 Sync）
- 英文/代号（用于目录/包名/命名空间）：sync
- Owner（唯一写权限团队/负责人）：同步组

## 2. 功能描述
- 业务目标：在不影响离线可用的前提下，为日记数据提供云端备份与多端最终一致同步；在网络恢复时自动补偿同步，并处理冲突。
- 主要能力边界（做什么 / 不做什么）：
  - 做：同步队列（ops queue）、push/pull 流程、幂等与重试、冲突检测与解决策略、同步状态事件。
  - 不做：日记本地存储实现（diary-repo）、UI 页面（可提供小型状态组件但不承载主页面）、云端定时通知（cloud-notify）。
- 典型用户路径（可选）：离线写入 → 标记 dirty → 联网自动同步 → 另一设备拉取一致

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：同步队列结构（create/update/delete），持久化与去重压缩（同 diaryId 合并）
  - T2：push 协议实现（syncPush 云函数/接口调用、幂等键、重试）
  - T3：pull 协议实现（syncPull 增量拉取、版本游标）
  - T4：冲突策略（LWW + 冲突副本保留 或 显式人工选择）
  - T5：网络监听触发（NETWORK_ONLINE 触发 syncNow；指数退避）
  - T6：同步状态与提示（SYNC_STATUS_CHANGED：idle/syncing/offline/error）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - SyncService 实现并注册
  - 与 cloud-sync 联调脚本与冲突用例

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 兼容云开发云函数（wx.cloud.callFunction）或等价后端 API；协议需在 contracts 固化。
  - 必须离线可用：断网不阻塞本地写入；同步失败不影响本地读取。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - 幂等：每次 push 带 idempotencyKey；云端按 key 去重。
  - 重试：指数退避 + 最大重试上限；错误分级（网络/鉴权/服务端/数据冲突）。
  - 去重压缩：同 diaryId 多次 update 合并为最后一次；delete 优先覆盖 update。
  - 胶囊密文：同步仅同步密文与元数据，不产生明文。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - 鉴权失效：提示“登录失效，请重新登录/授权”；错误码 SYNC_AUTH_REQUIRED。
  - 服务端失败：提示“备份失败，稍后重试”；错误码 SYNC_REMOTE_FAILED。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 上传内容最小化：标题/正文/情绪/时间戳/密文；不上传口令与设备隐私信息。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - enqueue(op)：op={ type, diaryId, baseVersion?, payload?, ts }
  - syncNow()：可选参数 force/fullSync
- 输出（UI输出/事件输出/服务返回值）：
  - syncNow 返回 pushed/pulled/conflicts 计数
  - 事件：SYNC_STATUS_CHANGED、SYNC_CONFLICT_DETECTED（可选）
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - op 必须可序列化；payload 不含大对象（可传字段 diff 或版本）

## 6. 接口定义（契约）
- 依赖的 contracts：
  - SyncService、DiaryRepository、Events、CloudSync API schema、ErrorCodes
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - 实现 SyncService 并注册
  - 可选：<sync-status-pill/> 状态展示组件
- 发布/订阅的事件（EventBus）：
  - 订阅：DIARY_UPSERTED、DIARY_DELETED、CAPSULE_SEALED、CAPSULE_UNLOCKED（入队）
  - 发布：SYNC_STATUS_CHANGED、SYNC_CONFLICT_DETECTED（可选）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：
  - syncPush：上传 ops 队列 + 客户端游标
  - syncPull：按 sinceVersion 拉取变更

## 7. 性能指标
- 启动与页面响应：
  - 不在首屏强制同步；可延迟到 onShow 后或用户空闲时触发。
- 渲染与内存：
  - 同步过程不占用 UI 主线程过久（必要时分批处理）。
- 存储与同步：
  - 队列长度受控（压缩合并）；单次 push/pull 采用分页（如每次 50~200 条 op）。
- 电量与网络：
  - 避免频繁唤醒；仅在联网/用户触发时同步；退避重试。

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - 队列合并规则（update+update、update+delete、create+delete）
  - 退避重试计算（上限、抖动）
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 两端写入同一 diaryId 触发冲突并可按策略解决
  - 胶囊密文同步后仍不可在锁定态查看明文
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - A 离线写 3 篇 → 联网自动备份 → B 设备拉取出现 3 篇且日期/情绪正确
- 回归点（易碎功能清单）：
  - 幂等键重复导致的服务端去重；版本游标回退/跳跃

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 队列、push/pull、状态、冲突策略至少一种完整可用。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 不直接读写 Storage；仅通过 DiaryRepository 读写数据与 tombstone。
- 可观测性（必要日志/指标，不含隐私）：
  - 记录同步轮次、错误码、op 数量（不含内容）。
- 文档与示例（使用方式、限制、已知风险）：
  - 明确冲突策略与数据一致性边界（最终一致）。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts、core-runtime（networkAdapter/clock）、diary-repo、cloud-sync（接口可先 mock）
- 下游依赖（本模块完成后解锁的模块能力）：
  - App 可实现跨端备份；导出/PDF 可复用云存储能力（可选）
- 版本与兼容策略（契约变更、降级方案）：
  - 协议版本字段（apiVersion）；旧客户端可走兼容分支或降级为仅本地模式。
