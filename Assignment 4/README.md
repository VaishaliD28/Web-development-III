# Lab 4: Secure Connect and Communication Platform

**Course:** Web Dev III  
**Unit Covered:** Unit – 4  
**Marks:** 2.5  

---

## 📌 Project Overview
A secure backend server-side application built with Node.js and Express.js providing:
1. **User Authentication & Authorization**: User registration and login with `bcrypt` password hashing and `JWT (jsonwebtoken)` session management.
2. **Protected Routes & RBAC**: Access control preventing unauthorized access and role-based permissions (`user` vs `admin`).
3. **Secure Notes API**: Complete CRUD operations (`Create`, `Read`, `Update`, `Delete`) on notes scoped to the authenticated owner.
4. **Real-Time Chat**: Bidirectional room-based chat communication implemented using `Socket.IO`.
5. **Event-Driven Architecture**: Decoupled system events tracked and logged using Node.js native `EventEmitter`.
6. **Data Persistence**: Supports MongoDB via `mongoose` with automatic, robust local JSON file-backed fallback storage.
7. **Environment Configuration**: Environment variables managed securely via `dotenv`.

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- npm

### 2. Environment Variables
Configuration is defined in `.env`:
```env
PORT=5000
JWT_SECRET=supersecretjwtkey12345
JWT_EXPIRES_IN=24h
MONGODB_URI=mongodb://localhost:27017/secure_connect_platform
```

### 3. Run the Server
```bash
# Start server
node server.js
```
Console output:
```text
[server] listening on http://localhost:5000
```

### 4. Run Automated Test Suite
```bash
npm test
```

---

## 📖 API Documentation

### 1. Authentication Endpoints

#### • User Signup
- **URL:** `POST /api/auth/signup`
- **Body:**
```json
{
  "username": "victor",
  "email": "victor@example.com",
  "password": "123456"
}
```
- **Response (201 Created):**
```json
{
  "message": "User registered",
  "id": "f7cbca9b1af2a98e4bf03131",
  "username": "victor",
  "email": "victor@example.com"
}
```

#### • User Login
- **URL:** `POST /api/auth/login`
- **Body:**
```json
{
  "email": "victor@example.com",
  "password": "123456"
}
```
- **Response (200 OK):**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### 2. Notes API (Protected with JWT)

Pass the token via:
- `Authorization: Bearer <token>`
- or `x-access-token: <token>`
- or Cookie: `token=<token>`

#### • Unauthorized Access (Missing Token)
- **URL:** `GET /api/notes` (Without Header)
- **Response (403 Forbidden):**
```json
{
  "message": "No token provided"
}
```

#### • Create Note
- **URL:** `POST /api/notes`
- **Headers:** `Authorization: Bearer <token>`
- **Body:**
```json
{
  "title": "My First Note",
  "content": "This is my first note of web dev -III"
}
```
- **Response (201 Created):**
```json
{
  "_id": "b58b58fcc962dd6f6adedb3b",
  "title": "My First Note",
  "content": "This is my first note of web dev -III",
  "owner": "f7cbca9b1af2a98e4bf03131",
  "createdAt": "2026-07-10T10:02:50.134Z",
  "updatedAt": "2026-07-10T10:02:50.135Z"
}
```

#### • Get Notes of Authenticated User
- **URL:** `GET /api/notes`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):**
```json
[
  {
    "_id": "b58b58fcc962dd6f6adedb3b",
    "title": "My First Note",
    "content": "This is my first note of web dev -III",
    "owner": "f7cbca9b1af2a98e4bf03131",
    "createdAt": "2026-07-10T10:02:50.134Z",
    "updatedAt": "2026-07-10T10:02:50.135Z"
  }
]
```

#### • Get Note by ID
- **URL:** `GET /api/notes/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):** Note object

#### • Update Note
- **URL:** `PUT /api/notes/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Body:** `{ "title": "...", "content": "..." }`
- **Response (200 OK):** Updated Note object

#### • Delete Note
- **URL:** `DELETE /api/notes/:id`
- **Headers:** `Authorization: Bearer <token>`
- **Response (200 OK):** `{ "message": "Note deleted successfully" }`

---

### 3. Role-Based Access Control (RBAC) (Admin Routes)
- **URL:** `GET /api/admin/users` (Requires `admin` role)
- **URL:** `GET /api/admin/notes` (Requires `admin` role)
- If accessed by standard user: `403 Forbidden` (`{"message": "Access forbidden: insufficient permissions"}`)

---

### 4. Real-Time Chat (Socket.IO)
- **Connection Event:** `User connected: <socket.id>`
- **Join Room Event:** `socket.emit('join', 'general')`
  - Logs: `<socket.id> joined room general`
- **Chat Message Event:**
  - Sent by client: `socket.emit('chat message', { room: 'general', username: 'Aditi', message: 'Hey team, backend is ready 🚀' })`
  - Logged on server: `[general] Aditi: Hey team, backend is ready 🚀`
  - Broadcast to room: `io.to(room).emit('chat message', { ... })`
- **Event-Driven Integration:** Emits `'chat:message'` via Node.js `EventEmitter`.
