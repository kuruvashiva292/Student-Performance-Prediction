from flask import Flask, request, jsonify, send_from_directory, session
import joblib
import numpy as np
import os
import json
import requests
import secrets
from datetime import timedelta
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")

# Render sets RENDER=true on its servers.
IS_PRODUCTION = os.environ.get("RENDER") == "true"

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SECRET_KEY = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
USE_SUPABASE = bool(SUPABASE_URL and SUPABASE_SECRET_KEY)
SECRET_KEY = os.environ.get("SECRET_KEY", "")

if IS_PRODUCTION and not (USE_SUPABASE and SECRET_KEY):
    raise RuntimeError("Set SUPABASE_URL, SUPABASE_SECRET_KEY and SECRET_KEY.")

app.config.update(
    SECRET_KEY=SECRET_KEY or secrets.token_hex(32),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=IS_PRODUCTION,
    PERMANENT_SESSION_LIFETIME=timedelta(days=7),
    MAX_CONTENT_LENGTH=16 * 1024,
)

MODEL_PATH = os.path.join(BASE_DIR, "student_model.joblib")
USERS_PATH = os.path.join(BASE_DIR, "users.json")
FEATURES = [
    "attendance",
    "study_hours",
    "previous_score",
    "assignment_score",
    "sleep_hours",
]

def load_model():
    if not os.path.exists(MODEL_PATH):
        return None
    return joblib.load(MODEL_PATH)

model = load_model()

# ---------- User storage: Supabase when configured, users.json on your computer ----------

class UserExists(Exception):
    pass

def supabase_request(method, **kwargs):
    headers = {"apikey": SUPABASE_SECRET_KEY}
    # Old service_role keys (JWTs) also need the Authorization header; sb_secret_ keys must not use it.
    if SUPABASE_SECRET_KEY.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {SUPABASE_SECRET_KEY}"
    return requests.request(
        method, f"{SUPABASE_URL}/rest/v1/app_users", headers=headers, timeout=10, **kwargs
    )

def load_local_users():
    if not os.path.exists(USERS_PATH):
        return {}
    try:
        with open(USERS_PATH, "r", encoding="utf-8") as file:
            users = json.load(file)
            return users if isinstance(users, dict) else {}
    except (json.JSONDecodeError, OSError):
        return {}

def find_user(email):
    if not USE_SUPABASE:
        return load_local_users().get(email)
    response = supabase_request(
        "GET", params={"email": f"eq.{email}", "select": "name,email,password_hash", "limit": 1}
    )
    response.raise_for_status()
    rows = response.json()
    return rows[0] if rows else None

def create_user(user):
    if not USE_SUPABASE:
        users = load_local_users()
        if user["email"] in users:
            raise UserExists
        users[user["email"]] = user
        with open(USERS_PATH, "w", encoding="utf-8") as file:
            json.dump(users, file, indent=2)
        return
    response = supabase_request("POST", json=user)
    if response.status_code == 409:  # email is the primary key
        raise UserExists
    response.raise_for_status()

def public_user(user):
    return {"name": user["name"], "email": user["email"]}

@app.errorhandler(requests.RequestException)
def database_error(error):
    app.logger.error("Supabase request failed: %s", type(error).__name__)
    return jsonify({"error": "The database is unavailable. Please try again later."}), 503

@app.get("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.get("/health")
def health():
    return jsonify({"status": "ok", "model_loaded": model is not None})

@app.post("/api/signup")
def signup():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object in the request body."}), 400

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400
    if " " in email or "@" not in email or "." not in email:
        return jsonify({"error": "Enter a valid email address."}), 400
    if len(password) < 8 or not any(char.isalpha() for char in password) or not any(char.isdigit() for char in password):
        return jsonify({"error": "Password must be 8+ characters with a letter and a number."}), 400

    user = {
        "name": name[:100],
        "email": email,
        "password_hash": generate_password_hash(password),
    }
    try:
        create_user(user)
    except UserExists:
        return jsonify({"error": "An account already exists for this email."}), 409
    return jsonify({"message": "Account created.", "user": public_user(user)}), 201

@app.post("/api/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object in the request body."}), 400

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    user = find_user(email)

    if not user or not check_password_hash(user.get("password_hash", ""), password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.clear()
    session["email"] = user["email"]
    session.permanent = bool(data.get("remember"))
    return jsonify({"message": "Login successful.", "user": public_user(user)})

@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out."})

@app.post("/predict")
def predict():
    if "email" not in session:
        return jsonify({"error": "Please log in to make predictions."}), 401

    if model is None:
        return jsonify({
            "error": "Model not found. Run 'python train_model.py' first."
        }), 503

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Send a JSON object in the request body."}), 400

    missing = [field for field in FEATURES if field not in data]
    if missing:
        return jsonify({"error": "Missing required fields.", "fields": missing}), 400

    try:
        values = [float(data[field]) for field in FEATURES]
    except (TypeError, ValueError):
        return jsonify({"error": "All input values must be numbers."}), 400

    limits = {
        "attendance": (0, 100),
        "study_hours": (0, 24),
        "previous_score": (0, 100),
        "assignment_score": (0, 100),
        "sleep_hours": (0, 24),
    }
    for field, value in zip(FEATURES, values):
        low, high = limits[field]
        if not low <= value <= high:
            return jsonify({
                "error": f"{field} must be between {low} and {high}."
            }), 400

    prediction = float(model.predict(np.array(values).reshape(1, -1))[0])
    prediction = round(max(0, min(100, prediction)), 2)

    if prediction >= 75:
        category = "High"
    elif prediction >= 50:
        category = "Average"
    else:
        category = "Needs Improvement"

    return jsonify({
        "predicted_score": prediction,
        "performance_level": category,
        "note": "This is an estimate, not a guaranteed result."
    })

if __name__ == "__main__":
    # Local use only. The live server is started by gunicorn (see render.yaml).
    app.run(port=5000, debug=os.environ.get("FLASK_DEBUG") == "1")
