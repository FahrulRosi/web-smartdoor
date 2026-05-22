import base64
import datetime
import os
import random
import re
import smtplib
import uuid
from email.message import EmailMessage
from functools import wraps
from typing import Optional

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import (JWTManager, create_access_token,
                                create_refresh_token, get_jwt, get_jwt_identity,
                                jwt_required)
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

# Load environment variables dari file .env jika ada
load_dotenv()

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL", "sqlite:///smartdoor.db")
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-smartdoor-2026")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = datetime.timedelta(hours=8)
app.config["JWT_REFRESH_TOKEN_EXPIRES"] = datetime.timedelta(days=7)
app.config["UPLOAD_FOLDER"] = os.path.join(os.path.dirname(__file__), "uploads")
app.config["ALLOWED_IMAGE_EXTENSIONS"] = {"png", "jpg", "jpeg"}

MAX_LOGIN_ATTEMPTS = int(os.getenv("MAX_LOGIN_ATTEMPTS", 5))
LOGIN_BLOCK_MINUTES = int(os.getenv("LOGIN_BLOCK_MINUTES", 15))
FAILED_LOGIN_EXPIRY_HOURS = int(os.getenv("FAILED_LOGIN_EXPIRY_HOURS", 24))

os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

CORS(app, resources={r"/api/*": {"origins": "*"}})
app.url_map.strict_slashes = False

db = SQLAlchemy(app)
jwt = JWTManager(app)

VALID_CAPTCHA_CODE = os.getenv("VALID_CAPTCHA_CODE", "SMARTDOOR")
CAPTCHA_EXPIRY_SECONDS = int(os.getenv("CAPTCHA_EXPIRY_SECONDS", 120))
EMAIL_HOST = os.getenv("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", 465))
EMAIL_USERNAME = os.getenv("EMAIL_USERNAME", "")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD", "")
EMAIL_FROM = os.getenv("EMAIL_FROM", EMAIL_USERNAME)


class Admin(db.Model):
    __tablename__ = "admins"
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(30), nullable=False, default="admin")

    def verify_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    nama = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    telepon = db.Column(db.String(40), nullable=False)
    foto_wajah = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)


class LogAkses(db.Model):
    __tablename__ = "log_akses"
    id = db.Column(db.Integer, primary_key=True)
    waktu = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    lokasi = db.Column(db.String(120), nullable=False)
    status_liveness = db.Column(db.String(80), nullable=False)
    tindakan_hardware = db.Column(db.String(120), nullable=False)


class Notifikasi(db.Model):
    __tablename__ = "notifikasi"
    id = db.Column(db.Integer, primary_key=True)
    tipe = db.Column(db.String(80), nullable=False)
    message = db.Column(db.Text, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    is_read = db.Column(db.Boolean, default=False)


class OtpToken(db.Model):
    __tablename__ = "otp_tokens"
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    otp_code = db.Column(db.String(6), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    is_verified = db.Column(db.Boolean, default=False)


class FailedLoginAttempt(db.Model):
    __tablename__ = "failed_login_attempts"
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), nullable=False)
    ip_address = db.Column(db.String(45), nullable=False)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    last_attempt_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    blocked_until = db.Column(db.DateTime, nullable=True)
    __table_args__ = (db.UniqueConstraint('username', 'ip_address', name='uq_username_ip'),)


class CaptchaToken(db.Model):
    __tablename__ = "captcha_tokens"
    id = db.Column(db.Integer, primary_key=True)
    token = db.Column(db.String(64), unique=True, nullable=False)
    captcha_code = db.Column(db.String(8), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)
    used = db.Column(db.Boolean, default=False)


class RevokedToken(db.Model):
    __tablename__ = "revoked_tokens"
    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(120), nullable=False, unique=True)
    token_type = db.Column(db.String(10), nullable=False)
    revoked_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)


def create_database():
    with app.app_context():
        db.create_all()
        seed_default_data()


