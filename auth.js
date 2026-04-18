function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    
    if (tab === 'login') {
        document.querySelectorAll('.tab')[0].classList.add('active');
        document.getElementById('login-form').classList.add('active');
    } else {
        document.querySelectorAll('.tab')[1].classList.add('active');
        document.getElementById('register-form').classList.add('active');
    }
}

function checkAuthState() {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
        // User logged in
        const user = JSON.parse(userStr);
        document.getElementById('auth-wrapper').style.display = 'none';
        document.getElementById('dashboard-wrapper').style.display = 'block';
        document.getElementById('logout-nav-btn').style.display = 'inline-block';
        document.getElementById('user-name-display').textContent = user.name;
        loadUserBookings(user.id);
    } else {
        // Logged out
        document.getElementById('auth-wrapper').style.display = 'block';
        document.getElementById('dashboard-wrapper').style.display = 'none';
        document.getElementById('logout-nav-btn').style.display = 'none';
    }
}

document.getElementById('logout-nav-btn').addEventListener('click', () => {
    localStorage.removeItem('currentUser');
    checkAuthState();
});

async function handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('login-btn-submit');
    const err = document.getElementById('login-error');
    btn.disabled = true;
    err.style.display = 'none';
    
    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                email: document.getElementById('login-email').value,
                password: document.getElementById('login-password').value
            })
        });
        const data = await res.json();
        
        if (res.ok) {
            localStorage.setItem('currentUser', JSON.stringify(data.user));
            checkAuthState();
        } else {
            err.textContent = data.error;
            err.style.display = 'block';
        }
    } catch (error) {
        err.textContent = "Network error";
        err.style.display = 'block';
    }
    btn.disabled = false;
}

async function handleRegister(e) {
    e.preventDefault();
    const btn = document.getElementById('reg-btn-submit');
    const err = document.getElementById('reg-error');
    btn.disabled = true;
    err.style.display = 'none';
    
    try {
        const res = await fetch('/api/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                name: document.getElementById('reg-name').value,
                email: document.getElementById('reg-email').value,
                phone: document.getElementById('reg-phone').value,
                password: document.getElementById('reg-password').value
            })
        });
        const data = await res.json();
        
        if (res.ok) {
            localStorage.setItem('currentUser', JSON.stringify(data.user));
            checkAuthState();
        } else {
            err.textContent = data.error;
            err.style.display = 'block';
        }
    } catch (error) {
        err.textContent = "Network error";
        err.style.display = 'block';
    }
    btn.disabled = false;
}

async function loadUserBookings(userId) {
    const container = document.getElementById('user-bookings');
    container.innerHTML = '<p>Loading bookings...</p>';
    
    try {
        const res = await fetch(`/api/user/bookings?user_id=${userId}`);
        const data = await res.json();
        const bookings = data.bookings || [];
        
        if (bookings.length === 0) {
            container.innerHTML = '<p>You have no bookings yet. Time to hit the courts!</p>';
            return;
        }
        
        container.innerHTML = '';
        bookings.forEach(b => {
            let statusColor = b.status === 'confirmed' ? 'var(--neon-green)' : '#ff3232';
            if(b.status === 'pending') statusColor = 'orange';

            const decoration = b.status === 'cancelled' ? 'text-decoration: line-through; opacity: 0.5;' : '';
            container.innerHTML += `
                <div class="booking-card" style="${decoration}">
                    <div class="booking-info">
                        <h4>${b.sport.toUpperCase()} - ${b.court}</h4>
                        <p>${b.date} at ${b.time_slot}</p>
                    </div>
                    <div>
                        <span style="color: ${statusColor}; font-weight:600; border:1px solid ${statusColor}; padding:0.25rem 0.5rem; border-radius:4px; font-size:0.8rem; letter-spacing:1px;">${b.status.toUpperCase()}</span>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        container.innerHTML = '<p>Error loading bookings.</p>';
    }
}

document.addEventListener('DOMContentLoaded', checkAuthState);
