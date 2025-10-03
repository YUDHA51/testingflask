# app_state.py
import threading

class AppState:
    """Kelas untuk mengelola state global aplikasi"""
    
    def __init__(self):
        # Threading
        self.lock = threading.Lock()
        self.processing_thread = None
        
        # Sumber video
        self.video_source = None
        self.video_capture = None # BARU: Untuk menyimpan objek cv2.VideoCapture
        
        # Status aplikasi
        self.status = 'idle'  # Status: idle, starting, running, paused, finished
        
        # Konfigurasi lanes
        self.lanes_config = {}
        
        # Frame output untuk streaming
        self.output_frame = None
        
        # Statistik kendaraan
        self.vehicle_stats = {}
        
        # Queue deteksi terbaru untuk frontend
        self.latest_detections_queue = []
        
        # Informasi lokasi
        self.location_id = None
        self.location_name = None
    
    def reset(self):
        """Reset state aplikasi ke kondisi awal"""
        with self.lock:
            if self.video_capture:
                self.video_capture.release() # Pastikan koneksi kamera ditutup saat reset
            
            self.video_source = None
            self.video_capture = None
            self.status = 'idle'
            self.lanes_config.clear()
            self.output_frame = None
            self.vehicle_stats.clear()
            self.latest_detections_queue.clear()
            self.location_id = None
            self.location_name = None
            
    def is_processing(self):
        """Mengecek apakah sedang dalam proses deteksi"""
        return self.processing_thread is not None and self.processing_thread.is_alive()
    
    def get_status(self):
        """Mendapatkan status saat ini"""
        return self.status
    
    def set_status(self, new_status):
        """Mengatur status baru"""
        valid_statuses = ['idle', 'starting', 'running', 'paused', 'finished']
        if new_status in valid_statuses:
            self.status = new_status
        else:
            raise ValueError(f"Status tidak valid: {new_status}. Valid: {valid_statuses}")
    
    def get_vehicle_stats_summary(self):
        """Mendapatkan ringkasan statistik kendaraan"""
        with self.lock:
            summary = {}
            for lane, counts in self.vehicle_stats.items():
                total = sum(counts.values())
                summary[lane] = {
                    'total': total,
                    'details': counts.copy()
                }
            return summary
    
    def get_latest_detections(self, limit=10):
        """Mendapatkan deteksi terbaru dengan limit"""
        with self.lock:
            return list(reversed(self.latest_detections_queue[-limit:]))
    
    def add_detection(self, detection_data):
        """Menambahkan deteksi baru ke queue"""
        with self.lock:
            self.latest_detections_queue.append(detection_data)
            if len(self.latest_detections_queue) > 1000:
                self.latest_detections_queue = self.latest_detections_queue[-500:]