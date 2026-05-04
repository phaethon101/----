# Contracts（契约与类型）模块设计文档

## 1. 模块名称
- 中文名称：契约与类型（Contracts）
- 英文/代号（用于目录/包名/命名空间）：contracts
- Owner（唯一写权限团队/负责人）：架构组

## 2. 功能描述
- 业务目标：为各模块提供稳定、可版本化的“接口契约”，实现跨模块并行开发与低耦合集成。
- 主要能力边界（做什么 / 不做什么）：
  - 做：类型定义（DTO/VO）、错误码规范、事件名与载荷定义、服务接口定义、云端请求/响应 schema。
  - 不做：任何运行时代码、任何业务实现、任何平台 API 直接调用。
- 典型用户路径（可选）：业务模块根据 contracts 编码 → AppShell 注入实现 → 集成阶段按契约验证

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：基础类型与命名规范（ID、日期、状态、错误码）
  - T2：仓储与服务接口契约（DiaryRepository、SyncService、CapsuleService、ExportService 等）
  - T3：事件定义（EventBus 事件名常量 + payload 类型）
  - T4：云端 API schema（syncPush/syncPull/renderPdf/notify 等）
  - T5：契约版本策略（v1/v2 并存、弃用标记与迁移说明）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - contracts 目录初版（v1）+ CHANGELOG（契约变更记录）
  - 契约一致性检查清单（集成验收用）

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 契约文件必须保持平台无关（不引入 wx/云开发 SDK）。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - 所有云端 API 必须定义幂等键与错误码枚举。
  - DTO 字段新增一律向后兼容（新增可选字段，不改语义）。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - 错误码分层：RUNTIME_、REPO_、SYNC_、CAPSULE_、EXPORT_、CLOUD_。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 契约中禁止出现明文口令字段名（用 passphraseRef/passphraseInput 抽象并提示不可日志化）。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - 以接口定义为准（参数必须可 JSON 序列化）
- 输出（UI输出/事件输出/服务返回值）：
  - 以 DTO/Result 类型为准（必须可序列化，禁止返回函数/类实例）
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - ISODate：YYYY-MM-DD
  - MonthKey：YYYY-MM
  - unlockAt：now+1d ~ now+10y

## 6. 接口定义（契约）
- 依赖的 contracts：无（本模块为根契约）
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - Type exports：DiaryDTO、DaySummary、MoodType、DiaryStatus
  - Interface exports：DiaryRepository、MoodService、CapsuleService、SyncService、ExportService、CryptoProvider
  - Constants exports：Events（事件名）、ErrorCodes（错误码）
- 发布/订阅的事件（EventBus）：定义事件名与载荷类型（不发布）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：
  - syncPush：{ deviceId, ops[], lastAckVersion, idempotencyKey }
  - syncPull：{ sinceVersion, deviceId }
  - renderPdf：{ diaryIds[], formatOptions, idempotencyKey }
  - capsuleScanAndNotify：定时触发，无客户端直连

## 7. 性能指标
- 启动与页面响应：不适用（纯类型/常量）
- 渲染与内存：不适用
- 存储与同步：不适用
- 电量与网络：不适用

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - schema 校验示例（如存在 JSON schema）
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 契约变更后，核心模块编译通过（TypeScript 项目时）
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - 不适用
- 回归点（易碎功能清单）：
  - 事件名与 payload 兼容性（新增字段不破坏旧订阅者）

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 覆盖所有模块公共接口、事件、错误码与云 API schema。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 只有架构组可写 contracts；其他团队走变更流程。
- 可观测性（必要日志/指标，不含隐私）：
  - 契约变更记录清晰（CHANGELOG/版本号）。
- 文档与示例（使用方式、限制、已知风险）：
  - 每个接口提供简要语义说明与字段含义。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：无
- 下游依赖（本模块完成后解锁的模块能力）：
  - 全部模块并行开发基于契约进行 stub/联调
- 版本与兼容策略（契约变更、降级方案）：
  - v1 保持稳定；不兼容变更引入 v2 并提供迁移说明，AppShell 控制启用。
