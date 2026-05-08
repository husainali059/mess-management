# Mess Management System

## Apps
- backend (Node.js + Express + Prisma + PostgreSQL)
- student-app (Expo React Native)
- staff-web (React + Vite)
- admin-web (React + Vite)

## Backend Setup
1. Copy env:
   - `cp .env.example .env`
2. Update `DATABASE_URL` and secrets
3. Run Prisma migration:
   - `npm run prisma:migrate`
4. Seed data:
   - `npm run seed`
5. Start server:
   - `npm run dev`

## Default credentials
- Admin: `admin / admin123`
- Staff: `staff1|staff2|staff3 / staff123`
- Student: `22F-100` to `22F-109` / `student123`

## Web Apps
In each of `staff-web` and `admin-web`:
- `npm install`
- `npm run dev`

## Student App
In `student-app`:
- `npm install`
- `npm run start`

## API Coverage
Implemented routes include auth, student, staff scan verification, admin management, report export, cron jobs, and seed data.
