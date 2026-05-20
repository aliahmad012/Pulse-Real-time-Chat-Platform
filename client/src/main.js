import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import Login from './views/Login.vue';
import Register from './views/Register.vue';
import Chat from './views/Chat.vue';
import { useAuthStore } from './stores/auth';
import './style.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/chat' },
    { path: '/login', component: Login, meta: { guest: true } },
    { path: '/register', component: Register, meta: { guest: true } },
    { path: '/chat', component: Chat, meta: { requiresAuth: true } },
  ],
});

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

const auth = useAuthStore();
auth.hydrate();

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !auth.token) return '/login';
  if (to.meta.guest && auth.token) return '/chat';
});

app.use(router);
app.mount('#app');
