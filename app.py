from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import sqlite3
import requests
import os
import threading

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

DB_FILE = 'database.sqlite'

# -----------------
# Telegram Bot Config
# -----------------
def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def send_telegram_message(text):
    conn = get_db_connection()
    try:
        bot_token_row = conn.execute('SELECT value FROM settings WHERE key = "telegram_bot_token"').fetchone()
        chat_id_row = conn.execute('SELECT value FROM settings WHERE key = "telegram_chat_id"').fetchone()
    except:
        bot_token_row, chat_id_row = None, None
    conn.close()
    
    bot_token = bot_token_row['value'] if bot_token_row else ""
    chat_id = chat_id_row['value'] if chat_id_row else ""
    
    if not bot_token or not chat_id or bot_token == "YOUR_TELEGRAM_BOT_TOKEN_HERE":
        try:
            print(f"[Mock Telegram Message]: {text}")
        except UnicodeEncodeError:
            print("[Mock Telegram Message]: " + text.encode('ascii', 'ignore').decode('ascii'))
        return
        
    url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML"
    }
    try:
        requests.post(url, json=payload)
    except Exception as e:
        print(f"Failed to send Telegram message: {e}")

# -----------------
# API Endpoints
# -----------------

@app.route('/api/slots', methods=['GET'])
def get_booked_slots():
    date = request.args.get('date')
    court = request.args.get('court')
    
    if not date or not court:
        return jsonify({"error": "Missing date or court parameter"}), 400
        
    conn = get_db_connection()
    # Find all currently booked time slots for the specific date and court
    bookings = conn.execute(
        'SELECT time_slot FROM bookings WHERE date = ? AND court = ? AND status = "confirmed"',
        (date, court)
    ).fetchall()
    conn.close()
    
    booked_slots = [b['time_slot'] for b in bookings]
    return jsonify({"booked_slots": booked_slots})

@app.route('/api/register', methods=['POST'])
def register_user():
    data = request.json
    name = data.get('name')
    email = data.get('email', '').strip()
    phone = data.get('phone', '')
    password = data.get('password', '').strip()
    
    if not all([name, email, password]):
        return jsonify({"error": "Missing fields"}), 400
        
    hashed_pwd = generate_password_hash(password)
    conn = get_db_connection()
    try:
        cursor = conn.execute(
            'INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)',
            (name, email, phone, hashed_pwd)
        )
        conn.commit()
        user_id = cursor.lastrowid
        conn.close()
        return jsonify({"success": True, "user": {"id": user_id, "name": name, "email": email}})
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({"error": "Email already registered"}), 409

@app.route('/api/login', methods=['POST'])
def login_user():
    data = request.json
    email = data.get('email', '').strip()
    password = data.get('password', '').strip()
    
    if not email or not password:
        return jsonify({"error": "Missing fields"}), 400
        
    conn = get_db_connection()
    # Perform case-insensitive match for the email, preserving password precision
    user = conn.execute('SELECT * FROM users WHERE lower(email) = lower(?)', (email,)).fetchone()
    conn.close()
    
    if user and check_password_hash(user['password'], password):
        return jsonify({"success": True, "user": {"id": user['id'], "name": user['name'], "email": user['email']}})
    
    return jsonify({"error": "Invalid email or password"}), 401

@app.route('/api/user/bookings', methods=['GET'])
def get_user_bookings():
    user_id = request.args.get('user_id')
    if not user_id:
        return jsonify({"error": "User ID required"}), 400
        
    conn = get_db_connection()
    bookings = conn.execute(
        'SELECT * FROM bookings WHERE user_id = ? ORDER BY date DESC, time_slot DESC',
        (user_id,)
    ).fetchall()
    conn.close()
    return jsonify({"bookings": [dict(ix) for ix in bookings]})

@app.route('/api/book', methods=['POST'])
def book_slot():
    data = request.json
    sport = data.get('sport')
    court = data.get('court')
    date = data.get('date')
    time_slot = data.get('time_slot')
    price = data.get('price')
    user_name = data.get('user_name', 'Guest')
    extra_time = data.get('extra_time', '0')
    
    if not all([sport, court, date, time_slot]):
        return jsonify({"error": "Missing required fields"}), 400

    conn = get_db_connection()
    
    # Verify it isn't already booked
    existing = conn.execute(
        'SELECT id FROM bookings WHERE date = ? AND court = ? AND time_slot = ? AND status = "confirmed"',
        (date, court, time_slot)
    ).fetchone()
    
    if existing:
        conn.close()
        return jsonify({"error": "Slot already booked"}), 409

    # Save to database
    conn.execute(
        'INSERT INTO bookings (user_id, sport, court, date, time_slot, extra_time, price, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        (data.get('user_id'), sport, court, date, time_slot, str(extra_time), price, 'confirmed')
    )
    conn.commit()
    conn.close()

    # Send Notification
    message = (
        f"🎾 <b>New Booking Received!</b>\n\n"
        f"<b>Customer:</b> {user_name}\n"
        f"<b>Sport:</b> {sport}\n"
        f"<b>Court:</b> {court}\n"
        f"<b>Date:</b> {date}\n"
        f"<b>Time:</b> {time_slot}\n"
        f"<b>Extra Time:</b> {extra_time} increments (30m each)\n"
        f"<b>Total Price:</b> ₹{price}"
    )
    threading.Thread(target=send_telegram_message, args=(message,)).start()

    return jsonify({"success": True, "message": "Booking confirmed!"})

