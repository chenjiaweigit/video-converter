// pages/convert/convert.js
// 视频格式转换页面 - 后端转换方案

const { formatSize } = require('../../utils/ffmpeg_utils.js');

// 后端服务地址（开发环境）
const SERVER_URL = 'http://127.0.0.1:3000';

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
      url: `${SERVER_URL}/convert`,
      filePath: fileInfo.path,
      name: 'video',
      formData: { target: targetFormat },
      success: (res) => {
        // 后端返回的是文件二进制流
        // 需要将文件保存到本地临时目录
        const fs = wx.getFileSystemManager();
        const tempFilePath = `${wx.env.USER_DATA_PATH}/${Date.now()}_output.${targetFormat}`;

        try {
          // 将响应数据写入临时文件
          fs.writeFileSync(tempFilePath, res.data, 'binary');

          this.setData({
            isConverting: false,
            progress: 100,
            progressText: '转换完成！',
            resultFile: tempFilePath,
            resultName: `converted.${targetFormat}`,
            resultSize: formatSize(res.data.length || 0),
            resultType: this.getType(targetFormat)
          });
          wx.showToast({ title: '转换成功！', icon: 'success' });
        } catch (err) {
          console.error('保存文件失败', err);
          this.setData({
            isConverting: false,
            errorMsg: '转换成功但保存失败'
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
    const { resultFile, resultType } = this.data;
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
          // 尝试使用通用保存方法
          this.saveFileGeneric(resultFile);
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
          this.saveFileGeneric(resultFile);
        }
      });
    } else {
      this.saveFileGeneric(resultFile);
    }
  },

  // 通用保存方法
  saveFileGeneric(filePath) {
    wx.showActionSheet({
      itemList: ['打开文件位置', '取消'],
      success: (res) => {
        if (res.tapIndex === 0) {
          wx.openDocument({
            filePath: filePath,
            showMenu: true,
            fail: (err) => {
              console.error('打开文件失败:', err);
              wx.showToast({ title: '无法打开文件', icon: 'none' });
            }
          });
        }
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
