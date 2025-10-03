let vehicleChart = null;
let historyChart = null;
let historyTypeChart = null;
let minuteTrendChart = null;
let minuteClassTrendChart = null;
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

let detectionCount = 0;
let startTime = Date.now();
let totalVehiclesCount = 0;
let activeLanesCount = 0;
let currentStatus = 'starting';
let allDetections = [];
let allLanes = new Set();

// Variabel untuk tracking per menit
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
const MAX_CHART_POINTS = 30;

// Update timestamp
function updateTimestamp() {
  const now = new Date();
  document.getElementById('timestamp').textContent = now.toLocaleTimeString('id-ID');
  document.getElementById('lastUpdate').textContent = now.toLocaleTimeString('id-ID');
}
setInterval(updateTimestamp, 1000);
updateTimestamp();

// Fungsi untuk memperbarui chart tren per menit
function updateMinuteTrendChart() {
  if (!minuteTrendChart || !minuteClassTrendChart) return;
  
  const now = new Date();
  const label = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  
  // Update total trend chart
  minuteTrendChart.data.labels.push(label);
  minuteTrendChart.data.datasets[0].data.push(detectionsThisMinute);
  
  // Update per class trend chart
  minuteClassTrendChart.data.labels.push(label);
  vehicleTypes.forEach((type, index) => {
    minuteClassTrendChart.data.datasets[index].data.push(detectionsPerClassThisMinute[type]);
  });
  
  // Update peak information
  if (detectionsThisMinute > peakCount) {
    peakCount = detectionsThisMinute;
    peakTime = label;
  }
  
  // Batasi jumlah data points
  if (minuteTrendChart.data.labels.length > MAX_CHART_POINTS) {
    minuteTrendChart.data.labels.shift();
    minuteTrendChart.data.datasets[0].data.shift();
    
    minuteClassTrendChart.data.labels.shift();
    vehicleTypes.forEach((type, index) => {
      minuteClassTrendChart.data.datasets[index].data.shift();
    });
  }
  
  minuteTrendChart.update();
  minuteClassTrendChart.update();
  
  // Update statistics
  const data = minuteTrendChart.data.datasets[0].data;
  if (data.length > 0) {
    // Calculate average
    const sum = data.reduce((a, b) => a + b, 0);
    const avg = (sum / data.length).toFixed(1);
    document.getElementById('minuteAvg').textContent = avg;
    
    // Update peak information
    document.getElementById('minutePeak').textContent = peakCount;
    document.getElementById('minutePeakTime').textContent = peakTime;
  } else {
    document.getElementById('minuteAvg').textContent = '0';
    document.getElementById('minutePeak').textContent = '0';
    document.getElementById('minutePeakTime').textContent = '-';
  }
  
  // Reset counter untuk menit berikutnya
  detectionsThisMinute = 0;
  vehicleTypes.forEach(type => {
    detectionsPerClassThisMinute[type] = 0;
  });
  
  document.getElementById('detectionRate').textContent = detectionsThisMinute;
}

// Show notification function
function showNotification(message, type = 'info') {
  const container = document.getElementById('notificationContainer');
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  container.appendChild(notification);
  
  // Trigger animation
  setTimeout(() => {
    notification.classList.add('show');
  }, 10);
  
  // Remove notification after 3 seconds
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => {
      container.removeChild(notification);
    }, 300);
  }, 3000);
}

// Tab switching function
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  document.querySelectorAll('.tab-button').forEach(button => {
    button.classList.remove('active');
  });
  document.getElementById(`${tabName}-tab`).classList.add('active');
  event.target.classList.add('active');
  
  if (tabName === 'history') {
    // Panggil ulang fungsi untuk memuat daftar lokasi
    loadLocationFilters();
    
    // Inisialisasi chart jika belum ada
    if (!historyChart) {
      initializeHistoryChart();
    }
  }
}

