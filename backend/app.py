import os
import json
from datetime import timedelta
from functools import wraps
from decimal import Decimal
from datetime import datetime, timedelta
import win32print

from flask import Flask, request, jsonify, session, Blueprint
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from psycopg2 import errors as psycopg2_errors 
import psycopg2
from dotenv import load_dotenv


# --- Initialization & Configuration ---
load_dotenv()
app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY")
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(hours=2)
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = False

bp = Blueprint('api', __name__, url_prefix='/api')

# Apply CORS directly to the Blueprint
CORS(
    bp,
    origins="*",
    supports_credentials=True,
    allow_headers="*",
    expose_headers="*",
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"]
)

# --- Database Configuration ---
DB_NAME = os.environ.get("DB_NAME", "pos_db")
DB_USER = os.environ.get("DB_USER", "postgres")
DB_PASSWORD = os.environ.get("DB_PASSWORD", "rootadmin")
DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")

def get_db_connection():
    try:
        conn = psycopg2.connect(
            host=DB_HOST, database=DB_NAME, user=DB_USER, password=DB_PASSWORD, port=DB_PORT
        )
        return conn
    except psycopg2.OperationalError as e:
        # Crucial to see if the connection itself fails
        print(f"Database connection error: {e}")
        return None


def execute_query(sql, params=None, fetch_one=False, fetch_all=False):
    conn = get_db_connection()
    if conn is None: return None
    result = None
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            
            # Only attempt to read results if the cursor has a description (i.e. a SELECT or RETURNING)
            if cur.description is not None and (fetch_one or fetch_all):
                columns = [desc[0] for desc in cur.description]
                if fetch_one:
                    row = cur.fetchone()
                    if row:
                        # Convert Decimal values to floats for JSON serialization
                        row = list(row)
                        for i, v in enumerate(row):
                            if isinstance(v, Decimal):
                                row[i] = float(v)
                        result = dict(zip(columns, row))
                elif fetch_all:
                    rows = cur.fetchall()
                    results = []
                    for row in rows:
                        row = list(row)
                        for i, v in enumerate(row):
                            if isinstance(v, Decimal):
                                row[i] = float(v)
                        results.append(dict(zip(columns, row)))
                    result = results

            # Commit after a successful execution
            conn.commit()
            if result is None:  # If no data was fetched (a non-RETURNING DML query)
                result = True

    except psycopg2.Error as e:
        print(f"Database Error: {e}")
        if conn: conn.rollback()
        raise  # Reraise the exception for routes to handle unique violations or other errors

    finally:
        if conn: conn.close()
        return result

