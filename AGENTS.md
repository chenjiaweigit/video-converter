# Video Converter MiniProgram

## Packages

| Dir | Role | Entrypoint |
|-----|------|------------|
| `backend/` | Python Flask + FFmpeg API | `server.py` |
| `miniprogram/` | WeChat Mini Program (single page) | `pages/convert/convert` |

Root `utils/ffmpeg_utils.js` is a **Node.js mock** (uses `require('path')`, fake conversion with setTimeout). Not used by the mini program — the mini program uses `miniprogram/utils/ffmpeg_utils.js` instead.

## Commands

```bash
# Backend (requires system ffmpeg, e.g. `brew install ffmpeg`)
cd backend
pip install -r requirements.txt
python server.py              # http://0.0.0.0:3000

# Frontend: open miniprogram/ in WeChat DevTools
# Settings -> Security -> turn off domain validation (urlCheck)
```

No test/lint/typecheck setup exists.

## Config quirks

- **`miniprogram/config.js`**: `SERVER_URL` is hardcoded to `http://192.168.1.9:3000`. Change to your machine's LAN IP for device testing, or `http://127.0.0.1:3000` for simulator.
- **`project.config.json`**: `miniprogramRoot: "miniprogram/"`. The root `project.config.json` defines the project; the one inside `miniprogram/` is the app-level config.
- **`app.json`**: request/downloadFile/uploadFile timeout all set to **60s**.
- Backend FFmpeg timeout is **300s**; uploaded input files are deleted after conversion; output files are deleted after download.

## Format support

| Category | Formats |
|----------|---------|
| Video | mp4, mov, avi, mkv, webm, flv, wmv, ogg |
| Audio | mp3, m4a, wav, aac, flac, ogg |
| Image | gif |

GIF conversion uses `fps=10,scale=480:-1`. Audio extraction uses `-vn`. MKV/fallback uses stream copy (`-c copy`).

## WeChat quirks

- `wx.downloadFile` returns a temp path **without file extension**. The `<video>`/`<audio>` components need the extension to identify format. Save to `wx.env.USER_DATA_PATH` with the original filename to make preview work.

## Known issues

- `.gitignore` does not exist; `backend/venv/`, `backend/uploads/`, `backend/outputs/` should be ignored.
