from datetime import datetime, timezone
from functools import wraps
import os

from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt_identity,
    jwt_required
)
from werkzeug.security import generate_password_hash, check_password_hash


# =========================================================
# APP CONFIGURATION
# =========================================================

app = Flask(__name__)

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
DATABASE_PATH = os.path.join(BASE_DIR, "lifeshield.db")

app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{DATABASE_PATH}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Development secret.
# Later we will move this into .env for production.
app.config["JWT_SECRET_KEY"] = os.getenv(
    "JWT_SECRET_KEY",
    "lifeshield-development-secret-change-this"
)

CORS(app)

db = SQLAlchemy(app)
jwt = JWTManager(app)


# =========================================================
# DATABASE MODELS
# =========================================================

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(db.String(120), nullable=False)

    email = db.Column(
        db.String(150),
        unique=True,
        nullable=False,
        index=True
    )

    phone = db.Column(db.String(30), nullable=True)

    password_hash = db.Column(db.String(255), nullable=False)

    role = db.Column(
        db.String(30),
        nullable=False,
        default="user"
    )

    is_verified = db.Column(
        db.Boolean,
        default=False
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    emergency_requests = db.relationship(
        "EmergencyRequest",
        backref="user",
        lazy=True
    )

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(
            self.password_hash,
            password
        )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "role": self.role,
            "is_verified": self.is_verified,
            "created_at": self.created_at.isoformat()
            if self.created_at else None
        }


class EmergencyRequest(db.Model):
    __tablename__ = "emergency_requests"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    emergency_type = db.Column(
        db.String(80),
        nullable=False
    )

    description = db.Column(
        db.Text,
        nullable=True
    )

    severity = db.Column(
        db.String(30),
        nullable=False,
        default="unknown"
    )

    required_service = db.Column(
        db.String(80),
        nullable=True
    )

    latitude = db.Column(
        db.Float,
        nullable=True
    )

    longitude = db.Column(
        db.Float,
        nullable=True
    )

    location_text = db.Column(
        db.String(255),
        nullable=True
    )

    status = db.Column(
        db.String(40),
        nullable=False,
        default="REQUESTED"
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "emergency_type": self.emergency_type,
            "description": self.description,
            "severity": self.severity,
            "required_service": self.required_service,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "location_text": self.location_text,
            "status": self.status,
            "created_at": self.created_at.isoformat()
            if self.created_at else None,
            "updated_at": self.updated_at.isoformat()
            if self.updated_at else None
        }


# =========================================================
# DATABASE INITIALIZATION
# =========================================================

with app.app_context():
    db.create_all()


# =========================================================
# HELPER FUNCTIONS
# =========================================================

def error_response(message, status_code=400):
    return jsonify({
        "success": False,
        "message": message
    }), status_code


def success_response(data=None, message="Success", status_code=200):
    response = {
        "success": True,
        "message": message
    }

    if data is not None:
        response["data"] = data

    return jsonify(response), status_code


def current_user():
    user_id = get_jwt_identity()

    try:
        user_id = int(user_id)
    except (TypeError, ValueError):
        return None

    return db.session.get(User, user_id)


def role_required(*allowed_roles):

    def decorator(function):

        @wraps(function)
        @jwt_required()
        def wrapper(*args, **kwargs):

            user = current_user()

            if not user:
                return error_response(
                    "User not found.",
                    404
                )

            if user.role not in allowed_roles:
                return error_response(
                    "You do not have permission to access this resource.",
                    403
                )

            return function(*args, **kwargs)

        return wrapper

    return decorator


# =========================================================
# HEALTH CHECK
# =========================================================

@app.route("/")
def home():

    return jsonify({
        "app": "LifeShield",
        "status": "running",
        "message": "LifeShield Emergency Assistance API"
    })


@app.route("/api/health")
def health():

    return jsonify({
        "status": "healthy",
        "service": "LifeShield Backend",
        "database": "connected"
    })


# =========================================================
# REGISTER
# =========================================================