def seed_default_data():
    if Admin.query.filter_by(username="admin").first() is None:
        default_admin = Admin(
            username="admin",
            password_hash=generate_password_hash("admin123"),
            role="admin",
        )
        db.session.add(default_admin)

    if Admin.query.filter_by(username="operator").first() is None:
        default_operator = Admin(
            username="operator",
            password_hash=generate_password_hash("operator123"),
            role="operator",
        )
        db.session.add(default_operator)

    if LogAkses.query.count() == 0:
        sample_logs = [
            LogAkses(
                waktu=datetime.datetime.utcnow() - datetime.timedelta(minutes=10),
                lokasi="Lokasi Pintu Utama",
                status_liveness="Terverifikasi",
                tindakan_hardware="Solenoid Terbuka",
            ),
            LogAkses(
                waktu=datetime.datetime.utcnow() - datetime.timedelta(hours=1, minutes=5),
                lokasi="Pintu Belakang",
                status_liveness="Gagal Liveness",
                tindakan_hardware="Solenoid Tetap Terkunci",
            ),
            LogAkses(
                waktu=datetime.datetime.utcnow() - datetime.timedelta(days=1, hours=2),
                lokasi="Pintu Garasi",
                status_liveness="Terverifikasi",
                tindakan_hardware="Solenoid Terbuka",
            ),
        ]
        db.session.bulk_save_objects(sample_logs)

    if Notifikasi.query.count() == 0:
        sample_notifications = [
            Notifikasi(
                tipe="Serangan Spoofing",
                message="Deteksi percobaan spoofing wajah di pintu utama.",
                timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=5),
            ),
            Notifikasi(
                tipe="Upaya Paksa Solenoid",
                message="Sensor getaran mendeteksi tekanan paksa pada solenoid.",
                timestamp=datetime.datetime.utcnow() - datetime.timedelta(hours=3),
            ),
            Notifikasi(
                tipe="Akses Sukses",
                message="Akses berhasil oleh pengguna terdaftar di pintu belakang.",
                timestamp=datetime.datetime.utcnow() - datetime.timedelta(hours=6),
            ),
        ]
        db.session.bulk_save_objects(sample_notifications)

    if User.query.count() == 0:
        sample_user = User(
            nama="Dina Smartdoor",
            email="dina@example.com",
            telepon="+628123456789",
            foto_wajah="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA",
        )
        db.session.add(sample_user)

    db.session.commit()


def generate_otp_code() -> str:
    return f"{random.randint(1000, 9999):04d}"


def send_email_otp(email: str, otp_code: str) -> None:
    if not EMAIL_USERNAME or not EMAIL_PASSWORD:
        raise RuntimeError("Konfigurasi email tidak lengkap. Set EMAIL_USERNAME dan EMAIL_PASSWORD di .env.")

    msg = EmailMessage()
    msg["Subject"] = "[Smart Doorlock AI] OTP Verifikasi"
    msg["From"] = EMAIL_FROM
    msg["To"] = email
    msg.set_content(
        f"Kode OTP registrasi anda adalah: {otp_code}\n"
        "Kode ini valid selama 60 detik. Jangan bagikan kode ini kepada siapa pun."
    )

    with smtplib.SMTP_SSL(EMAIL_HOST, EMAIL_PORT) as smtp:
        smtp.login(EMAIL_USERNAME, EMAIL_PASSWORD)
        smtp.send_message(msg)


def is_token_revoked(jwt_payload: dict) -> bool:
    return RevokedToken.query.filter_by(jti=jwt_payload.get("jti")).first() is not None


@jwt.token_in_blocklist_loader
def check_if_token_revoked(jwt_header, jwt_payload):
    return is_token_revoked(jwt_payload)


def revoke_token(jti: str, token_type: str, expires_at: datetime.datetime) -> None:
    if not RevokedToken.query.filter_by(jti=jti).first():
        revoked = RevokedToken(jti=jti, token_type=token_type, expires_at=expires_at)
        db.session.add(revoked)
        db.session.commit()


