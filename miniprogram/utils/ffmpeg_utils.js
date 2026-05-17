// 工具函数 (微信小程序版)

// 格式化文件大小
function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

// 保存到相册（兼容视频/图片）
async function saveToAlbum(filePath, type = 'video') {
  return new Promise((resolve, reject) => {
    if (type === 'video') {
      wx.saveVideoToPhotosAlbum({
        filePath: filePath,
        success: (res) => resolve(res.savedFilePath || filePath),
        fail: (err) => reject(err)
      });
    } else if (type === 'image') {
      wx.saveImageToPhotosAlbum({
        filePath: filePath,
        success: (res) => resolve(res.savedFilePath || filePath),
        fail: (err) => reject(err)
      });
    } else {
      reject(new Error('不支持的文件类型'));
    }
  });
}

module.exports = {
  saveToAlbum,
  formatSize
};