@app.route("/api/auth/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    phone = str(data.get("phone", "")).strip()
    password = str(data.get("password", ""))

    if not name:
        return error_response(
            "Name is required."
        )

    if not email:
        return error_response(
            "Email is required."
        )

    if not password:
        return error_response(
            "Password is required."
        )

    if len(password) < 6:
        return error_response(
            "Password must contain at least 6 characters."
        )

    existing_user = User.query.filter_by(
        email=email
    ).first()

    if existing_user:
        return error_response(
            "An account with this email already exists.",
            409
        )

    user = User(
        name=name,
        email=email,
        phone=phone or None,
        role="user"
    )

    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    access_token = create_access_token(
        identity=str(user.id)
    )

    return success_response(
        data={
            "user": user.to_dict(),
            "access_token": access_token
        },
        message="Account created successfully.",
        status_code=201
    )


# =========================================================
# LOGIN
# =========================================================

@app.route("/api/auth/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not email or not password:
        return error_response(
            "Email and password are required."
        )

    user = User.query.filter_by(
        email=email
    ).first()

    if not user or not user.check_password(password):
        return error_response(
            "Invalid email or password.",
            401
        )

    access_token = create_access_token(
        identity=str(user.id)
    )

    return success_response(
        data={
            "user": user.to_dict(),
            "access_token": access_token
        },
        message="Login successful."
    )


# =========================================================
# CURRENT USER
# =========================================================

@app.route("/api/auth/me", methods=["GET"])
@jwt_required()
def me():

    user = current_user()

    if not user:
        return error_response(
            "User not found.",
            404
        )

    return success_response(
        data={
            "user": user.to_dict()
        }
    )


# =========================================================
# CREATE EMERGENCY REQUEST
# =========================================================

@app.route("/api/emergencies", methods=["POST"])
@jwt_required()
def create_emergency():

    user = current_user()

    if not user:
        return error_response(
            "User not found.",
            404
        )

    data = request.get_json(silent=True) or {}

    emergency_type = str(
        data.get("emergency_type", "")
    ).strip()

    description = str(
        data.get("description", "")
    ).strip()

    severity = str(
        data.get("severity", "unknown")
    ).strip().lower()

    required_service = str(
        data.get("required_service", "")
    ).strip()

    location_text = str(
        data.get("location_text", "")
    ).strip()

    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not emergency_type:
        return error_response(
            "Emergency type is required."
        )

    allowed_severity = {
        "low",
        "medium",
        "high",
        "critical",
        "unknown"
    }

    if severity not in allowed_severity:
        severity = "unknown"

    emergency = EmergencyRequest(
        user_id=user.id,
        emergency_type=emergency_type,
        description=description or None,
        severity=severity,
        required_service=required_service or None,
        latitude=latitude,
        longitude=longitude,
        location_text=location_text or None,
        status="REQUESTED"
    )

    db.session.add(emergency)
    db.session.commit()

    return success_response(
        data={
            "emergency": emergency.to_dict()
        },
        message="Emergency request created.",
        status_code=201
    )


# =========================================================
# GET MY EMERGENCIES
# =========================================================

@app.route("/api/emergencies", methods=["GET"])
@jwt_required()
def my_emergencies():

    user = current_user()

    if not user:
        return error_response(
            "User not found.",
            404
        )

    emergencies = EmergencyRequest.query.filter_by(
        user_id=user.id
    ).order_by(
        EmergencyRequest.created_at.desc()
    ).all()

    return success_response(
        data={
            "emergencies": [
                emergency.to_dict()
                for emergency in emergencies
            ]
        }
    )


# =========================================================
# GET SINGLE EMERGENCY
# =========================================================

@app.route("/api/emergencies/<int:emergency_id>", methods=["GET"])
@jwt_required()
def get_emergency(emergency_id):

    user = current_user()

    emergency = db.session.get(
        EmergencyRequest,
        emergency_id
    )

    if not emergency:
        return error_response(
            "Emergency request not found.",
            404
        )

    if emergency.user_id != user.id:
        return error_response(
            "You do not have access to this emergency request.",
            403
        )

    return success_response(
        data={
            "emergency": emergency.to_dict()
        }
    )


# =========================================================
# UPDATE EMERGENCY STATUS
# =========================================================

@app.route(
    "/api/emergencies/<int:emergency_id>/status",
    methods=["PATCH"]
)
@jwt_required()
def update_emergency_status(emergency_id):

    user = current_user()

    emergency = db.session.get(
        EmergencyRequest,
        emergency_id
    )

    if not emergency:
        return error_response(
            "Emergency request not found.",
            404
        )

    # For now, the requesting user can only cancel
    # their own request.
    if emergency.user_id != user.id:
        return error_response(
            "You do not have access to this emergency request.",
            403
        )

    data = request.get_json(silent=True) or {}

    new_status = str(
        data.get("status", "")
    ).strip().upper()

    allowed_user_statuses = {
        "CANCELLED"
    }

    if new_status not in allowed_user_statuses:
        return error_response(
            "Invalid status update."
        )

    emergency.status = new_status
    db.session.commit()

    return success_response(
        data={
            "emergency": emergency.to_dict()
        },
        message="Emergency status updated."
    )


# =========================================================
# SIMPLE EMERGENCY ANALYSIS
# =========================================================

@app.route("/api/emergencies/analyze", methods=["POST"])
def analyze_emergency():

    data = request.get_json(silent=True) or {}

    text = str(
        data.get("text", "")
    ).strip().lower()

    if not text:
        return error_response(
            "Emergency description is required."
        )

    medical_words = [
        "pain",
        "injury",
        "bleeding",
        "unconscious",
        "heart",
        "breathing",
        "breath",
        "chest",
        "accident",
        "blood"
    ]

    fire_words = [
        "fire",
        "smoke",
        "burning",
        "flames"
    ]

    police_words = [
        "robbery",
        "theft",
        "attack",
        "threat",
        "violence",
        "danger"
    ]

    ambulance_words = [
        "ambulance",
        "hospital",
        "accident",
        "injury",
        "unconscious",
        "breathing"
    ]

    category = "GENERAL EMERGENCY"
    required_service = "Emergency Assistance"
    severity = "medium"

    if any(word in text for word in fire_words):

        category = "FIRE EMERGENCY"
        required_service = "Fire & Rescue"
        severity = "critical"

    elif any(word in text for word in police_words):

        category = "POLICE EMERGENCY"
        required_service = "Police"
        severity = "high"

    elif any(word in text for word in medical_words):

        category = "MEDICAL EMERGENCY"
        required_service = "Medical / Ambulance"
        severity = "high"

    elif any(word in text for word in ambulance_words):

        category = "MEDICAL EMERGENCY"
        required_service = "Ambulance"
        severity = "high"

    return success_response(
        data={
            "category": category,
            "required_service": required_service,
            "severity": severity,
            "input": text
        },
        message="Emergency analyzed."
    )


# =========================================================
# ADMIN STATS
# =========================================================

@app.route("/api/admin/stats", methods=["GET"])
@role_required("admin")
def admin_stats():

    total_users = User.query.count()
    total_emergencies = EmergencyRequest.query.count()

    requested = EmergencyRequest.query.filter_by(
        status="REQUESTED"
    ).count()

    completed = EmergencyRequest.query.filter_by(
        status="COMPLETED"
    ).count()

    return success_response(
        data={
            "total_users": total_users,
            "total_emergencies": total_emergencies,
            "requested": requested,
            "completed": completed
        }
    )


# =========================================================
# ERROR HANDLERS
# =========================================================

@app.errorhandler(404)
def not_found(error):

    return error_response(
        "API endpoint not found.",
        404
    )


@app.errorhandler(500)
def internal_error(error):

    db.session.rollback()

    return error_response(
        "Internal server error.",
        500
    )


# =========================================================
# RUN SERVER
# =========================================================

if __name__ == "__main__":

    print()
    print("======================================")
    print("       🛡️ LIFESHIELD BACKEND")
    print("======================================")
    print("Database:", DATABASE_PATH)
    print("Server: http://127.0.0.1:5000")
    print("Health: http://127.0.0.1:5000/api/health")
    print("======================================")
    print()

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )