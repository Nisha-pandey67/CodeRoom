# CodeRoom

**A Real-Time Collaborative Coding Environment for Technical Interviews**

CodeRoom is a full-stack MERN application designed to provide an interactive environment for collaborative coding and technical interview practice. Users can create coding rooms, invite participants, edit code together in real time, and execute programs in multiple programming languages.

## Key Features

- **User Authentication:** Registration, login and logout with secure session cookies.
- **Interview Rooms:** Create and access dedicated coding rooms.
- **Invitation Management:** Create, revoke and redeem room invitations.
- **Access Control:** Room details and document access are restricted to authorized members.
- **Collaborative Code Editor:** Monaco Editor integrated with Yjs and Socket.IO for real-time code synchronization.
- **Multi-Language Support:** Write and execute code in eight programming languages.
- **Code Execution:** Execute programs using the Piston execution engine.
- **Standard Input and Output:** Provide custom input and view execution results.
- **Document Persistence:** Store and restore collaborative Yjs document state using MongoDB.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Real-Time Communication | Socket.IO |
| Collaborative Editing | Yjs, y-monaco |
| Code Editor | Monaco Editor |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Code Execution | Piston |
| Testing | Node.js Test Runner |

## Supported Programming Languages

- JavaScript
- TypeScript
- Python
- Java
- C++
- Go
- Rust
- SQL

## Application Architecture

CodeRoom follows a client-server architecture.

1. The React frontend provides the user interface and coding workspace.
2. The Express backend handles authentication, room management, invitations and document APIs.
3. MongoDB stores user accounts, room information and persisted collaborative document state.
4. Socket.IO provides real-time communication between connected participants.
5. Yjs manages collaborative document updates.
6. Monaco Editor provides the code-editing interface.
7. Piston handles program execution.

## Getting Started

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- MongoDB (local installation or MongoDB Atlas)
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Nisha-pandey67/CodeRoom.git
cd CodeRoom
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

Configure the required values:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_at_least_32_characters_long
CLIENT_ORIGIN=http://localhost:5173
PORT=4000
```

Keep your actual credentials private. Never commit the `.env` file.

### 4. Start the application

```bash
npm run dev
```

The frontend normally runs at:

`http://localhost:5173`

The backend runs at:

`http://localhost:4000`

### 5. Verify backend health

Open:

`http://localhost:4000/api/health`

The health endpoint reports the API and database connection status.

## Code Execution Setup

CodeRoom uses Piston as its code execution engine.

For local execution, a Piston service must be available at:

`http://127.0.0.1:2000`

The execution feature depends on the availability of this service and its supported language runtimes.

**Note:** The local execution setup is intended for development and demonstration. A public deployment requires additional sandbox isolation, resource restrictions and security hardening.

## Testing

Run backend tests from the project root:

```bash
npm test --workspace=server
```

Build the frontend:

```bash
npm run build --workspace=client
```

## Project Structure

```text
CodeRoom/
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── socket/
│   ├── test/
│   └── package.json
│
├── .env.example
├── package.json
└── README.md
```

## Current Scope and Limitations

- Code execution requires a running Piston service.
- The application is designed as a development and demonstration project, not a hardened public code-execution platform.
- Real-time collaboration depends on the backend Socket.IO service and an active network connection.
- Features such as chat and session replay are outside the current scope.

## Future Improvements

- Cloud deployment with secure execution infrastructure.
- Enhanced collaborative interview tools.
- Session history and code revision tracking.
- Additional automated integration and end-to-end tests.

## Author

**Nisha Kumari**

GitHub: https://github.com/Nisha-pandey67

---

*CodeRoom — Collaborate, Code and Learn Together.*