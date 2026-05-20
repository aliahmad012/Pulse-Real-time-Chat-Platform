# Pulse — Real-time Chat

A modern real-time chat app built with **Express + Socket.io** on the backend and **Vue 3 + Pinia + Vite** on the frontend. JWT auth, multiple rooms, typing indicators, online presence, and persistent message history.

![Stack](https://img.shields.io/badge/stack-Node%20·%20Express%20·%20Socket.io%20·%20Vue%203%20·%20Pinia-00d4ff)
![License](https://img.shields.io/badge/license-MIT-7c4dff)

---

## Features

- 🔐 **JWT authentication** — register, login, persistent session via `localStorage`
- 💬 **Real-time messaging** with Socket.io (room-scoped broadcasts)
- 🏠 **Multiple rooms** — `#general`, `#dev`, `#random` (seeded on first run)
- ⌨️ **Typing indicators** — debounced, per-room
- 🟢 **Online presence** — live online-users list
- 📜 **Persistent history** — last 50 messages loaded on room join
- 🎨 **Dark, modern UI** — Vue 3 Composition API + scoped CSS
- 📱 **Responsive** — mobile-friendly layout

## Tech

| Layer       | Tech                                                     |
| ----------- | -------------------------------------------------------- |
| Frontend    | Vue 3, Pinia, Vue Router, Socket.io-client, Vite         |
| Backend     | Node.js, Express, Socket.io, JWT, bcrypt                 |
| Database    | SQLite (`better-sqlite3`) — zero-config, file-based      |

## Project Structure

```
realtime-chat/
├── server/                 # Express + Socket.io backend
│   ├── server.js           # HTTP + websocket server
│   ├── auth.js             # JWT register/login/middleware
│   ├── db.js               # SQLite schema + room seeding
│   └── package.json
└── client/                 # Vue 3 frontend
    ├── src/
    │   ├── views/          # Login, Register, Chat
    │   ├── stores/         # Pinia auth store
    │   ├── api.js          # Fetch helpers
    │   ├── style.css       # Dark theme
    │   ├── App.vue
    │   └── main.js
    ├── vite.config.js
    └── package.json
```

## Quick Start

### 1. Backend

```bash
cd server
cp .env.example .env       # Edit JWT_SECRET to a long random string
npm install
npm run dev                # http://localhost:4000
```

### 2. Frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev                # http://localhost:5173
```

Open two browser windows (or one private + one normal), register two users, pick a room, and chat in real time.

## API Reference

### REST

| Method | Endpoint                       | Auth | Description                            |
| ------ | ------------------------------ | ---- | -------------------------------------- |
| POST   | `/api/auth/register`           | —    | `{ username, password }` → `{ token }` |
| POST   | `/api/auth/login`              | —    | `{ username, password }` → `{ token }` |
| GET    | `/api/auth/me`                 | ✓    | Current user                           |
| GET    | `/api/rooms`                   | ✓    | List rooms                             |
| GET    | `/api/rooms/:slug/messages`    | ✓    | Last 50 messages in a room             |

### Socket events

| Direction       | Event           | Payload                                          |
| --------------- | --------------- | ------------------------------------------------ |
| client → server | `join_room`     | `slug` (string)                                  |
| client → server | `send_message`  | `{ slug, body }`                                 |
| client → server | `typing`        | `{ slug, isTyping }`                             |
| server → client | `message`       | `{ id, body, created_at, user_id, username, … }` |
| server → client | `system`        | `{ text, ts }`                                   |
| server → client | `typing`        | `{ username, isTyping }`                         |
| server → client | `online_users`  | `[{ id, username, avatarColor }, …]`             |

Socket auth uses the JWT — pass it via `io(url, { auth: { token } })`.

## Architecture Notes

- **SQLite via `better-sqlite3`** for synchronous, low-latency queries — perfect for a small/medium chat app.
- **Stateless JWT** — tokens are verified on every socket connection so horizontal scale is just adding more nodes behind a load balancer with a shared Redis adapter for Socket.io.
- **Room isolation** — messages are broadcast only within the joined Socket.io room, keeping bandwidth tight.

## Roadmap

- [ ] Direct messages (1:1 conversations)
- [ ] File / image uploads (S3)
- [ ] Redis adapter for multi-node scale
- [ ] Reactions & threads
- [ ] Push notifications

## License

MIT © Ali Ahmad
