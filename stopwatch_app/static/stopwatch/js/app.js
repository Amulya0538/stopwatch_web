/* stopwatch_app/static/stopwatch/js/app.js */

document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    let timerState = 'stopped'; // stopped, running, paused
    let startTime = 0;
    let accumulatedTime = 0;
    let animationFrameId = null;
    let laps = []; // Array of { lap_number, lap_time, split_time }
    
    // Theme Preference
    let currentTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);

    // --- DOM Elements ---
    const timeDisplay = document.getElementById('timeDisplay');
    const statusIndicator = document.getElementById('statusIndicator');
    const currentLapDisplay = document.getElementById('currentLapDisplay');
    const timerProgressRing = document.getElementById('timerProgressRing');
    
    const startPauseBtn = document.getElementById('startPauseBtn');
    const lapResetBtn = document.getElementById('lapResetBtn');
    const saveSessionBtn = document.getElementById('saveSessionBtn');
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const toggleHistoryBtn = document.getElementById('toggleHistoryBtn');
    const closeSidebarBtn = document.getElementById('closeSidebarBtn');
    const historySidebar = document.getElementById('historySidebar');

    const lapTableBody = document.getElementById('lapTableBody');
    const lapCountBadge = document.getElementById('lapCountBadge');
    
    // Stats elements
    const fastestLapVal = document.getElementById('fastestLapVal');
    const slowestLapVal = document.getElementById('slowestLapVal');
    const averageLapVal = document.getElementById('averageLapVal');
    const totalDurationVal = document.getElementById('totalDurationVal');
    const lapBarsContainer = document.getElementById('lapBarsContainer');

    // Modal elements
    const saveModal = document.getElementById('saveModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelSaveBtn = document.getElementById('cancelSaveBtn');
    const saveSessionForm = document.getElementById('saveSessionForm');
    const sessionTitleInput = document.getElementById('sessionTitle');
    const sessionCategorySelect = document.getElementById('sessionCategory');
    const sessionNotesInput = document.getElementById('sessionNotes');
    const modalLapCount = document.getElementById('modalLapCount');
    const modalDuration = document.getElementById('modalDuration');

    // History elements
    const sessionsList = document.getElementById('sessionsList');
    const sessionSearchInput = document.getElementById('sessionSearchInput');
    const sessionCategoryFilter = document.getElementById('sessionCategoryFilter');

    // --- Theme Control ---
    function updateThemeUI() {
        const icon = themeToggleBtn.querySelector('i');
        if (currentTheme === 'dark') {
            icon.className = 'fa-solid fa-sun';
        } else {
            icon.className = 'fa-solid fa-moon';
        }
    }
    updateThemeUI();

    themeToggleBtn.addEventListener('click', () => {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', currentTheme);
        localStorage.setItem('theme', currentTheme);
        updateThemeUI();
    });

    // --- Sidebar Controls ---
    toggleHistoryBtn.addEventListener('click', () => {
        historySidebar.classList.toggle('active');
        if (historySidebar.classList.contains('active')) {
            loadSessions();
        }
    });

    closeSidebarBtn.addEventListener('click', () => {
        historySidebar.classList.remove('active');
    });

    // --- Time Formatting Utilities ---
    function formatTime(totalSeconds) {
        if (totalSeconds < 0 || isNaN(totalSeconds)) totalSeconds = 0;
        
        const hrs = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = Math.floor(totalSeconds % 60);
        const ms = Math.floor((totalSeconds % 1) * 100);

        const hrsStr = hrs.toString().padStart(2, '0');
        const minsStr = mins.toString().padStart(2, '0');
        const secsStr = secs.toString().padStart(2, '0');
        const msStr = ms.toString().padStart(2, '0');

        return {
            formatted: `${hrsStr}:${minsStr}:${secsStr}.${msStr}`,
            main: `${hrsStr}:${minsStr}:${secsStr}`,
            ms: `.${msStr}`
        };
    }

    function formatTimeSimple(totalSeconds) {
        const { main, ms } = formatTime(totalSeconds);
        return main + ms;
    }

    // --- Progress Ring Configuration ---
    // Circumference = 2 * PI * r = 2 * PI * 150 = 942.48
    // On mobile layout, it's 2 * PI * 125 = 785.4
    function getCircumference() {
        // Correctly retrieve radius from SVG circle attribute
        const radiusAttr = timerProgressRing.getAttribute('r');
        const radius = radiusAttr ? parseFloat(radiusAttr) : 150; // fallback to default radius
        return 2 * Math.PI * radius;
    }

    function updateProgressRing(totalSeconds) {
        const circumference = getCircumference();
        // Cycle the ring every 60 seconds
        const currentSecondFraction = (totalSeconds % 60) / 60;
        const offset = circumference - (currentSecondFraction * circumference);
        
        timerProgressRing.style.strokeDasharray = `${circumference} ${circumference}`;
        timerProgressRing.style.strokeDashoffset = offset;
    }

    // --- Stopwatch Core Logic ---
    function updateTimer() {
        const now = performance.now();
        const elapsed = (now - startTime) / 1000 + accumulatedTime;

        // Render time
        const timeParts = formatTime(elapsed);
        timeDisplay.innerHTML = `${timeParts.main}<span class="milliseconds">${timeParts.ms}</span>`;

        // Update circular progress ring
        updateProgressRing(elapsed);

        // Continue animation loop
        if (timerState === 'running') {
            animationFrameId = requestAnimationFrame(updateTimer);
        }
    }

    function startTimer() {
        if (timerState === 'running') return;
        
        timerState = 'running';
        startTime = performance.now();
        
        statusIndicator.innerText = 'RUNNING';
        statusIndicator.className = 'status-indicator running';
        
        startPauseBtn.innerHTML = '<i class="fa-solid fa-pause"></i> Pause';
        startPauseBtn.className = 'btn btn-primary btn-start';
        
        lapResetBtn.disabled = false;
        lapResetBtn.innerHTML = '<i class="fa-solid fa-stopwatch"></i> Lap';
        
        saveSessionBtn.disabled = true;

        updateTimer();
    }

    function pauseTimer() {
        if (timerState !== 'running') return;
        
        timerState = 'paused';
        cancelAnimationFrame(animationFrameId);
        
        // Save the elapsed time up to now
        accumulatedTime += (performance.now() - startTime) / 1000;
        
        statusIndicator.innerText = 'PAUSED';
        statusIndicator.className = 'status-indicator paused';
        
        startPauseBtn.innerHTML = '<i class="fa-solid fa-play"></i> Resume';
        startPauseBtn.className = 'btn btn-primary btn-start';
        
        lapResetBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Reset';
        
        saveSessionBtn.disabled = false;
    }

    function resetTimer() {
        timerState = 'stopped';
        cancelAnimationFrame(animationFrameId);
        accumulatedTime = 0;
        laps = [];

        // Reset UI displays
        statusIndicator.innerText = 'READY';
        statusIndicator.className = 'status-indicator';
        timeDisplay.innerHTML = '00:00:00<span class="milliseconds">.00</span>';
        currentLapDisplay.innerText = 'Lap 1';

        // Reset progress ring
        const circumference = getCircumference();
        timerProgressRing.style.strokeDashoffset = circumference;

        // Reset control buttons
        startPauseBtn.innerHTML = '<i class="fa-solid fa-play"></i> Start';
        lapResetBtn.disabled = true;
        lapResetBtn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Reset';
        saveSessionBtn.disabled = true;

        // Clear dashboard statistics and table
        updateLapsUI();
    }

    function recordLap() {
        if (timerState !== 'running') return;
        
        const now = performance.now();
        const totalElapsed = (now - startTime) / 1000 + accumulatedTime;
        
        let previousSplit = 0;
        if (laps.length > 0) {
            previousSplit = laps[laps.length - 1].split_time;
        }

        const lapTime = totalElapsed - previousSplit;
        const lapNumber = laps.length + 1;

        laps.push({
            lap_number: lapNumber,
            lap_time: parseFloat(lapTime.toFixed(3)),
            split_time: parseFloat(totalElapsed.toFixed(3))
        });

        currentLapDisplay.innerText = `Lap ${lapNumber + 1}`;
        
        updateLapsUI();
    }

    // --- UI Rendering of Laps & Stats ---
    function updateLapsUI() {
        // Update badge count
        lapCountBadge.innerText = `${laps.length} Laps`;

        if (laps.length === 0) {
            lapTableBody.innerHTML = `
                <tr class="no-laps-row">
                    <td colspan="3" class="text-muted">Start the stopwatch to record laps</td>
                </tr>
            `;
            fastestLapVal.innerText = '--:--.--';
            slowestLapVal.innerText = '--:--.--';
            averageLapVal.innerText = '--:--.--';
            totalDurationVal.innerText = '00:00:00.00';
            lapBarsContainer.innerHTML = '<p class="text-muted">Lap times distribution will display here</p>';
            return;
        }

        // Calculate statistics
        let minLap = laps[0];
        let maxLap = laps[0];
        let sumLaps = 0;

        laps.forEach(lap => {
            sumLaps += lap.lap_time;
            if (lap.lap_time < minLap.lap_time) minLap = lap;
            if (lap.lap_time > maxLap.lap_time) maxLap = lap;
        });

        const avgLapTime = sumLaps / laps.length;
        const totalDuration = laps[laps.length - 1].split_time;

        // Render Stats Display
        // Ensure stat elements exist before updating
        if (!fastestLapVal || !slowestLapVal || !averageLapVal || !totalDurationVal) {
            console.warn('Stat elements missing, cannot update Lap Analytics');
            return;
        }
        fastestLapVal.innerText = formatTimeSimple(minLap.lap_time);
        slowestLapVal.innerText = formatTimeSimple(maxLap.lap_time);
        averageLapVal.innerText = formatTimeSimple(avgLapTime);
        totalDurationVal.innerText = formatTimeSimple(totalDuration);

        // Render Lap Table Rows (newest on top)
        lapTableBody.innerHTML = '';
        const reversedLaps = [...laps].reverse();
        
        reversedLaps.forEach(lap => {
            const tr = document.createElement('tr');
            
            let rowClass = '';
            if (laps.length > 1) {
                if (lap.lap_number === minLap.lap_number) {
                    rowClass = 'fastest-lap-row';
                } else if (lap.lap_number === maxLap.lap_number) {
                    rowClass = 'slowest-lap-row';
                }
            }
            
            if (rowClass) tr.className = rowClass;

            tr.innerHTML = `
                <td>Lap ${lap.lap_number}</td>
                <td>${formatTimeSimple(lap.lap_time)}</td>
                <td>${formatTimeSimple(lap.split_time)}</td>
            `;
            lapTableBody.appendChild(tr);
        });

        // Render Lap Distribution Bar Chart
        lapBarsContainer.innerHTML = '';
        laps.forEach(lap => {
            const wrapper = document.createElement('div');
            wrapper.className = 'lap-bar-wrapper';
            wrapper.title = `Lap ${lap.lap_number}: ${formatTimeSimple(lap.lap_time)}`;

            // Percentage height relative to the slowest (max) lap
            const heightPercent = maxLap.lap_time > 0 ? (lap.lap_time / maxLap.lap_time) * 100 : 4;

            let barClass = 'lap-bar';
            if (laps.length > 1) {
                if (lap.lap_number === minLap.lap_number) barClass += ' fastest';
                else if (lap.lap_number === maxLap.lap_number) barClass += ' slowest';
            }

            wrapper.innerHTML = `
                <div class="${barClass}" style="height: ${Math.max(heightPercent, 4)}%"></div>
                <div class="lap-bar-num">${lap.lap_number}</div>
            `;
            lapBarsContainer.appendChild(wrapper);
        });
    }

    // --- Control Events ---
    startPauseBtn.addEventListener('click', () => {
        if (timerState === 'running') {
            pauseTimer();
        } else {
            startTimer();
        }
    });

    lapResetBtn.addEventListener('click', () => {
        if (timerState === 'running') {
            recordLap();
        } else {
            resetTimer();
        }
    });

    // --- Modal Session Saving Dialog ---
    saveSessionBtn.addEventListener('click', () => {
        // Prepare modal data
        modalLapCount.innerText = laps.length;
        
        let finalDuration = accumulatedTime;
        if (timerState === 'running') {
            const elapsedSinceStart = (performance.now() - startTime) / 1000;
            finalDuration += elapsedSinceStart;
        }
        modalDuration.innerText = formatTimeSimple(finalDuration);

        // Prepopulate default titles based on current hour/category
        const now = new Date();
        const dateStr = now.toLocaleDateString();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        sessionTitleInput.value = `Session - ${dateStr} ${timeStr}`;
        sessionNotesInput.value = '';

        // Open modal
        saveModal.classList.add('active');
    });

    function closeSaveModal() {
        saveModal.classList.remove('active');
    }

    closeModalBtn.addEventListener('click', closeSaveModal);
    cancelSaveBtn.addEventListener('click', closeSaveModal);
    
    // Close modal if clicking background
    saveModal.addEventListener('click', (e) => {
        if (e.target === saveModal) {
            closeSaveModal();
        }
    });

    // --- Ajax API Communication ---
    const getCsrfToken = () => document.getElementById('csrf-token').value;

    saveSessionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = sessionTitleInput.value.trim();
        const category = sessionCategorySelect.value;
        const notes = sessionNotesInput.value.trim();
        const totalDuration = accumulatedTime;

        // Build data structure matching model views.py
        const payload = {
            title,
            category,
            notes,
            total_duration: parseFloat(totalDuration.toFixed(3)),
            laps: laps
        };

        try {
            const response = await fetch('/api/sessions/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCsrfToken()
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (response.ok) {
                closeSaveModal();
                alert('Session saved successfully!');
                resetTimer();
                // If history panel is open, refresh sessions
                if (historySidebar.classList.contains('active')) {
                    loadSessions();
                }
            } else {
                alert(`Error saving session: ${data.message || 'Unknown error'}`);
            }
        } catch (err) {
            console.error(err);
            alert('Failed to save session due to network issue.');
        }
    });

    // Load History Sessions from API
    let allSessions = []; // Cache all loaded sessions for client-side search/filter

    async function loadSessions() {
        sessionsList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading saved sessions...</p>
            </div>
        `;

        try {
            const response = await fetch('/api/sessions/');
            const data = await response.json();
            if (response.ok) {
                allSessions = data.sessions || [];
                renderHistoryList(allSessions);
            } else {
                sessionsList.innerHTML = `<div class="empty-state"><p>Error loading history.</p></div>`;
            }
        } catch (err) {
            console.error(err);
            sessionsList.innerHTML = `<div class="empty-state"><p>Error fetching history.</p></div>`;
        }
    }

    function renderHistoryList(sessionsToRender) {
        if (sessionsToRender.length === 0) {
            sessionsList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-regular fa-folder-open"></i>
                    <p>No matching sessions found</p>
                </div>
            `;
            return;
        }

        sessionsList.innerHTML = '';
        sessionsToRender.forEach(session => {
            const card = document.createElement('div');
            card.className = 'session-card';
            
            const categoryClass = `badge-${session.category.toLowerCase()}`;
            const dateFormatted = new Date(session.created_at).toLocaleString([], {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            card.innerHTML = `
                <div class="session-card-header">
                    <div class="session-title-wrapper">
                        <div class="session-card-title">${escapeHTML(session.title)}</div>
                        <div class="session-date">${dateFormatted}</div>
                    </div>
                    <span class="session-badge ${categoryClass}">${session.category}</span>
                </div>
                <div class="session-card-duration">${formatTimeSimple(session.total_duration)}</div>
                
                <!-- Expanded view containing laps and notes (collapsed by default) -->
                <div class="session-card-details" style="display: none; padding-top: 10px; margin-top: 10px; border-top: 1px dashed var(--card-border); font-size: 0.85rem; color: var(--text-secondary);">
                    ${session.notes ? `<div style="margin-bottom: 8px;"><strong>Notes:</strong> ${escapeHTML(session.notes)}</div>` : ''}
                    <div>
                        <strong>Laps recorded (${session.laps.length}):</strong>
                        <ul style="list-style: none; padding-left: 0; margin-top: 4px; display: flex; flex-direction: column; gap: 4px; max-height: 120px; overflow-y: auto;">
                            ${session.laps.map(lap => `
                                <li style="display: flex; justify-content: space-between; font-family: var(--font-mono); padding: 2px 0;">
                                    <span>Lap ${lap.lap_number}:</span>
                                    <span style="color: var(--text-primary);">${formatTimeSimple(lap.lap_time)}</span>
                                </li>
                            `).join('')}
                        </ul>
                    </div>
                </div>

                <div class="session-card-actions">
                    <button class="expand-details-btn"><i class="fa-solid fa-chevron-down"></i> Details</button>
                    <button class="rename-session-btn"><i class="fa-solid fa-pen"></i> Rename</button>
                    <button class="delete-session-btn"><i class="fa-solid fa-trash"></i> Delete</button>
                </div>
            `;

            // Toggle Expand Details
            card.querySelector('.expand-details-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                const details = card.querySelector('.session-card-details');
                const btn = e.currentTarget;
                if (details.style.display === 'none') {
                    details.style.display = 'block';
                    btn.innerHTML = '<i class="fa-solid fa-chevron-up"></i> Collapse';
                } else {
                    details.style.display = 'none';
                    btn.innerHTML = '<i class="fa-solid fa-chevron-down"></i> Details';
                }
            });

            // Rename click handler
            card.querySelector('.rename-session-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                renameSession(session.id, session.title);
            });

            // Delete click handler
            card.querySelector('.delete-session-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                deleteSession(session.id);
            });

            sessionsList.appendChild(card);
        });
    }

    // Client side filtering & searching
    function filterAndSearchSessions() {
        const query = sessionSearchInput.value.toLowerCase().trim();
        const category = sessionCategoryFilter.value;

        const filtered = allSessions.filter(session => {
            const matchesQuery = session.title.toLowerCase().includes(query) || 
                                 session.notes.toLowerCase().includes(query);
            
            const matchesCategory = category === 'All' || session.category === category;

            return matchesQuery && matchesCategory;
        });

        renderHistoryList(filtered);
    }

    sessionSearchInput.addEventListener('input', filterAndSearchSessions);
    sessionCategoryFilter.addEventListener('change', filterAndSearchSessions);

    // Patch API Call for Renaming
    async function renameSession(sessionId, currentTitle) {
        const newTitle = prompt('Enter a new name for this session:', currentTitle);
        if (newTitle === null) return; // user cancelled
        
        const titleStr = newTitle.trim();
        if (!titleStr) {
            alert('Session name cannot be empty.');
            return;
        }

        try {
            const response = await fetch(`/api/sessions/${sessionId}/`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCsrfToken()
                },
                body: JSON.stringify({ title: titleStr })
            });

            const data = await response.json();
            if (response.ok) {
                // Update cached array
                const session = allSessions.find(s => s.id === sessionId);
                if (session) session.title = titleStr;
                filterAndSearchSessions();
            } else {
                alert(`Failed to rename: ${data.message}`);
            }
        } catch (err) {
            console.error(err);
            alert('Failed to rename session.');
        }
    }

    // Delete API Call
    async function deleteSession(sessionId) {
        if (!confirm('Are you sure you want to delete this session permanently?')) return;

        try {
            const response = await fetch(`/api/sessions/${sessionId}/`, {
                method: 'DELETE',
                headers: {
                    'X-CSRFToken': getCsrfToken()
                }
            });

            const data = await response.json();
            if (response.ok) {
                // Update cache
                allSessions = allSessions.filter(s => s.id !== sessionId);
                filterAndSearchSessions();
            } else {
                alert(`Failed to delete: ${data.message}`);
            }
        } catch (err) {
            console.error(err);
            alert('Failed to delete session.');
        }
    }

    // Escape HTML strings to prevent XSS in client-rendered UI
    function escapeHTML(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
});
