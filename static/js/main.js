// Global variables
let detectionCount = 0;
let startTime = Date.now();
let totalVehiclesCount = 0;
let activeLanesCount = 0;
let currentStatus = 'starting';
let allDetections = [];
let allLanes = new Set();

// Variables for tracking per minute
let detectionsThisMinute = 0;
let detectionsPerClassThisMinute = {
    'BB': 0,
    'KS': 0,
    'MP': 0,
    'SM': 0,
    'TB': 0
};
let minuteChartUpdater = null;
let peakCount = 0;
let peakTime = '-';

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    // Update timestamp
    updateTimestamp();
    setInterval(updateTimestamp, 1000);
    
    // Initialize event sources
    initializeEventSources();
});

// Update timestamp
function updateTimestamp() {
    const now = new Date();
    document.getElementById('timestamp').textContent = now.toLocaleTimeString('id-ID');
    document.getElementById('lastUpdate').textContent = now.toLocaleTimeString('id-ID');
}

// Initialize event sources
function initializeEventSources() {
    // Status event source
    const statusSource = new EventSource(API_ENDPOINTS.STATUS);
    statusSource.onmessage = function(event) {
        if (event.data === 'finished') {
            statusSource.close();
            detectionsSource.close();
            statisticsSource.close();
            // Stop interval update chart
            if (minuteChartUpdater) {
                clearInterval(minuteChartUpdater);
                minuteChartUpdater = null;
            }
            showNotification('Proses deteksi telah selesai. Server akan shutdown.', 'info');
        }

        const status = event.data;
        currentStatus = status;
        const statusText = document.getElementById('systemStatus');
        const statusIndicator = document.getElementById('statusIndicator');
        const videoFeed = document.getElementById('videoFeed'); // Get video feed element

        statusText.textContent = status.charAt(0).toUpperCase() + status.slice(1);
        statusText.className = `text-lg font-bold mt-1 status-${status}`;

        statusIndicator.className = 'p-3 rounded-full';
        if (status === 'running') {
            statusIndicator.classList.add('bg-green-500', 'pulse-animation');
            // If status is running and video source is NOT video_feed, restore to video_feed
            if (!videoFeed.src.includes('/video_feed')) {
            // Add timestamp to prevent browser from using old cached image
            videoFeed.src = '/video_feed?' + new Date().getTime(); 
            }
            // Start interval update chart if not exists
            if (!minuteChartUpdater) {
                minuteChartUpdater = setInterval(updateMinuteTrendChart, 60000);
            }
        } else if (status === 'paused') {
            statusIndicator.classList.add('bg-yellow-500');
            statusIndicator.classList.remove('pulse-animation');
            // Stop interval update chart
            if (minuteChartUpdater) {
                clearInterval(minuteChartUpdater);
                minuteChartUpdater = null;
            }
        } else if (status === 'starting') {
            statusIndicator.classList.add('bg-blue-500', 'pulse-animation');
        } else if (status === 'finished') {
            statusIndicator.classList.add('bg-red-500');
            statusIndicator.classList.remove('pulse-animation');
        }

        const [pauseBtn, continueBtn, endBtn] = [
            document.getElementById('pauseBtn'), 
            document.getElementById('continueBtn'), 
            document.getElementById('endBtn')
        ];
        pauseBtn.classList.toggle('hidden', status !== 'running');
        continueBtn.classList.toggle('hidden', status !== 'paused');
        endBtn.disabled = (status === 'finished');
    };
    
    statusSource.onerror = () => {
        showNotification('Koneksi status stream terputus. Silakan refresh halaman.', 'error');
    };

    // Detections event source
    const detectionsSource = new EventSource(API_ENDPOINTS.DETECTIONS_STREAM);
    detectionsSource.onmessage = function(event) {
        try {
            const detection = JSON.parse(event.data);
            allDetections.push(detection);
            if (detection.lane) allLanes.add(detection.lane);
            
            const tableBody = document.getElementById('detectionsTable');
            const row = document.createElement('tr');
            row.className = 'border-b hover:bg-gray-50';
            
            let vehicleIcon = '';
            switch(detection.vehicle_type) {
                case 'BB': vehicleIcon = '<i class="fas fa-bus text-blue-600"></i>'; break;
                case 'KS': vehicleIcon = '<i class="fas fa-car-side text-green-600"></i>'; break;
                case 'MP': vehicleIcon = '<i class="fas fa-car text-purple-600"></i>'; break;
                case 'SM': vehicleIcon = '<i class="fas fa-motorcycle text-yellow-600"></i>'; break;
                case 'TB': vehicleIcon = '<i class="fas fa-truck text-red-600"></i>'; break;
            }
            
            row.innerHTML = `
                <td class="p-2">${detection.id}</td>
                <td class="p-2">${vehicleIcon} ${detection.vehicle_type}</td>
                <td class="p-2">
                    <div class="w-full bg-gray-200 rounded-full h-2.5">
                        <div class="bg-blue-600 h-2.5 rounded-full" style="width: ${detection.confidence * 100}%"></div>
                    </div>
                    <span class="text-xs">${(detection.confidence * 100).toFixed(0)}%</span>
                </td>
                <td class="p-2">
                    <span class="bg-indigo-100 text-indigo-800 text-xs font-medium px-2.5 py-0.5 rounded">
                        ${detection.lane || '-'}
                    </span>
                </td>
                <td class="p-2">
                    <img src="/static/images/vehicles/${detection.vehicle_image}" alt="Vehicle" 
                         class="w-16 h-12 object-cover rounded" />
                </td>
                <td class="p-2 text-xs">
                    ${new Date(detection.timestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
                </td>
            `;
            
            tableBody.prepend(row);
            tableBody.parentNode.scrollTop = 0;
            
            totalVehiclesCount++;
            detectionsThisMinute++; // Add to per minute counter
            detectionsPerClassThisMinute[detection.vehicle_type]++; // Add to per class counter
            
            // Update per class counters
            document.getElementById('bbCount').textContent = detectionsPerClassThisMinute['BB'];
            document.getElementById('ksCount').textContent = detectionsPerClassThisMinute['KS'];
            document.getElementById('mpCount').textContent = detectionsPerClassThisMinute['MP'];
            document.getElementById('smCount').textContent = detectionsPerClassThisMinute['SM'];
            document.getElementById('tbCount').textContent = detectionsPerClassThisMinute['TB'];
            
            document.getElementById('totalVehicles').textContent = totalVehiclesCount;
            document.getElementById('detectionRate').textContent = detectionsThisMinute;
            
            const elapsedMinutes = (Date.now() - startTime) / 60000;
            const rate = elapsedMinutes > 0 ? Math.round(++detectionCount / elapsedMinutes) : 0;
        } catch (e) { 
            console.error('Error parsing detection data:', e); 
        }
    };
    
    detectionsSource.onerror = () => {
        showNotification('Koneksi deteksi stream terputus. Silakan refresh halaman.', 'error');
    };

    // Statistics event source
    const statisticsSource = new EventSource(API_ENDPOINTS.STATISTICS_STREAM);
    statisticsSource.onmessage = function(event) {
        try {
            const stats = JSON.parse(event.data);
            const lanes = {};
            stats.forEach(stat => {
                if (!lanes[stat.lane]) {
                    lanes[stat.lane] = { 
                        total: 0, 
                        ...Object.fromEntries(vehicleTypes.map(vt => [vt, 0])) 
                    };
                }
                lanes[stat.lane][stat.vehicle_type] = stat.count;
            });
            
            const tableBody = document.getElementById('statisticsTable');
            tableBody.innerHTML = '';
            document.getElementById('activeLanes').textContent = Object.keys(lanes).length;
            
            Object.keys(lanes).sort().forEach(laneName => {
                const counts = lanes[laneName];
                const total = vehicleTypes.reduce(
                    (sum, vt) => sum + (counts[vt] || 0), 0
                );
                const row = document.createElement('tr');
                row.className = 'border-b hover:bg-gray-50';
                row.innerHTML = `
                    <td class="p-2 font-medium">${laneName}</td> 
                    ${vehicleTypes.map(vt => `<td class="p-2 text-center">${counts[vt] || 0}</td>`).join('')} 
                    <td class="p-2 text-center font-bold">${total}</td>
                `;
                tableBody.appendChild(row);
            });

            const totalCounts = Object.fromEntries(
                vehicleTypes.map(vt => [vt, 0])
            );
            stats.forEach(stat => totalCounts[stat.vehicle_type] += stat.count);
            vehicleChart.data.datasets[0].data = vehicleTypes.map(
                vt => totalCounts[vt] || 0
            );
            vehicleChart.update();
        } catch (e) { 
            console.error('Error parsing statistics data:', e); 
        }
    };
    
    statisticsSource.onerror = () => {
        showNotification('Koneksi statistik stream terputus. Silakan refresh halaman.', 'error');
    };
}