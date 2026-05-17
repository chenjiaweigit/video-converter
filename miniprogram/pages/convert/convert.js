// pages/convert/convert.js
// 视频格式转换页面 - 后端转换方案

const { formatSize } = require('../../utils/ffmpeg_utils.js');
const CONFIG = require('../../config.js');

Page({
  data: {
    fileInfo: null,
    targetFormats: ['MP4', 'GIF', 'MP3', 'MOV', 'AVI', 'M4A', 'MKV', 'WEBM', 'FLV', 'WMV', 'OGG', 'WAV'],
    targetIndex: 0,
    isConverting: false,
    progress: 0,
    progressText: '准备中...',
    resultFile: null,
    resultType: 'video',
    resultName: '',
    resultSize: '',
    errorMsg: null,
    audioPlaying: false,
    audioProgress: 0
  },
  _audioContext: null,

  // 选择文件
  chooseFile() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['video', 'image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const file = res.tempFiles[0];
        if (!file || !file.tempFilePath) {
          console.error('[chooseFile] 文件路径无效');
          this.setData({ errorMsg: '文件路径无效，请重试' });
          return;
        }
        const fileName = file.name || file.tempFilePath.split('/').pop() || 'unknown';
        this.setData({
          fileInfo: {
            name: fileName,
            size: formatSize(file.size),
            sizeBytes: file.size,
            path: file.tempFilePath,
            format: this.getFormat(fileName)
          },
          errorMsg: null,
          resultFile: null,
          resultName: '',
          resultSize: ''
        });
      },
      fail: (err) => {
        console.error('选择文件失败', err);
        this.setData({ errorMsg: '选择文件失败，请重试' });
      }
    });
  },

  // 格式选择
  onFormatChange(e) {
    this.setData({
      targetIndex: Number(e.detail.value)
    });
  },

  // 开始转换
  startConvert() {
    const { fileInfo, targetFormats, targetIndex } = this.data;
    if (!fileInfo) {
      wx.showToast({ title: '请先选择文件', icon: 'none' });
      return;
    }

    const targetFormat = targetFormats[targetIndex].toLowerCase();
    const sourceFormat = fileInfo.format;

    if (sourceFormat === targetFormat) {
      this.setData({ errorMsg: '源格式与目标格式相同，无需转换' });
      return;
    }

    this._destroyAudio();
    this.setData({
      isConverting: true,
      progress: 0,
      progressText: '上传并转换中...',
      errorMsg: null,
      resultFile: null
    });

    // 上传到后端进行转换
    const uploadTask = wx.uploadFile({
      url: `${CONFIG.SERVER_URL}/convert`,
      filePath: fileInfo.path,
      name: 'video',
      formData: { target: targetFormat },
      success: (res) => {
        try {
          const data = JSON.parse(res.data);
          if (!data.task_id) {
            throw new Error(data.error || '转换失败');
          }

          this.setData({
            progress: 50,
            progressText: '转换完成，下载中...'
          });

          // 下载转换后的文件
          wx.downloadFile({
            url: `${CONFIG.SERVER_URL}/download/${data.task_id}`,
            success: (downloadRes) => {
              if (downloadRes.statusCode === 200) {
                let filePath = downloadRes.tempFilePath;
                try {
                  const savedPath = `${wx.env.USER_DATA_PATH}/${data.filename}`;
                  wx.getFileSystemManager().saveFileSync(downloadRes.tempFilePath, savedPath);
                  filePath = savedPath;
                } catch (e) {
                  console.warn('持久化失败，使用临时路径:', e);
                }
                this.setData({
                  isConverting: false,
                  progress: 100,
                  progressText: '转换完成！',
                  resultFile: filePath,
                  resultName: data.filename,
                  resultSize: formatSize(data.size || 0),
                  resultType: this.getType(targetFormat)
                });
                wx.showToast({ title: '转换成功！', icon: 'success' });
              } else {
                this.setData({ isConverting: false, errorMsg: '下载转换结果失败' });
              }
            },
            fail: (err) => {
              console.error('下载文件失败', err);
              this.setData({ isConverting: false, errorMsg: '下载转换结果失败' });
            }
          });
        } catch (err) {
          console.error('处理转换结果失败', err);
          this.setData({
            isConverting: false,
            errorMsg: err.message || '转换失败'
          });
        }
      },
      fail: (err) => {
        console.error('上传转换失败', err);
        let errorMsg = '转换失败：上传出错';
        if (err.errMsg && err.errMsg.includes('timeout')) {
          errorMsg = '转换超时，文件可能过大';
        } else if (err.errMsg && err.errMsg.includes('fail')) {
          errorMsg = '转换失败：无法连接服务器';
        }
        this.setData({ isConverting: false, errorMsg: errorMsg });
        wx.showToast({ title: '转换失败', icon: 'none' });
      }
    });

    // 监听上传进度
    uploadTask.onProgressUpdate((res) => {
      const percent = Math.min(Math.round(res.progress), 100);
      this.setData({ progress: percent, progressText: `上传中... ${percent}%` });
    });
  },

  // 保存文件
  saveFile() {
    const { resultFile, resultType, resultName } = this.data;
    if (!resultFile) {
      wx.showToast({ title: '没有可保存的文件', icon: 'none' });
      return;
    }

    const ext = resultName.split('.').pop().toLowerCase();
    const canSaveToAlbum = ['mp4', 'mov', 'm4v'].includes(ext);

    if (resultType === 'video') {
      if (!canSaveToAlbum) {
        wx.showToast({ title: '该格式不支持保存到相册', icon: 'none' });
        this.showShareSheet();
        return;
      }
      wx.saveVideoToPhotosAlbum({
        filePath: resultFile,
        success: () => {
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: (err) => {
          console.error('保存视频失败:', err);
          this.showShareSheet();
        }
      });
    } else if (resultType === 'image') {
      wx.saveImageToPhotosAlbum({
        filePath: resultFile,
        success: () => {
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: (err) => {
          console.error('保存图片失败:', err);
          this.showShareSheet();
        }
      });
    } else {
      this.showShareSheet();
    }
  },

  // 弹出分享选择框，确保由用户点击触发
  showShareSheet() {
    wx.showActionSheet({
      itemList: ['分享到微信'],
      success: () => {
        this.shareFile();
      },
      fail: () => {}
    });
  },

  // 音频播放/暂停
  toggleAudio() {
    const ac = this._audioContext || wx.createInnerAudioContext();
    if (!this._audioContext) {
      this._audioContext = ac;
      ac.obeyMuteSwitch = false;
      ac.src = this.data.resultFile;
      ac.onPlay(() => this.setData({ audioPlaying: true }));
      ac.onPause(() => this.setData({ audioPlaying: false }));
      ac.onStop(() => this.setData({ audioPlaying: false, audioProgress: 0 }));
      ac.onEnded(() => this.setData({ audioPlaying: false, audioProgress: 0 }));
      ac.onError((err) => {
        console.error('音频播放失败:', err);
        this.setData({ audioPlaying: false });
        wx.showToast({ title: '音频播放失败', icon: 'none' });
      });
      ac.onTimeUpdate(() => {
        if (ac.duration > 0) {
          this.setData({ audioProgress: (ac.currentTime / ac.duration) * 100 });
        }
      });
    }
    if (ac.paused) {
      ac.play();
    } else {
      ac.pause();
    }
  },

  // 销毁音频上下文
  _destroyAudio() {
    if (this._audioContext) {
      this._audioContext.destroy();
      this._audioContext = null;
      this.setData({ audioPlaying: false, audioProgress: 0 });
    }
  },

  // 分享文件到微信聊天（用户可从聊天中下载保存）
  shareFile() {
    const { resultFile, resultName } = this.data;
    wx.shareFileMessage({
      filePath: resultFile,
      fileName: resultName,
      success: () => {
        wx.showToast({ title: '已发送，请从聊天中保存文件', icon: 'none' });
      },
      fail: (err) => {
        console.error('分享文件失败:', err);
        wx.showToast({ title: '分享失败', icon: 'none' });
      }
    });
  },

  // 重置
  reset() {
    this._destroyAudio();
    this.setData({
      fileInfo: null,
      resultFile: null,
      resultName: '',
      resultSize: '',
      errorMsg: null,
      progress: 0,
      progressText: '准备中...'
    });
  },

  // 工具函数
  getFormat(filename) {
    if (!filename || typeof filename !== 'string') {
      console.error('[getFormat] 输入无效，使用默认格式 mp4');
      return 'mp4';
    }
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : 'mp4';
  },

  onVideoError(e) {
    console.error('视频播放失败:', e.detail);
    wx.showToast({ title: '该格式暂不支持播放', icon: 'none' });
  },

  getType(format) {
    if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv', 'ogg'].includes(format)) return 'video';
    if (['mp3', 'm4a', 'wav', 'flac', 'aac'].includes(format)) return 'audio';
    if (['gif'].includes(format)) return 'image';
    return 'video';
  }
});
