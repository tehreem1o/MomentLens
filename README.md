# MomentLens — Software Re-engineering Project

MomentLens is a lightweight event-photo management application. This starter implements the Version 1.0 foundation and a first Version 2.0 AI-assisted feature.

## Features
- Admin, Guest and Photographer roles
- Event creation and listing
- Event-scoped photo uploads
- Guest access through an event code
- Photographer upload-only workflow
- Do Not Publish flag on photos
- AI-assisted photo description using Google Gemini Vision (optional API key)
- AI service failure fallback: upload and ordinary gallery still work
- Basic API tests and Mermaid architecture diagrams

## Requirements
- Node.js 20+
- npm
- MongoDB (local or Atlas)

## Run
1. Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET`, and optionally `GEMINI_API_KEY`.
2. Install dependencies: `npm install`
3. Start API: `npm run dev`
4. In another terminal: `npm run client`
5. Open http://localhost:5173

Default development admin:
- Email: admin@momentlens.local
- Password: ChangeMe123!
The account is created on first server start only when `SEED_ADMIN=true`. Change the password immediately and set `SEED_ADMIN=false`.

## AI feature
The first AI story is **AI Photo Description**. An authorized photographer/admin can request an event-scoped description for an uploaded image. The server sends only that selected image to Gemini when `GEMINI_API_KEY` is configured. If the key is absent or the service fails, the app returns a clear fallback and the non-AI gallery remains usable.

This is a deliberately narrow first AI increment. It does not claim to implement face recognition, biometric matching, or automatic blurring. Those require a separately reviewed consent, retention and privacy design before deployment.

## Security and academic notes
This is an educational project starter, not production-ready. Before real use, add HTTPS, secure secret management, rate limiting, malware scanning, stronger role/invitation workflows, audit logs, consent controls, and a formal privacy review. Never upload real attendee photos without permission.

## Git workflow
The assignment requires every commit message to start with its Jira key. Replace `ML-XX` with the actual Jira issue key:
```bash
git init
git add .
git commit -m "ML-1: Create MomentLens project foundation"
git branch -M main
git tag v1.0
git checkout -b sprint-3-ai-reengineering
```
Create an empty GitHub repository named `MomentLens`, then:
```bash
git remote add origin https://github.com/YOUR_USERNAME/MomentLens.git
git push -u origin main --tags
git push -u origin sprint-3-ai-reengineering
```
Do not claim the v1.0 tag represents a previously assessed submission unless your instructor accepts this newly created baseline.

## Assignment evidence still to collect
- GitHub screenshots showing the repository, commits and `v1.0` tag
- Jira screenshots showing the required workflow and Sprint 3 issues
- Screenshots of the running app and working AI response
- Claude Code impact-analysis logs (run the suggested prompt against this codebase)
- Sprint 3 review and retrospective based on your team's actual work
