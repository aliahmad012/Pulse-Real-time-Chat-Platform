import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import db from './db.js';
import { register, login, me, authMiddleware, verifySocketToken } from './auth.js';

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

app.get('/api/health', (_, res) => res.json({ ok: true, ts: Date.now() }));
app.post('/api/auth/register', register);
app.post('/api/auth/login', login);
app.get('/api/auth/me', authMiddleware, me);

app.get('/api/rooms', authMiddleware, (_, res) => {
  const rooms = db.prepare('SELECT id, slug, name, description FROM rooms ORDER BY id').all();
  res.json({ rooms });
});

app.get('/api/rooms/:slug/messages', authMiddleware, (req, res) => {
  const room = db.prepare('SELECT id FROM rooms WHERE slug = ?').get(req.params.slug);
  if (!room) return res.status(404).json({ error: 'Room not found.' });
  const messages = db
    .prepare(
      `SELECT m.id, m.body, m.created_at, u.id AS user_id, u.username, u.avatar_color
       FROM messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.room_id = ?
       ORDER BY m.created_at DESC
       LIMIT 50`
    )
    .all(room.id)
    .reverse();
  res.json({ messages });
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CLIENT_ORIGIN, credentials: true },
});

const onlineUsers = new Map();

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const decoded = verifySocketToken(token);
  if (!decoded) return next(new Error('Unauthorized'));
  const user = db.prepare('SELECT id, username, avatar_color FROM users WHERE id = ?').get(decoded.id);
  if (!user) return next(new Error('User not found'));
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  const { user } = socket;
  onlineUsers.set(socket.id, { id: user.id, username: user.username, avatarColor: user.avatar_color });
  broadcastOnline();

  socket.on('join_room', (slug, ack) => {
    const room = db.prepare('SELECT id, slug FROM rooms WHERE slug = ?').get(slug);
    if (!room) return ack?.({ error: 'Room not found' });
    Array.from(socket.rooms).filter((r) => r !== socket.id).forEach((r) => socket.leave(r));
    socket.join(room.slug);
    socket.to(room.slug).emit('system', { text: `${user.username} joined the room`, ts: Date.now() });
    ack?.({ ok: true });
  });

  socket.on('send_message', (payload, ack) => {
    const { slug, body } = payload || {};
    if (typeof body !== 'string' || !body.trim()) return ack?.({ error: 'Empty message' });
    if (body.length > 1000) return ack?.({ error: 'Message too long' });
    const room = db.prepare('SELECT id, slug FROM rooms WHERE slug = ?').get(slug);
    if (!room) return ack?.({ error: 'Room not found' });

    const ts = Date.now();
    const result = db
      .prepare('INSERT INTO messages (room_id, user_id, body, created_at) VALUES (?, ?, ?, ?)')
      .run(room.id, user.id, body.trim(), ts);

    const message = {
      id: result.lastInsertRowid,
      body: body.trim(),
      created_at: ts,
      user_id: user.id,
      username: user.username,
      avatar_color: user.avatar_color,
    };
    io.to(room.slug).emit('message', message);
    ack?.({ ok: true });
  });

  socket.on('typing', ({ slug, isTyping }) => {
    socket.to(slug).emit('typing', { username: user.username, isTyping });
  });

  socket.on('disconnect', () => {
    onlineUsers.delete(socket.id);
    broadcastOnline();
  });
});

function broadcastOnline() {
  const unique = new Map();
  for (const u of onlineUsers.values()) unique.set(u.id, u);
  io.emit('online_users', Array.from(unique.values()));
}

httpServer.listen(PORT, () => {
  console.log(`✓ Chat server running on http://localhost:${PORT}`);
});
