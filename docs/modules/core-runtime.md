# Core Runtime（运行时与通信）模块设计文档

## 1. 模块名称
- 中文名称：运行时与通信（Core Runtime）
- 英文/代号（用于目录/包名/命名空间）：core-runtime
- Owner（唯一写权限团队/负责人）：平台组

## 2. 功能描述
- 业务目标：提供跨模块通信与依赖注入的稳定运行时能力，承载“离线优先”所需的基础适配（Storage/网络状态/时间/ID）。
- 主要能力边界（做什么 / 不做什么）：
  - 做：ServiceContainer、EventBus、网络状态监听适配、时间与 ID 生成、统一错误封装、平台能力适配层。
  - 不做：日记/日历/胶囊/同步/导出等业务决策；不直接定义业务 schema（由 contracts 完成）。
- 典型用户路径（可选）：页面加载 → 从容器获取服务 → 调用服务 → 发布事件 → 其他模块响应刷新

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：ServiceContainer（token 注册/获取、生命周期管理）
  - T2：EventBus（publish/subscribe、一次性订阅、取消订阅、异常隔离）
  - T3：Platform Adapters（clock、uuid、storageAdapter、networkAdapter）
  - T4：统一 Result/Error 模型（与 contracts 对齐）
  - T5：运行时诊断与最小日志（不含隐私）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - runtime 初始化入口（createRuntime）
  - EventBus 行为测试用例

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 对 wx API 做薄封装（storage/network），便于 mock 与测试。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - EventBus：单个订阅回调异常不得影响其他订阅者（异常隔离）。
  - ServiceContainer：同 token 重复注册应报错或显式覆盖（策略需固定）。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - runtime 层只产出“技术错误码”，UI 展示由上层决定。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 日志不得输出正文、口令、导出内容；只允许输出 errorCode 与 traceId。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - EventBus.publish(eventName, payload)
  - Container.register(token, factory|instance)
- 输出（UI输出/事件输出/服务返回值）：
  - EventBus.subscribe 返回 unsubscribe 函数或句柄
  - Container.get(token) 返回实例（只读引用）
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - eventName 必须来自 contracts.Events 常量；token 必须唯一。

## 6. 接口定义（契约）
- 依赖的 contracts：
  - Events、ErrorCodes、RuntimeContract（如定义 token 类型）
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - createRuntime(): { container, bus, adapters }
  - tokens：CLOCK、UUID、STORAGE、NETWORK（或等效机制）
- 发布/订阅的事件（EventBus）：
  - 本模块不发布业务事件；仅承载事件机制
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：无

## 7. 性能指标
- 启动与页面响应：
  - runtime 初始化耗时可忽略（无 IO 阻塞）；不得在 createRuntime 期间进行大规模读 Storage。
- 渲染与内存：
  - EventBus/Container 不持有大对象（payload 不缓存）。
- 存储与同步：
  - storageAdapter 必须提供同步与异步形式（若项目需要），并保证 API 一致。
- 电量与网络（离线优先、后台限制）：
  - networkAdapter 使用系统事件监听，不做轮询。

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - EventBus：订阅/取消订阅、异常隔离、同事件多订阅者顺序不做保证但不丢失
  - Container：重复注册策略、缺失 token 报错
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 断网/联网状态变更事件可被 sync 模块订阅并触发同步
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - 断网后仍可写入本地（由 repo 保证），联网后触发 syncNow（由 sync 保证）
- 回归点（易碎功能清单）：
  - 网络监听在前后台切换时行为一致

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 提供稳定的 runtime、容器与事件机制；可被所有模块复用。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 不引入任何业务模块依赖；仅依赖 contracts。
- 可观测性（必要日志/指标，不含隐私）：
  - 关键错误有 errorCode；可选 traceId。
- 文档与示例（使用方式、限制、已知风险）：
  - 给出模块注册示例与事件订阅示例。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts（事件名/错误码/接口类型）
- 下游依赖（本模块完成后解锁的模块能力）：
  - AppShell/所有业务模块可统一通信与注入
- 版本与兼容策略（契约变更、降级方案）：
  - EventBus API 一旦发布不得破坏；新增能力以可选参数形式扩展。
