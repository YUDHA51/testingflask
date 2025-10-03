# routes.py
import cv2
import time
import json
import os
import threading
import tempfile
from datetime import date, datetime, timedelta
from flask import render_template, Response, request, jsonify, url_for
from werkzeug.utils import secure_filename
from database import Lane, Location, VehicleData, db
from config import (
    VIDEO_PATH, CLASS_ABBREVIATIONS, ENABLE_VIDEO_RESIZE, 
    TARGET_VIDEO_WIDTH, TARGET_VIDEO_HEIGHT
)

# Pengaturan env untuk RTSP tetap dipertahankan jika nanti dibutuhkan
os.environ['OPENCV_FFMPEG_CAPTURE_OPTIONS'] = 'rtsp_transport;tcp|timeout;5000000'


def register_routes(app, app_state, detector):
    """Mendaftarkan semua routes ke aplikasi Flask"""

    UPLOAD_FOLDER = 'temp_videos'
    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)

    @app.route('/')
    def setup_page():
        app_state.reset() # Reset state setiap kali kembali ke halaman setup
        return render_template('setup_lanes.html')

    @app.route('/dashboard')
    def dashboard_page():
        return render_template('index.html')

    # --- VIDEO & FRAME ---
    @app.route('/set_video_source', methods=['POST'])
    def set_video_source():
        # Lepaskan koneksi lama jika ada
        if app_state.video_capture:
            app_state.video_capture.release()
            app_state.video_capture = None

        source_type = request.form.get('source_type')
        video_source = None

        if source_type == 'url':
            video_url = request.form.get('url')
            if not video_url: 
                return jsonify({"status": "error", "message": "URL video tidak boleh kosong."}), 400
            video_source = video_url
        elif source_type == 'file':
            if 'video_file' not in request.files: 
                return jsonify({"status": "error", "message": "Tidak ada file yang diunggah."}), 400
            file = request.files['video_file']
            if file.filename == '': 
                return jsonify({"status": "error", "message": "Nama file tidak boleh kosong."}), 400
            if file:
                filename = secure_filename(file.filename)
                save_path = os.path.join(UPLOAD_FOLDER, filename)
                file.save(save_path)
                video_source = save_path
        else:
            return jsonify({"status": "error", "message": "Tipe sumber tidak valid."}), 400
        
        app_state.video_source = video_source
        
        # Coba beberapa backend secara berurutan
        backends = [
            (cv2.CAP_FFMPEG, "FFMPEG"),
            (cv2.CAP_MSMF, "MSMF"),
            (cv2.CAP_ANY, "ANY")
        ]
        
        cap = None
        success = False
        used_backend = ""
        
        for backend_id, backend_name in backends:
            try:
                print(f"Mencoba membuka video dengan backend {backend_name}...")
                cap = cv2.VideoCapture(video_source, backend_id)
                if cap.isOpened():
                    # Coba baca satu frame untuk memastikan video benar-benar bisa dibaca
                    ret, frame = cap.read()
                    if ret:
                        success = True
                        used_backend = backend_name
                        # Kembalikan posisi ke awal
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        break
                    else:
                        cap.release()
            except Exception as e:
                print(f"Error dengan backend {backend_name}: {e}")
                if cap:
                    cap.release()
        
        if not success:
            return jsonify({
                "status": "error", 
                "message": "Gagal membuka sumber video. Pastikan URL/file valid dan codec didukung."
            }), 400
        
        print(f"Berhasil membuka video dengan backend {used_backend}")
        
        # Simpan objek koneksi yang sudah terbuka
        app_state.video_capture = cap
        
        return jsonify({
            "status": "success", 
            "message": f"Sumber video berhasil diterapkan dengan backend {used_backend}."
    })

    @app.route('/get_frame')
    def get_preview_frame():
        # Gunakan koneksi yang sudah ada dari app_state
        if not app_state.video_capture or not app_state.video_capture.isOpened():
            return "Koneksi video belum dibuat atau terputus.", 400
        
        cap = app_state.video_capture
        ret, frame = cap.read()
        
        # JANGAN ditutup dengan cap.release()
        
        if ret:
            frame_resized = cv2.resize(frame, (640, 360))
            _, buffer = cv2.imencode('.jpg', frame_resized)
            return Response(buffer.tobytes(), mimetype='image/jpeg')
            
        return "Gagal membaca frame dari video", 500

    @app.route('/video_feed')
    def video_feed_stream():
        def generate():
            while True:
                with app_state.lock:
                    if app_state.output_frame is None or app_state.status in ['idle', 'starting']:
                        time.sleep(0.1)
                        continue
                    if app_state.status == 'finished': 
                        break
                    yield (b'--frame\r\n'b'Content-Type: image/jpeg\r\n\r\n' + app_state.output_frame + b'\r\n')
                time.sleep(1/30)
        return Response(generate(), mimetype='multipart/x-mixed-replace; boundary=frame')

    # --- KONFIGURASI LANES ---
    @app.route('/save_lanes', methods=['POST'])
    def save_lanes_config():
        if not app_state.video_capture:
            return jsonify({"status": "error", "message": "Sumber video belum diatur. Silakan atur di Langkah 1."}), 400
        
        data = request.get_json()
        lanes_data = data.get('lanes', {})
        location = None
        
        if 'location_id' in data:
            location_id = int(data['location_id'])
            location = db.session.query(Location).get(location_id)
            if not location: 
                return jsonify({"status": "error", "message": "Lokasi yang dipilih tidak ditemukan."}), 404
        elif 'new_location_name' in data:
            location_name = data['new_location_name'].strip()
            if not location_name: 
                return jsonify({"status": "error", "message": "Nama lokasi baru wajib diisi."}), 400
            location = db.add_location(location_name, data.get('description', ''))
            if not location: 
                return jsonify({"status": "error", "message": f"Gagal memproses lokasi '{location_name}'."}), 500
        else:
            return jsonify({"status": "error", "message": "Tidak ada informasi lokasi yang dikirim."}), 400

        app_state.location_id = location.id
        app_state.location_name = location.name
        db.session.query(Lane).filter_by(location_id=location.id).delete()
        db.session.commit()
        
        # Ambil dimensi dari koneksi yang sudah ada
        original_width = int(app_state.video_capture.get(cv2.CAP_PROP_FRAME_WIDTH))
        original_height = int(app_state.video_capture.get(cv2.CAP_PROP_FRAME_HEIGHT))
        
        print("=" * 60)
        print("SCALING KOORDINAT LANES")
        print(f"Video asli: {original_width}x{original_height}")
        print(f"Preview (frontend): 640x360")
        
        # Scale dari preview (640x360) ke resolusi yang digunakan untuk deteksi
        if ENABLE_VIDEO_RESIZE:
            # Lanes harus di-scale ke TARGET resolution
            scale_x = TARGET_VIDEO_WIDTH / 640.0
            scale_y = TARGET_VIDEO_HEIGHT / 360.0
            print(f"Target deteksi: {TARGET_VIDEO_WIDTH}x{TARGET_VIDEO_HEIGHT}")
            print(f"Scale factor: X={scale_x:.4f}, Y={scale_y:.4f}")
        else:
            # Lanes harus di-scale ke original resolution
            scale_x = original_width / 640.0
            scale_y = original_height / 360.0
            print(f"Target deteksi: Original ({original_width}x{original_height})")
            print(f"Scale factor: X={scale_x:.4f}, Y={scale_y:.4f}")
        print("=" * 60)

        app_state.lanes_config.clear()
        for name, coords in lanes_data.items():
            scaled_coords = [
                [int(coords[0][0] * scale_x), int(coords[0][1] * scale_y)], 
                [int(coords[1][0] * scale_x), int(coords[1][1] * scale_y)]
            ]
            app_state.lanes_config[name] = scaled_coords
            print(f"Lane '{name}': Preview {coords} -> Scaled {scaled_coords}")
            
            lane_data = {
                'name': name, 
                'x1': scaled_coords[0][0], 
                'y1': scaled_coords[0][1], 
                'x2': scaled_coords[1][0], 
                'y2': scaled_coords[1][1], 
                'location_id': location.id
            }
            if not db.add_lane(lane_data): 
                print(f"Gagal menyimpan lane: {name}")
        
        if not app_state.is_processing():
            app_state.status = 'starting'
            app_state.vehicle_stats.clear()
            app_state.latest_detections_queue.clear()
            
            def detection_wrapper():
                app_state.set_status('running')
                # Teruskan OBJEK koneksi, bukan URL
                detector.run_detection(
                    app_state, app_state.video_capture, app_state.lanes_config, 
                    app_state.vehicle_stats, app_state.latest_detections_queue, 
                    app_state.location_id, app_state.location_name, app_state.lock,
                    lambda frame: setattr(app_state, 'output_frame', frame)
                )
                app_state.set_status('finished')
            
            app_state.processing_thread = threading.Thread(target=detection_wrapper, daemon=True)
            app_state.processing_thread.start()

        return jsonify({"status": "success", "redirect": url_for('dashboard_page')})
    
    # --- STREAMING DATA ---
    @app.route('/status')
    def status_stream():
        def generate():
            last_status = None
            while True:
                if app_state.status != last_status:
                    last_status = app_state.status
                    yield f"data: {app_state.status}\n\n"
                if app_state.status == 'finished':
                    break
                time.sleep(1)
        return Response(generate(), mimetype='text/event-stream')

    @app.route('/detections_stream')
    def detections_data_stream():
        def generate():
            last_sent_count = 0
            while True:
                with app_state.lock:
                    if len(app_state.latest_detections_queue) > last_sent_count:
                        new_detections = app_state.latest_detections_queue[last_sent_count:]
                        last_sent_count = len(app_state.latest_detections_queue)
                        for detection in new_detections:
                            yield f"data: {json.dumps(detection)}\n\n"
                if app_state.status == 'finished':
                    break
                time.sleep(0.1)
        return Response(generate(), mimetype='text/event-stream')

    @app.route('/statistics_stream')
    def statistics_data_stream():
        def generate():
            last_stats_str = ""
            while True:
                with app_state.lock:
                    flat_stats = []
                    for lane, counts in app_state.vehicle_stats.items():
                        for v_type, count in counts.items():
                            flat_stats.append({"lane": lane, "vehicle_type": v_type, "count": count})
                    
                    current_stats_str = json.dumps(flat_stats)
                    if current_stats_str != last_stats_str:
                        last_stats_str = current_stats_str
                        yield f"data: {current_stats_str}\n\n"
                
                if app_state.status == 'finished':
                    break
                time.sleep(2)
        return Response(generate(), mimetype='text/event-stream')

    # --- KONTROL APLIKASI ---
    @app.route('/stop', methods=['POST'])
    def stop_stream():
        if app_state.status == 'running': 
            app_state.status = 'paused'
        return jsonify({"status": "paused"})

    @app.route('/continue', methods=['POST'])
    def continue_stream():
        if app_state.status == 'paused': 
            app_state.status = 'running'
        return jsonify({"status": "running"})

    @app.route('/end', methods=['POST'])
    def end_stream():
        app_state.status = 'finished'
        return jsonify({"status": "finished"})

    # --- API ENDPOINTS ---
    @app.route('/api/locations', methods=['GET'])
    def get_locations():
        try:
            locations = db.get_locations()
            return jsonify(locations)
        except Exception as e:
            print(f"Error getting locations: {e}")
            return jsonify({"error": "Failed to get locations"}), 500

    @app.route('/api/lanes', methods=['GET'])
    def get_all_lanes():
        try:
            lanes = db.get_all_lanes()
            return jsonify(lanes)
        except Exception as e:
            print(f"Error getting lanes: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/history', methods=['GET'])
    def get_history_data():
        period = request.args.get('period', 'today')
        location_id = request.args.get('location', 'all')
        try:
            history_data = db.get_history_data(period, location_id)
            return jsonify(history_data)
        except Exception as e:
            print(f"Error getting history data: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/vehicle_distribution', methods=['GET'])
    def get_vehicle_distribution():
        period = request.args.get('period', 'today')
        location_id = request.args.get('location', 'all')
        try:
            distribution_data = db.get_vehicle_type_distribution(period, location_id)
            return jsonify(distribution_data)
        except Exception as e:
            print(f"Error getting vehicle distribution: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/statistics_summary', methods=['GET'])
    def get_statistics_summary():
        period = request.args.get('period', 'today')
        location_id = request.args.get('location', 'all')
        try:
            summary_data = db.get_statistics_summary(period, location_id)
            return jsonify(summary_data)
        except Exception as e:
            print(f"Error getting statistics summary: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/statistics')
    def api_get_statistics():
        with app_state.lock:
            flat_stats = []
            for lane, counts in app_state.vehicle_stats.items():
                for v_type, count in counts.items():
                    flat_stats.append({"lane": lane, "vehicle_type": v_type, "count": count})
            return jsonify(flat_stats)

    @app.route('/api/detections')
    def api_get_detections():
        with app_state.lock:
            return jsonify(list(reversed(app_state.latest_detections_queue)))

    @app.route('/api/check_data', methods=['GET'])
    def check_data():
        try:
            with db.get_connection() as conn:
                cursor = conn.cursor()
                
                cursor.execute("SELECT COUNT(*) as count FROM vehicle_data")
                detections_count = cursor.fetchone()['count']
                
                cursor.execute("SELECT COUNT(*) as count FROM locations")
                locations_count = cursor.fetchone()['count']
                
                cursor.execute("SELECT COUNT(*) as count FROM lanes")
                lanes_count = cursor.fetchone()['count']
                
                cursor.execute("SELECT MIN(timestamp) as min_date, MAX(timestamp) as max_date FROM vehicle_data")
                date_range = cursor.fetchone()
                
                return jsonify({
                    "detections_count": detections_count,
                    "locations_count": locations_count,
                    "lanes_count": lanes_count,
                    "date_range": date_range
                })
        except Exception as e:
            print(f"Error checking data: {e}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/add_sample_data', methods=['POST'])
    def add_sample_data():
        try:
            db.add_sample_data()
            return jsonify({"message": "Data contoh berhasil ditambahkan"})
        except Exception as e:
            print(f"Error adding sample data: {e}")
            return jsonify({"error": str(e)}), 500

    # --- EXPORT DATA ---
    @app.route('/api/export', methods=['POST'])
    def export_data():
        data = request.json
        format_type = data.get('format', 'csv')
        period = data.get('period', 'today')
        lane = data.get('lane', 'all')
        start_date = data.get('start_date')
        end_date = data.get('end_date')
        
        try:
            detections = db.get_detections(
                start_date=start_date,
                end_date=end_date,
                lane=lane if lane != 'all' else None
            )
            
            if not detections:
                return jsonify({"error": "No data found for the selected criteria"}), 404
            
            export_data = []
            for detection in detections:
                export_data.append({
                    'ID Tracking': detection['tracking_id'],
                    'Tipe Kendaraan': detection['vehicle_type'],
                    'Confidence': detection['confidence'],
                    'Jalur': detection['lane'] or '-',
                    'Waktu': detection['timestamp']
                })
            
            today = date.today().strftime('%Y%m%d')
            filename = f"vehicle_detections_{today}"
            
            if format_type == 'csv':
                import csv
                import io
                
                output = io.StringIO()
                writer = csv.DictWriter(output, fieldnames=export_data[0].keys())
                writer.writeheader()
                writer.writerows(export_data)
                
                return Response(
                    output.getvalue(),
                    mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename={filename}.csv'}
                )
            else:
                import xlsxwriter
                
                with tempfile.NamedTemporaryFile(delete=False, suffix='.xlsx') as tmp:
                    workbook = xlsxwriter.Workbook(tmp.name)
                    worksheet = workbook.add_worksheet('Deteksi Kendaraan')
                    
                    headers = list(export_data[0].keys())
                    for col, header in enumerate(headers):
                        worksheet.write(0, col, header)
                    
                    for row, data_row in enumerate(export_data, start=1):
                        for col, value in enumerate(data_row.values()):
                            worksheet.write(row, col, value)
                    
                    workbook.close()
                    
                    with open(tmp.name, 'rb') as f:
                        file_data = f.read()
                    
                    os.unlink(tmp.name)
                    
                    return Response(
                        file_data,
                        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        headers={'Content-Disposition': f'attachment; filename={filename}.xlsx'}
                    )
        
        except Exception as e:
            print(f"Error exporting data: {e}")
            return jsonify({"error": str(e)}), 500
        
    @app.route('/api/history_view_data', methods=['GET'])
    def get_history_view_data():
        period = request.args.get('period', 'specific')
        location_id = request.args.get('location', 'all')
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        
        try:
            # Tentukan rentang tanggal berdasarkan periode
            now = datetime.utcnow()
            
            if period == 'specific' and start_date:
                # Untuk tanggal tertentu, mulai dari awal hari sampai akhir hari
                start = datetime.strptime(start_date, '%Y-%m-%d')
                start = start.replace(hour=0, minute=0, second=0, microsecond=0)
                end = start.replace(hour=23, minute=59, second=59, microsecond=999999)
            elif period == 'custom' and start_date and end_date:
                # Untuk rentang tanggal
                start = datetime.strptime(start_date, '%Y-%m-%d')
                end = datetime.strptime(end_date, '%Y-%m-%d')
                # Set end to end of day
                end = end.replace(hour=23, minute=59, second=59, microsecond=999999)
            else:
                # Default: hari ini
                start = now.replace(hour=0, minute=0, second=0, microsecond=0)
                end = now
            
            print(f"Periode: {period}, Start: {start}, End: {end}")
            
            # Query dasar untuk memilih data yang relevan
            base_query = db.session.query(VehicleData).filter(
                VehicleData.timestamp >= start,
                VehicleData.timestamp <= end
            )
            
            # Terapkan filter lokasi jika dipilih
            if location_id != 'all':
                base_query = base_query.filter(VehicleData.location_id == location_id)
            
            # Ambil semua deteksi dalam rentang waktu
            detections = base_query.all()
            
            print(f"Jumlah deteksi ditemukan: {len(detections)}")
            
            # Filter tambahan untuk memastikan tanggalnya sesuai (khusus untuk periode 'specific')
            if period == 'specific' and start_date:
                # Format tanggal yang diharapkan: YYYY-MM-DD
                expected_date = start_date
                filtered_detections = []
                
                for detection in detections:
                    # Format timestamp ke string YYYY-MM-DD
                    detection_date = detection.timestamp.strftime('%Y-%m-%d')
                    if detection_date == expected_date:
                        filtered_detections.append(detection)
                
                detections = filtered_detections
                print(f"Setelah filter tanggal, jumlah deteksi: {len(detections)}")
            
            # 1. Statistik per Jalur
            lane_stats = {}
            for detection in detections:
                lane = detection.lane or 'Unknown'
                if lane not in lane_stats:
                    lane_stats[lane] = {
                        'BB': 0, 'KS': 0, 'MP': 0, 'SM': 0, 'TB': 0
                    }
                lane_stats[lane][detection.vehicle_type] += 1
            
            # Format untuk frontend
            lane_stats_list = []
            for lane, counts in lane_stats.items():
                lane_stats_list.append({
                    'lane': lane,
                    'BB': counts['BB'],
                    'KS': counts['KS'],
                    'MP': counts['MP'],
                    'SM': counts['SM'],
                    'TB': counts['TB']
                })
            
            # 2. Distribusi Kendaraan
            vehicle_distribution = {
                'labels': ['BB', 'KS', 'MP', 'SM', 'TB'],
                'data': [0, 0, 0, 0, 0]
            }
            
            class_counts = {'BB': 0, 'KS': 0, 'MP': 0, 'SM': 0, 'TB': 0}
            
            for detection in detections:
                vehicle_type = detection.vehicle_type
                if vehicle_type in class_counts:
                    class_counts[vehicle_type] += 1
            
            vehicle_distribution['data'] = [
                class_counts['BB'],
                class_counts['KS'],
                class_counts['MP'],
                class_counts['SM'],
                class_counts['TB']
            ]
            
            # 3. Tren Deteksi per Menit
            minute_stats = {}
            for detection in detections:
                # Format timestamp ke menit
                minute_key = detection.timestamp.strftime('%Y-%m-%d %H:%M')
                
                if minute_key not in minute_stats:
                    minute_stats[minute_key] = 0
                
                minute_stats[minute_key] += 1
            
            # Urutkan berdasarkan waktu
            sorted_minutes = sorted(minute_stats.keys())
            
            minute_trend = {
                'labels': sorted_minutes,
                'data': [minute_stats[minute] for minute in sorted_minutes]
            }
            
            # 4. Tren Deteksi per Menit per Kelas
            minute_class_stats = {}
            for detection in detections:
                minute_key = detection.timestamp.strftime('%Y-%m-%d %H:%M')
                
                if minute_key not in minute_class_stats:
                    minute_class_stats[minute_key] = {
                        'BB': 0, 'KS': 0, 'MP': 0, 'SM': 0, 'TB': 0
                    }
                
                minute_class_stats[minute_key][detection.vehicle_type] += 1
            
            # Format untuk frontend
            minute_class_trend = {
                'labels': sorted_minutes,
                'datasets': []
            }
            
            for vehicle_type in ['BB', 'KS', 'MP', 'SM', 'TB']:
                dataset = {
                    'label': vehicle_type,
                    'data': [minute_class_stats[minute][vehicle_type] for minute in sorted_minutes]
                }
                minute_class_trend['datasets'].append(dataset)
            
            return jsonify({
                'lane_stats': lane_stats_list,
                'vehicle_distribution': vehicle_distribution,
                'minute_trend': minute_trend,
                'minute_class_trend': minute_class_trend,
                'class_counts': class_counts
            })
        
        except Exception as e:
            print(f"Error getting history view data: {e}")
            return jsonify({"error": str(e)}), 500