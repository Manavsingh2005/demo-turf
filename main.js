document.addEventListener('DOMContentLoaded', () => {
    // Mobile Menu Toggle
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const closeMenuBtn = document.querySelector('.close-menu-btn');
    const mobileMenu = document.querySelector('.mobile-menu');
    const mobileLinks = document.querySelectorAll('.mobile-menu a');

    if (mobileMenuBtn && closeMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.add('active');
            document.body.style.overflow = 'hidden'; // Prevent scrolling
        });

        closeMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.remove('active');
            document.body.style.overflow = '';
        });

        // Close menu on link click
        mobileLinks.forEach(link => {
            link.addEventListener('click', () => {
                mobileMenu.classList.remove('active');
                document.body.style.overflow = '';
            });
        });
    }

    // Scroll Animations (Intersection Observer)
    const fadeElements = document.querySelectorAll('.fade-up, .fade-in');

    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const scrollObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Optional: Stop observing once it has become visible
                // observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    fadeElements.forEach(element => {
        scrollObserver.observe(element);
    });

    // Navbar Glass Effect on Scroll
    const navbar = document.querySelector('.navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.background = 'rgba(5, 7, 10, 0.9)';
            navbar.style.borderBottom = '1px solid rgba(57, 255, 20, 0.2)';
        } else {
            navbar.style.background = 'rgba(10, 14, 23, 0.6)';
            navbar.style.borderBottom = '1px solid rgba(255, 255, 255, 0.08)';
        }
    });

    // Trigger observer on load for elements above the fold
    setTimeout(() => {
        fadeElements.forEach(element => {
            const rect = element.getBoundingClientRect();
            if (rect.top < window.innerHeight) {
                element.classList.add('visible');
            }
        });
    }, 100);

    // Global Auth check for Navbar rendering
    function renderGlobalAuth() {
        const userStr = localStorage.getItem('currentUser');
        const loginLinks = document.querySelectorAll('.login-link');
        if (userStr) {
            const u = JSON.parse(userStr);
            loginLinks.forEach(link => {
                link.textContent = 'My Account';
                link.href = '/account'; // Acts as dashboard
            });
        }
    }
    renderGlobalAuth();
});

// Global Contact Form Handler
window.submitContact = async function(e) {
    e.preventDefault();
    const btn = document.getElementById('contact-submit-btn');
    const status = document.getElementById('contact-status');
    const payload = {
        name: document.getElementById('contact-name').value,
        email: document.getElementById('contact-email').value,
        message: document.getElementById('contact-message').value
    };

    btn.disabled = true;
    btn.textContent = 'Sending...';
    
    try {
        const res = await fetch('/api/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        if(res.ok) {
            status.style.color = "var(--neon-green)";
            status.textContent = "Message is sent, you'll get a reply within 24 hours.";
            status.style.display = 'block';
            document.getElementById('contact-form').reset();
            btn.style.display = 'none';
        } else {
            status.style.color = "#ff3232";
            status.textContent = "Failed to send message. Please try again.";
            status.style.display = 'block';
        }
    } catch(err) {
        status.style.color = "#ff3232";
        status.textContent = "Network Error.";
        status.style.display = 'block';
    }
    
    btn.disabled = false;
    btn.textContent = 'Send Message';
};