// Initialize history chart
function initializeHistoryChart() {
  const ctx = document.getElementById('historyChart').getContext('2d');
  historyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Volume Kendaraan',
        data: [],
        borderColor: 'rgb(99, 102, 241)',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true, title: { display: true, text: 'Jumlah Kendaraan' } },
        x: { title: { display: true, text: 'Waktu' } }
      },
      plugins: { legend: { display: false }, title: { display: true, text: 'Tren Volume Kendaraan' } }
    }
  });
  
  const typeCtx = document.getElementById('historyTypeChart').getContext('2d');
  historyTypeChart = new Chart(typeCtx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: ['rgba(255, 99, 132, 0.7)', 'rgba(54, 162, 235, 0.7)', 'rgba(255, 206, 86, 0.7)', 'rgba(75, 192, 192, 0.7)', 'rgba(153, 102, 255, 0.7)'],
        borderColor: ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(255, 206, 86, 1)', 'rgba(75, 192, 192, 1)', 'rgba(153, 102, 255, 1)'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'right' }, title: { display: true, text: 'Distribusi Jenis Kendaraan' } }
    }
  });
  
  // Load initial history data for today
  loadHistoryData();
}

// =========================================================================
// >> FUNGSI YANG DIPERBARUI UNTUK MENGAMBIL DATA DARI DATABASE BERDASARKAN LOKASI <<
// =========================================================================
function loadHistoryData() {
  const period = document.getElementById('historyPeriod').value;
  const location = document.getElementById('historyLocation').value;
  
  // Untuk periode custom, ambil tanggal dari input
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

  // Buat URL untuk setiap endpoint berdasarkan filter
  const historyUrl = `/api/history?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;
  const summaryUrl = `/api/statistics_summary?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;
  const distributionUrl = `/api/vehicle_distribution?period=${period}&location=${location}${startDate ? `&start_date=${startDate}` : ''}${endDate ? `&end_date=${endDate}` : ''}`;

  // Gunakan Promise.all untuk memanggil ketiga API secara paralel
  Promise.all([
      fetch(historyUrl),
      fetch(summaryUrl),
      fetch(distributionUrl)
  ])
  .then(responses => 
      // Ubah semua respons menjadi JSON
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

      // 1. Update Grafik Garis (Tren Volume Kendaraan)
      historyChart.data.labels = historyData.labels;
      historyChart.data.datasets[0].data = historyData.data;
      historyChart.update();

      // 2. Update Kartu Statistik Ringkasan
      document.getElementById('historyTotal').textContent = summaryData.total;
      document.getElementById('historyAvg').textContent = summaryData.average;
      document.getElementById('historyPeak').textContent = summaryData.peak;
      document.getElementById('historyPeakHour').textContent = summaryData.peak_hour;

      // 3. Update Grafik Donat (Distribusi Tipe Kendaraan)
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
      // Kembalikan tombol ke keadaan semula
      loadBtn.innerHTML = originalContent;
      loadBtn.disabled = false;
  });
}

