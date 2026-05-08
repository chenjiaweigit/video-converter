// FFmpeg 工具封装 (微信小程序版)
// 修复：使用正确的 ffmpeg.wasm 0.12.x API

// 动态加载 ffmpeg（避免直接 import，因为 WASM 需要特殊处理）
let ffmpegInstance = null;
let loadTask = null;

async function getFFmpeg() {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  if (!loadTask) {
    loadTask = (async () => {
      // 注意：微信小程序的 require 可能无法正确加载 WASM
      // 需要通过 wx.require 方式加载，或者直接通过 script 标签注入
      const ffmpegJS = require('./ffmpeg.js');
      const { createFFmpeg } = ffmpegJS;
      
      ffmpegInstance = createFFmpeg({
        log: true,
        // 明确指定核心文件路径（相对路径，需和 ffmpeg.js 同目录）
        corePath: './ffmpeg-core.wasm'
      });
      
      // 注册进度回调
      ffmpegInstance.on('progress', ({ progress, time }) => {
        console.log('[FFmpeg 进度]', Math.round(progress * 100) + '%');
      });
      
      await ffmpegInstance.load();
      console.log('[FFmpeg] 加载成功！');
      return ffmpegInstance;
    })();
  }
  return loadTask;
}

// 格式化文件大小
function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// 核心转换函数
async function convertFileLogic(filePath, fileName, fromFormat, toFormat, onProgress) {
  const ffmpeg = await getFFmpeg();
  
  // 读取源文件（微信小程序的临时文件路径）
  const fs = wx.getFileSystemManager();
  const fileData = fs.readFileSync(filePath);
  
  // 写入 FFmpeg 虚拟文件系统
  const inputName = `input.${fromFormat}`;
  const outputName = `output.${toFormat}`;
  
  ffmpeg.fs('writeFile', inputName, fileData);
  console.log('[FFmpeg] 文件已写入虚拟文件系统:', inputName);
  
  // 构造 FFmpeg 参数
  const args = ['-i', inputName];
  
  // 针对不同目标格式添加参数
  if (toFormat === 'gif') {
    // GIF：设置帧率 10，宽度 480，保持比例
    args.push('-vf', 'fps=10,scale=480:-1:flags=lanczos');
  } else if (toFormat === 'mp3' || toFormat === 'm4a') {
    // 音频：仅保留音频流，去除视频
    args.push('-vn');
    // 音频编码参数
    if (toFormat === 'mp3') {
      args.push('-acodec', 'libmp3lame', '-ab', '192k');
    } else {
      args.push('-acodec', 'aac', '-ab', '192k');
    }
  } else if (toFormat === 'mp4') {
    // MP4：使用 H.264 编码，兼容性好
    args.push('-vcodec', 'libx264', '-acodec', 'aac');
  } else if (toFormat === 'mov') {
    // MOV：使用 H.264/AAC
    args.push('-vcodec', 'libx264', '-acodec', 'aac');
  } else if (toFormat === 'avi') {
    // AVI：使用 MPEG4
    args.push('-vcodec', 'mpeg4', '-acodec', 'mp3');
  }
  
  // 添加输出
  args.push('-y', outputName); // -y 覆盖输出文件
  
  console.log('[FFmpeg] 执行命令:', args.join(' '));
  
  // 注册进度监听
  if (onProgress) {
    ffmpeg.on('progress', onProgress);
  }
  
  // 执行转换
  await ffmpeg.exec(args);
  
  // 读取结果文件
  const outputData = ffmpeg.fs('readFile', outputName);
  
  // 清理虚拟文件系统
  ffmpeg.fs('unlink', inputName);
  ffmpeg.fs('unlink', outputName);
  
  // 保存到微信临时目录
  const tempFilePath = `${wx.env.USER_DATA_PATH}/${Date.now()}_output.${toFormat}`;
  fs.writeFileSync({
    filePath: tempFilePath,
    data: outputData,
    encoding: 'binary'
  });
  
  console.log('[FFmpeg] 转换完成，输出路径:', tempFilePath);
  
  return {
    path: tempFilePath,
    name: `converted_${Date.now()}.${toFormat}`,
    size: outputData.length
  };
}

// 保存到相册
async function saveToAlbum(filePath) {
  return new Promise((resolve, reject) => {
    wx.saveFileToDisk({
      tempFilePath: filePath,
      success: (res) => {
        console.log('[保存] 成功:', res.savedFilePath);
        resolve(res.savedFilePath);
      },
      fail: (err) => {
        // 如果是手机端，可能需要用 saveVideoToPhotosAlbum
        wx.saveVideoToPhotosAlbum({
          filePath: filePath,
          success: () => resolve(filePath),
          fail: (e) => {
            console.error('[保存] 失败:', e);
            reject(e);
          }
        });
      }
    });
  });
}

module.exports = {
  getFFmpeg,
  convertFileLogic,
  saveToAlbum,
  formatSize
};