@app.route('/api/contact', methods=['POST'])
def submit_contact():
    data = request.json
    name = data.get('name')
    email = data.get('email')
    user_msg = data.get('message')
    
    if not all([name, email, user_msg]):
        return jsonify({"error": "Missing fields"}), 400
        
    conn = get_db_connection()
    conn.execute(
        'INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)',
        (name, email, user_msg)
    )
    conn.commit()
    conn.close()
    
    # Send Notification
    telegram_msg = (
        f"📩 <b>New Contact Form Submission</b>\n\n"
        f"<b>Name:</b> {name}\n"
        f"<b>Email:</b> {email}\n"
        f"<b>Message:</b> {user_msg}"
    )
    threading.Thread(target=send_telegram_message, args=(telegram_msg,)).start()
    
    return jsonify({"success": True, "message": "Message successfully submitted."})

@app.route('/api/admin/contacts', methods=['GET'])
def admin_get_contacts():
    if request.headers.get('Authorization') != 'Admin admin123':
        return jsonify({"error": "Unauthorized Access"}), 401

    conn = get_db_connection()
    contacts = conn.execute('SELECT * FROM contacts ORDER BY created_at DESC').fetchall()
    conn.close()
    return jsonify({"contacts": [dict(ix) for ix in contacts]})

# -----------------
# Admin API Endpoints
# -----------------
@app.route('/api/admin/bookings', methods=['GET'])
def get_all_bookings():
    if request.headers.get('Authorization') != 'Admin admin123':
        return jsonify({"error": "Unauthorized Access"}), 401

    conn = get_db_connection()
    bookings = conn.execute(
        'SELECT * FROM bookings ORDER BY date DESC, time_slot DESC'
    ).fetchall()
    conn.close()
    
    # Convert rows to dicts
    result = [dict(ix) for ix in bookings]
    return jsonify({"bookings": result})

@app.route('/api/admin/bookings/<int:id>', methods=['PUT'])
def update_booking(id):
    if request.headers.get('Authorization') != 'Admin admin123':
        return jsonify({"error": "Unauthorized Access"}), 401

    conn = get_db_connection()
    # Check if exists
    booking = conn.execute('SELECT * FROM bookings WHERE id = ?', (id, )).fetchone()
    if not booking:
        conn.close()
        return jsonify({"error": "Not found"}), 404
        
    data = request.json or {}
    new_status = data.get('status', booking['status'])
    
    conn.execute('UPDATE bookings SET status = ? WHERE id = ?', (new_status, id))
    conn.commit()
    conn.close()
    
    return jsonify({"success": True, "message": "Booking updated successfully"})

@app.route('/api/admin/users', methods=['GET'])
def admin_get_users():
    if request.headers.get('Authorization') != 'Admin admin123':
        return jsonify({"error": "Unauthorized Access"}), 401

    conn = get_db_connection()
    users = conn.execute('''
        SELECT users.id, users.name, users.email, users.phone, 
               COUNT(bookings.id) as total_bookings, 
               IFNULL(SUM(bookings.price), 0) as total_spent 
        FROM users 
        LEFT JOIN bookings ON users.id = bookings.user_id 
        GROUP BY users.id 
        ORDER BY total_spent DESC
    ''').fetchall()
    conn.close()
    return jsonify({"users": [dict(ix) for ix in users]})

@app.route('/api/admin/settings', methods=['GET', 'PUT'])
def admin_settings():
    if request.headers.get('Authorization') != 'Admin admin123':
        return jsonify({"error": "Unauthorized Access"}), 401

    conn = get_db_connection()
    if request.method == 'GET':
        rows = conn.execute('SELECT key, value FROM settings').fetchall()
        settings_dict = {row['key']: row['value'] for row in rows}
        conn.close()
        return jsonify(settings_dict)

    if request.method == 'PUT':
        data = request.json or {}
        for key, value in data.items():
            conn.execute('UPDATE settings SET value = ? WHERE key = ?', (str(value), str(key)))
        conn.commit()
        conn.close()
        return jsonify({"success": True, "message": "Settings updated"})

# -----------------
# Frontend Static Routing
# -----------------
@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/login')
def serve_login():
    return send_from_directory('.', 'login.html')

@app.route('/account')
def serve_account():
    return send_from_directory('.', 'login.html')

@app.route('/booking')
def serve_booking():
    return send_from_directory('.', 'booking.html')

@app.route('/checkout')
def serve_checkout():
    return send_from_directory('.', 'checkout.html')

@app.route('/admin')
def serve_admin():
    return send_from_directory('.', 'admin.html')

@app.route('/terms-conditions')
def serve_tos():
    return send_from_directory('.', 'tos.html')

@app.route('/cancellation-refund')
def serve_cancellation():
    return send_from_directory('.', 'cancellation.html')

@app.route('/privacy-policy')
def serve_privacy():
    return send_from_directory('.', 'privacy.html')

if __name__ == '__main__':
    conn = get_db_connection()
    conn.execute('''CREATE TABLE IF NOT EXISTS users
             (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT UNIQUE, phone TEXT, password TEXT)''')
    conn.execute('''CREATE TABLE IF NOT EXISTS bookings
             (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, sport TEXT, date TEXT, time_slot TEXT, court TEXT, status TEXT)''')
    conn.execute('''CREATE TABLE IF NOT EXISTS contacts
             (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, message TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)''')
    conn.commit()
    conn.close()

    import os
    port = int(os.environ.get("PORT", 10000))
    app.run(host='0.0.0.0', port=port)
