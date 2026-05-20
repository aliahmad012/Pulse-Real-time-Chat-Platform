<template>
  <div class="auth-shell">
    <div class="auth-card">
      <div class="brand">
        <div class="brand-dot"></div>
        <span>Pulse</span>
      </div>
      <h1>Create your account</h1>
      <p class="muted">Pick a username and a password — that's it.</p>

      <form @submit.prevent="onSubmit" class="form">
        <label>
          <span>Username</span>
          <input v-model="username" type="text" required minlength="3" maxlength="20" autocomplete="username" />
        </label>
        <label>
          <span>Password</span>
          <input v-model="password" type="password" required minlength="6" autocomplete="new-password" />
        </label>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn-primary" :disabled="loading">
          {{ loading ? 'Creating…' : 'Create account' }}
        </button>
      </form>

      <p class="footer-text">
        Already have an account? <router-link to="/login">Sign in</router-link>
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const auth = useAuthStore();
const router = useRouter();

async function onSubmit() {
  error.value = '';
  loading.value = true;
  try {
    await auth.register(username.value, password.value);
    router.push('/chat');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>
