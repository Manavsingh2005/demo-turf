document.addEventListener('DOMContentLoaded', () => {
    const alertBox = document.getElementById('alert');
    const confirmBtn = document.getElementById('confirm-btn');
    const cartWrapper = document.getElementById('cart-details');
    
    // Fetch data
    const cartDataRaw = localStorage.getItem('checkoutData');
    if (!cartDataRaw) {
        cartWrapper.innerHTML = '<p>Your cart is empty.</p><a href="/booking" class="btn btn-outline">Go Back</a>';
        confirmBtn.style.display = 'none';
        return;
    }
    const cart = JSON.parse(cartDataRaw);
    let extraQty = 0;
    const basePrice = cart.price;

    function renderCart() {
        const grandTotal = basePrice + (extraQty * 400);
        const extraInfo = extraQty > 0 ? `<div class="detail-row"><span>Extra Time (${extraQty} x 30m)</span><span>₹${extraQty * 400}</span></div>` : '';

        cartWrapper.innerHTML = `
            <div class="detail-row">
                <span>Sport</span>
                <span style="font-weight:600; text-transform:capitalize;">${cart.sport}</span>
            </div>
            <div class="detail-row">
                <span>Court</span>
                <span style="font-weight:600; text-transform:capitalize;">${cart.court.replace('-', ' ')}</span>
            </div>
            <div class="detail-row">
                <span>Date & Time</span>
                <span style="font-weight:600;">${cart.date} | ${cart.time_slot}</span>
            </div>
            <div class="detail-row" style="margin-top: 1rem;">
                <span>Base Booking (1 Hour)</span>
                <span>₹${basePrice}</span>
            </div>
            ${extraInfo}
            <div class="total-row">
                <span>Grand Total</span>
                <span>₹${grandTotal}</span>
            </div>
        `;
    }

    renderCart();

    const btnMinus = document.getElementById('xt-minus');
    const btnPlus = document.getElementById('xt-plus');
    const txtQty = document.getElementById('xt-qty');

    if(btnPlus) {
        btnPlus.addEventListener('click', () => {
            extraQty++;
            txtQty.textContent = extraQty;
            renderCart();
        });
        
        btnMinus.addEventListener('click', () => {
            if(extraQty > 0) {
                extraQty--;
                txtQty.textContent = extraQty;
                renderCart();
            }
        });
    }

    function showAlert(msg) {
        alertBox.textContent = msg;
        alertBox.className = 'alert-error';
        alertBox.style.display = 'block';
        setTimeout(() => alertBox.style.display = 'none', 5000);
    }

    confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Processing...';
        
        cart.extra_time = extraQty;
        cart.price = basePrice + (extraQty * 400);

        try {
            const res = await fetch('/api/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(cart)
            });
            const responseData = await res.json();
            
            if (res.ok) {
                localStorage.removeItem('checkoutData');
                document.getElementById('success-modal').classList.add('active');
            } else {
                showAlert(responseData.error || 'Failed to confirm booking.');
                confirmBtn.disabled = false;
                confirmBtn.textContent = 'Confirm Booking';
            }
        } catch (e) {
            showAlert('Network error occurred.');
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Confirm Booking';
        }
    });
});
