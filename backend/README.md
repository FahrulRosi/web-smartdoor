# Backend Smart Doorlock AI

Backend ini menggunakan Python Flask dengan SQLite dan JWT untuk autentikasi. Backend dirancang untuk mendukung aplikasi React frontend Smart Doorlock AI.

## Fitur
- Login admin dengan CAPTCHA sederhana
- JWT authentication dan refresh token
- Logout / revoke token untuk access dan refresh
- Role-based access control dengan role admin/operator
- OTP email untuk verifikasi email sebelum menyimpan user biometrik
- Upload foto wajah via Base64 atau multipart/form-data
- Model database: Admin, User, LogAkses, Notifikasi, OtpToken, CaptchaToken, RevokedToken
- Sample data awal untuk admin, operator, log akses, notifikasi, dan user

## Instalasi
1. Masuk folder backend:
   ```powershell
   cd c:\last\backend
   ```
2. Buat virtual environment dan aktifkan:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
3. Install dependencies:
   ```powershell
   python -m pip install -r requirements.txt
   ```
4. Salin file konfigurasi environment:
   ```powershell
   copy .env.example .env
   ```
5. Edit `.env` dan isi nilai `EMAIL_USERNAME` serta `EMAIL_PASSWORD` untuk Gmail App Password.

## Menjalankan server
```powershell
python app.py
```

Server akan berjalan pada `http://127.0.0.1:5000`.

## Endpoints utama
- `GET /api/auth/captcha`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/logout-refresh`
- `POST /api/register/send-otp`
- `POST /api/register/verify-otp`
- `POST /api/register/save-user` (JSON Base64 atau multipart/form-data)
- `GET /api/users`
- `DELETE /api/users/<id>`
- `GET /api/logs`
- `GET /api/notifications`
- `PUT /api/notifications/read-all`
- `DELETE /api/notifications/<id>`

## Catatan keamanan
- Pastikan `JWT_SECRET_KEY` tidak dibagikan.
- Gunakan Gmail App Password untuk pengiriman OTP melalui SMTP.
- Untuk production, nonaktifkan `FLASK_DEBUG` dan gunakan HTTPS.
