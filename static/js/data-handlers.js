// Data handling functions
document.addEventListener('DOMContentLoaded', () => {
    // Initialize data handlers
    checkDatabaseData();
    loadLocationFilters();
});

// Check database data
async function checkDatabaseData() {
    try {
        const response = await fetch(API_ENDPOINTS.CHECK_DATA);
        const data = await response.json();
        
        console.log("Data di database:", data);
        
        // Show notification about existing data
        if (data.detections_count > 0) {
            showNotification(`Database berisi ${data.detections_count} deteksi kendaraan dari ${data.locations_count} lokasi`, 'info');
        } else {
            showNotification('Database kosong. Silakan jalankan deteksi untuk mengumpulkan data.', 'info');
        }
    } catch (error) {
        console.error('Gagal mengecek data database:', error);
        showNotification('Gagal terhubung ke database', 'error');
    }
}

// Load location filters
async function loadLocationFilters() {
    try {
        console.log('Memuat data lokasi dari database...');
        
        // Try multiple possible endpoints
        const endpoints = ['/api/locations', '/api/get_locations', '/get_locations'];
        let locations = [];
        let success = false;
        
        for (const endpoint of endpoints) {
            try {
                console.log(`Mencoba endpoint: ${endpoint}`);
                const response = await fetch(endpoint);
                
                if (response.ok) {
                    const data = await response.json();
                    console.log(`Respons dari ${endpoint}:`, data);
                    
                    // Handle various response formats
                    if (Array.isArray(data)) {
                        locations = data;
                        success = true;
                        break;
                    } else if (data && data.locations) {
                        locations = data.locations;
                        success = true;
                        break;
                    } else if (data && data.data) {
                        locations = data.data;
                        success = true;
                        break;
                    }
                }
            } catch (error) {
                console.log(`Endpoint ${endpoint} gagal:`, error);
            }
        }
        
        const historyLocationSelect = document.getElementById('historyLocation');
        const exportLocationSelect = document.getElementById('exportLocation');

        // Clear old options (except 'All Locations')
        historyLocationSelect.innerHTML = '<option value="all">Semua Lokasi</option>';
        exportLocationSelect.innerHTML = '<option value="all">Semua Lokasi</option>';

        if (success && locations.length > 0) {
            // Sort locations by name
            locations.sort((a, b) => {
                // Handle various location object formats
                const nameA = a.name || a.location_name || a.nama || '';
                const nameB = b.name || b.location_name || b.nama || '';
                return nameA.localeCompare(nameB);
            });
            
            locations.forEach(location => {
                const option = document.createElement('option');
                // Handle various location ID formats
                option.value = location.id || location.location_id || location._id;
                // Handle various location name formats
                option.textContent = location.name || location.location_name || location.nama || 'Lokasi Tanpa Nama';
                historyLocationSelect.appendChild(option.cloneNode(true));
                exportLocationSelect.appendChild(option);
            });
            
            console.log(`Berhasil memuat ${locations.length} lokasi dari database`);
            showNotification(`Berhasil memuat ${locations.length} lokasi dari database`, 'success');
        } else {
            console.log('Tidak ada lokasi yang ditemukan di database atau semua endpoint gagal');
            showNotification('Tidak ada lokasi yang ditemukan di database', 'info');
        }
    } catch (error) {
        console.error('Gagal memuat filter lokasi:', error);
        showNotification('Gagal memuat filter lokasi dari server', 'error');
    }
}

// Load location filters for history view
async function loadLocationFiltersForHistoryView() {
    try {
        console.log('Memuat data lokasi untuk history view...');
        
        const response = await fetch(API_ENDPOINTS.LOCATIONS);
        if (response.ok) {
            const locations = await response.json();
            console.log('Data lokasi untuk history view:', locations);
            
            const historyViewLocationSelect = document.getElementById('historyViewLocation');
            
            // Clear old options (except 'All Locations')
            historyViewLocationSelect.innerHTML = '<option value="all">Semua Lokasi</option>';
            
            if (locations.length > 0) {
                // Sort locations by name
                locations.sort((a, b) => {
                    const nameA = a.name || a.location_name || a.nama || '';
                    const nameB = b.name || b.location_name || b.nama || '';
                    return nameA.localeCompare(nameB);
                });
                
                locations.forEach(location => {
                    const option = document.createElement('option');
                    option.value = location.id || location.location_id || location._id;
                    option.textContent = location.name || location.location_name || location.nama || 'Lokasi Tanpa Nama';
                    historyViewLocationSelect.appendChild(option);
                });
                
                console.log(`Berhasil memuat ${locations.length} lokasi untuk history view`);
            }
        }
    } catch (error) {
        console.error('Gagal memuat filter lokasi untuk history view:', error);
    }
}

