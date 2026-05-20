import { defineStore } from 'pinia';
import { API } from '../api';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: null,
    user: null,
  }),
  actions: {
    hydrate() {
      const raw = localStorage.getItem('pulse_auth');
      if (!raw) return;
      try {
        const { token, user } = JSON.parse(raw);
        this.token = token;
        this.user = user;
      } catch {
        localStorage.removeItem('pulse_auth');
      }
    },
    persist() {
      localStorage.setItem('pulse_auth', JSON.stringify({ token: this.token, user: this.user }));
    },
    async login(username, password) {
      const res = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      this.token = data.token;
      this.user = data.user;
      this.persist();
    },
    async register(username, password) {
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      this.token = data.token;
      this.user = data.user;
      this.persist();
    },
    logout() {
      this.token = null;
      this.user = null;
      localStorage.removeItem('pulse_auth');
    },
  },
});
