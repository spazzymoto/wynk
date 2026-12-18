<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { useTheme } from '@/composables/useTheme'

const route = useRoute()
const router = useRouter()
const { login } = useAuth()
const { theme, toggleTheme } = useTheme()

const email = ref('')
const password = ref('')
const submitting = ref(false)
const errorMsg = ref('')

async function onSubmit() {
  errorMsg.value = ''
  if (!email.value.trim() || !password.value) {
    errorMsg.value = 'Please enter your email and password.'
    return
  }
  submitting.value = true
  try {
    await login(email.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboards'
    router.replace(redirect)
  } catch (err: any) {
    errorMsg.value = err?.message || 'Invalid email or password.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center px-4 relative">
    <div class="absolute top-4 right-4">
      <UButton
        :icon="theme === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'"
        color="neutral"
        variant="ghost"
        size="sm"
        @click="toggleTheme"
      />
    </div>

    <div class="w-full max-w-sm">
      <div class="flex flex-col items-center text-center mb-6">
        <img src="/icons/icon.svg" alt="Wynk" class="w-14 h-14 rounded-2xl mb-3 shadow-lg shadow-emerald-500/10" />
        <h1 class="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">Wynk</h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Simple self-hosted IoT dashboard
        </p>
      </div>

      <UCard class="shadow-xl">
        <form class="space-y-4" @submit.prevent="onSubmit">
          <UFormField label="Email" name="email">
            <UInput
              v-model="email"
              type="email"
              placeholder="you@example.com"
              autocomplete="email"
              class="w-full"
              required
            />
          </UFormField>

          <UFormField label="Password" name="password">
            <UInput
              v-model="password"
              type="password"
              placeholder="••••••••"
              autocomplete="current-password"
              class="w-full"
              required
            />
          </UFormField>

          <div
            v-if="errorMsg"
            class="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
          >
            {{ errorMsg }}
          </div>

          <UButton type="submit" block color="primary" :loading="submitting" icon="i-lucide-log-in">
            Sign in
          </UButton>
        </form>
      </UCard>

      <p class="text-center text-xs text-zinc-500 dark:text-zinc-500 mt-5">
        Invite-only instance. Manage accounts in
        <a href="/_/" target="_blank" class="text-emerald-600 dark:text-emerald-400 hover:underline">
          PocketBase Admin
        </a>.
      </p>
    </div>
  </div>
</template>
