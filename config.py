# config.py
import os

# --- Konfigurasi Path ---
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VIDEO_PATH = "https://cctv-dishub.tangerangkab.go.id/storage/video/01jzvpeyhgex8qb9j5h2dct3a7/01jzvpeyhgex8qb9j5h2dct3a7.m3u8?1756857701906"
MODEL_PATH = "./model/yolov11n1300dataset_openvino_model/"
VEHICLE_IMAGE_SAVE_DIR = os.path.join(BASE_DIR, 'static', 'images', 'vehicles')

# --- Konfigurasi Model ---
TRACKER_CONFIG = "bytetrack.yaml"
CONFIDENCE_THRESHOLD = 0.5
IOU_THRESHOLD = 0.5

# --- Konfigurasi Kelas Kendaraan (sesuai dataset yaml) ---
CLASS_NAMES = {
    0: 'Bus Besar',
    1: 'Kendaraan Sedang',
    2: 'Mobil Penumpang',
    3: 'Sepeda Motor',
    4: 'Truk Besar'
}

CLASS_ABBREVIATIONS = {
    'Bus Besar': 'BB',
    'Kendaraan Sedang': 'KS',
    'Mobil Penumpang': 'MP',
    'Sepeda Motor': 'SM',
    'Truk Besar': 'TB'
}

CLASS_COLORS = {
    'BB': (255, 0, 0),
    'KS': (0, 255, 0),
    'MP': (0, 255, 255),
    'SM': (255, 0, 255),
    'TB': (0, 0, 255)
}

# --- Konfigurasi Warna Garis ---
LINE_COLORS = [
    (0, 255, 255),
    (255, 0, 255),
    (0, 255, 0),
    (255, 0, 0)
]

# --- Konfigurasi Flask ---
FLASK_CONFIG = {
    'SEND_FILE_MAX_AGE_DEFAULT': 0
}

# --- Konfigurasi Gambar ---
IMAGE_TARGET_WIDTH = 200
IMAGE_TARGET_HEIGHT = 150

# --- Konfigurasi Tracking ---
MAX_POSITION_HISTORY = 10

# --- Konfigurasi Stream ---
STREAM_FPS = 30
STREAM_SLEEP_DURATION = 1/30

# --- Konfigurasi Resize Video ---
# UBAH INI KE True UNTUK MENGAKTIFKAN RESIZE
ENABLE_VIDEO_RESIZE = True

# Target resolusi untuk deteksi (semakin kecil = semakin cepat)
TARGET_VIDEO_WIDTH = 640
TARGET_VIDEO_HEIGHT = 480

# --- Timezone ---
TIMEZONE = 'Asia/Jakarta'