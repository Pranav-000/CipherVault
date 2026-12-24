# Secure File Sharing Using Cryptographic Techniques

A complete, three-tier full-stack web application built with **React.js (Vite)**, **Node.js / Express.js**, and **MySQL Server**, featuring real **AES-256-GCM** envelope encryption, **SHA-256** integrity verification, **PBKDF2/bcrypt** password hashing, **JWT** authentication, role-based access control (`user` / `admin`), share links with expiration & download limits, and audit logging.

> **Important:** AWS deployment is intentionally deferred until you confirm local execution succeeds.

## Single Database Credentials File
Update ONLY `backend/.env` for your local MySQL credentials:
- `DB_HOST` (default: `localhost`)
- `DB_PORT` (default: `3306`)
- `DB_USER` (default: `root`)
- `DB_PASSWORD` (your MySQL password)
- `DB_NAME` (default: `secure_file_sharing`)

## Quick Local Start (Windows)
1. Copy `backend/.env.example` to `backend/.env` and set `DB_PASSWORD` & `JWT_SECRET`.
2. In PowerShell (`cd backend`): `npm install` then `npm run db:init`
3. Start backend: `npm run dev` (or `npm start`)
4. In a second PowerShell (`cd frontend`): `npm install` then `copy .env.example .env` then `npm run dev`
5. Open `http://localhost:5173`
