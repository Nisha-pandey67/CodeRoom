# CodeRoom

CodeRoom is a collaborative technical interview workspace built with React + Vite and an Express API.

## Requirements

- Node.js 20.19+ or 22.12+
- npm (included with Node.js)
- Git

## Run locally

From the project root, install the workspace dependencies once:

    npm install

Start the frontend and backend together:

    npm run dev

Open the Vite URL shown in the terminal (normally http://localhost:5173). The API listens on http://localhost:4000.

## MongoDB setup

The API uses Mongoose. Copy .env.example to .env in the project root. Set MONGODB_URI to your local MongoDB URI or private Atlas connection string. Set JWT_SECRET to a random value at least 32 characters long. In production, set CLIENT_ORIGIN to the exact frontend origin. Local development accepts http://localhost:5173 and http://127.0.0.1:5173 by default. Keep .env private; it is ignored by Git. Do not paste connection strings or secrets into source files or chat.

Without a reachable database, the API still starts. GET /api/health reports database: disconnected, and room operations return HTTP 503 until MongoDB connects.

You can also start either app separately with npm run dev:client or npm run dev:server.

## Health check

The backend responds to GET /api/health with a small JSON status. Check it directly at http://localhost:4000/api/health, or through the Vite development proxy at http://localhost:5173/api/health.

## Room API

- POST /api/auth/register with JSON { "name": "Alex", "email": "alex@example.com", "password": "a private password" } creates an account and signs it in.
- POST /api/auth/login signs in with email and password.
- GET /api/auth/me returns the signed-in profile; POST /api/auth/logout clears the session cookie.
- POST /api/rooms with JSON { "roomName": "Pairing session", "programmingLanguage": "JavaScript" } creates a room for the signed-in user.
- GET /api/rooms/:roomId returns room details to signed-in users.
- POST /api/rooms/:roomId/join adds the signed-in user to the room.

## Interview workspace

After signing in, create a room and choose Open interview room, or enter a room ID in the join form. The workspace is also available at /rooms/:roomId. It displays the room details and recorded participants alongside a Monaco editor.

The editor runs in the browser and uses a local Yjs document bound to Monaco. Changing languages preserves the current text. Changes and language selections are local to the open workspace and are discarded when you leave or refresh. Live synchronization, chat, session replay, and code execution are not available yet.

Run the local document tests with npm test --workspace=client.

Authentication uses an HTTP-only cookie, so the JWT is not stored in browser JavaScript storage.
Registration requires a 15-character passphrase (no character-mix rules) and bcrypt limits passwords to 72 UTF-8 bytes. Login and registration have separate per-process IP limits. State-changing requests must send a trusted Origin or Referer header; SameSite=Lax is also set as defense in depth.

## Run backend checks

    npm test --workspace=server

## Project layout

- client/ contains the Vite application, React page, and Tailwind styling.
- server/ contains the Express app and its startup entry point.
- The root package.json defines npm workspaces and commands to run both apps.

## Current scope

Authentication, MongoDB-backed interview rooms, and a local Monaco editor with Yjs are available. Live code synchronization, chat, and Socket.IO are not implemented yet.
