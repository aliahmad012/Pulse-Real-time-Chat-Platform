import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, 'chat.db'));

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_color TEXT NOT NULL DEFAULT '#7c4dff',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (room_id) REFERENCES rooms(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, created_at);
`);

const seedRooms = [
  { slug: 'general', name: '#general', description: 'Welcome — say hi to everyone' },
  { slug: 'dev', name: '#dev', description: 'Talk shop: code, frameworks, debugging' },
  { slug: 'random', name: '#random', description: 'Memes, off-topic, anything goes' },
];

const insertRoom = db.prepare(
  'INSERT OR IGNORE INTO rooms (slug, name, description, created_at) VALUES (?, ?, ?, ?)'
);
const now = Date.now();
for (const r of seedRooms) {
  insertRoom.run(r.slug, r.name, r.description, now);
}

export default db;
