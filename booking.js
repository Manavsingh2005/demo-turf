document.addEventListener('DOMContentLoaded', () => {
    const sportSelect = document.getElementById('sport');
    const courtSelect = document.getElementById('court');
    const dateInput = document.getElementById('date');
    const morningContainer = document.getElementById('morning-slots');
    const eveningContainer = document.getElementById('evening-slots');
    const displayPrice = document.getElementById('display-price');
    const submitBtn = document.getElementById('submit-btn');
    const alertBox = document.getElementById('alert');
    const form = document.getElementById('booking-form');

    // Setup dates with local timezone correction
    const today = new Date();
    const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
    const localDateStr = localDate.toISOString().split('T')[0];
    dateInput.min = localDateStr;
    dateInput.value = localDateStr;

    // Definitions
    const morningTimes = ["06:00 AM", "06:30 AM", "07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM"];
    // 1PM to 11PM (in half hour increments)
    const eveningTimes = [];
    for(let h=1; h<=11; h++) {
        let hr = h.toString().padStart(2, '0');
        eveningTimes.push(`${hr}:00 PM`);
        if(h !== 11) eveningTimes.push(`${hr}:30 PM`);
    }

    let selectedTime = null;
    let currentPrice = 800;

    function renderSlots(bookedArray = []) {
        morningContainer.innerHTML = '';
        eveningContainer.innerHTML = '';
        selectedTime = null;
        checkFormValidity();
        
        const now = new Date();
        const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
        const isToday = (dateInput.value === localNow.toISOString().split('T')[0]);

        const isTimePassed = (timeStr) => {
            if (!isToday) return false;
            const [time, modifier] = timeStr.split(' ');
            let [hours, minutes] = time.split(':');
            hours = parseInt(hours, 10);
            if (modifier === 'PM' && hours !== 12) hours += 12;
            if (modifier === 'AM' && hours === 12) hours = 0;
            
            const slotTime = new Date();
            slotTime.setHours(hours, parseInt(minutes, 10), 0, 0);
            return now > slotTime;
        };

        const createSlotBtn = (time) => {
            const isBooked = bookedArray.includes(time) || isTimePassed(time);
            const btn = document.createElement('div');
            btn.className = `slot-btn ${isBooked ? 'booked' : ''}`;
            btn.textContent = time;
            
            if (!isBooked) {
                btn.onclick = () => {
                    document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    selectedTime = time;
                    checkFormValidity();
                };
            }
            return btn;
        };

        morningTimes.forEach(t => morningContainer.appendChild(createSlotBtn(t)));
        eveningTimes.forEach(t => eveningContainer.appendChild(createSlotBtn(t)));
    }

    function calculatePrice() {
        const sport = sportSelect.value;
        const d = new Date(dateInput.value);
        const day = d.getDay(); // 0 is Sunday, 6 is Saturday
        
        if (sport === 'badminton') {
            currentPrice = 500;
        } else {
            // Pickleball (Friday, Saturday, Sunday = 1000)
            if (day === 0 || day === 5 || day === 6) currentPrice = 1000;
            else currentPrice = 800;
        }
        
        displayPrice.textContent = `₹${currentPrice}`;
    }

    async function fetchBookings() {
        const date = dateInput.value;
        const court = courtSelect.value;
        
        if (!date) return;
        
        document.getElementById('loading-slots').style.display = 'inline';
        
        try {
            const response = await fetch(`/api/slots?date=${date}&court=${court}`);
            const data = await response.json();
            renderSlots(data.booked_slots || []);
        } catch (e) {
            console.error("Failed to fetch slots", e);
            renderSlots([]); 
        } finally {
            document.getElementById('loading-slots').style.display = 'none';
        }
    }

    function checkFormValidity() {
        if (selectedTime && dateInput.value) {
            submitBtn.disabled = false;
        } else {
            submitBtn.disabled = true;
        }
    }

    function showAlert(msg, isError) {
        alertBox.textContent = msg;
        alertBox.className = isError ? 'alert-error' : 'alert-success';
        alertBox.style.display = 'block';
        setTimeout(() => alertBox.style.display = 'none', 5000);
    }

    // Event Listeners
    sportSelect.addEventListener('change', () => { calculatePrice(); fetchBookings(); });
    courtSelect.addEventListener('change', () => { fetchBookings(); });
    dateInput.addEventListener('change', () => { calculatePrice(); fetchBookings(); });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        submitBtn.disabled = true;
        submitBtn.textContent = 'Redirecting...';

        let userId = null;
        let userName = 'Guest';
        const userStr = localStorage.getItem('currentUser');
        if (userStr) {
            const u = JSON.parse(userStr);
            userId = u.id;
            userName = u.name;
        }

        const payload = {
            sport: sportSelect.value,
            court: courtSelect.value,
            date: dateInput.value,
            time_slot: selectedTime,
            price: currentPrice,
            extra_time: 0,
            user_id: userId,
            user_name: userName
        };

        // Cache order data and hop to checkout
        localStorage.setItem('checkoutData', JSON.stringify(payload));
        window.location.href = '/checkout';
    });

    // Initial load
    calculatePrice();
    fetchBookings();
});