def role_required(required_role: str):
    def wrapper(fn):
        @wraps(fn)
        def decorator(*args, **kwargs):
            jwt_data = get_jwt()
            current_role = jwt_data.get("role")
            if current_role != required_role:
                return jsonify({"message": "Akses ditolak. Role tidak sesuai."}), 403
            return fn(*args, **kwargs)
        return decorator
    return wrapper


def is_allowed_image(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in app.config["ALLOWED_IMAGE_EXTENSIONS"]


def save_uploaded_image(uploaded_file) -> str:
    if uploaded_file and is_allowed_image(uploaded_file.filename):
        safe_name = secure_filename(uploaded_file.filename)
        unique_name = f"{uuid.uuid4().hex}_{safe_name}"
        filepath = os.path.join(app.config["UPLOAD_FOLDER"], unique_name)
        uploaded_file.save(filepath)
        return os.path.relpath(filepath, os.path.dirname(__file__))
    raise ValueError("Format file foto wajah tidak didukung. Gunakan PNG, JPG, atau JPEG.")


def is_valid_email(email: str) -> bool:
    return bool(re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email))


def is_valid_phone(phone: str) -> bool:
    return bool(re.match(r"^[0-9+\-\s()]{6,20}$", phone))


def otp_is_expired(otp: OtpToken) -> bool:
    return (datetime.datetime.utcnow() - otp.created_at).total_seconds() > 60


def captcha_is_expired(captcha: CaptchaToken) -> bool:
    return datetime.datetime.utcnow() > captcha.expires_at


def cleanup_expired_tokens() -> None:
    expiration_threshold = datetime.datetime.utcnow() - datetime.timedelta(seconds=60)
    expired_otps = OtpToken.query.filter(OtpToken.created_at < expiration_threshold).all()
    for otp in expired_otps:
        db.session.delete(otp)

    expired_captchas = CaptchaToken.query.filter(CaptchaToken.expires_at < datetime.datetime.utcnow()).all()
    for captcha in expired_captchas:
        db.session.delete(captcha)

    if expired_otps or expired_captchas:
        db.session.commit()


def cleanup_expired_login_attempts() -> None:
    expiration_threshold = datetime.datetime.utcnow() - datetime.timedelta(hours=FAILED_LOGIN_EXPIRY_HOURS)
    expired_attempts = FailedLoginAttempt.query.filter(FailedLoginAttempt.last_attempt_at < expiration_threshold).all()
    for attempt in expired_attempts:
        db.session.delete(attempt)

    if expired_attempts:
        db.session.commit()


def get_client_ip() -> str:
    forwarded_for = request.headers.get("X-Forwarded-For", "")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.remote_addr or "unknown"


def get_failed_login_entry(username: str, ip_address: str) -> Optional[FailedLoginAttempt]:
    return FailedLoginAttempt.query.filter_by(username=username, ip_address=ip_address).first()


def is_login_blocked(username: str, ip_address: str) -> bool:
    attempt = get_failed_login_entry(username, ip_address)
    if attempt is None:
        return False
    if attempt.blocked_until and datetime.datetime.utcnow() < attempt.blocked_until:
        return True
    if attempt.attempts >= MAX_LOGIN_ATTEMPTS and attempt.last_attempt_at + datetime.timedelta(minutes=LOGIN_BLOCK_MINUTES) > datetime.datetime.utcnow():
        attempt.blocked_until = datetime.datetime.utcnow() + datetime.timedelta(minutes=LOGIN_BLOCK_MINUTES)
        db.session.commit()
        return True
    return False


def increment_failed_login(username: str, ip_address: str) -> None:
    attempt = get_failed_login_entry(username, ip_address)
    if attempt is None:
        attempt = FailedLoginAttempt(
            username=username,
            ip_address=ip_address,
            attempts=1,
            last_attempt_at=datetime.datetime.utcnow(),
        )
        db.session.add(attempt)
    else:
        attempt.attempts += 1
        attempt.last_attempt_at = datetime.datetime.utcnow()
        if attempt.attempts >= MAX_LOGIN_ATTEMPTS:
            attempt.blocked_until = datetime.datetime.utcnow() + datetime.timedelta(minutes=LOGIN_BLOCK_MINUTES)
    db.session.commit()


