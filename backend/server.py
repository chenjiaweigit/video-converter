from flask import Flask, request, jsonify, send_file
import subprocess
import os
import uuid
import shutil
import io

app = Flask(__name__)

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
OUTPUT_FOLDER = os.path.join(os.path.dirname(__file__), 'outputs')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

SUPPORTED_FORMATS = {
    'video': ['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv', 'ogg'],
    'audio': ['mp3', 'm4a', 'wav', 'aac', 'flac', 'ogg'],
    'image': ['gif']
}

def get_format_type(fmt):
    for ftype, formats in SUPPORTED_FORMATS.items():
        if fmt in formats:
            return ftype
    return None

def convert_video(input_path, output_path, target_format):
    """使用 ffmpeg 进行视频/音频/图片格式转换"""
    cmd = ['ffmpeg', '-i', input_path]

    if target_format == 'gif':
        cmd.extend([
            '-vf', 'fps=10,scale=480:-1:flags=lanczos',
            '-loop', '0'
        ])
    elif target_format in ['mp3', 'm4a', 'wav', 'flac']:
        cmd.extend(['-vn'])
        if target_format == 'mp3':
            cmd.extend(['-acodec', 'libmp3lame', '-ab', '192k'])
        elif target_format == 'm4a':
            cmd.extend(['-acodec', 'aac', '-ab', '192k'])
        elif target_format == 'wav':
            cmd.extend(['-acodec', 'pcm_s16le'])
        elif target_format == 'flac':
            cmd.extend(['-acodec', 'flac'])
    elif target_format == 'mp4':
        cmd.extend(['-vcodec', 'libx264', '-acodec', 'aac', '-preset', 'fast'])
    elif target_format == 'mov':
        cmd.extend(['-vcodec', 'libx264', '-acodec', 'aac'])
    elif target_format == 'avi':
        cmd.extend(['-vcodec', 'mpeg4', '-acodec', 'mp3'])
    elif target_format == 'webm':
        cmd.extend(['-vcodec', 'libvpx-vp9', '-acodec', 'libopus'])
    elif target_format == 'mkv':
        cmd.extend(['-c', 'copy'])
    else:
        cmd.extend(['-c', 'copy'])

    cmd.extend(['-y', output_path])

    print(f'[FFmpeg] 执行命令: {" ".join(cmd)}')
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)

    if result.returncode != 0:
        print(f'[FFmpeg] 错误: {result.stderr}')
        raise Exception(f'FFmpeg 转换失败: {result.stderr[:500]}')

    return output_path

@app.route('/convert', methods=['POST'])
def convert():
    """处理视频转换请求"""
    if 'video' not in request.files:
        return jsonify({'error': '未找到上传文件'}), 400

    file = request.files['video']
    target_format = request.form.get('target', 'mp4').lower()

    if not file.filename:
        return jsonify({'error': '文件名为空'}), 400

    format_type = get_format_type(target_format)
    if not format_type:
        return jsonify({'error': f'不支持的目标格式: {target_format}'}), 400

    task_id = str(uuid.uuid4())
    input_ext = os.path.splitext(file.filename)[1].lstrip('.').lower() or 'mp4'
    input_filename = f'{task_id}_input.{input_ext}'
    output_filename = f'{task_id}_output.{target_format}'
    input_path = os.path.join(UPLOAD_FOLDER, input_filename)
    output_path = os.path.join(OUTPUT_FOLDER, output_filename)

    try:
        file.save(input_path)
        print(f'[上传] 文件已保存: {input_path}')

        convert_video(input_path, output_path, target_format)

        if not os.path.exists(output_path):
            return jsonify({'error': '转换失败，未生成输出文件'}), 500

        file_size = os.path.getsize(output_path)
        print(f'[转换] 完成，输出大小: {file_size} bytes')

        return jsonify({
            'task_id': task_id,
            'filename': output_filename,
            'size': file_size,
            'format': target_format
        })

    except subprocess.TimeoutExpired:
        return jsonify({'error': '转换超时'}), 504
    except Exception as e:
        print(f'[错误] {str(e)}')
        return jsonify({'error': str(e)}), 500
    finally:
        if os.path.exists(input_path):
            os.remove(input_path)

@app.route('/download/<task_id>', methods=['GET'])
def download(task_id):
    """下载转换后的文件（下载后删除）"""
    output_pattern = f'{task_id}_output.'
    for f in os.listdir(OUTPUT_FOLDER):
        if f.startswith(output_pattern):
            file_path = os.path.join(OUTPUT_FOLDER, f)
            with open(file_path, 'rb') as fp:
                data = fp.read()
            os.remove(file_path)
            return send_file(
                io.BytesIO(data),
                mimetype='application/octet-stream',
                as_attachment=True,
                download_name=f
            )
    return jsonify({'error': '文件不存在或已过期'}), 404

@app.route('/health', methods=['GET'])
def health():
    """健康检查"""
    return jsonify({'status': 'ok', 'ffmpeg': shutil.which('ffmpeg') is not None})

if __name__ == '__main__':
    print('[Server] 启动视频转换服务...')
    print('[Server] 监听地址: http://0.0.0.0:3000')
    app.run(host='0.0.0.0', port=3000, debug=False)