# --- Setup Database & Default Admin ---
def setup_db():
    conn = get_db_connection()
    if conn is None:
        print("Cannot connect to DB. Check DB server and connection parameters.")
        return
    try:
        with conn.cursor() as cur:
            # --------------------------------------
            # Categories Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS categories (
                    id SERIAL PRIMARY KEY,
                    name VARCHAR(100) UNIQUE NOT NULL
                );
            """)

            # --------------------------------------
            # Users Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id SERIAL PRIMARY KEY,
                    username VARCHAR(100) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    role VARCHAR(50) NOT NULL CHECK (role IN ('Admin', 'Waiter')),
                    name VARCHAR(255) NOT NULL,
                    is_active BOOLEAN DEFAULT TRUE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)

            # --------------------------------------
            # Items Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS items (
                    id SERIAL PRIMARY KEY,
                    name VARCHAR(255) UNIQUE NOT NULL,
                    description TEXT,
                    price NUMERIC(10, 2) NOT NULL,
                    category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
                    image_url TEXT,
                    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)

            # --------------------------------------
            # Transactions Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS transactions (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER REFERENCES users(id),
                    transaction_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    total_amount NUMERIC(10,2) NOT NULL,
                    tax_amount NUMERIC(10,2) NOT NULL,
                    payment_method VARCHAR(50) NOT NULL DEFAULT 'Cash',
                    receipt_json JSONB
                );
            """)

            # --------------------------------------
            # Transaction Details Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS transaction_details (
                    id SERIAL PRIMARY KEY,
                    transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
                    item_id INTEGER REFERENCES items(id),
                    quantity INTEGER NOT NULL,
                    unit_price NUMERIC(10,2) NOT NULL,
                    line_total NUMERIC(10,2) NOT NULL
                );
            """)

            # --------------------------------------
            # Company Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS company (
                    id INTEGER PRIMARY KEY DEFAULT 1,
                    company_name VARCHAR(255) NOT NULL DEFAULT 'My POS System',
                    address TEXT DEFAULT '123 Business Lane, City',
                    telephone_number VARCHAR(50) DEFAULT '555-1234',
                    tin_number VARCHAR(50) DEFAULT '000-000-000',
                    tax_amount NUMERIC(4, 3) NOT NULL DEFAULT 0.05
                );
            """)

            # --------------------------------------
            # Receipt Settings Table
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS receipt_settings (
                    id SERIAL PRIMARY KEY,
                    include_tax BOOLEAN DEFAULT TRUE,
                    show_company_name BOOLEAN DEFAULT TRUE,
                    show_address BOOLEAN DEFAULT TRUE, 
                    show_tin BOOLEAN DEFAULT TRUE,
                    footer_msg TEXT DEFAULT 'Thank you for your purchase'
                );
            """)

            # --------------------------------------
            # Item Types Table (New for Printer System)
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS item_types (
                    id SERIAL PRIMARY KEY,
                    type_name VARCHAR(50) UNIQUE NOT NULL,
                    description TEXT
                );
            """)

            # --------------------------------------
            # Printers Table (New)
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS printers (
                    id SERIAL PRIMARY KEY,
                    logical_name VARCHAR(50) NOT NULL,
                    device_path VARCHAR(255) NOT NULL,
                    is_active BOOLEAN DEFAULT TRUE,
                    notes TEXT
                );
            """)

            # --------------------------------------
            # Printer-ItemType Junction Table (New)
            # --------------------------------------
            cur.execute("""
                CREATE TABLE IF NOT EXISTS printer_item_types (
                    id SERIAL PRIMARY KEY,
                    printer_id INTEGER REFERENCES printers(id) ON DELETE CASCADE,
                    item_type_id INTEGER REFERENCES item_types(id) ON DELETE CASCADE,
                    print_price BOOLEAN DEFAULT FALSE,
                    print_tax BOOLEAN DEFAULT FALSE,
                    UNIQUE(printer_id, item_type_id)
                );
            """)


            # --------------------------------------
            # Add item_type_id column to items table if it doesn't exist
            # --------------------------------------
            cur.execute("""
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM information_schema.columns
                        WHERE table_name='items' AND column_name='item_type_id'
                    ) THEN
                        ALTER TABLE items
                        ADD COLUMN item_type_id INTEGER REFERENCES item_types(id) ON DELETE SET NULL;
                    END IF;
                END$$;
            """)

            # --------------------------------------
            # Ensure a default company row exists
            # --------------------------------------
            cur.execute("INSERT INTO company (id) VALUES (1) ON CONFLICT (id) DO NOTHING;")
            cur.execute("INSERT INTO receipt_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;")

        conn.commit()
        print("DB setup complete.")

    except Exception as e:
        print(f"Error setting up DB (Rolling back changes): {e}")
        if conn:
            conn.rollback()

    finally:
        if conn:
            conn.close()

def insert_initial_admin():
    conn = get_db_connection()
    if conn is None: return
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM users;")
            count = cur.fetchone()[0]
            if count == 0:
                pw_hash = generate_password_hash("password")
                cur.execute("""
                    INSERT INTO users (username, password_hash, role, name)
                    VALUES (%s, %s, %s, %s)
                """, ('admin', pw_hash, 'Admin', 'System Administrator'))
                conn.commit()
                print("Default admin created.")
    except Exception as e:
        print(f"Error inserting admin: {e}")
        if conn: conn.rollback()
    finally:
        if conn: conn.close()

# --- Decorators (UNCHANGED) ---
def login_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'logged_in' not in session:
            return jsonify({"message": "Unauthorized"}), 401
        return f(*args, **kwargs)
    return wrapper

def role_required(*roles):
    def decorator(f):
        @wraps(f)
        @login_required
        def wrapper(*args, **kwargs):
            user_role = session.get('role')
            if user_role not in roles:  # ✅ check membership in tuple
                return jsonify({"message": "Forbidden"}), 403
            return f(*args, **kwargs)
        return wrapper
    return decorator



@bp.route("/local-printers", methods=["GET"])
@login_required
def get_local_printers():
    try:
        printers = [p[2] for p in win32print.EnumPrinters(2)]  # List printer names
        return jsonify(printers), 200
    except Exception as e:
        print("Error fetching local printers:", e)
        return jsonify({"message": "Could not fetch local printers"}), 500


# ------------------------------------------------------------------
# --- Receipts Templates ---
# ------------------------------------------------------------------

def build_customer_receipt(company, trx, items, subtotal, tax, total, footer_msg):
    lines = []
    lines.append(company["company_name"])
    if company["show_address"]:
        lines.append(company["address"])
    if company["show_tin"]:
        lines.append(f"TIN: {company['tin_number']}")
    lines.append("----------------------------------------")
    lines.append(f"Receipt #: {trx['id']}")
    lines.append(f"Date: {trx['transaction_time']}")
    lines.append(f"Cashier: {trx['cashier_name']}")
    lines.append("----------------------------------------")
    lines.append("Item              Qty   Unit   Total")
    
    for it in items:
        name = it["name"]
        qty = it["quantity"]
        unit = float(it["unit_price"])
        tot = float(it["line_total"])
        lines.append(f"{name[:15]:15} {qty:>3}  {unit:>6.2f}  {tot:>6.2f}")

    lines.append("----------------------------------------")
    lines.append(f"Subtotal:            {subtotal:.2f}")
    if tax > 0:
        lines.append(f"Tax:                 {tax:.2f}")
    lines.append(f"TOTAL:               {total:.2f}")
    lines.append("----------------------------------------")
    lines.append(footer_msg)
    lines.append("\n\n\n")  # feed paper
    return "\n".join(lines)


#-------------------------------------------------------------------------
#-------------------------------------------------------------------------

def build_kitchen_receipt(header, trx_id, items):
    lines = []
    lines.append(f"*** {header.upper()} ***")
    lines.append(f"Order #: {trx_id}")
    lines.append("----------------------------------------")

    for it in items:
        name = it["name"]
        qty = it["quantity"]
        lines.append(f"{qty:>3} x {name}")

    lines.append("----------------------------------------")
    lines.append("PRINTED FROM POS")
    lines.append("\n\n\n")
    return "\n".join(lines)


# ------------------------------------------------------------------
# --- AUTH ROUTES (UNCHANGED) ---
# ------------------------------------------------------------------
@bp.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json()
    username = data.get("username")
    password = data.get("password")
    if not username or not password:
        return jsonify({"message": "Missing username/password"}), 400
    user = execute_query(
        "SELECT id, username, password_hash, role FROM users WHERE username=%s AND is_active=TRUE",
        (username,), fetch_one=True
    )

    if isinstance(user, bool):
        user = None

    
    if user is None:
        return jsonify({"message": "Invalid username or password"}), 401
    elif not check_password_hash(user["password_hash"], password):
        return jsonify({"message": "Invalid username or password"}), 401

    session['user_id'] = user['id']
    session['role'] = user['role']
    session['logged_in'] = True
    return jsonify({"user": {"id": user['id'], "username": user['username'], "role": user['role']}}), 200



@bp.route("/auth/logout", methods=["POST"])
@login_required
def logout():
    session.clear()
    return jsonify({"message": "Logged out"}), 200

@bp.route("/auth/me", methods=["GET"])
@login_required
def get_me():
    return jsonify({"id": session.get('user_id'), "role": session.get('role')}), 200

# ------------------------------------------------------------------
# --- CATEGORY ROUTES (NEW) ---
# ------------------------------------------------------------------
@bp.route("/categories", methods=["GET"])
@login_required
def get_categories():
    categories = execute_query("SELECT id, name FROM categories ORDER BY name ASC", fetch_all=True)
    return jsonify(categories), 200

@bp.route("/categories", methods=["POST"])
@role_required("Admin")
def create_category():
    data = request.get_json()
    name = data.get("name")
    if not name:
        return jsonify({"message": "Category name is required"}), 400
    try:
        sql = "INSERT INTO categories (name) VALUES (%s) RETURNING id;"
        result = execute_query(sql, (name,), fetch_one=True)
        if result is None: return jsonify({"message": "Error creating category"}), 500
        return jsonify({"id": result['id']}), 201
    except psycopg2_errors.UniqueViolation:
        return jsonify({"message": "Category name already exists"}), 409
    except Exception as e:
        # Catch unexpected errors during category creation
        print(f"Error creating category: {e}")
        return jsonify({"message": "Server error creating category"}), 500

# NOTE: Add PUT and DELETE /categories/<id> for full CRUD later if needed

# ------------------------------------------------------------------
# --- ITEM ROUTES (MODIFIED) ---
# ------------------------------------------------------------------
@bp.route("/items", methods=["GET"])
@login_required
def get_items():
    sql = """
        SELECT 
            i.id, i.name, i.description, i.price, i.image_url, 
            i.category_id, c.name AS category_name,
            i.item_type_id, it.type_name AS item_type_name
        FROM items i
        JOIN categories c ON i.category_id = c.id
        LEFT JOIN item_types it ON i.item_type_id = it.id
        ORDER BY i.name ASC
    """
    items = execute_query(sql, fetch_all=True)
    return jsonify(items), 200 if items is not None else 500


@bp.route("/items", methods=["POST"])
@role_required("Admin")
def create_item():
    data = request.get_json()
    required = ['name', 'price', 'category_id']
    if not all(k in data for k in required):
        return jsonify({"message": "Missing required fields: name, price, category_id"}), 400

    try:
        sql = """
            INSERT INTO items (name, description, price, category_id, image_url, item_type_id)
            VALUES (%s, %s, %s, %s, %s, %s) RETURNING id
        """
        result = execute_query(sql, (
            data.get("name"),
            data.get("description", ""),
            data.get("price"),
            data.get("category_id"),
            data.get("image_url", ""),
            data.get("item_type_id")  # NEW
        ), fetch_one=True)

        if result is None: 
            return jsonify({"message": "Error creating item"}), 500
        return jsonify({"id": result['id']}), 201

    except psycopg2_errors.UniqueViolation:
        return jsonify({"message": "Item name already exists"}), 409
    except psycopg2_errors.ForeignKeyViolation:
        return jsonify({"message": "Category ID or Item Type ID is invalid"}), 400
    except Exception as e:
        print(f"Error creating item: {e}")
        return jsonify({"message": "Server error creating item"}), 500

@bp.route("/items/<int:item_id>", methods=["PUT"])
@role_required("Admin")
def update_item(item_id):
    data = request.get_json()
    updates = []
    params = []

    # Fields that can be updated
    for field in ['name','description','price','category_id','image_url','item_type_id']:
        if field in data:
            updates.append(f"{field}=%s")
            params.append(data[field])

    if not updates:
        return jsonify({"message": "No update data"}), 400

    updates.append("last_updated=CURRENT_TIMESTAMP")
    params.append(item_id)

    sql = f"UPDATE items SET {', '.join(updates)} WHERE id=%s RETURNING id;"
    try:
        result = execute_query(sql, tuple(params), fetch_one=True)
        if result is None:
            return jsonify({"message": "Item not found"}), 404
        return jsonify({"id": result['id']}), 200
    except Exception as e:
        print(f"Error updating item: {e}")
        return jsonify({"message": "Server error updating item"}), 500

@bp.route("/items/<int:item_id>", methods=["DELETE"])
@role_required("Admin")
def delete_item(item_id):
    sql = "DELETE FROM items WHERE id=%s RETURNING id;"
    result = execute_query(sql, (item_id,), fetch_one=True)
    if result is None:
        return jsonify({"message": "Item not found"}), 404
    return jsonify({"id": result['id']}), 200



# ------------------------------------------------------------------
# --- USERS CRUD (UNCHANGED) ---
# ------------------------------------------------------------------
@bp.route("/users", methods=["GET"])
@role_required("Admin")
def get_users():
    users = execute_query("SELECT id, username, role, name, is_active FROM users ORDER BY username", fetch_all=True)
    return jsonify(users), 200

@bp.route("/users", methods=["POST"])
@role_required("Admin")
def create_user():
    data = request.get_json()
    
    required_fields = ['username', 'password', 'role', 'name']
    if not all(k in data for k in required_fields):
        return jsonify({"message": "Missing required fields."}), 400
    
    try:
        pw_hash = generate_password_hash(data['password']) 
        sql = "INSERT INTO users (username, password_hash, role, name) VALUES (%s, %s, %s, %s) RETURNING id;"
        result = execute_query(sql, (data['username'], pw_hash, data['role'], data['name']), fetch_one=True)
        
        if result and 'id' in result: 
            return jsonify({"id": result['id']}), 201

        return jsonify({"message": "Error: Database operation failed. Check server logs."}), 500

    except psycopg2_errors.UniqueViolation as e:
        print(f"DB Error (Unique Violation): {e}")
        return jsonify({"message": "Username already exists. Please choose a different username."}), 409
        
    except Exception as e:
        print(f"Unhandled User Creation Error: {e}") 
        return jsonify({"message": "Server error during user creation. Check server logs for details."}), 500

@bp.route("/users/<int:user_id>", methods=["PUT"])
@role_required("Admin")
def update_user(user_id):
    data = request.get_json()
    updates=[]
    params=[]
    for field in ['username','password','role','name','is_active']:
        if field in data:
            if field=='password':
                updates.append("password_hash=%s")
                params.append(generate_password_hash(data[field]))
            else:
                updates.append(f"{field}=%s")
                params.append(data[field])
    if not updates: return jsonify({"message":"No update data"}),400
    params.append(user_id)
    sql=f"UPDATE users SET {', '.join(updates)} WHERE id=%s RETURNING id;"
    result=execute_query(sql, tuple(params), fetch_one=True)
    if result is None: return jsonify({"message":"Error updating user"}),500
    return jsonify({"id":result['id']}),200

@bp.route("/users/<int:user_id>", methods=["DELETE"])
@role_required("Admin")
def delete_user(user_id):
    sql="DELETE FROM users WHERE id=%s RETURNING id;"
    result=execute_query(sql,(user_id,), fetch_one=True)
    if result is None: return jsonify({"message":"Error deleting user"}),500
    return jsonify({"id":result['id']}),200

# ------------------------------------------------------------------
# --- RECEIPTS AND TRANSACTIONS (UNCHANGED) ---
# ------------------------------------------------------------------
@bp.route("/receipts", methods=["POST"])
@login_required
def create_receipt():
    data = request.get_json()
    user_id = session.get('user_id')
    items = data.get('items', [])
    subtotal = data.get('subtotal', 0)
    tax = data.get('tax', 0)
    total = data.get('total', 0)

    # Insert transaction
    sql = """
        INSERT INTO transactions (user_id, total_amount, tax_amount, receipt_json)
        VALUES (%s,%s,%s,%s) RETURNING id
    """
    try:
        # 1. Execute query and capture the new ID
        result = execute_query(sql, (user_id, subtotal, tax, json.dumps(data)), fetch_one=True)
        if result is None: return jsonify({"message": "Error saving transaction"}), 500
        transaction_id = result['id']

        # 2. Insert transaction details (unchanged)
        for item in items:
            sql_detail = """
                INSERT INTO transaction_details (transaction_id, item_id, quantity, unit_price, line_total)
                VALUES (%s,%s,%s,%s,%s)
            """
            execute_query(sql_detail, (
                transaction_id,
                item.get('item_id'),
                item.get('qty'),
                item.get('unit_price'),
                item.get('total')
            ))
        
        # 3. FIX: Return the ID under the expected key 'id'
        # This will make the frontend's 'savedReceipt' look like: { id: 456 }
        return jsonify({"id": transaction_id}), 201
        
    except Exception as e:
        print(f"Error in create_receipt: {e}")
        return jsonify({"message": "Server error during transaction creation."}), 500

@bp.route("/transactions", methods=["GET"])
@role_required("Admin")
def get_transactions():
    user_id = request.args.get("cashier_id")
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    print(user_id)
    print(start_date)
    print(end_date)
    sql = "SELECT t.*, u.username AS cashier_name FROM transactions t JOIN users u ON t.user_id=u.id WHERE 1=1"
    params = []
    if user_id:
        sql += " AND user_id=%s"
        params.append(user_id)
    if start_date:
        start_dt = datetime.strptime(start_date, "%Y-%m-%d")
        start_dt = start_dt.replace(hour=0, minute=0, second=0)
        sql += " AND transaction_time >= %s"
        params.append(start_dt)
    if end_date:
        end_dt = datetime.strptime(end_date, "%Y-%m-%d")
        end_dt = end_dt.replace(hour=23, minute=59, second=59)
        sql += " AND transaction_time <= %s"
        params.append(end_dt)
    sql += " ORDER BY transaction_time DESC"
    transactions = execute_query(sql, tuple(params) if params else None, fetch_all=True)
    return jsonify(transactions), 200 if transactions is not None else 500
# app.py (New Route added under the existing transactions section)
# ------------------------------------------------------------------
# --- RECEIPTS AND TRANSACTIONS ---
# ------------------------------------------------------------------


@bp.route("/transactions/<int:transaction_id>", methods=["GET"])
@login_required
def get_transaction(transaction_id):
    """Fetches a single transaction by ID, used primarily for reprinting receipts."""
    sql = """
        SELECT t.*, u.username AS cashier_name 
        FROM transactions t 
        JOIN users u ON t.user_id = u.id
        WHERE t.id = %s;
    """
    transaction = execute_query(sql, (transaction_id,), fetch_one=True)
    
    if transaction is None:
        return jsonify({"message": "Transaction not found."}), 404
        
    return jsonify(transaction), 200


@bp.route("/transactions/<int:transaction_id>/details", methods=["GET"])
@login_required
def get_transaction_details(transaction_id):
    """Fetches line items for a specific transaction."""
    sql = """
        SELECT 
            td.id,
            td.quantity,
            td.unit_price,
            td.line_total,
            i.name AS item_name -- i.name will be NULL if the item was deleted
        FROM transaction_details td
        LEFT JOIN items i ON td.item_id = i.id
        WHERE td.transaction_id = %s
        ORDER BY td.id ASC;
    """
    # The rest of the function remains the same
    details = execute_query(sql, (transaction_id,), fetch_all=True)
    
    # We allow an empty list if there are no details, but not a server error
    if details is None:
        return jsonify({"message": "Server error fetching details."}), 500
        
    return jsonify(details), 200

# ------------------------------------------------------------------
# --- COMPANY INFO CRUD (NEW) ---
# ------------------------------------------------------------------

@bp.route("/company", methods=["GET"])
@login_required # Anyone logged in can see company info
def get_company_info():
    """Retrieves the single company information record (ID=1)."""
    sql = "SELECT company_name, address, telephone_number, tin_number, tax_amount FROM company WHERE id=1;"
    result = execute_query(sql, fetch_one=True)
    
    if result is None:
        # Fallback if the default row somehow doesn't exist (shouldn't happen with setup_db)
        return jsonify({"message": "Company settings not found."}), 404
        
    return jsonify(result), 200


@bp.route("/company", methods=["PUT"])
@role_required("Admin")
def update_company_info():
    """Updates the single company information record (ID=1)."""
    data = request.get_json()
    fields = ["company_name", "address", "telephone_number", "tin_number", "tax_amount"]
    updates = []
    params = []
    
    for f in fields:
        if f in data:
            updates.append(f"{f}=%s")
            params.append(data[f])
            
    if not updates: 
        return jsonify({"message": "No fields to update"}), 400
        
    # Always update the single row with ID=1
    sql = f"UPDATE company SET {', '.join(updates)} WHERE id=1 RETURNING id;"
    result = execute_query(sql, tuple(params), fetch_one=True)
    
    if result is None:
        return jsonify({"message": "Error updating company settings"}), 500
        
    return jsonify({"message": "Company settings updated successfully."}), 200

# NOTE ON POST/DELETE: 
# Since this is a singleton table enforced by the ID=1 primary key, 
# POST and DELETE are generally not needed for the live application.
# POST is handled by setup_db(), and DELETE would destroy essential settings.

@bp.route("/company", methods=["POST"])
@role_required("Admin")
def create_company_info():
    # Only allow POST if the record does not exist (unlikely after setup_db)
    # This acts as a recovery or initial setup route
    data = request.get_json()
    required_fields = ['company_name', 'tax_amount']
    if not all(k in data for k in required_fields):
        return jsonify({"message": "Missing required fields: company_name and tax_amount."}), 400

    sql = """
        INSERT INTO company (company_name, address, telephone_number, tin_number, tax_amount)
        VALUES (%s, %s, %s, %s, %s)
        ON CONFLICT (id) DO NOTHING
        RETURNING id;
    """
    params = (
        data.get("company_name"), data.get("address", "N/A"),
        data.get("telephone_number", "N/A"), data.get("tin_number", "N/A"), 
        data.get("tax_amount")
    )
    result = execute_query(sql, params, fetch_one=True)
    
    if result is None:
        return jsonify({"message": "Company info already exists or database error."}), 409
        
    return jsonify({"id": result['id']}), 201

@bp.route("/company", methods=["DELETE"])
@role_required("Admin")
def delete_company_info():
    # Deleting this record is dangerous as it holds essential settings.
    # It's generally better to clear the fields using PUT.
    sql = "DELETE FROM company WHERE id=1 RETURNING id;"
    result = execute_query(sql, fetch_one=True)
    
    if result is None: 
        return jsonify({"message": "Company record not found (was it already deleted?)."}), 404
        
    return jsonify({"message": "Company record deleted. The system may require re-initialization."}), 200


# --- Receipt Settings GET/PUT (MODIFIED) ---
@bp.route("/settings/receipt", methods=["GET"])
@role_required("Admin", "Waiter")
def get_receipt_settings():
    result = execute_query("SELECT * FROM receipt_settings LIMIT 1", fetch_one=True)
    return jsonify(result), 200 if result else 500

@bp.route("/settings/receipt", methods=["PUT"])
@role_required("Admin")
def update_receipt_settings():
    data = request.get_json()
    # 💡 MODIFICATION: ADD 'tax_amount' to the list of updatable fields
    fields = [
        "include_tax",
        "tax_amount",  # <--- ADDED
        "show_company_name",
        "show_address",
        "show_tin",
        "footer_msg"
    ]
    
    updates=[]
    params=[]
    
    for f in fields:
        if f in data:
            updates.append(f"{f}=%s")
            params.append(data[f])
            
    if not updates: 
        return jsonify({"message":"No fields to update"}),400
        
    sql=f"UPDATE receipt_settings SET {', '.join(updates)} WHERE id=1 RETURNING id;"
    
    # Execute the query
    result = execute_query(sql, tuple(params), fetch_one=True)
    
    if result is None:
        return jsonify({"message":"Error updating settings"}),500
        
    return jsonify({"id":result['id']}),200

# --- ITEM TYPES CRUD ---
@bp.route("/item-types", methods=["GET"])
@login_required
def get_item_types():
    types = execute_query("SELECT * FROM item_types ORDER BY type_name ASC", fetch_all=True)
    return jsonify(types), 200

@bp.route("/item-types", methods=["POST"])
@role_required("Admin")
def create_item_type():
    data = request.get_json()
    type_name = data.get("type_name")
    description = data.get("description", "")
    if not type_name:
        return jsonify({"message": "type_name is required"}), 400
    try:
        result = execute_query(
            "INSERT INTO item_types (type_name, description) VALUES (%s,%s) RETURNING id;",
            (type_name, description), fetch_one=True
        )
        return jsonify({"id": result['id']}), 201
    except psycopg2_errors.UniqueViolation:
        return jsonify({"message": "Item type already exists"}), 409
    except Exception as e:
        print(f"Error creating item type: {e}")
        return jsonify({"message": "Server error"}), 500

@bp.route("/item-types/<int:type_id>", methods=["PUT"])
@role_required("Admin")
def update_item_type(type_id):
    data = request.get_json()
    updates, params = [], []
    for field in ['type_name','description']:
        if field in data:
            updates.append(f"{field}=%s")
            params.append(data[field])
    if not updates:
        return jsonify({"message": "No update data"}), 400
    params.append(type_id)
    sql = f"UPDATE item_types SET {', '.join(updates)} WHERE id=%s RETURNING id;"
    result = execute_query(sql, tuple(params), fetch_one=True)
    if not result:
        return jsonify({"message": "Item type not found"}), 404
    return jsonify({"id": result['id']}), 200

@bp.route("/item-types/<int:type_id>", methods=["DELETE"])
@role_required("Admin")
def delete_item_type(type_id):
    result = execute_query("DELETE FROM item_types WHERE id=%s RETURNING id;", (type_id,), fetch_one=True)
    if not result:
        return jsonify({"message": "Item type not found"}), 404
    return jsonify({"id": result['id']}), 200


# --- PRINTERS CRUD ---
@bp.route("/printers", methods=["GET"])
@login_required
def get_printers():
    printers = execute_query("SELECT * FROM printers ORDER BY logical_name ASC", fetch_all=True)
    return jsonify(printers), 200

@bp.route("/printers", methods=["POST"])
@role_required("Admin")
def create_printer():
    data = request.get_json()
    logical_name = data.get("logical_name")
    device_path = data.get("device_path")
    notes = data.get("notes","")
    if not logical_name or not device_path:
        return jsonify({"message": "logical_name and device_path are required"}), 400
    try:
        result = execute_query(
            "INSERT INTO printers (logical_name, device_path, notes) VALUES (%s,%s,%s) RETURNING id;",
            (logical_name, device_path, notes), fetch_one=True
        )
        return jsonify({"id": result['id']}), 201
    except Exception as e:
        print(f"Error creating printer: {e}")
        return jsonify({"message": "Server error"}), 500

@bp.route("/printers/<int:printer_id>", methods=["PUT"])
@role_required("Admin")
def update_printer(printer_id):
    data = request.get_json()
    updates, params = [], []
    for field in ['logical_name','device_path','is_active','notes']:
        if field in data:
            updates.append(f"{field}=%s")
            params.append(data[field])
    if not updates:
        return jsonify({"message": "No update data"}), 400
    params.append(printer_id)
    sql = f"UPDATE printers SET {', '.join(updates)} WHERE id=%s RETURNING id;"
    result = execute_query(sql, tuple(params), fetch_one=True)
    if not result:
        return jsonify({"message": "Printer not found"}), 404
    return jsonify({"id": result['id']}), 200

@bp.route("/printers/<int:printer_id>", methods=["DELETE"])
@role_required("Admin")
def delete_printer(printer_id):
    result = execute_query("DELETE FROM printers WHERE id=%s RETURNING id;", (printer_id,), fetch_one=True)
    if not result:
        return jsonify({"message": "Printer not found"}), 404
    return jsonify({"id": result['id']}), 200



# --- PRINTER-ITEMTYPE MAPPINGS ---
@bp.route("/printer-item-types", methods=["GET"])
@login_required
def get_printer_item_types():
    mappings = execute_query(
        """
        SELECT pit.id, p.logical_name AS printer_name, it.type_name AS item_type,
               pit.print_price, pit.print_tax
        FROM printer_item_types pit
        JOIN printers p ON pit.printer_id = p.id
        JOIN item_types it ON pit.item_type_id = it.id
        ORDER BY p.logical_name, it.type_name
        """,
        fetch_all=True
    )
    return jsonify(mappings), 200


@bp.route("/printer-item-types", methods=["POST"])
@role_required("Admin")
def assign_item_types_to_printer():
    """
    Assign multiple item types to a printer with optional price/tax flags.

    Expected JSON payload:
    {
        "printer_id": 1,
        "item_type_ids": [1, 2, 3],
        "print_price": true,
        "print_tax": false
    }
    """
    data = request.get_json(force=True)
    printer_id = data.get("printer_id")
    item_type_ids = data.get("item_type_ids", [])
    print_price = data.get("print_price", False)
    print_tax = data.get("print_tax", False)

    if not printer_id or not item_type_ids:
        return jsonify({"message": "printer_id and item_type_ids are required"}), 400

    created_ids = []

    try:
        # Build a list of tuples for bulk insert
        values_to_insert = []
        for item_type_id in item_type_ids:
            values_to_insert.append((printer_id, item_type_id, print_price, print_tax))

        # Use a single query with ON CONFLICT DO NOTHING to avoid duplicates
        query = """
            INSERT INTO printer_item_types (printer_id, item_type_id, print_price, print_tax)
            VALUES %s
            ON CONFLICT (printer_id, item_type_id) DO NOTHING
            RETURNING id;
        """

        # Use psycopg2.extras.execute_values for bulk insert
        import psycopg2.extras
        with get_db_connection().cursor() as cur:
            psycopg2.extras.execute_values(cur, query, values_to_insert)
            # fetch all inserted ids
            inserted = cur.fetchall()
            if inserted:
                created_ids = [row[0] for row in inserted]
            cur.connection.commit()

        print(f"Printer {printer_id} assigned item types {item_type_ids} with price={print_price}, tax={print_tax}")
        return jsonify({"created_ids": created_ids}), 201

    except Exception as e:
        print(f"Error assigning printer mappings: {e}")
        return jsonify({"message": "Server error"}), 500

# Update a printer-item mapping
@bp.route("/printer-item-types/<int:mapping_id>", methods=["PATCH"])
@role_required("Admin")
def update_printer_item_type(mapping_id):
    """
    Accepts JSON like:
    {
      "printer_id": 1,
      "item_type_ids": [1,2,3],
      "print_price": true,
      "print_tax": false
    }
    """
    data = request.get_json()
    printer_id = data.get("printer_id")
    item_type_ids = data.get("item_type_ids", [])
    print_price = data.get("print_price", False)
    print_tax = data.get("print_tax", False)

    if not printer_id or not item_type_ids:
        return jsonify({"message": "printer_id and item_type_ids are required"}), 400

    try:
        # For simplicity, update only the first item_type_id (can extend to multiple)
        item_type_id = item_type_ids[0]

        # Update mapping
        execute_query(
            """
            UPDATE printer_item_types
            SET printer_id=%s, item_type_id=%s, print_price=%s, print_tax=%s
            WHERE id=%s
            """,
            (printer_id, item_type_id, print_price, print_tax, mapping_id),
            commit=True
        )
        return jsonify({"message": "Mapping updated"}), 200
    except Exception as e:
        print(f"Error updating mapping: {e}")
        return jsonify({"message": "Server error"}), 500



@bp.route("/printer-item-types/<int:mapping_id>", methods=["DELETE"])
@role_required("Admin")
def delete_printer_item_type(mapping_id):
    result = execute_query(
        "DELETE FROM printer_item_types WHERE id=%s RETURNING id;",
        (mapping_id,),
        fetch_one=True
    )
    if not result:
        return jsonify({"message": "Mapping not found"}), 404
    return jsonify({"id": result['id']}), 200

#--------------------------------------------------------------------------------------------------------------------------------------------------------------
# Print Function
#--------------------------------------------------------------------------------------------------------------------------------------------------------------

@bp.route("/prepare_print", methods=["POST"])
@role_required("Admin", "Waiter")
def prepare_print():
    data = request.get_json()
    trx_id = data.get("transaction_id")
    if not trx_id:
        return jsonify({"message": "transaction_id required"}), 400

    conn = get_db_connection()
    cur = conn.cursor()

    # Load transaction items from DB
    cur.execute("""
        SELECT td.id, td.quantity, i.name, i.item_type_id
        FROM transaction_details td
        LEFT JOIN items i ON td.item_id = i.id
        WHERE td.transaction_id=%s
    """, (trx_id,))
    items_rows = cur.fetchall()
    if not items_rows:
        return jsonify({"message": "No items to print"}), 400

    # Group items by printer
    printer_groups = {}
    for row in items_rows:
        item_id, qty, name, item_type_id = row
        cur.execute("""
            SELECT p.device_path
            FROM printers p
            JOIN printer_item_types pit ON pit.printer_id = p.id
            WHERE pit.item_type_id = %s AND p.is_active=TRUE
        """, (item_type_id,))
        printers = [r[0] for r in cur.fetchall()]
        for printer in printers:
            printer_groups.setdefault(printer, []).append({
                "id": item_id,
                "name": name,
                "quantity": qty
            })

    conn.close()
    return jsonify(printer_groups), 200


@bp.route("/print_receipt", methods=["POST"])
@role_required("Admin", "Waiter")
def print_receipt():
    data = request.get_json()
    printer_plan = data.get("printer_ids", {})
    print(data)
    print(printer_plan)
    if not printer_plan:
        return jsonify({"message": "No printer plan provided"}), 400

    for printer, items in printer_plan.items():
        receipt_text = ""
        for item in items:
            receipt_text += f"{item['name']} x {item['quantity']}\n"

        try:
            hPrinter = win32print.OpenPrinter(printer)
            try:
                hJob = win32print.StartDocPrinter(hPrinter, 1, ("POS Receipt", None, "RAW"))
                win32print.StartPagePrinter(hPrinter)
                win32print.WritePrinter(hPrinter, receipt_text.encode('utf-8'))
                win32print.EndPagePrinter(hPrinter)
                win32print.EndDocPrinter(hPrinter)
            finally:
                win32print.ClosePrinter(hPrinter)
        except Exception as e:
            print(f"Error printing to {printer}: {e}")

    return jsonify({"message": "Receipts sent to printers", "status":200}), 200

# --- Health Check ---
@bp.route("/status")
def status():
    return jsonify({"status":"API running"}),200

# --- Register Blueprint ---
app.register_blueprint(bp)

if __name__ == "__main__":
    # Fix: Run database setup only once by disabling the reloader for the app.run() call.
    with app.app_context():
        print("Starting database setup...")
        setup_db()
        insert_initial_admin()
        print("Database initialization attempt complete.")
        
    app.run(host="0.0.0.0", port=5000, debug=False, use_reloader=False) # <<-- THE KEY FIX IS HERE