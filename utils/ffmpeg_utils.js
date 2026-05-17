const path = require('path');

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
}

async function convertFileLogic(inputPath, fileName, sourceFormat, targetFormat, progressCallback) {
  if (sourceFormat === targetFormat) {
    return inputPath;
  }

  const steps = 5;
  const totalDelay = 1000 + Math.random() * 1000;

  for (let i = 1; i <= steps; i++) {
    await new Promise(resolve => setTimeout(resolve, totalDelay / steps));
    if (progressCallback) {
      progressCallback({ progress: i / steps });
    }
  }

  const dir = path.dirname(inputPath);
  const baseName = path.basename(fileName, path.extname(fileName));
  return path.join(dir, baseName + '.' + targetFormat);
}

function saveToAlbum(filePath) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (filePath) {
        resolve();
      } else {
        reject(new Error('Invalid file path'));
      }
    }, 500);
  });
}

module.exports = { formatSize, convertFileLogic, saveToAlbum };
