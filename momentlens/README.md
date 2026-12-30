# MomentLens: Version 1.0

Event photo and media management, built from the **Phase 1 V1 requirements** only
(V1-01 to V1-10). AI face detection, face matching, privacy variants and Find My Photos are **not** included; those belong to V2.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Mobile app | React Native with Expo (JavaScript) | Phase 1 describes MomentLens as a mobile application. Matches the team's React Native coursework. |
| Camera, GPS, QR, library | expo-camera, expo-location, expo-image-picker | Covers in-app capture, venue GPS check and check-in QR scan. |
| Backend API | Node.js with Express | Simple REST API for roles, invitations, approvals and uploads. |
| Auth | bcryptjs (password hashing), JSON Web Tokens | Login, and role checks on every request. |
| Storage | JSON file (`backend/data/db.json`) and local folder (`backend/uploads`) | Runs with no database server. Can move to PostgreSQL later. |

**Amazon Rekognition is not included.** Phase 1 places all face detection and matching in V2, and V1 explicitly
excludes it. Rekognition's free tier is only useful for those features. Adding it now would break the V1-only scope. It is the right service for the V2 AI work.

## Project layout

```
momentlens/
├── backend/            Express API (src/server.js, src/db.js)
└── mobile/             Expo app (App.js, src/screens/*)
```

## Run it

### 1. Backend

```bash
cd backend
npm install
npm start            # API on http://localhost:4000
```

Optional environment variables: `PORT`, `JWT_SECRET` (set a real secret for anything shared), `DB_FILE`, `UPLOAD_DIR`.

### 2. Mobile app

```bash
cd mobile
npx expo install --fix   # aligns package versions with your installed Expo SDK
npm install
```

1. Edit `mobile/src/config.js` and set `API_BASE` to your computer's LAN IP (phone and computer on the same Wi-Fi).
2. Start it: `npm start`, then scan the QR code with Expo Go, or press `a` / `i` for an emulator.

Grant camera and location permissions when asked.

## How to test the V1 flow

1. **Register** two accounts (for example an Admin and a Guest). Register a third one to act as a photographer.
2. **Admin** creates an event, using *Use my current location* for the venue if you are at a test venue. Choose *Admin approves*.
3. **Admin** adds a sub-event (for example *Mehndi*), then creates a **Guest** code and a **Photographer** code.
4. **Guest** and **Photographer** join with their codes. Both show *Waiting for approval*.
5. **Admin** approves both members under *Members*.
6. **Guest** tries *View album* while it is closed. They are blocked.
7. **Guest** tries to upload without verifying, then verifies with GPS or the venue QR (shown on the Admin's event screen).
8. **Photographer** uploads from the library with no venue check.
9. **Photographer** cannot open the album or the attendee list.
10. **Admin** opens the album. The Guest can now browse. **Admin** marks one photo *Do Not Publish*. The Guest no longer sees it.
11. **Guest** adds up to five reference photos per event under *My profile and reference photos*.

Backend smoke tests covering the role and privacy rules were run against a live server (see the status note below).

## Mapping to Phase 1 stories

| Story | Where it lives |
| --- | --- |
| V1-01 Registration and login | `AuthScreen`, `AuthContext`, `/api/auth/*`. Protected routes exist only after login. |
| V1-02 Role-specific access | `getMembership()` on every route. The role comes from the server, never from the client. |
| V1-03 Events and sub-events | `EventDetailScreen` (sub-events), `/api/events/*`. Limits enforced on the server. |
| V1-04 Separate invitations | `/api/events/:id/invitations`. Only Guest or Photographer codes can be created. |
| V1-05 Join through invitation | `/api/join`. The invitation sets the role. Conflicting roles are rejected. Approval follows the event setting. |
| V1-06 Open and close album | `/api/events/:id/album`. Only an explicit Admin action changes it. |
| V1-07 Guest capture and upload | `UploadScreen` (camera works anywhere). `/verify-venue` and upload check QR or GPS. |
| V1-08 Photographer upload | Library upload in `UploadScreen`. No venue check. Write-only: cannot read the album. |
| V1-09 Browse album | `AlbumScreen`. Guests see only open-album photos that are not *Do Not Publish*. |
| V1-10 Profile and reference photos | `ProfileScreen`. Reference photos are scoped to one event and never matched across events. |

## Assumptions to confirm with the team

Phase 1 does not give these numbers or choices. The code uses placeholders:

- **Limits:** 5 events per Admin, 10 sub-events per event, 5 reference photos per event, venue radius 20 m to 5 km (default 150 m). Change them in `LIMITS` in `backend/src/server.js`.
- **Registration fields:** name, email, password only. Phase 1 mentions "required registration information" without listing it.
- **Admins cannot upload photos.** Phase 1 does not say whether they can.
- **Do Not Publish** is a per-photo flag set by the Admin.
- **Upload status:** photos are marked done on success. Failed uploads stay in the queue for retry.
- **Venue GPS** is an Admin-set point. The check is a plain distance test, not a GPS accuracy check.

## Status and known gaps

- The backend was tested against a running server with scripted checks of role rules, venue verification, album control and Do Not Publish.
- The mobile screens were syntax-checked, but **not run on a device or emulator**. Expect small fixes when you first run it. Check the Expo and library APIs against the current docs if anything breaks.
- Passwords and tokens are for development. Set `JWT_SECRET`, use HTTPS, and move to a real database before any real deployment.
- Photos are stored unencrypted on local disk.
