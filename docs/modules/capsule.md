# Capsule（时间胶囊封存）模块设计文档

## 1. 模块名称
- 中文名称：时间胶囊封存（Capsule）
- 英文/代号（用于目录/包名/命名空间）：capsule
- Owner（唯一写权限团队/负责人）：胶囊组

## 2. 功能描述
- 业务目标：提供“封存为时间胶囊”的设置、加密存储、倒计时展示数据、到期解锁与提醒联动能力，确保封存期间不可查看正文。
- 主要能力边界（做什么 / 不做什么）：
  - 做：封存设置 UI、未来 1 天~10 年解锁时间选择、seal/unlock 业务流程、加密/解密调用、胶囊状态写回 repo、订阅消息授权引导（仅 UI 引导）。
  - 不做：日记基础存储与索引（diary-repo）、云端定时扫描与实际消息发送（cloud-notify）、云同步协议（sync）。
- 典型用户路径（可选）：发布日记 → 选择封存 → 选择解锁时间 → 锁定不可看 → 到期提醒 → 输入口令解锁

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：封存设置页（封存开关、unlockAt 选择、口令创建/输入流程）
  - T2：解锁页（到期检测、口令输入、解锁成功后状态更新）
  - T3：加密存储流程（生成 salt/iv、KDF 参数、AES-GCM 加密）
  - T4：倒计时计算与对外摘要（remainingDays、locked 标志）
  - T5：订阅消息授权引导（提示用户授权，到期由云端发送）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - CapsuleService 实现并注册
  - 封存/解锁端到端手工验收用例

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 本地加密：使用 CryptoProvider 抽象；加密算法建议 AES-GCM。
  - 解锁时间选择器：必须限制范围（now+1d ~ now+10y）。
  - 订阅消息：仅在用户明确操作时发起订阅请求（符合平台规范）。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - seal 幂等：对同 diaryId 重复封存需明确策略（覆盖 unlockAt 或拒绝重复封存）。
  - 解锁策略：到期后仍需口令才能解密（更安全）；或到期自动解锁但仍不展示口令（两者需产品决策并固化）。
  - 口令管理：不存明文口令；仅存 salt+kdfParams；口令输入仅在内存存在。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - 口令错误：提示“口令不正确”；错误码 CAPSULE_PASSPHRASE_INVALID。
  - 解密失败（数据损坏）：提示“内容已损坏，无法解锁”；错误码 CAPSULE_DECRYPT_FAILED。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 封存期间 repo 不存正文/富文本 delta 明文；只存加密 blob 及元数据。
  - 日志不得记录口令输入与密文内容。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - diaryId
  - unlockAt（number ms）
  - passphrase（string，仅用于 deriveKey，不落盘）
- 输出（UI输出/事件输出/服务返回值）：
  - seal 输出：{ sealedAt, unlockAt }
  - unlock 输出：{ unlockedAt }
  - 对 UI：capsuleState { locked, remainingDays, unlockAt }
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - unlockAt 范围校验；passphrase 长度下限（如 ≥ 6）与弱口令提示（可选）

## 6. 接口定义（契约）
- 依赖的 contracts：
  - CapsuleService、CryptoProvider、DiaryRepository、Events、ErrorCodes
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - 实现 CapsuleService 并注册
  - routes.json：封存设置页、解锁页路由
- 发布/订阅的事件（EventBus）：
  - 发布：CAPSULE_SEALED、CAPSULE_UNLOCKED（payload 仅 diaryId、unlockAt）
  - 订阅：DIARY_UPSERTED（可选：若编辑后再次封存的联动策略）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：
  - 仅与 cloud-notify 的订阅消息联动：记录 notifySubscribed 标志与 unlockAt（实际发送由云端执行）

## 7. 性能指标
- 启动与页面响应：
  - seal/unlock 的加解密在可接受时间内（大文本需评估；必要时分片/压缩）。
- 渲染与内存：
  - 加解密过程避免同时持有多份明文副本；尽量就地处理并及时释放引用。
- 存储与同步：
  - 密文体积可能较大，需评估 Storage 限制；超限时给出明确提示并禁止封存或改用云端密文存储（扩展方案）。
- 电量与网络：
  - 封存/解锁不依赖网络；通知发送依赖云端定时任务。

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - remainingDays 计算（跨时区/夏令时风险：以毫秒差/天取整策略固定）
  - unlockAt 范围校验
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 封存后日历显示倒计时；详情页正文不可见
  - 到期后解锁成功恢复可读内容（或切换状态为 capsule_unlocked）
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - 封存一篇日记 → 尝试查看正文被阻止 → 调整系统时间/注入测试时间到期 → 收到提醒（联调）→ 输入口令解锁
- 回归点（易碎功能清单）：
  - iOS/Android 对加密 API 支持差异（若采用 WebCrypto 需验证可用性）

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 封存、倒计时、到期解锁与事件发布完整；封存期间不可查看正文。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 不直接改 Storage schema；通过 DiaryRepository 写入状态与密文字段。
- 可观测性（必要日志/指标，不含隐私）：
  - 记录 seal/unlock 成功/失败（仅 errorCode、diaryId）。
- 文档与示例（使用方式、限制、已知风险）：
  - 明确口令策略、加密参数、封存不可逆/可逆规则。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts、core-runtime（CryptoProvider/clock）、diary-repo、ui-kit
- 下游依赖（本模块完成后解锁的模块能力）：
  - calendar 显示倒计时；cloud-notify 发送到期提醒；sync 跨端同步胶囊元数据/密文
- 版本与兼容策略（契约变更、降级方案）：
  - 加密参数升级采用版本号字段（kdfVersion/cryptoVersion），旧密文仍可解密或提示迁移。