// Load history data
function loadHistoryData() {
    const period = document.getElementById('historyPeriod').value;
    const location = document.getElementById('historyLocation').value;
    
    // For custom period, get dates from input
    let startDate = null;
    let endDate = null;
    if (period === 'custom') {
        startDate = document.getElementById('historyStartDate').value;
        endDate = document.getElementById('historyEndDate').value;
        
        if (!startDate || !endDate) {
            showNotification('Harap pilih tanggal mulai dan selesai untuk periode kustom', 'warning');
            return;
        }
    }
    
    const loadBtn = document.getElementById('loadHistoryBtn');
    const originalContent = loadBtn.innerHTML;
    loadBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Memuat...';
    loadBtn.disabled = true;

    // Create URL for each endpoint based on filters
    const historyUrl = `${API_ENDPOINTS.HISTORY}?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;
    const summaryUrl = `${API_ENDPOINTS.STATISTICS_SUMMARY}?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;
    const distributionUrl = `${API_ENDPOINTS.VEHICLE_DISTRIBUTION}?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;

    // Use Promise.all to call all three APIs in parallel
    Promise.all([
        fetch(historyUrl),
        fetch(summaryUrl),
        fetch(distributionUrl)
    ])
    .then(responses => 
        // Convert all responses to JSON
        Promise.all(responses.map(res => {
            if (!res.ok) {
                throw new Error(`Gagal mengambil data (Status: ${res.status})`);
            }
            return res.json();
        }))
    )
    .then(data => {
        const [historyData, summaryData, distributionData] = data;

        console.log("Data histori dari database:", data);

        // 1. Update Line Chart (Vehicle Volume Trend)
        historyChart.data.labels = historyData.labels;
        historyChart.data.datasets[0].data = historyData.data;
        historyChart.update();

        // 2. Update Summary Statistics Cards
        document.getElementById('historyTotal').textContent = summaryData.total;
        document.getElementById('historyAvg').textContent = summaryData.average;
        document.getElementById('historyPeak').textContent = summaryData.peak;
        document.getElementById('historyPeakHour').textContent = summaryData.peak_hour;

        // 3. Update Donut Chart (Vehicle Type Distribution)
        historyTypeChart.data.labels = distributionData.labels;
        historyTypeChart.data.datasets[0].data = distributionData.data;
        historyTypeChart.update();
        
        showNotification('Data histori berhasil dimuat dari database', 'success');
    })
    .catch(error => {
        console.error('Error saat memuat data histori:', error);
        showNotification(error.message, 'error');
    })
    .finally(() => {
        // Restore button to original state
        loadBtn.innerHTML = originalContent;
        loadBtn.disabled = false;
    });
}

// Load history view data
function loadHistoryViewData() {
    const period = document.getElementById('historyViewPeriod').value;
    const location = document.getElementById('historyViewLocation').value;
    
    let startDate = null;
    let endDate = null;
    
    if (period === 'specific') {
        // Get specific date
        const specificDate = document.getElementById('historyViewSpecificDateInput').value;
        
        if (!specificDate) {
            showNotification('Harap pilih tanggal yang ingin dilihat', 'warning');
            return;
        }
        
        // For specific date, set start and end to the same day
        startDate = specificDate;
        endDate = specificDate; // Backend will handle this as a full day
    } else if (period === 'custom') {
        // Get date range
        startDate = document.getElementById('historyViewStartDate').value;
        endDate = document.getElementById('historyViewEndDate').value;
        
        if (!startDate || !endDate) {
            showNotification('Harap pilih tanggal mulai dan selesai untuk rentang tanggal', 'warning');
            return;
        }
    }
    
    const loadBtn = document.getElementById('loadHistoryViewBtn');
    const originalContent = loadBtn.innerHTML;
    loadBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Memuat...';
    loadBtn.disabled = true;

    // Create URL for new endpoint
    const historyViewUrl = `${API_ENDPOINTS.HISTORY_VIEW}?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;

    fetch(historyViewUrl)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Gagal mengambil data (Status: ${response.status})`);
            }
            return response.json();
        })
        .then(data => {
            console.log("Data histori view:", data);
            
            // Check if data is empty
            const hasData = data.lane_stats && data.lane_stats.length > 0;
            
            if (!hasData) {
                // Show more specific notification
                if (period === 'specific') {
                    const specificDate = document.getElementById('historyViewSpecificDateInput').value;
                    const formattedDate = new Date(specificDate).toLocaleDateString('id-ID', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                    });
                    showNotification(`Tidak ada data yang tersedia untuk tanggal ${formattedDate}`, 'info');
                } else {
                    showNotification('Tidak ada data yang tersedia untuk periode yang dipilih', 'info');
                }
                
                // Reset display
                const tableBody = document.getElementById('historyViewStatisticsTable');
                tableBody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-gray-500">Tidak ada data yang tersedia</td></tr>';
                
                // Reset chart
                if (historyViewVehicleChart) {
                    historyViewVehicleChart.data.labels = vehicleTypes;
                    historyViewVehicleChart.data.datasets[0].data = [0, 0, 0, 0, 0];
                    historyViewVehicleChart.update();
                }
                
                // Reset statistics
                document.getElementById('historyViewMinuteAvg').textContent = '0';
                document.getElementById('historyViewMinutePeak').textContent = '0';
                document.getElementById('historyViewMinutePeakTime').textContent = '-';
                
                document.getElementById('historyViewBbCount').textContent = '0';
                document.getElementById('historyViewKsCount').textContent = '0';
                document.getElementById('historyViewMpCount').textContent = '0';
                document.getElementById('historyViewSmCount').textContent = '0';
                document.getElementById('historyViewTbCount').textContent = '0';
                
                return;
            }
            
            // Update lane statistics table
            const tableBody = document.getElementById('historyViewStatisticsTable');
            tableBody.innerHTML = '';
            
            data.lane_stats.forEach(laneStat => {
                const row = document.createElement('tr');
                row.className = 'border-b hover:bg-gray-50';
                
                let total = 0;
                let cells = `<td class="p-2 font-medium">${laneStat.lane}</td>`;
                
                vehicleTypes.forEach(type => {
                    const count = laneStat[type] || 0;
                    total += count;
                    cells += `<td class="p-2 text-center">${count}</td>`;
                });
                
                cells += `<td class="p-2 text-center font-bold">${total}</td>`;
                row.innerHTML = cells;
                tableBody.appendChild(row);
            });
            
            // Update vehicle distribution chart
            if (data.vehicle_distribution && historyViewVehicleChart) {
                historyViewVehicleChart.data.labels = data.vehicle_distribution.labels;
                historyViewVehicleChart.data.datasets[0].data = data.vehicle_distribution.data;
                historyViewVehicleChart.update();
            }
            
            // Update minute trend chart
            if (data.minute_trend && historyViewMinuteTrendChart) {
                historyViewMinuteTrendChart.data.labels = data.minute_trend.labels;
                historyViewMinuteTrendChart.data.datasets[0].data = data.minute_trend.data;
                historyViewMinuteTrendChart.update();
                
                // Update minute statistics
                if (data.minute_trend.data.length > 0) {
                    const sum = data.minute_trend.data.reduce((a, b) => a + b, 0);
                    const avg = (sum / data.minute_trend.data.length).toFixed(1);
                    document.getElementById('historyViewMinuteAvg').textContent = avg;
                    
                    const peak = Math.max(...data.minute_trend.data);
                    const peakIndex = data.minute_trend.data.indexOf(peak);
                    const peakTime = data.minute_trend.labels[peakIndex] || '-';
                    
                    document.getElementById('historyViewMinutePeak').textContent = peak;
                    document.getElementById('historyViewMinutePeakTime').textContent = peakTime;
                } else {
                    document.getElementById('historyViewMinuteAvg').textContent = '0';
                    document.getElementById('historyViewMinutePeak').textContent = '0';
                    document.getElementById('historyViewMinutePeakTime').textContent = '-';
                }
            }
            
            // Update minute class trend chart
            if (data.minute_class_trend && historyViewMinuteClassTrendChart) {
                historyViewMinuteClassTrendChart.data.labels = data.minute_class_trend.labels;
                
                vehicleTypes.forEach((type, index) => {
                    if (data.minute_class_trend.datasets && data.minute_class_trend.datasets[index]) {
                        historyViewMinuteClassTrendChart.data.datasets[index].data = data.minute_class_trend.datasets[index].data;
                    }
                });
                
                historyViewMinuteClassTrendChart.update();
                
                // Update class statistics
                if (data.class_counts) {
                    document.getElementById('historyViewBbCount').textContent = data.class_counts.BB || 0;
                    document.getElementById('historyViewKsCount').textContent = data.class_counts.KS || 0;
                    document.getElementById('historyViewMpCount').textContent = data.class_counts.MP || 0;
                    document.getElementById('historyViewSmCount').textContent = data.class_counts.SM || 0;
                    document.getElementById('historyViewTbCount').textContent = data.class_counts.TB || 0;
                }
            }
            
            // Show success notification with date information
            if (period === 'specific') {
                const specificDate = document.getElementById('historyViewSpecificDateInput').value;
                const formattedDate = new Date(specificDate).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
                showNotification(`Data histori untuk tanggal ${formattedDate} berhasil dimuat`, 'success');
            } else {
                showNotification('Data histori berhasil dimuat', 'success');
            }
        })
        .catch(error => {
            console.error('Error saat memuat data histori view:', error);
            showNotification(error.message, 'error');
        })
        .finally(() => {
            loadBtn.innerHTML = originalContent;
            loadBtn.disabled = false;
        });
}

// Export data function
function exportData() {
    const format = document.querySelector('input[name="exportFormat"]:checked').value;
    const period = document.getElementById('exportPeriod').value;
    const location = document.getElementById('exportLocation').value;
    
    const confirmBtn = document.getElementById('confirmExportBtn');
    confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Mengekspor...';
    confirmBtn.disabled = true;
    
    // This part now fetches from the backend for export
    const payload = {
        format: format,
        period: period,
        location: location, // Changed from lane to location
        start_date: period === 'custom' ? document.getElementById('exportStartDate').value : null,
        end_date: period === 'custom' ? document.getElementById('exportEndDate').value : null
    };

    fetch(API_ENDPOINTS.EXPORT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(response => {
        if (!response.ok) {
            return response.json().then(err => { throw new Error(err.error || 'Gagal mengekspor data') });
        }
        const disposition = response.headers.get('Content-Disposition');
        const filename = disposition ? disposition.split('filename=')[1] : 'export.data';
        return response.blob().then(blob => ({ blob, filename }));
    })
    .then(({ blob, filename }) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        showNotification(`Data berhasil diekspor sebagai ${filename}`, 'success');
    })
    .catch(error => {
        showNotification(error.message, 'error');
    })
    .finally(() => {
        confirmBtn.innerHTML = 'Export';
        confirmBtn.disabled = false;
        document.getElementById('exportModal').style.display = 'none';
    });
}

// Send POST request function
function sendPostRequest(url, buttonId = null) {
    let button;
    if (buttonId) {
        button = document.getElementById(buttonId);
        button.classList.add('btn-loading');
    }
    
    document.getElementById('refreshIcon').classList.add('fa-spin');
    
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }})
    .then(response => response.ok ? response.json() : Promise.reject(`Error: ${response.status}`))
    .then(data => { if (data.message) showNotification(data.message, 'success'); })
    .catch(error => showNotification(`Gagal mengirim permintaan: ${error}`, 'error'))
    .finally(() => {
        document.getElementById('refreshIcon').classList.remove('fa-spin');
        if (button) button.classList.remove('btn-loading');
    });
}