// Vehicle types and related constants
const vehicleTypes = ['BB', 'KS', 'MP', 'SM', 'TB'];
const vehicleTypeNames = {
    'BB': 'Bus Besar',
    'KS': 'Kendaraan Sedang',
    'MP': 'Motor/Pengendara',
    'SM': 'Sedan/Mobil',
    'TB': 'Truk Besar'
};
const vehicleTypeColors = {
    'BB': 'rgba(239, 68, 68, 0.7)',
    'KS': 'rgba(16, 185, 129, 0.7)',
    'MP': 'rgba(245, 158, 11, 0.7)',
    'SM': 'rgba(59, 130, 246, 0.7)',
    'TB': 'rgba(139, 92, 246, 0.7)'
};
const vehicleTypeBorderColors = {
    'BB': 'rgba(239, 68, 68, 1)',
    'KS': 'rgba(16, 185, 129, 1)',
    'MP': 'rgba(245, 158, 11, 1)',
    'SM': 'rgba(59, 130, 246, 1)',
    'TB': 'rgba(139, 92, 246, 1)'
};

// Chart configuration
const MAX_CHART_POINTS = 30;

// API endpoints
const API_ENDPOINTS = {
    STATUS: '/status',
    DETECTIONS_STREAM: '/detections_stream',
    STATISTICS_STREAM: '/statistics_stream',
    VIDEO_FEED: '/video_feed',
    LOCATIONS: '/api/locations',
    HISTORY: '/api/history',
    HISTORY_VIEW: '/api/history_view_data',
    STATISTICS_SUMMARY: '/api/statistics_summary',
    VEHICLE_DISTRIBUTION: '/api/vehicle_distribution',
    EXPORT: '/api/export',
    CHECK_DATA: '/api/check_data'
};

// Actions
const ACTIONS = {
    PAUSE: '/stop',
    CONTINUE: '/continue',
    END: '/end'
};