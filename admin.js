document.addEventListener('DOMContentLoaded', () => {
    const authSection = document.getElementById('auth-section');
    const dashboardSection = document.getElementById('dashboard-section');
    const loginBtn = document.getElementById('login-btn');
    const passInput = document.getElementById('admin-password');
    const authError = document.getElementById('auth-error');
    
    // Core Data
    let masterBookings = [];

    // Session Verification
    if (localStorage.getItem('adminToken') === 'admin123') {
        authSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        fetchBookings();
        fetchUsers();
        fetchContacts();
        fetchSettings();
    }

    loginBtn.addEventListener('click', () => {
        if (passInput.value === 'admin123') {
            localStorage.setItem('adminToken', passInput.value);
            authSection.style.display = 'none';
            dashboardSection.style.display = 'block';
            fetchBookings();
            fetchUsers();
            fetchContacts();
            fetchSettings();
        } else {
            authError.style.display = 'block';
        }
    });

    async function fetchBookings() {
        try {
            const token = localStorage.getItem('adminToken');
            const res = await fetch('/api/admin/bookings', {
                headers: { 'Authorization': `Admin ${token}` }
            });
            if (!res.ok) throw new Error("Unauthorized");
            const data = await res.json();
            masterBookings = data.bookings || [];
            applyFilters();
            renderStats(masterBookings);
        } catch (e) {
            console.error(e);
            localStorage.removeItem('adminToken');
            location.reload();
        }
    }

    // Filtering Logic
    const filterSport = document.getElementById('filter-sport');
    const filterStatus = document.getElementById('filter-status');
    const filterDate = document.getElementById('filter-date');
    
    filterSport.addEventListener('change', applyFilters);
    filterStatus.addEventListener('change', applyFilters);
    filterDate.addEventListener('change', applyFilters);

    function applyFilters() {
        let filtered = masterBookings;
        const sportVal = filterSport.value;
        const statusVal = filterStatus.value;
        const dateVal = filterDate.value;

        if (sportVal !== 'all') filtered = filtered.filter(b => b.sport === sportVal);
        if (statusVal !== 'all') filtered = filtered.filter(b => b.status === statusVal);
        if (dateVal) {
            // dateVal from type=date is YYYY-MM-DD
            filtered = filtered.filter(b => b.date === dateVal);
        }

        renderTable(filtered);
    }

    function renderStats(bookings) {
        document.getElementById('total-bookings').textContent = bookings.length;
        const active = bookings.filter(b => b.status === 'confirmed');
        document.getElementById('active-bookings').textContent = active.length;
        const revenue = active.reduce((acc, curr) => acc + (curr.price || 0), 0);
        document.getElementById('total-revenue').textContent = '₹' + revenue;
    }

    function renderTable(bookings) {
        const tbody = document.getElementById('bookings-tbody');
        tbody.innerHTML = '';
        
        if (bookings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No bookings match your filters.</td></tr>';
            return;
        }

        bookings.forEach(b => {
            const tr = document.createElement('tr');
            const statusClass = b.status === 'confirmed' ? 'status-confirmed' : (b.status === 'pending' ? '' : 'status-cancelled');
            
            const xt = parseInt(b.extra_time || 0);
            const extraTimeTag = xt > 0 ? `<br><span style="color:var(--neon-green); font-size:0.8rem;">+${xt} Extra Slots</span>` : '';

            tr.innerHTML = `
                <td>#${b.id}</td>
                <td><strong style="color:#fff;">User #${b.user_id || 'Guest'}</strong></td>
                <td>${b.sport.toUpperCase()}<br><span style="color:#94a3b8; font-size:0.85rem;">${b.court}</span></td>
                <td>${b.date} | ${b.time_slot} ${extraTimeTag}</td>
                <td>₹${b.price}</td>
                <td><span class="status-badge ${statusClass}">${b.status.toUpperCase()}</span></td>
                <td>
                    <select class="admin-form-control" style="margin:0; padding:0.4rem; font-size:0.8rem; width:120px;" onchange="updateBookingStatus(${b.id}, this.value)">
                        <option value="pending" ${b.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="confirmed" ${b.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                        <option value="cancelled" ${b.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    window.updateBookingStatus = async function(id, newStatus) {
        const token = localStorage.getItem('adminToken');
        try {
            const res = await fetch(`/api/admin/bookings/${id}`, { 
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Admin ${token}` 
                },
                body: JSON.stringify({ status: newStatus })
            });
            if (res.ok) {
                fetchBookings(); // Pull fresh db data immediately
            } else {
                alert('Authentication or Server Error.');
                fetchBookings();
            }
        } catch(e) {
            alert('Fatal Network Error while mutating status.');
        }
    }

    // Phase 6 Expansions: TABS
    window.switchTab = function(tabName) {
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        event.target.classList.add('active');
        document.getElementById('tab-' + tabName).classList.add('active');
    };

    // Phase 6 Expansions: USERS (CRM)
    async function fetchUsers() {
        const token = localStorage.getItem('adminToken');
        const res = await fetch('/api/admin/users', { headers: { 'Authorization': `Admin ${token}` } });
        if(res.ok) {
            const data = await res.json();
            const tbody = document.getElementById('users-tbody');
            tbody.innerHTML = '';
            data.users.forEach(u => {
                tbody.innerHTML += `
                    <tr>
                        <td><strong style="color:var(--neon-green);">#${u.id}</strong></td>
                        <td>${u.name}</td>
                        <td>${u.email}</td>
                        <td>${u.phone}</td>
                        <td>${u.total_bookings}</td>
                        <td><strong class="neon-text">₹${u.total_spent}</strong></td>
                    </tr>
                `;
            });
        }
    }

    // Phase 6 Expansions: CONTACTS (Inbox)
    async function fetchContacts() {
        const token = localStorage.getItem('adminToken');
        const res = await fetch('/api/admin/contacts', { headers: { 'Authorization': `Admin ${token}` } });
        if(res.ok) {
            const data = await res.json();
            const tbody = document.getElementById('contacts-tbody');
            tbody.innerHTML = '';
            data.contacts.forEach(c => {
                tbody.innerHTML += `
                    <tr>
                        <td style="color:var(--text-muted); font-size:0.85rem;">${c.created_at}</td>
                        <td><strong>${c.name}</strong></td>
                        <td><a href="mailto:${c.email}" style="color:var(--neon-green); text-decoration:none;">${c.email}</a></td>
                        <td style="max-width:300px; line-height:1.5;">${c.message}</td>
                    </tr>
                `;
            });
        }
    }

    // Phase 6 Expansions: SETTINGS
    async function fetchSettings() {
        const token = localStorage.getItem('adminToken');
        const res = await fetch('/api/admin/settings', { headers: { 'Authorization': `Admin ${token}` } });
        if(res.ok) {
            const data = await res.json();
            if(data.telegram_bot_token) document.getElementById('set-tg-token').value = data.telegram_bot_token;
            if(data.telegram_chat_id) document.getElementById('set-tg-chat').value = data.telegram_chat_id;
        }
    }

    window.toggleEditSettings = function() {
        document.getElementById('set-tg-token').disabled = false;
        document.getElementById('set-tg-chat').disabled = false;
        document.getElementById('btn-edit-settings').style.display = 'none';
        document.getElementById('btn-save-settings').style.display = 'block';
        document.getElementById('settings-status').style.display = 'none';
    }

    window.saveSettings = async function() {
        const token = localStorage.getItem('adminToken');
        const btnSave = document.getElementById('btn-save-settings');
        btnSave.disabled = true;
        btnSave.textContent = 'Saving...';

        const payload = {
            telegram_bot_token: document.getElementById('set-tg-token').value,
            telegram_chat_id: document.getElementById('set-tg-chat').value
        };
        try {
            const res = await fetch('/api/admin/settings', { 
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Admin ${token}` },
                body: JSON.stringify(payload)
            });
            const statusLabel = document.getElementById('settings-status');
            
            if(res.ok) {
                // Lock fields
                document.getElementById('set-tg-token').disabled = true;
                document.getElementById('set-tg-chat').disabled = true;
                btnSave.style.display = 'none';
                document.getElementById('btn-edit-settings').style.display = 'block';
                
                statusLabel.textContent = 'Settings Saved ✓';
                statusLabel.style.color = 'var(--neon-green)';
                statusLabel.style.display = 'block';
            } else {
                statusLabel.textContent = 'Save Failed!';
                statusLabel.style.color = '#ff3232';
                statusLabel.style.display = 'block';
            }
        } catch(e) {
            console.error(e);
        }
        btnSave.disabled = false;
        btnSave.textContent = 'Save Settings';
    }
});
