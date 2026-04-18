import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash

conn = sqlite3.connect('database.sqlite')
conn.row_factory = sqlite3.Row
user = conn.execute('SELECT email, password FROM users LIMIT 1').fetchone()
conn.close()

if user:
    print('Testing DB Hash directly:')
    print('Email:', user['email'])
    print('Hash in DB:', user['password'])
    print('Length of hash:', len(user['password']))
    
    # We will test if we can even hash a string and check it back correctly.
    test_pwd = 'password123'
    test_hash = generate_password_hash(test_pwd)
    print('Test hash:', test_hash)
    print('Test hash match:', check_password_hash(test_hash, test_pwd))
else:
    print('No user found.')