def reset_failed_login(username: str, ip_address: str) -> None:
    attempt = get_failed_login_entry(username, ip_address)
    if attempt:
        db.session.delete(attempt)
        db.session.commit()


def create_captcha_challenge() -> CaptchaToken:
    code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", k=6))
    token = uuid.uuid4().hex
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(seconds=CAPTCHA_EXPIRY_SECONDS)
    challenge = CaptchaToken(token=token, captcha_code=code, expires_at=expires_at)
    db.session.add(challenge)
    db.session.commit()
    return challenge


@app.route("/api/auth/captcha", methods=["GET"])
def get_captcha():
    challenge = create_captcha_challenge()
    return (
        jsonify(
            {
                "captcha_token": challenge.token,
                "captcha_code": challenge.captcha_code,
                "expires_at": challenge.expires_at.isoformat(),
                "message": "Captcha berhasil dibuat.",
            }
        ),
        200,
    )


@app.before_request
def before_request_cleanup():
    if request.path.startswith("/api/"):
        cleanup_expired_tokens()
        cleanup_expired_login_attempts()


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    username = data.get("username", "").strip()
    password = data.get("password", "")
    captcha = data.get("captcha", "").strip()
    captcha_token = data.get("captcha_token", "").strip()

    if not username or not password or not captcha:
        return jsonify({"message": "Semua field (username, password, captcha) wajib diisi."}), 400

    client_ip = get_client_ip()
    if is_login_blocked(username, client_ip):
        return (
            jsonify(
                {
                    "message": "Terjadi terlalu banyak percobaan login. Coba lagi beberapa menit kemudian.",
                }
            ),
            429,
        )

    if captcha_token:
        challenge = CaptchaToken.query.filter_by(token=captcha_token, used=False).first()
        if challenge is None or captcha_is_expired(challenge) or challenge.captcha_code != captcha:
            increment_failed_login(username, client_ip)
            return jsonify({"message": "Validasi CAPTCHA gagal."}), 401
        challenge.used = True
        db.session.commit()
    elif captcha != VALID_CAPTCHA_CODE:
        increment_failed_login(username, client_ip)
        return jsonify({"message": "Validasi CAPTCHA gagal."}), 401

    admin = Admin.query.filter_by(username=username).first()
    if admin is None or not admin.verify_password(password):
        increment_failed_login(username, client_ip)
        return jsonify({"message": "Kredensial tidak valid."}), 401

    reset_failed_login(username, client_ip)

    access_token = create_access_token(
        identity=admin.username,
        additional_claims={"role": admin.role},
    )
    refresh_token = create_refresh_token(
        identity=admin.username,
        additional_claims={"role": admin.role},
    )
    return jsonify(
        {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "message": "Login berhasil.",
        }
    ), 200


