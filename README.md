# Video Converter MiniProgram

## 项目概述
微信小程序：视频格式转换工具（MP4↔MOV↔GIF↔AVI），支持前后端方案。

## 目录结构
```
video-converter/
├── miniprogram/          # 微信小程序前端代码
│   ├── pages/             # 页面
│   ├── components/        # 组件
│   ├── utils/             # 工具函数
│   ├── app.js              # 小程序入口
│   ├── app.json            # 全局配置
│   └── project.config.json # 项目配置
├── backend/             # 后端服务（可选）
│   ├── server.py          # 服务器代码
│   └── requirements.txt   # Python 依赖
├── docs/                # 项目文档
│   ├── requirements.md    # 需求分析
│   ├── design.md          # 架构设计
│   └── DECISIONS.md       # 关键决策记录
└── assets/              # 静态资源（图标/素材）
```

## 快速开始
1. 安装微信开发者工具
2. 导入 `/projects/video-converter/miniprogram`
3. 本地调试

## 多 Agent 协作
- **产品需求**：`docs/requirements.md`（由 `product-director` 维护）
- **前端代码**：`miniprogram/` 目录（由 `visual-assistant-agent` 维护）
- **后端选型**：`docs/design.md`
- **决策记录**：`docs/DECISIONS.md`