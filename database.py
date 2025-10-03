from datetime import datetime, timedelta
from sqlalchemy import create_engine, Column, String, Float, DateTime, Integer, ForeignKey, Text, func
from sqlalchemy.orm import declarative_base, relationship, sessionmaker
from sqlalchemy.exc import IntegrityError

Base = declarative_base()

class VehicleData(Base):
    __tablename__ = 'vehicle_data'
    id = Column(Integer, primary_key=True, autoincrement=True)
    tracking_id = Column(Integer)
    session_id = Column(String(36))
    vehicle_type = Column(String(50))
    confidence = Column(Float)
    lane = Column(String(50))
    vehicle_image = Column(String(255))
    plate_image_path = Column(String(255))
    timestamp = Column(DateTime, default=datetime.utcnow)
    location_id = Column(Integer, ForeignKey('locations.id'))
    location_name = Column(String(100))

class LaneStatistics(Base):
    __tablename__ = 'lane_statistics'
    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String(36))
    lane = Column(String(50))
    vehicle_type = Column(String(50))
    count = Column(Integer)
    avg_confidence = Column(Float)
    timestamp = Column(DateTime, default=datetime.utcnow)

class Location(Base):
    __tablename__ = 'locations'
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    lanes = relationship("Lane", back_populates="location", cascade="all, delete-orphan")

