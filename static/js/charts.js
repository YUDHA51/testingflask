// Chart variables
let vehicleChart = null;
let historyChart = null;
let historyTypeChart = null;
let minuteTrendChart = null;
let minuteClassTrendChart = null;
let historyViewVehicleChart = null;
let historyViewMinuteTrendChart = null;
let historyViewMinuteClassTrendChart = null;

// Initialize charts when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    initializeVehicleChart();
    initializeMinuteTrendCharts();
});

// Initialize vehicle distribution chart
function initializeVehicleChart() {
    const ctx = document.getElementById('vehicleChart').getContext('2d');
    vehicleChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: vehicleTypes,
            datasets: [{
                label: 'Jumlah Kendaraan',
                data: [0, 0, 0, 0, 0],
                backgroundColor: [
                    'rgba(255, 99, 132, 0.7)', 
                    'rgba(54, 162, 235, 0.7)', 
                    'rgba(255, 206, 86, 0.7)', 
                    'rgba(75, 192, 192, 0.7)', 
                    'rgba(153, 102, 255, 0.7)'
                ],
                borderColor: [
                    'rgba(255, 99, 132, 1)', 
                    'rgba(54, 162, 235, 1)', 
                    'rgba(255, 206, 86, 1)', 
                    'rgba(75, 192, 192, 1)', 
                    'rgba(153, 102, 255, 1)'
                ],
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
}

// Initialize minute trend charts
function initializeMinuteTrendCharts() {
    // Initialize minute trend chart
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

    // Initialize minute class trend chart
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
            plugins: { 
                legend: { display: false }, 
                title: { display: true, text: 'Tren Volume Kendaraan' } 
            }
        }
    });
    
    const typeCtx = document.getElementById('historyTypeChart').getContext('2d');
    historyTypeChart = new Chart(typeCtx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: [
                    'rgba(255, 99, 132, 0.7)', 
                    'rgba(54, 162, 235, 0.7)', 
                    'rgba(255, 206, 86, 0.7)', 
                    'rgba(75, 192, 192, 0.7)', 
                    'rgba(153, 102, 255, 0.7)'
                ],
                borderColor: [
                    'rgba(255, 99, 132, 1)', 
                    'rgba(54, 162, 235, 1)', 
                    'rgba(255, 206, 86, 1)', 
                    'rgba(75, 192, 192, 1)', 
                    'rgba(153, 102, 255, 1)'
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { position: 'right' }, 
                title: { display: true, text: 'Distribusi Jenis Kendaraan' } 
            }
        }
    });
}

// Initialize history view charts
function initializeHistoryViewCharts() {
    const ctx = document.getElementById('historyViewVehicleChart').getContext('2d');
    historyViewVehicleChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: vehicleTypes,
            datasets: [{
                label: 'Jumlah Kendaraan',
                data: [0, 0, 0, 0, 0],
                backgroundColor: [
                    'rgba(255, 99, 132, 0.7)', 
                    'rgba(54, 162, 235, 0.7)', 
                    'rgba(255, 206, 86, 0.7)', 
                    'rgba(75, 192, 192, 0.7)', 
                    'rgba(153, 102, 255, 0.7)'
                ],
                borderColor: [
                    'rgba(255, 99, 132, 1)', 
                    'rgba(54, 162, 235, 1)', 
                    'rgba(255, 206, 86, 1)', 
                    'rgba(75, 192, 192, 1)', 
                    'rgba(153, 102, 255, 1)'
                ],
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

    // Initialize minute trend chart for history view
    const ctxMinute = document.getElementById('historyViewMinuteTrendChart').getContext('2d');
    historyViewMinuteTrendChart = new Chart(ctxMinute, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Jumlah Deteksi',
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
                y: { 
                    beginAtZero: true, 
                    ticks: { precision: 0 },
                    title: { display: true, text: 'Jumlah Kendaraan' }
                },
                x: { 
                    title: { display: true, text: 'Waktu (per Menit)' }
                }
            },
            plugins: { 
                legend: { display: false },
                title: { display: true, text: 'Tren Deteksi per Menit' }
            }
        }
    });

    // Initialize minute class trend chart for history view
    const ctxMinuteClass = document.getElementById('historyViewMinuteClassTrendChart').getContext('2d');
    historyViewMinuteClassTrendChart = new Chart(ctxMinuteClass, {
        type: 'line',
        data: {
            labels: [],
            datasets: vehicleTypes.map((type, index) => ({
                label: vehicleTypeNames[type],
                data: [],
                borderColor: vehicleTypeBorderColors[type],
                backgroundColor: vehicleTypeColors[type],
                tension: 0.3,
                fill: false
            }))
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { 
                    beginAtZero: true, 
                    ticks: { precision: 0 },
                    title: { display: true, text: 'Jumlah Kendaraan' }
                },
                x: { 
                    title: { display: true, text: 'Waktu (per Menit)' }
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
                title: { display: true, text: 'Tren Deteksi per Menit per Kelas' }
            }
        }
    });
}

// Update minute trend chart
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
    
    // Limit data points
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
    
    // Reset counter for next minute
    detectionsThisMinute = 0;
    vehicleTypes.forEach(type => {
        detectionsPerClassThisMinute[type] = 0;
    });
    
    document.getElementById('detectionRate').textContent = detectionsThisMinute;
}