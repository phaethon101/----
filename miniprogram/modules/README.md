# 模块目录（miniprogram/modules）

本目录用于承载“模块公开入口文件（public-api.js）”与“路由清单（routes.json）”等集成所需的最小文件集合。

约束：
- 每个模块仅允许写入自己的子目录
- 跨模块仅允许引用对方的 public-api.js（不得引用内部实现文件）
- 实际页面（pages）与组件实现建议放在对应业务子包目录中（例如 capsuleDiary/pages/**、capsuleDiary/components/**），并由 routes.json 进行声明
