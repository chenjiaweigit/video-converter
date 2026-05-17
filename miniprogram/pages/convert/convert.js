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
                this.setData({
                  isConverting: false,
                  progress: 100,
                  progressText: '转换完成！',
                  resultFile: downloadRes.tempFilePath,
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

    wx.showLoading({ title: '保存中...' });

    if (resultType === 'video') {
      wx.saveVideoToPhotosAlbum({
        filePath: resultFile,
        success: () => {
          wx.hideLoading();
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: (err) => {
          wx.hideLoading();
          console.error('保存视频失败:', err);
          this.saveFileGeneric(resultFile, resultName);
        }
      });
    } else if (resultType === 'image') {
      wx.saveImageToPhotosAlbum({
        filePath: resultFile,
        success: () => {
          wx.hideLoading();
          wx.showToast({ title: '已保存到相册', icon: 'success' });
        },
        fail: (err) => {
          wx.hideLoading();
          console.error('保存图片失败:', err);
          this.saveFileGeneric(resultFile, resultName);
        }
      });
    } else {
      this.saveFileGeneric(resultFile, resultName);
      wx.hideLoading();
    } else {
      this.saveFileGeneric(resultFile, resultName);
    }
  },

  // 通用保存方法
  saveFileGeneric(filePath, fileName) {
    wx.openDocument({
      filePath: filePath,
      showMenu: true,
      fileType: fileName ? fileName.split('.').pop() : undefined,
      success: () => {
        wx.showToast({ title: '文件已打开，可点击右上角保存', icon: 'none' });
      },
      fail: (err) => {
        console.error('打开文件失败:', err);
        wx.showToast({ title: '无法打开此文件类型', icon: 'none' });
      }
    });
  },

  // 重置
  reset() {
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

  getType(format) {
    if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv', 'ogg'].includes(format)) return 'video';
    if (['mp3', 'm4a', 'wav', 'flac', 'aac'].includes(format)) return 'audio';
    if (['gif'].includes(format)) return 'image';
    return 'video';
  }
});
