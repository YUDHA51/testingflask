import os
from flask import Flask
from database import db
from config import VEHICLE_IMAGE_SAVE_DIR, FLASK_CONFIG
from app_state import AppState
from detection_logic import VehicleDetector
from routes import register_routes

def create_app():
    """Factory function untuk membuat aplikasi Flask"""
    # --- Inisialisasi Aplikasi Flask ---
    app = Flask(__name__)
    app.config.update(FLASK_CONFIG)
    
    # Pastikan direktori untuk menyimpan gambar ada
    os.makedirs(VEHICLE_IMAGE_SAVE_DIR, exist_ok=True)
    
    # --- Inisialisasi State Aplikasi ---
    app_state = AppState()
    
    # --- Inisialisasi Detector ---
    detector = VehicleDetector()
    
    # --- Daftarkan Routes ---
    register_routes(app, app_state, detector)
    
    return app

# --- Menjalankan Aplikasi ---
if __name__ == '__main__':
    app = create_app()
    
    print("======================================================")
    print("Aplikasi Deteksi Kendaraan Siap Dijalankan.")
    print("1. Buka browser dan akses: http://127.0.0.1:5000")
    print("2. Atur garis hitung pada halaman setup.")
    print("3. Klik 'Simpan & Mulai' untuk masuk ke dashboard.")
    print("======================================================")
    
    # Gunakan host '0.0.0.0' agar bisa diakses dari jaringan yang sama
    app.run(host='0.0.0.0', port=5000, debug=True, use_reloader=False)