class Lane(Base):
    __tablename__ = 'lanes'
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(50), nullable=False)
    x1 = Column(Float, nullable=False)
    y1 = Column(Float, nullable=False)
    x2 = Column(Float, nullable=False)
    y2 = Column(Float, nullable=False)
    location_id = Column(Integer, ForeignKey('locations.id'), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    location = relationship("Location", back_populates="lanes")

class VehicleSummary(Base):
    __tablename__ = 'vehicle_summary'
    id = Column(Integer, primary_key=True, autoincrement=True)
    # Timestamp ini menandakan akhir dari periode (misal: 2025-09-30 14:31:00)
    timestamp = Column(DateTime, nullable=False)
    location_id = Column(Integer, ForeignKey('locations.id'), nullable=False)
    # Total kendaraan dalam periode ini
    total_detections = Column(Integer, default=0)
    # Jumlah per kelas kendaraan
    bb_count = Column(Integer, default=0) # Bus Besar
    ks_count = Column(Integer, default=0) # Kendaraan Sedang
    mp_count = Column(Integer, default=0) # Mobil Penumpang
    sm_count = Column(Integer, default=0) # Sepeda Motor
    tb_count = Column(Integer, default=0) # Truk Besar

# Engine dan Session
engine = create_engine('sqlite:///data_kendaraan.db', echo=True)
Session = sessionmaker(bind=engine)

# Buat tabel jika belum ada
Base.metadata.create_all(engine)

class DatabaseManager:
    def __init__(self):
        self.session = Session()
    
    def __del__(self):
        self.session.close()
    
    def get_connection(self):
        return self.session
    
    def save_detection(self, detection_data):
        try:
            vehicle_data = VehicleData(
                tracking_id=detection_data.get('tracking_id'),
                session_id=detection_data.get('session_id', ''),
                vehicle_type=detection_data['vehicle_type'],
                confidence=detection_data['confidence'],
                lane=detection_data['lane'],
                vehicle_image=detection_data.get('vehicle_image', ''),
                plate_image_path=detection_data.get('plate_image', ''),
                timestamp=datetime.fromisoformat(detection_data['timestamp']),
                location_id=detection_data.get('location_id'),
                location_name=detection_data.get('location_name')
            )
            self.session.add(vehicle_data)
            self.session.commit()
            print(f"Saved detection: tracking_id={detection_data.get('tracking_id')}, vehicle_type={detection_data['vehicle_type']}")
            return True
        except Exception as e:
            self.session.rollback()
            print(f"Error saving detection: {e}")
            return False
    
# Di dalam file database.py, class DatabaseManager

    def add_location(self, name, description=""):
        try:
            # Cek dulu apakah lokasi sudah ada
            existing_location = self.session.query(Location).filter_by(name=name).first()
            if existing_location:
                print(f"Location '{name}' already exists.")
                return existing_location # Kembalikan lokasi yang sudah ada

            # Jika tidak ada, buat yang baru
            new_location = Location(name=name, description=description)
            self.session.add(new_location)
            self.session.commit()
            print(f"Successfully added new location: {name}")
            return new_location # Kembalikan lokasi yang baru dibuat
        except Exception as e:
            self.session.rollback()
            print(f"Error handling location: {e}")
            return None
    
    def add_lane(self, lane_data):
        try:
            lane = Lane(
                name=lane_data['name'],
                x1=lane_data['x1'],
                y1=lane_data['y1'],
                x2=lane_data['x2'],
                y2=lane_data['y2'],
                location_id=lane_data['location_id']
            )
            self.session.add(lane)
            self.session.commit()
            print(f"Saved lane: {lane_data['name']} for location_id {lane_data['location_id']}")
            return True
        except Exception as e:
            self.session.rollback()
            print(f"Error adding lane: {e}")
            return False
    
    def get_locations(self):
        try:
            return [{"id": loc.id, "name": loc.name, "description": loc.description} for loc in self.session.query(Location).all()]
        except Exception as e:
            print(f"Error getting locations: {e}")
            return []
    
    def get_lanes(self):
        try:
            return [{"id": lane.id, "name": lane.name, "location_id": lane.location_id} for lane in self.session.query(Lane).all()]
        except Exception as e:
            print(f"Error getting lanes: {e}")
            return []
    
    def get_all_lanes(self):
        return self.get_lanes()
    
# Ganti fungsi get_history_data di database.py

    def get_history_data(self, period='today', location_id='all'):
        try:
            now = datetime.utcnow()
            if period == 'today':
                start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            elif period == 'week':
                start = now - timedelta(days=7)
            elif period == 'month':
                start = now - timedelta(days=30)
            else:
                start = now - timedelta(days=1)
            
            # Query dasar untuk memilih data yang relevan
            base_query = self.session.query(VehicleData).filter(VehicleData.timestamp >= start)
            
            # Terapkan filter lokasi jika dipilih
            if location_id != 'all':
                base_query = base_query.filter(VehicleData.location_id == location_id)
            
            # Subquery untuk melakukan agregasi (ini cara yang lebih handal)
            subquery = base_query.subquery()
            results = self.session.query(
                func.date(subquery.c.timestamp).label('date'),
                func.count(subquery.c.id).label('count')
            ).group_by(func.date(subquery.c.timestamp)).order_by(func.date(subquery.c.timestamp)).all()
            
            labels = [r.date for r in results]
            data = [r.count for r in results]
            
            return {"labels": labels, "data": data}
        except Exception as e:
            print(f"Error getting history data: {e}")
            return {"labels": [], "data": []}

    # Ganti juga dua fungsi lainnya agar konsisten

    def get_vehicle_type_distribution(self, period='today', location_id='all'):
        try:
            now = datetime.utcnow()
            if period == 'today':
                start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            elif period == 'week':
                start = now - timedelta(days=7)
            elif period == 'month':
                start = now - timedelta(days=30)
            else:
                start = now - timedelta(days=1)
            
            base_query = self.session.query(VehicleData).filter(VehicleData.timestamp >= start)
            
            if location_id != 'all':
                base_query = base_query.filter(VehicleData.location_id == location_id)
                
            results = base_query.with_entities(
                VehicleData.vehicle_type,
                func.count(VehicleData.id).label('count')
            ).group_by(VehicleData.vehicle_type).all()
            
            labels = [r.vehicle_type for r in results]
            data = [r.count for r in results]
            
            return {"labels": labels, "data": data}
        except Exception as e:
            print(f"Error getting vehicle distribution: {e}")
            return {"labels": [], "data": []}

    def get_statistics_summary(self, period='today', location_id='all'):
        try:
            now = datetime.utcnow()
            if period == 'today':
                start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            elif period == 'week':
                start = now - timedelta(days=7)
            elif period == 'month':
                start = now - timedelta(days=30)
            else:
                start = now - timedelta(days=1)
            
            query = self.session.query(VehicleData).filter(VehicleData.timestamp >= start)
            
            if location_id != 'all':
                query = query.filter(VehicleData.location_id == location_id)
            
            total = query.count()
            average_conf = query.with_entities(func.avg(VehicleData.confidence)).scalar() or 0
            
            # Query untuk peak hour harus berasal dari query yang sudah difilter
            peak_query = query.with_entities(
                func.strftime('%H', VehicleData.timestamp).label('hour'),
                func.count(VehicleData.id).label('count')
            ).group_by(func.strftime('%H', VehicleData.timestamp)).order_by(func.count(VehicleData.id).desc()).first()
            
            peak = peak_query.count if peak_query else 0
            peak_hour = peak_query.hour if peak_query else '-'
            
            return {
                "total": total,
                "average": round(average_conf, 2),
                "peak": peak,
                "peak_hour": peak_hour
            }
        except Exception as e:
            print(f"Error getting statistics summary: {e}")
            return {"total": 0, "average": 0, "peak": 0, "peak_hour": "-"}
    
    def get_detections(self, start_date=None, end_date=None, lane=None):
        try:
            query = self.session.query(VehicleData)
            
            if start_date:
                query = query.filter(VehicleData.timestamp >= datetime.fromisoformat(start_date))
            if end_date:
                query = query.filter(VehicleData.timestamp <= datetime.fromisoformat(end_date))
            if lane and lane != 'all':
                query = query.filter(VehicleData.lane == lane)
            
            results = query.all()
            return [{
                'tracking_id': d.tracking_id,
                'vehicle_type': d.vehicle_type,
                'confidence': d.confidence,
                'lane': d.lane,
                'vehicle_image': d.vehicle_image,
                'timestamp': d.timestamp.isoformat()
            } for d in results]
        except Exception as e:
            print(f"Error getting detections: {e}")
            return []
        
    def save_summary(self, summary_data):
        """Menyimpan data ringkasan ke tabel vehicle_summary."""
        try:
            summary = VehicleSummary(
                timestamp=summary_data['timestamp'],
                location_id=summary_data['location_id'],
                total_detections=summary_data['total'],
                bb_count=summary_data['details'].get('BB', 0),
                ks_count=summary_data['details'].get('KS', 0),
                mp_count=summary_data['details'].get('MP', 0),
                sm_count=summary_data['details'].get('SM', 0),
                tb_count=summary_data['details'].get('TB', 0)
            )
            self.session.add(summary)
            self.session.commit()
            print(f"Summary saved for timestamp: {summary_data['timestamp']}")
            return True
        except Exception as e:
            self.session.rollback()
            print(f"Error saving summary: {e}")
            return False
    
    def add_sample_data(self):
        try:
            sample_detections = [
                {
                    'tracking_id': 1, 'vehicle_type': 'SM', 'confidence': 0.85, 'lane': 'Lane 1',
                    'vehicle_image': 'sample1.jpg', 'timestamp': datetime.utcnow().isoformat(), 'location_id': 1
                },
                {
                    'tracking_id': 2, 'vehicle_type': 'MP', 'confidence': 0.92, 'lane': 'Lane 2',
                    'vehicle_image': 'sample2.jpg', 'timestamp': (datetime.utcnow() - timedelta(hours=1)).isoformat(), 'location_id': 1
                }
            ]
            for data in sample_detections:
                self.save_detection(data)
            print("Sample data added successfully.")
        except Exception as e:
            print(f"Error adding sample data: {e}")

# Instance global
db = DatabaseManager()