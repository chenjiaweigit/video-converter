# Video Converter MiniProgram

## 项目概述
微信小程序：视频格式转换工具，支持多种格式互转（MP4↔MOV↔GIF↔AVI↔MP3 等）。

## 架构方案
- **前端**：微信小程序（纯 UI 和文件上传）
- **后端**：Python Flask + FFmpeg（负责实际转换）

## 目录结构
```
video-converter/
├── miniprogram/          # 微信小程序前端代码
│   ├── pages/convert/    # 转换页面
│   ├── utils/            # 工具函数
│   ├── app.js            # 小程序入口
│   ├── app.json          # 全局配置
│   └── project.config.json
├── backend/              # 后端转换服务
│   ├── server.py         # Flask 服务器
│   └── requirements.txt  # Python 依赖
└── docs/                 # 项目文档
```

## 快速开始

### 1. 启动后端服务
```bash
cd backend
pip install -r requirements.txt
python server.py
```
服务默认运行在 `http://127.0.0.1:3000`

### 2. 运行小程序
1. 打开微信开发者工具
2. 导入 `miniprogram` 目录
3. 在开发者工具中勾选「不校验合法域名」（开发环境）
4. 开始调试

## 支持的格式
- **视频**: MP4, MOV, AVI, MKV, WEBM, FLV, WMV, OGG
- **音频**: MP3, M4A, WAV, FLAC, AAC
- **图片**: GIF

## 注意事项
- 开发环境使用 `127.0.0.1`，生产环境需替换为实际服务器地址
- 大文件转换可能需要较长时间，默认超时 60 秒
