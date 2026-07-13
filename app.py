import os
from flask import Flask, render_template, send_file
from flask_compress import Compress

app = Flask(__name__)
# Kích hoạt nén GZIP/Brotli cho các route HTML/CSS/JS thông thường [source: 14]
Compress(app)


@app.route('/')
def index():
  return render_template('index.html')  # [source: 14]


@app.route('/api/master-data')
def get_master_data():
  # Đường dẫn trỏ tới file nén GZIP (.json.gz) [source: 13]
  gz_path = os.path.join(
      os.path.dirname(__file__), 'data', 'cache', 'master_data.json.gz'
  )
  # Đường dẫn dự phòng trỏ tới file cũ (.json) [source: 14]
  normal_path = os.path.join(
      os.path.dirname(__file__), 'data', 'cache', 'master_data.json'
  )

  if os.path.exists(gz_path):
    # Đẩy trực tiếp file nén ra trình duyệt mà không cần tốn RAM giải nén ở server
    response = send_file(gz_path, mimetype='application/json')
    # BẮT BUỘC: Thêm header này để trình duyệt tự động nhận diện và giải nén ngầm
    response.headers['Content-Encoding'] = 'gzip'
    return response
  elif os.path.exists(normal_path):
    # Fallback: Nếu chưa chạy lại data_engine thì dùng tạm file không nén cũ [source: 14]
    return send_file(normal_path, mimetype='application/json')
  else:
    return {
        'status': 'error',
        'message': (
            'Chưa tìm thấy file dữ liệu! Vui lòng chạy data_engine.py trước.'
        ),
    }, 404


if __name__ == '__main__':
  app.run(host='0.0.0.0', port=5050)  # [source: 14]