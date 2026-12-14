# InterviewPro — AI-Powered Placement Preparation Platform

InterviewPro is a full-stack placement preparation SaaS platform built with React, Tailwind CSS, Node.js, Express, Socket.IO, WebRTC, MongoDB (Mongoose), Chart.js, PDFKit, and the Google Gemini API (`@google/genai`).

## Core Modules

1. **Authentication & Protected Workspace**: JWT + bcryptjs login/registration, form validation, password visibility toggle, and protected routes.
2. **Job Role Calibration**: Target role selection (`Python Developer`, `Java Developer`, `Data Analyst`, `Web Developer`, `Full Stack Developer`, `Software Engineer`, `Other`) that personalizes every downstream module.
3. **AI Resume Analysis**: PDF upload (`multer` + `unpdf` extraction) analyzed via Gemini for technical skills, soft skills, missing skills, compatibility score, strengths, weaknesses, and improvement suggestions.
4. **Aptitude Preparation**: Quantitative Aptitude, Logical Reasoning, and Verbal Ability tests with Easy/Medium/Hard difficulty, countdown timer, automatic scoring, weak-area detection, and step-by-step explanations.
5. **Collaborative Live Group Discussion (GD)**: AI-generated topics, room lobby, real-time Socket.IO chat, WebRTC multi-user audio/video streams, discussion timer, and per-participant Gemini 8-criteria evaluation.
6. **AI Mock Interview & Evaluation**: HR, Technical, and Behavioral rounds tailored to role and resume, optional voice dictation, per-question feedback, suggested better answers, and 5-axis AI Score Breakdown.
7. **Performance Analytics & PDF Reports**: Chart.js Bar, Line, Doughnut, and Radar charts, Gemini AI Insights, unified filterable history, and PDFKit report downloads.

## Environment Variables

Configure `.env` (see `.env.example`):

- `GEMINI_API_KEY`: Google Gemini API key (server-side only).
- `MONGODB_URI`: MongoDB Atlas or local MongoDB Compass connection string (when omitted in local dev, the server uses a persistent `.data/interviewpro.json` store automatically).
- `JWT_SECRET`: Secret key for signing JWT tokens.

## Scripts

- `npm run dev` — Starts the full-stack Express + Socket.IO + Vite dev server on port `3000`.
- `npm run build` — Builds the production React bundle into `dist/`.
- `npm start` — Starts the production server (`NODE_ENV=production node server.ts`).
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).
