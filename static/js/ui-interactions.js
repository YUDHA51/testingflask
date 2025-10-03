// UI interaction functions
document.addEventListener('DOMContentLoaded', () => {
    // Initialize UI interactions
    initializeTabSwitching();
    initializeModalInteractions();
    initializeExportForm();
    initializeHistoryPeriodSelectors();
    initializeControlButtons();
});

// Tab switching
function initializeTabSwitching() {
    // Tab switching function is defined in main.js and attached to window
    // This is just a placeholder to show the structure
}

// Modal interactions
function initializeModalInteractions() {
    // Open export modal
    document.getElementById('exportBtn').addEventListener('click', function() {
        document.getElementById('exportModal').style.display = 'block';
    });

    // Close modal buttons
    document.querySelectorAll('.close-modal').forEach(element => {
        element.addEventListener('click', function() {
            document.getElementById('exportModal').style.display = 'none';
        });
    });

    // Close modal when clicking outside
    window.addEventListener('click', function(event) {
        const modal = document.getElementById('exportModal');
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Export form interactions
function initializeExportForm() {
    // Toggle custom date range based on period selection
    document.getElementById('exportPeriod').addEventListener('change', function() {
        document.getElementById('exportCustomDateRange').classList.toggle('hidden', this.value !== 'custom');
    });
}

// History period selectors
function initializeHistoryPeriodSelectors() {
    // Main history tab period selector
    document.getElementById('historyPeriod').addEventListener('change', function() {
        const isCustom = this.value === 'custom';
        document.getElementById('customDateRange').classList.toggle('hidden', !isCustom);
        document.getElementById('customDateRangeEnd').classList.toggle('hidden', !isCustom);
    });

    // History view tab period selector
    document.getElementById('historyViewPeriod').addEventListener('change', function() {
        const period = this.value;
        
        if (period === 'specific') {
            // Show specific date input, hide custom date range
            document.getElementById('historyViewSpecificDate').classList.remove('hidden');
            document.getElementById('historyViewCustomDateRange').classList.add('hidden');
            document.getElementById('historyViewCustomDateRangeEnd').classList.add('hidden');
        } else if (period === 'custom') {
            // Show custom date range, hide specific date input
            document.getElementById('historyViewSpecificDate').classList.add('hidden');
            document.getElementById('historyViewCustomDateRange').classList.remove('hidden');
            document.getElementById('historyViewCustomDateRangeEnd').classList.remove('hidden');
        }
    });
}

// Control buttons
function initializeControlButtons() {
    // Pause button
    document.getElementById('pauseBtn').addEventListener('click', () => {
        sendPostRequest(ACTIONS.PAUSE, 'pauseBtn');
    });

    // Continue button
    document.getElementById('continueBtn').addEventListener('click', () => {
        sendPostRequest(ACTIONS.CONTINUE, 'continueBtn');
    });

    // End button
    document.getElementById('endBtn').addEventListener('click', () => {
        if (confirm('Apakah Anda yakin ingin menghentikan proses deteksi?')) {
            sendPostRequest(ACTIONS.END, 'endBtn');
        }
    });

    // Load history button
    document.getElementById('loadHistoryBtn').addEventListener('click', loadHistoryData);

    // Load history view button
    document.getElementById('loadHistoryViewBtn').addEventListener('click', loadHistoryViewData);

    // Confirm export button
    document.getElementById('confirmExportBtn').addEventListener('click', exportData);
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
        // Load location filters
        loadLocationFilters();
        
        // Initialize chart if not exists
        if (!historyChart) {
            initializeHistoryChart();
        }
    } else if (tabName === 'history-view') {
        // Load location filters for history view
        loadLocationFiltersForHistoryView();
        
        // Initialize charts if not exists
        if (!historyViewVehicleChart) {
            initializeHistoryViewCharts();
        }
    }
}

// Make switchTab globally available
window.switchTab = switchTab;