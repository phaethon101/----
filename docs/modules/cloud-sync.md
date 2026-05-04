# Cloud Sync（云端同步服务）模块设计文档

## 1. 模块名称
- 中文名称：云端同步服务（Cloud Sync）
- 英文/代号（用于目录/包名/命名空间）：cloud-sync
- Owner（唯一写权限团队/负责人）：同步组

## 2. 功能描述
- 业务目标：为客户端 Sync 模块提供可靠的增量同步后端能力（push/pull），支持幂等、版本游标、冲突检测与权限隔离（按用户）。
- 主要能力边界（做什么 / 不做什么）：
  - 做：syncPush/syncPull API、用户数据隔离、op 落库/合并、版本号分配、返回变更集、幂等处理、基础审计日志（不含正文）。
  - 不做：客户端 UI、客户端 Storage 逻辑、订阅消息发送（cloud-notify）、PDF 生成（cloud-export）。
- 典型用户路径（可选）：客户端 push ops → 云端确认并分配版本 → 其他设备 pull 增量变更

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：数据模型设计（diaries 集合/表、ops 日志可选、version 游标）
  - T2：syncPush 实现（鉴权、幂等、写入、返回 ack）
  - T3：syncPull 实现（按 sinceVersion 分页返回变更）
  - T4：冲突检测策略（基于 version/updatedAt/baseVersion）
  - T5：安全与配额（请求频率限制、单用户数据量限制、日志脱敏）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - 云函数/接口：syncPush、syncPull
  - 联调用例：多端同步与冲突案例

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 推荐使用微信云开发（云函数 + 云数据库）或等价服务；鉴权以 openid/unionid 为主键隔离。
  - 所有返回必须可 JSON 序列化；分页返回防止单次 payload 过大。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - 幂等：按 idempotencyKey + userId 去重，重复请求返回同一 ack。
  - 版本：每条 diary 维护 version；全局可维护 per-user versionCounter。
  - 加密：胶囊密文按字节/字符串存储均可，但不得尝试解密。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - 鉴权失败：CLOUD_AUTH_REQUIRED
  - 幂等冲突/参数错误：CLOUD_BAD_REQUEST
  - 服务端异常：CLOUD_INTERNAL
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 禁止在云端日志打印日记正文；仅记录 diaryId、opType、用户标识哈希与错误码。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - syncPush：{ deviceId, idempotencyKey, ops[], lastKnownVersion }
  - syncPull：{ deviceId, sinceVersion, limit, cursor? }
- 输出（UI输出/事件输出/服务返回值）：
  - syncPush：{ ackVersion, conflicts? }
  - syncPull：{ nextSinceVersion, items[], hasMore, cursor? }
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - limit 范围（如 50~200）；ops 数组长度上限；字段白名单校验

## 6. 接口定义（契约）
- 依赖的 contracts：
  - CloudSync API schema、ErrorCodes、DiaryDTO（云端存储形态可不同，但对外按契约返回）
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - 云函数：syncPush、syncPull
- 发布/订阅的事件（EventBus）：无（云端服务）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：
  - 以 contracts 定义为准；必须记录 apiVersion

## 7. 性能指标
- 启动与页面响应：不适用
- 渲染与内存：不适用
- 存储与同步：
  - syncPull 响应时间稳定；分页避免超时；写入具备幂等保障
- 电量与网络：
  - 减少往返：push 可返回必要的 pull 增量（可选优化）

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - 幂等逻辑：重复 idempotencyKey 返回一致 ack
  - 参数校验：limit/ops 超限/缺字段
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 两设备冲突：返回 conflicts，客户端可按策略解决
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - A 写入→push→B pull 得到一致数据；删除 tombstone 同步后双方一致删除
- 回归点（易碎功能清单）：
  - 游标推进与分页边界；版本号回退风险

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - push/pull 可用；鉴权隔离正确；幂等与分页完善；错误码明确。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 严格按 contracts schema 处理请求/响应；字段白名单。
- 可观测性（必要日志/指标，不含隐私）：
  - 记录请求量、失败率、耗时分位数、错误码分布（不含正文）。
- 文档与示例（使用方式、限制、已知风险）：
  - 提供联调指南（请求示例、常见错误码、分页与幂等说明）。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts（API schema）、云数据库/存储资源
- 下游依赖（本模块完成后解锁的模块能力）：
  - 客户端 sync 的真实联调与多端备份能力
- 版本与兼容策略（契约变更、降级方案）：
  - apiVersion 分支处理；旧客户端请求按旧版本返回兼容字段。