@app.route("/api/auth/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh_token():
    current_user = get_jwt_identity()
    jwt_data = get_jwt()
    role = jwt_data.get("role", "admin")
    new_access_token = create_access_token(
        identity=current_user,
        additional_claims={"role": role},
    )
    return jsonify({"access_token": new_access_token, "message": "Access token berhasil diperbarui."}), 200


@app.route("/api/auth/logout", methods=["POST"])
@jwt_required()
def logout():
    jwt_data = get_jwt()
    jti = jwt_data.get("jti")
    token_type = jwt_data.get("type")
    expires_timestamp = jwt_data.get("exp")
    expires_at = datetime.datetime.utcfromtimestamp(expires_timestamp)
    revoke_token(jti, token_type, expires_at)
    return jsonify({"message": "Access token berhasil dicabut."}), 200


@app.route("/api/auth/logout-refresh", methods=["POST"])
@jwt_required(refresh=True)
def logout_refresh():
    jwt_data = get_jwt()
    jti = jwt_data.get("jti")
    token_type = jwt_data.get("type")
    expires_timestamp = jwt_data.get("exp")
    expires_at = datetime.datetime.utcfromtimestamp(expires_timestamp)
    revoke_token(jti, token_type, expires_at)
    return jsonify({"message": "Refresh token berhasil dicabut."}), 200


@app.route("/api/register/send-otp", methods=["POST"])
@role_required("admin")
@jwt_required()
def send_otp():
    data = request.get_json() or {}
    nama = data.get("nama", "").strip()
    email = data.get("email", "").strip().lower()
    telepon = data.get("telepon", "").strip()

    if not nama or not email or not telepon:
        return jsonify({"message": "Nama, email, dan telepon wajib diisi."}), 400

    if not is_valid_email(email):
        return jsonify({"message": "Format email tidak valid."}), 400

    if not is_valid_phone(telepon):
        return jsonify({"message": "Format telepon tidak valid."}), 400

    otp_code = generate_otp_code()
    token = OtpToken.query.filter_by(email=email).first()
    if token is None:
        token = OtpToken(email=email, otp_code=otp_code, created_at=datetime.datetime.utcnow())
        db.session.add(token)
    else:
        token.otp_code = otp_code
        token.created_at = datetime.datetime.utcnow()
        token.is_verified = False

    db.session.commit()

    try:
        send_email_otp(email, otp_code)
    except Exception as exc:
        return (
            jsonify(
                {
                    "message": "Gagal mengirim email OTP. Periksa konfigurasi email.",
                    "error": str(exc),
                }
            ),
            500,
        )

    return jsonify({"message": "OTP telah dikirim ke email."}), 200


@app.route("/api/register/verify-otp", methods=["POST"])
@role_required("admin")
@jwt_required()
def verify_otp():
    data = request.get_json() or {}
    email = data.get("email", "").strip().lower()
    otp_code = data.get("otp_code", "").strip()

    if not email or not otp_code:
        return jsonify({"message": "Email dan kode OTP wajib diisi."}), 400

    token = OtpToken.query.filter_by(email=email).first()
    if token is None:
        return jsonify({"message": "Kode OTP tidak ditemukan."}), 404

    if otp_is_expired(token):
        return jsonify({"message": "Kode OTP telah kedaluwarsa."}), 401

    if token.otp_code != otp_code:
        return jsonify({"message": "Kode OTP tidak cocok."}), 401

    token.is_verified = True
    db.session.commit()

    verification_token = create_access_token(
        identity=email,
        expires_delta=datetime.timedelta(minutes=5),
        additional_claims={"verification": True},
    )

    return (
        jsonify(
            {
                "message": "Email berhasil diverifikasi.",
                "verification_token": verification_token,
            }
        ),
        200,
    )


@app.route("/api/register/save-user", methods=["POST"])
@role_required("admin")
@jwt_required()
def save_user():
    data = request.form.to_dict() if request.content_type and "multipart/form-data" in request.content_type else request.get_json() or {}
    nama = data.get("nama", "").strip()
    email = data.get("email", "").strip().lower()
    telepon = data.get("telepon", "").strip()
    foto_wajah = None

    uploaded_file = request.files.get("foto_wajah")
    if uploaded_file:
        try:
            foto_wajah = save_uploaded_image(uploaded_file)
        except ValueError as exc:
            return jsonify({"message": str(exc)}), 400
    else:
        foto_wajah = (data.get("foto_wajah") or "").strip()

    if not nama or not email or not telepon or not foto_wajah:
        return jsonify({"message": "Nama, email, telepon, dan foto wajah wajib diisi."}), 400

    if not is_valid_email(email):
        return jsonify({"message": "Format email tidak valid."}), 400

    if not is_valid_phone(telepon):
        return jsonify({"message": "Format telepon tidak valid."}), 400

    token = OtpToken.query.filter_by(email=email).first()
    if token is None or not token.is_verified:
        return jsonify({"message": "Email belum terverifikasi OTP."}), 401

    if User.query.filter_by(email=email).first():
        return jsonify({"message": "Pengguna dengan email ini sudah terdaftar."}), 409

    if isinstance(foto_wajah, str) and foto_wajah.startswith("data:image"):
        try:
            header, encoded = foto_wajah.split(",", 1)
            base64.b64decode(encoded)
        except Exception:
            return jsonify({"message": "Foto wajah tidak valid atau bukan data Base64."}), 400

    user = User(nama=nama, email=email, telepon=telepon, foto_wajah=foto_wajah)
    db.session.add(user)
    db.session.commit()

    return jsonify({"message": "Pengguna berhasil disimpan."}), 201


@app.route("/api/users", methods=["GET"])
@role_required("admin")
@jwt_required()
def get_users():
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify(
        [
            {
                "id": u.id,
                "nama": u.nama,
                "email": u.email,
                "telepon": u.telepon,
                "foto_wajah": u.foto_wajah,
                "created_at": u.created_at.isoformat(),
            }
            for u in users
        ]
    ), 200


@app.route("/api/users/<int:user_id>", methods=["DELETE"])
@role_required("admin")
@jwt_required()
def delete_user(user_id: int):
    user = User.query.get(user_id)
    if user is None:
        return jsonify({"message": "Pengguna tidak ditemukan."}), 404

    db.session.delete(user)
    db.session.commit()
    return jsonify({"message": "Pengguna berhasil dihapus."}), 200


@app.route("/api/logs", methods=["GET"])
@role_required("admin")
@jwt_required()
def get_logs():
    logs = LogAkses.query.order_by(LogAkses.waktu.desc()).all()
    return jsonify(
        [
            {
                "id": l.id,
                "waktu": l.waktu.isoformat(),
                "lokasi": l.lokasi,
                "status_liveness": l.status_liveness,
                "tindakan_hardware": l.tindakan_hardware,
            }
            for l in logs
        ]
    ), 200


@app.route("/api/notifications", methods=["GET"])
@role_required("admin")
@jwt_required()
def get_notifications():
    notifications = Notifikasi.query.order_by(Notifikasi.timestamp.desc()).all()
    return jsonify(
        [
            {
                "id": n.id,
                "tipe": n.tipe,
                "message": n.message,
                "timestamp": n.timestamp.isoformat(),
                "is_read": n.is_read,
            }
            for n in notifications
        ]
    ), 200


@app.route("/api/notifications/read-all", methods=["PUT"])
@role_required("admin")
@jwt_required()
def read_all_notifications():
    updated = Notifikasi.query.filter_by(is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": f"{updated} notifikasi ditandai sebagai dibaca."}), 200


@app.route("/api/notifications/<int:notif_id>", methods=["DELETE"])
@role_required("admin")
@jwt_required()
def delete_notification(notif_id: int):
    notification = Notifikasi.query.get(notif_id)
    if notification is None:
        return jsonify({"message": "Notifikasi tidak ditemukan."}), 404

    db.session.delete(notification)
    db.session.commit()
    return jsonify({"message": "Notifikasi berhasil dihapus."}), 200


@app.route("/", methods=["GET"])
@app.route("/api", methods=["GET"])
@app.route("/api/", methods=["GET"])
def api_root():
    return jsonify(
        {
            "message": "Smart Doorlock AI API root.",
            "endpoints": [
                "/api/auth/captcha",
                "/api/auth/login",
                "/api/auth/refresh",
                "/api/auth/logout",
                "/api/auth/logout-refresh",
                "/api/register/send-otp",
                "/api/register/verify-otp",
                "/api/register/save-user",
            ],
        }
    ), 200


@app.after_request
def add_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


@app.errorhandler(404)
def route_not_found(error):
    return jsonify({"message": "Endpoint tidak ditemukan."}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({"message": "Terjadi kesalahan pada server."}), 500


if __name__ == "__main__":
    create_database()
    print("Registered routes:")
    for rule in app.url_map.iter_rules():
        print(rule)
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", 5000)), debug=os.getenv("FLASK_DEBUG", "false").lower() == "true")
