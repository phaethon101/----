# Calendar（日历可视化）模块设计文档

## 1. 模块名称
- 中文名称：日历可视化（Calendar）
- 英文/代号（用于目录/包名/命名空间）：calendar
- Owner（唯一写权限团队/负责人）：日历组

## 2. 功能描述
- 业务目标：提供月度日历视图与按日预览浮层，按情绪聚合结果渲染格子状态，并对胶囊显示倒计时提示。
- 主要能力边界（做什么 / 不做什么）：
  - 做：月历 UI、左右滑动切月、格子状态渲染（红/深蓝/深米色）、点击日期弹预览浮层。
  - 不做：日记存储与聚合计算（由 diary-repo 提供 queryMonth/listByDate）、胶囊加密解锁（capsule）。
- 典型用户路径（可选）：进入日历 → 切月 → 点击某天 → 预览标题+情绪 → 进入详情/编辑

## 3. 具体开发任务清单
- 任务分解（按可并行子任务组织）：
  - T1：MonthCalendar 组件（网格生成、前后月占位、左右滑动）
  - T2：DayCell 渲染（状态色、选中态、今天标识、倒计时文案）
  - T3：数据绑定（queryMonth 获取 DaySummary；点击日获取 listByDate）
  - T4：预览浮层（标题列表、情绪摘要、快捷入口）
  - T5：可访问性与对比度（浅米背景 #F5E6D3、状态色文本对比）
- 里程碑交付物（代码/配置/云函数/文档/用例）：
  - 日历页可独立运行（对接 repo stub 也可）
  - 色彩与对比度核对记录（关键状态）

## 4. 技术实现要求
- 技术栈与平台约束（微信小程序/云开发/Storage/订阅消息等）：
  - 页面背景固定为 #F5E6D3；状态色：#FF4444（正面）、#1E3A8A（负面）、#D4A574（无日记）。
  - 切月采用三屏复用或等效策略，避免频繁创建大量节点造成卡顿。
- 关键实现策略（缓存/重试/幂等/加密/权限/降级）：
  - 优先使用 repo.queryMonth 返回的 DaySummary，避免在 UI 层遍历全量日记。
  - 点击日期再按需调用 listByDate 拉取标题列表（可懒加载）。
- 错误处理与恢复（用户可感知提示 + 内部错误码）：
  - 查询失败时显示空状态并允许重试（通常为 Storage 异常）。
- 数据隐私与安全（不记录敏感信息、最小权限、导出提示）：
  - 预览浮层不展示正文；仅展示标题与情绪摘要。

## 5. 输入输出规范
- 输入（UI输入/事件输入/服务入参）：
  - 输入：当前 monthKey（YYYY-MM）、选中日期 ISODate
  - repo 输入：queryMonth(monthKey)、listByDate(date)
- 输出（UI输出/事件输出/服务返回值）：
  - 输出：点击日期弹层展示 items（title、moods、capsuleState）
  - 导航：跳转详情/编辑页（携带 diaryId 或 date）
- 校验规则（必填/范围/格式/去重/敏感词等）：
  - monthKey、ISODate 格式校验；越界月份切换限制（可选）

## 6. 接口定义（契约）
- 依赖的 contracts：
  - DiaryRepository.queryMonth/listByDate、DaySummary、DiaryDTO、Events
- 提供的 public API（供 AppShell 注册或其他模块调用）：
  - routes.json：日历页路由
  - public components：<month-calendar/>、<day-preview-sheet/>
- 发布/订阅的事件（EventBus）：
  - 订阅：DIARY_UPSERTED、DIARY_DELETED、CAPSULE_SEALED、CAPSULE_UNLOCKED（触发当前月重新 queryMonth）
  - 发布：无（UI 不发布业务事件）
- 云端接口（如有：请求/响应字段、鉴权、幂等键）：无

## 7. 性能指标
- 启动与页面响应：
  - 首屏加载只拉当前月 DaySummary；切月仅拉目标月。
- 渲染与内存：
  - 每月固定 6*7=42 格；渲染逻辑应 O(42)。
- 存储与同步：
  - 不直接访问 Storage；依赖 repo 的聚合接口。
- 电量与网络：
  - 不主动发起网络；同步状态仅订阅事件展示。

## 8. 测试要求
- 单元测试（核心纯函数/边界条件）：
  - 日期网格生成（闰年、周起始、跨月占位）
  - 状态色选择规则（负面优先/正面次之/无日记）
- 集成测试（与 repo/sync/capsule 等的联动）：
  - 保存日记后日历刷新正确（事件触发）
  - 胶囊封存后显示“还有X天开启”
- 端到端验收用例（用户视角步骤 + 预期结果）：
  - 切换月份不丢失选中态；点击日期浮层展示正确标题与情绪摘要
- 回归点（易碎功能清单）：
  - iOS/Android swiper 手势差异；弹层滚动穿透

## 9. 交付标准（Definition of Done）
- 功能完整性：
  - 月历切换、格子渲染、预览浮层、导航入口完整。
- 契约一致性（不越权访问、不直接改他模块文件）：
  - 仅调用 DiaryRepository；不读写 Storage。
- 可观测性（必要日志/指标，不含隐私）：
  - 记录 queryMonth/listByDate 失败的 errorCode（不含内容）。
- 文档与示例（使用方式、限制、已知风险）：
  - 说明聚合规则与颜色映射规则。

## 10. 依赖关系
- 上游依赖（必须先完成/可 stub 的接口）：
  - contracts、ui-kit、core-runtime、diary-repo
- 下游依赖（本模块完成后解锁的模块能力）：
  - 作为主入口页驱动编辑/详情/胶囊/导出等体验
- 版本与兼容策略（契约变更、降级方案）：
  - DaySummary 新字段可选；旧版 UI 忽略未知字段。
