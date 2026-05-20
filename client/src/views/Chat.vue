<template>
  <div class="chat-shell">
    <!-- Sidebar -->
    <aside class="sidebar">
      <div class="sidebar-brand">
        <div class="brand-dot"></div>
        <span>Pulse</span>
      </div>

      <div class="sidebar-section">
        <h3>Rooms</h3>
        <ul class="room-list">
          <li
            v-for="r in rooms"
            :key="r.id"
            :class="{ active: activeRoom?.slug === r.slug }"
            @click="selectRoom(r)"
          >
            {{ r.name }}
          </li>
        </ul>
      </div>

      <div class="sidebar-section">
        <h3>Online · {{ onlineUsers.length }}</h3>
        <ul class="user-list">
          <li v-for="u in onlineUsers" :key="u.id">
            <span class="avatar" :style="{ background: u.avatarColor }">
              {{ u.username.charAt(0).toUpperCase() }}
            </span>
            <span class="user-name">{{ u.username }}</span>
            <span class="status-dot" />
          </li>
        </ul>
      </div>

      <div class="sidebar-footer">
        <div class="me">
          <span class="avatar" :style="{ background: auth.user?.avatarColor }">
            {{ auth.user?.username.charAt(0).toUpperCase() }}
          </span>
          <div>
            <p class="me-name">{{ auth.user?.username }}</p>
            <p class="me-meta">Online</p>
          </div>
        </div>
        <button class="btn-ghost" @click="logout">Sign out</button>
      </div>
    </aside>

    <!-- Main panel -->
    <main class="main">
      <header class="main-header">
        <div>
          <h2>{{ activeRoom?.name || 'Select a room' }}</h2>
          <p class="muted">{{ activeRoom?.description }}</p>
        </div>
        <span class="connection-pill" :class="{ ok: connected }">
          <span class="conn-dot" /> {{ connected ? 'Connected' : 'Connecting…' }}
        </span>
      </header>

      <section class="messages" ref="messagesEl">
        <div v-for="(msg, i) in messages" :key="msg.id || `s-${i}`" class="msg-row" :class="{ mine: msg.user_id === auth.user?.id, system: msg.system }">
          <template v-if="msg.system">
            <p class="system-line">{{ msg.body }}</p>
          </template>
          <template v-else>
            <span class="avatar" :style="{ background: msg.avatar_color }">
              {{ msg.username.charAt(0).toUpperCase() }}
            </span>
            <div class="bubble-wrap">
              <p class="meta">
                <span class="meta-name">{{ msg.username }}</span>
                <span class="meta-time">{{ formatTime(msg.created_at) }}</span>
              </p>
              <div class="bubble">{{ msg.body }}</div>
            </div>
          </template>
        </div>
        <p v-if="typingNames.length" class="typing-line">
          <span class="dots"><span></span><span></span><span></span></span>
          {{ typingNames.join(', ') }} {{ typingNames.length === 1 ? 'is' : 'are' }} typing…
        </p>
      </section>

      <form class="composer" @submit.prevent="send">
        <input
          v-model="draft"
          @input="emitTyping"
          @blur="emitTyping(false)"
          :placeholder="`Message ${activeRoom?.name || ''}`"
          maxlength="1000"
          autofocus
        />
        <button class="btn-primary" :disabled="!draft.trim() || !connected">
          Send
        </button>
      </form>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { useRouter } from 'vue-router';
import { io } from 'socket.io-client';
import { useAuthStore } from '../stores/auth';
import { authedFetch, SERVER } from '../api';

const auth = useAuthStore();
const router = useRouter();

const rooms = ref([]);
const activeRoom = ref(null);
const messages = ref([]);
const onlineUsers = ref([]);
const draft = ref('');
const connected = ref(false);
const messagesEl = ref(null);
const typingMap = ref({}); // username -> timeout id

let socket = null;
let typingTimer = null;

const typingNames = computed(() => Object.keys(typingMap.value));

function logout() {
  socket?.disconnect();
  auth.logout();
  router.push('/login');
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

async function loadRooms() {
  try {
    const data = await authedFetch('/rooms', auth.token);
    rooms.value = data.rooms;
    if (!activeRoom.value && rooms.value.length) selectRoom(rooms.value[0]);
  } catch (e) {
    if (String(e.message).includes('401')) logout();
  }
}

async function loadMessages(slug) {
  const data = await authedFetch(`/rooms/${slug}/messages`, auth.token);
  messages.value = data.messages;
  scrollBottom();
}

function selectRoom(room) {
  activeRoom.value = room;
  messages.value = [];
  loadMessages(room.slug);
  socket?.emit('join_room', room.slug);
}

function scrollBottom() {
  nextTick(() => {
    if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight;
  });
}

function send() {
  if (!draft.value.trim() || !activeRoom.value) return;
  socket.emit('send_message', { slug: activeRoom.value.slug, body: draft.value });
  draft.value = '';
  emitTyping(false);
}

function emitTyping(state = true) {
  if (!activeRoom.value || !socket) return;
  socket.emit('typing', { slug: activeRoom.value.slug, isTyping: state !== false });
  clearTimeout(typingTimer);
  if (state !== false) {
    typingTimer = setTimeout(() => {
      socket.emit('typing', { slug: activeRoom.value.slug, isTyping: false });
    }, 2000);
  }
}

onMounted(() => {
  socket = io(SERVER, { auth: { token: auth.token } });

  socket.on('connect', () => { connected.value = true; });
  socket.on('disconnect', () => { connected.value = false; });
  socket.on('connect_error', (err) => {
    if (err.message === 'Unauthorized') logout();
  });

  socket.on('message', (msg) => {
    if (activeRoom.value && rooms.value.find(r => r.slug === activeRoom.value.slug)) {
      messages.value.push(msg);
      scrollBottom();
    }
  });
  socket.on('system', ({ text, ts }) => {
    messages.value.push({ id: `sys-${ts}`, body: text, system: true });
    scrollBottom();
  });
  socket.on('online_users', (users) => { onlineUsers.value = users; });
  socket.on('typing', ({ username, isTyping }) => {
    if (username === auth.user.username) return;
    if (isTyping) {
      clearTimeout(typingMap.value[username]);
      typingMap.value = {
        ...typingMap.value,
        [username]: setTimeout(() => {
          const copy = { ...typingMap.value };
          delete copy[username];
          typingMap.value = copy;
        }, 3000),
      };
    } else {
      clearTimeout(typingMap.value[username]);
      const copy = { ...typingMap.value };
      delete copy[username];
      typingMap.value = copy;
    }
  });

  loadRooms();
});

onUnmounted(() => {
  socket?.disconnect();
});

watch(messages, () => scrollBottom(), { deep: true });
</script>