// =========================================================================
// >> FUNGSI BARU UNTUK MENGAMBIL DAFTAR LOKASI DARI DATABASE <<
// =========================================================================
async function loadLocationFilters() {
  try {
      console.log('Memuat data lokasi dari database...');
      
      // Coba beberapa endpoint yang mungkin tersedia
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
                  
                  // Handle berbagai format respons yang mungkin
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

      // Kosongkan pilihan lama (kecuali 'Semua Lokasi')
      historyLocationSelect.innerHTML = '<option value="all">Semua Lokasi</option>';
      exportLocationSelect.innerHTML = '<option value="all">Semua Lokasi</option>';

      if (success && locations.length > 0) {
          // Urutkan lokasi berdasarkan nama
          locations.sort((a, b) => {
              // Handle berbagai format objek lokasi
              const nameA = a.name || a.location_name || a.nama || '';
              const nameB = b.name || b.location_name || b.nama || '';
              return nameA.localeCompare(nameB);
          });
          
          locations.forEach(location => {
              const option = document.createElement('option');
              // Handle berbagai format ID lokasi
              option.value = location.id || location.location_id || location._id;
              // Handle berbagai format nama lokasi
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

// Export data functions
document.getElementById('exportBtn').addEventListener('click', function() {
  document.getElementById('exportModal').style.display = 'block';
});

document.querySelectorAll('.close-modal').forEach(element => {
  element.addEventListener('click', function() {
    document.getElementById('exportModal').style.display = 'none';
  });
});

document.getElementById('exportPeriod').addEventListener('change', function() {
  document.getElementById('exportCustomDateRange').classList.toggle('hidden', this.value !== 'custom');
});

document.getElementById('historyPeriod').addEventListener('change', function() {
  const isCustom = this.value === 'custom';
  document.getElementById('customDateRange').classList.toggle('hidden', !isCustom);
  document.getElementById('customDateRangeEnd').classList.toggle('hidden', !isCustom);
});

document.getElementById('confirmExportBtn').addEventListener('click', function() {
  const format = document.querySelector('input[name="exportFormat"]:checked').value;
  const period = document.getElementById('exportPeriod').value;
  const location = document.getElementById('exportLocation').value;
  
  this.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Mengekspor...';
  this.disabled = true;
  
  // This part now fetches from the backend for export
  const exportUrl = '/api/export';
  const payload = {
      format: format,
      period: period,
      location: location, // Diubah dari lane menjadi location
      start_date: period === 'custom' ? document.getElementById('exportStartDate').value : null,
      end_date: period === 'custom' ? document.getElementById('exportEndDate').value : null
  };

  fetch(exportUrl, {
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
      this.innerHTML = 'Export';
      this.disabled = false;
      document.getElementById('exportModal').style.display = 'none';
  });
});

document.getElementById('loadHistoryBtn').addEventListener('click', loadHistoryData);

document.addEventListener('DOMContentLoaded', () => {
  const ctx = document.getElementById('vehicleChart').getContext('2d');
  vehicleChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: vehicleTypes,
      datasets: [{
        label: 'Jumlah Kendaraan',
        data: [0, 0, 0, 0, 0],
        backgroundColor: ['rgba(255, 99, 132, 0.7)', 'rgba(54, 162, 235, 0.7)', 'rgba(255, 206, 86, 0.7)', 'rgba(75, 192, 192, 0.7)', 'rgba(153, 102, 255, 0.7)'],
        borderColor: ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(255, 206, 86, 1)', 'rgba(75, 192, 192, 1)', 'rgba(153, 102, 255, 1)'],
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      plugins: { 
        legend: { display: false }, 
        title: { display: true, text: 'Total Kendaraan berdasarkan Tipe', font: { size: 16 } },
        tooltip: {
          callbacks: {
            label: function(context) {
              const label = vehicleTypeNames[context.label] || context.label;
              const value = context.raw;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return `${label}: ${value} (${percentage}%)`;
            }
          }
        }
      }
    }
  });

  // Inisialisasi chart tren per menit dengan tipe line chart
  const ctxMinute = document.getElementById('minuteTrendChart').getContext('2d');
  minuteTrendChart = new Chart(ctxMinute, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Jumlah Deteksi',
        data: [],
        borderColor: 'rgb(99, 102, 241)',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        tension: 0.3,
        fill: true,
        pointBackgroundColor: function(context) {
          const value = context.dataset.data[context.dataIndex];
          return value === peakCount && value > 0 ? 'rgb(239, 68, 68)' : 'rgb(99, 102, 241)';
        },
        pointBorderColor: function(context) {
          const value = context.dataset.data[context.dataIndex];
          return value === peakCount && value > 0 ? 'rgb(239, 68, 68)' : 'rgb(99, 102, 241)';
        },
        pointRadius: function(context) {
          const value = context.dataset.data[context.dataIndex];
          return value === peakCount && value > 0 ? 5 : 3;
        },
        pointHoverRadius: function(context) {
          const value = context.dataset.data[context.dataIndex];
          return value === peakCount && value > 0 ? 7 : 5;
        }
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { 
          beginAtZero: true, 
          ticks: { precision: 0 },
          title: { display: true, text: 'Jumlah Kendaraan' },
          grid: {
            display: true,
            color: 'rgba(0, 0, 0, 0.05)'
          }
        },
        x: { 
          title: { display: true, text: 'Waktu (per Menit)' },
          grid: {
            display: false
          }
        }
      },
      plugins: { 
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: function(context) {
              return `Waktu: ${context[0].label}`;
            },
            label: function(context) {
              const value = context.raw;
              const isPeak = value === peakCount && value > 0;
              return `Jumlah Kendaraan: ${value} ${isPeak ? '(Puncak)' : ''}`;
            }
          }
        }
      }
    }
  });

  // Inisialisasi chart tren per menit per kelas
  const ctxMinuteClass = document.getElementById('minuteClassTrendChart').getContext('2d');
  minuteClassTrendChart = new Chart(ctxMinuteClass, {
    type: 'line',
    data: {
      labels: [],
      datasets: vehicleTypes.map((type, index) => ({
        label: vehicleTypeNames[type],
        data: [],
        borderColor: vehicleTypeBorderColors[type],
        backgroundColor: vehicleTypeColors[type],
        tension: 0.3,
        fill: false,
        pointRadius: 3,
        pointHoverRadius: 5
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { 
          beginAtZero: true, 
          ticks: { precision: 0 },
          title: { display: true, text: 'Jumlah Kendaraan' },
          grid: {
            display: true,
            color: 'rgba(0, 0, 0, 0.05)'
          }
        },
        x: { 
          title: { display: true, text: 'Waktu (per Menit)' },
          grid: {
            display: false
          }
        }
      },
      plugins: { 
        legend: { 
          position: 'top',
          labels: {
            boxWidth: 12,
            padding: 15,
            font: {
              size: 11
            }
          }
        },
        tooltip: {
          callbacks: {
            title: function(context) {
              return `Waktu: ${context[0].label}`;
            },
            label: function(context) {
              return `${context.dataset.label}: ${context.raw} kendaraan`;
            }
          }
        }
      }
    }
  });

  // Panggil fungsi untuk mengisi filter lokasi saat halaman dimuat
  loadLocationFilters();
  
  // Cek data di database saat halaman dimuat
  checkDatabaseData();
});

// Fungsi untuk mengecek data di database
async function checkDatabaseData() {
  try {
    const response = await fetch('/api/check_data');
    const data = await response.json();
    
    console.log("Data di database:", data);
    
    // Tampilkan notifikasi tentang data yang ada di database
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

const statusSource = new EventSource('/status');
statusSource.onmessage = function(event) {
  if (event.data === 'finished') {
      statusSource.close();
      detectionsSource.close();
      statisticsSource.close();
      // Hentikan interval update chart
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
  const videoFeed = document.getElementById('videoFeed'); // Ambil elemen gambar video

  statusText.textContent = status.charAt(0).toUpperCase() + status.slice(1);
  statusText.className = `text-lg font-bold mt-1 status-${status}`;

  statusIndicator.className = 'p-3 rounded-full';
  if (status === 'running') {
      statusIndicator.classList.add('bg-green-500', 'pulse-animation');
      // Jika status berjalan dan sumber gambar BUKAN video_feed, kembalikan ke video_feed
      if (!videoFeed.src.includes('/video_feed')) {
      // Menambahkan timestamp untuk mencegah browser menggunakan cache gambar lama
      videoFeed.src = '/video_feed?' + new Date().getTime(); 
      }
      // Mulai interval update chart jika belum ada
      if (!minuteChartUpdater) {
        minuteChartUpdater = setInterval(updateMinuteTrendChart, 60000);
      }
  } else if (status === 'paused') {
      statusIndicator.classList.add('bg-yellow-500');
      statusIndicator.classList.remove('pulse-animation');
      // Hentikan interval update chart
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

  const [pauseBtn, continueBtn, endBtn] = [document.getElementById('pauseBtn'), document.getElementById('continueBtn'), document.getElementById('endBtn')];
  pauseBtn.classList.toggle('hidden', status !== 'running');
  continueBtn.classList.toggle('hidden', status !== 'paused');
  endBtn.disabled = (status === 'finished');
};

statusSource.onerror = () => {
  showNotification('Koneksi status stream terputus. Silakan refresh halaman.', 'error');
};

const detectionsSource = new EventSource('/detections_stream');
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
        <div class="w-full bg-gray-200 rounded-full h-2.5"><div class="bg-blue-600 h-2.5 rounded-full" style="width: ${detection.confidence * 100}%"></div></div>
        <span class="text-xs">${(detection.confidence * 100).toFixed(0)}%</span>
      </td>
      <td class="p-2"><span class="bg-indigo-100 text-indigo-800 text-xs font-medium px-2.5 py-0.5 rounded">${detection.lane || '-'}</span></td>
      <td class="p-2"><img src="/static/images/vehicles/${detection.vehicle_image}" alt="Vehicle" class="w-16 h-12 object-cover rounded" /></td>
      <td class="p-2 text-xs">${new Date(detection.timestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}</td>
    `;
    
    tableBody.prepend(row);
    tableBody.parentNode.scrollTop = 0;
    
    totalVehiclesCount++;
    detectionsThisMinute++; // Tambah ke counter per menit
    detectionsPerClassThisMinute[detection.vehicle_type]++; // Tambah ke counter per kelas
    
    // Update counters per kelas
    document.getElementById('bbCount').textContent = detectionsPerClassThisMinute['BB'];
    document.getElementById('ksCount').textContent = detectionsPerClassThisMinute['KS'];
    document.getElementById('mpCount').textContent = detectionsPerClassThisMinute['MP'];
    document.getElementById('smCount').textContent = detectionsPerClassThisMinute['SM'];
    document.getElementById('tbCount').textContent = detectionsPerClassThisMinute['TB'];
    
    document.getElementById('totalVehicles').textContent = totalVehiclesCount;
    document.getElementById('detectionRate').textContent = detectionsThisMinute;
    
    const elapsedMinutes = (Date.now() - startTime) / 60000;
    const rate = elapsedMinutes > 0 ? Math.round(++detectionCount / elapsedMinutes) : 0;
  } catch (e) { console.error('Error parsing detection data:', e); }
};

detectionsSource.onerror = () => {
  showNotification('Koneksi deteksi stream terputus. Silakan refresh halaman.', 'error');
};

const statisticsSource = new EventSource('/statistics_stream');
statisticsSource.onmessage = function(event) {
  try {
    const stats = JSON.parse(event.data);
    const lanes = {};
    stats.forEach(stat => {
      if (!lanes[stat.lane]) lanes[stat.lane] = { total: 0, ...Object.fromEntries(vehicleTypes.map(vt => [vt, 0])) };
      lanes[stat.lane][stat.vehicle_type] = stat.count;
    });
    
    const tableBody = document.getElementById('statisticsTable');
    tableBody.innerHTML = '';
    document.getElementById('activeLanes').textContent = Object.keys(lanes).length;
    
    Object.keys(lanes).sort().forEach(laneName => {
      const counts = lanes[laneName];
      const total = vehicleTypes.reduce((sum, vt) => sum + (counts[vt] || 0), 0);
      const row = document.createElement('tr');
      row.className = 'border-b hover:bg-gray-50';
      row.innerHTML = `<td class="p-2 font-medium">${laneName}</td> ${vehicleTypes.map(vt => `<td class="p-2 text-center">${counts[vt] || 0}</td>`).join('')} <td class="p-2 text-center font-bold">${total}</td>`;
      tableBody.appendChild(row);
    });

    const totalCounts = Object.fromEntries(vehicleTypes.map(vt => [vt, 0]));
    stats.forEach(stat => totalCounts[stat.vehicle_type] += stat.count);
    vehicleChart.data.datasets[0].data = vehicleTypes.map(vt => totalCounts[vt] || 0);
    vehicleChart.update();
  } catch (e) { console.error('Error parsing statistics data:', e); }
};

statisticsSource.onerror = () => {
  showNotification('Koneksi statistik stream terputus. Silakan refresh halaman.', 'error');
};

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

document.getElementById('pauseBtn').addEventListener('click', () => sendPostRequest('/stop', 'pauseBtn'));
document.getElementById('continueBtn').addEventListener('click', () => sendPostRequest('/continue', 'continueBtn'));
document.getElementById('endBtn').addEventListener('click', () => {
  if (confirm('Apakah Anda yakin ingin menghentikan proses deteksi?')) sendPostRequest('/end', 'endBtn');
});