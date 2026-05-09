// pages/convert/convert.js
// 视频格式转换页面 - 真实转换版

const { convertFileLogic, saveToAlbum, formatSize } = require('../../utils/ffmpeg_utils.js');

Page({
  data: {
    fileInfo: null,
    targetFormats: ['MP4', 'GIF', 'MP3', 'MOV', 'AVI', 'M4A'],
    targetIndex: 0,
    isConverting: false,
    progress: 0,
    progressText: '准备中...',
    resultFile: null,
    resultType: 'video',
    errorMsg: null
  },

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
        // 获取文件名（兼容逻辑）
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
          resultFile: null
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
  async startConvert() {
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

    this.setData({
      isConverting: true,
      progress: 0,
      progressText: '初始化 FFmpeg...',
      errorMsg: null
    });

    try {
      // 调用真实的转换函数
      const result = await convertFileLogic(
        fileInfo.path,
        fileInfo.name,
        sourceFormat,
        targetFormat,
        (progressInfo) => {
          // 更新进度
          const percent = Math.min(Math.round(progressInfo.progress * 100), 100);
          this.setData({
            progress: percent,
            progressText: `转换中... ${percent}%`
          });
        }
      );

      // 转换成功
      this.setData({
        isConverting: false,
        progress: 100,
        progressText: '转换完成！',
        resultFile: result.path,
        resultType: this.getType(targetFormat)
      });

      wx.showToast({ title: '转换成功！', icon: 'success' });

    } catch (err) {
      console.error('转换失败:', err);
      this.setData({
        isConverting: false,
        errorMsg: '转换失败：' + (err.message || '未知错误')
      });
      wx.showToast({ title: '转换失败', icon: 'none' });
    }
  },

  // 保存文件
  async saveFile() {
    const { resultFile } = this.data;
    if (!resultFile) {
      wx.showToast({ title: '没有可保存的文件', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '保存中...' });

    try {
      await saveToAlbum(resultFile);
      wx.hideLoading();
      wx.showToast({ title: '已保存到相册', icon: 'success' });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: '保存失败', icon: 'none' });
      console.error('保存失败:', err);
    }
  },

  // 重置
  reset() {
    this.setData({
      fileInfo: null,
      resultFile: null,
      errorMsg: null,
      progress: 0,
      progressText: '准备中...'
    });
  },

  // 工具函数
  getFormat(filename) {
    // 强制校验：兼容 undefined、空字符串或非字符串类型
    if (!filename || typeof filename !== 'string') {
      console.error('[getFormat] 输入无效，使用默认格式 mp4');
      return 'mp4';
    }
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : 'mp4';
  },

  getType(format) {
    if (['mp4', 'mov', 'avi'].includes(format)) return 'video';
    if (['mp3', 'm4a'].includes(format)) return 'audio';
    if (['gif'].includes(format)) return 'image';
    return 'video';
  }
});