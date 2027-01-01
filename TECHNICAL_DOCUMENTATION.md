# CodeRoom — Technical Documentation

## 1. Project Overview

CodeRoom is a collaborative technical interview workspace developed using the MERN stack. It allows users to create interview rooms, collaborate on code in real time, and execute programs in multiple programming languages.

The application combines a React-based frontend with an Express and Node.js backend. MongoDB stores user, room, and document data.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Build Tool | Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Code Editor | Monaco Editor |
| Real-time Communication | Socket.IO |
| Collaborative Editing | Yjs, y-monaco |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Code Execution | Piston API |
| Backend Testing | Node.js Test Runner |

## 3. Application Architecture

CodeRoom follows a client-server architecture.

### Frontend

The React frontend provides the user interface for authentication, room management, collaborative editing, and code execution.

Monaco Editor provides the code-editing interface. Yjs manages shared document state, while Socket.IO communicates document updates between connected users.

### Backend

The Express backend handles API requests, authentication, room access control, document persistence, and code execution requests.

### Database

MongoDB stores application data using Mongoose models.

The main data models include:
- User
- Room
- RoomDocument

## 4. Authentication and Security

CodeRoom uses JWT-based authentication.

- Passwords are hashed using bcryptjs.
- JWT tokens are signed using a server-side secret.
- Authentication tokens are stored in HTTP-only cookies.
- The backend validates sessions before allowing protected operations.
- Trusted-origin checks are applied to relevant state-changing requests.
- Authentication endpoints use rate limiting.

The application uses an eight-hour token lifetime.

## 5. Room Management and Access Control

Authenticated users can create interview rooms.

Each newly created room stores:
- A unique room ID.
- Room name.
- Creator information.
- Member IDs.
- Programming language.
- Room status.

Room access is based on authenticated membership rather than knowledge of the room ID alone.

Room invitations use randomly generated tokens. The server stores the SHA-256 hash of each token rather than the original token. Invitations expire after 24 hours and are consumed atomically when successfully redeemed. Only the room owner can create or revoke invitations.

## 6. Real-Time Collaborative Code Editing

CodeRoom uses Monaco Editor, Yjs, and Socket.IO to support collaborative editing.

### How collaboration works

1. The frontend loads the saved document from the backend.
2. A Yjs document is created in the browser.
3. MonacoBinding connects the Yjs document with the Monaco Editor.
4. Socket.IO connects the authenticated user to the backend.
5. The client requests permission to join the room.
6. The server verifies that the user is an active room member.
7. Document updates are transmitted to the server and other connected room members.
8. Remote updates are applied to the local Yjs document.

Yjs helps merge concurrent edits and maintain a shared document state.

## 7. Yjs Document Persistence

CodeRoom stores collaborative document state in MongoDB using the `RoomDocument` model.

The document model contains:
- `roomId`: Identifies the room.
- `state`: Stores the binary Yjs document state.
- `revision`: Tracks document save revisions.

### Saving document state

The document service uses `Y.encodeStateAsUpdate()` to encode the Yjs document into binary data.

The binary update is converted into a Node.js Buffer before being stored in MongoDB.

### Restoring document state

When a document is loaded:
1. The stored record is retrieved using the room ID.
2. A new Yjs document is created.
3. The stored binary update is applied using `Y.applyUpdate()`.
4. The restored document is returned to the caller.

### Handling concurrent saves

The persistence service uses revision-based conditional updates.

- A save reads the current document revision.
- Yjs updates are merged using `Y.mergeUpdates()`.
- MongoDB updates the document only when the stored revision matches the revision previously read.
- If another save changes the revision first, the failed save retries using the latest stored state.
- Duplicate-key errors during simultaneous initial inserts are also handled through retry logic.

This approach helps prevent concurrent saves from overwriting each other's updates.

The service limits the number of save attempts to eight before returning an error.

## 8. Automatic Saving

The frontend uses a REST API fallback to save document changes.

After a local edit, the frontend schedules an autosave after a short delay. It sends the encoded Yjs document update to the backend.

The backend verifies room membership and stores the update through the document service.

This provides a persistence fallback when live collaboration is unavailable.

## 9. Code Execution

CodeRoom integrates with the Piston code execution service.

The user selects a programming language, writes code, optionally provides standard input, and requests execution.

### Supported languages

1. JavaScript
2. TypeScript
3. Python
4. Java
5. C++
6. Go
7. Rust
8. SQL

### Execution workflow

1. The frontend sends the selected language, source code, and standard input to the backend.
2. The backend validates the request.
3. Authentication and room membership are checked.
4. The execution rate limiter is applied.
5. The backend maps the selected language to its configured Piston runtime.
6. The backend sends the execution request to Piston.
7. Compilation and execution results are returned to the frontend.
8. The output or error is displayed in the editor interface.

The current implementation includes request-size validation and execution time limits.

## 10. API Overview

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Retrieve current user |

### Rooms

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/rooms` | Create a room |
| GET | `/api/rooms/:roomId` | Retrieve room details |
| GET | `/api/rooms/:roomId/document` | Load saved document |
| PUT | `/api/rooms/:roomId/document` | Save document update |
| POST | `/api/rooms/:roomId/invitations` | Create an invitation |
| DELETE | `/api/rooms/:roomId/invitations/:invitationId` | Revoke an invitation |
| POST | `/api/rooms/:roomId/invitations/redeem` | Redeem an invitation |

### Code Execution

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/execute/:roomId/run` | Execute code in a room |

### Health Check

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Check backend and database status |

## 11. Testing

The backend uses Node.js built-in test runner.

The document persistence tests cover:
- Loading a new empty document.
- Saving and restoring document updates.
- Keeping room documents separate.
- Merging concurrent Yjs updates.
- Retrying conflicting document revisions.
- Handling simultaneous initial inserts.
- Returning errors when storage operations fail.
- Rejecting saves after repeated revision conflicts.

Run backend tests using:

```bash
npm test --workspace=server
```

Build the frontend using:

```bash
npm run build --workspace=client
```

## 12. Configuration

Create a `.env` file in the project root using `.env.example` as a template.

Required configuration:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret_at_least_32_characters
CLIENT_ORIGIN=http://localhost:5173
PORT=4000
```

Keep private credentials out of source control.

The code execution service currently expects a locally running Piston instance at:

```text
http://127.0.0.1:2000
```

## 13. Current Limitations and Future Improvements

Potential improvements include:

- Deploying the application with production-ready infrastructure.
- Using hardened sandbox isolation for public code execution.
- Improving execution-service monitoring and error reporting.
- Adding broader integration and end-to-end tests.
- Improving deployment automation and scalability.

## 14. Conclusion

CodeRoom demonstrates a full-stack collaborative development environment using the MERN stack.

It combines user authentication, controlled room access, real-time collaborative editing, persistent document storage, and multi-language code execution in one application.