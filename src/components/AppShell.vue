<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { useTheme } from '@/composables/useTheme'
import { useDevices } from '@/composables/useDevices'
import { isDeviceOnline } from '@/lib/pb'

const route = useRoute()
const router = useRouter()
const { user, logout } = useAuth()
const { theme, toggleTheme } = useTheme()
const { devices, nowMs } = useDevices()

const onlineCount = computed(
  () => devices.value.filter((d) => isDeviceOnline(d, nowMs.value)).length
)

const navItems = [
  { label: 'Dashboards', to: '/dashboards', icon: 'i-lucide-layout-dashboard', match: '/dashboards' },
  { label: 'Devices', to: '/devices', icon: 'i-lucide-cpu', match: '/devices' }
]

function isActive(match: string) {
  return route.path.startsWith(match)
}

function handleLogout() {
  logout()
  router.push('/login')
}
</script>

<template>
  <div class="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col">
    <!-- Top Header -->
    <header
      class="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div class="flex items-center gap-6">
          <RouterLink to="/dashboards" class="flex items-center gap-2.5 font-semibold tracking-tight">
            <img src="/icons/icon.svg" alt="Wynk" class="w-7 h-7 rounded-lg" />
            <span class="text-base">Wynk</span>
          </RouterLink>

          <nav class="hidden sm:flex items-center gap-1">
            <RouterLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
              :class="
                isActive(item.match)
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              "
            >
              <UIcon :name="item.icon" class="w-4 h-4" />
              <span>{{ item.label }}</span>
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-2">
          <RouterLink
            to="/devices"
            class="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400"
            title="Online devices"
          >
            <span
              class="w-2 h-2 rounded-full"
              :class="onlineCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400 dark:bg-zinc-600'"
            />
            <span>{{ onlineCount }}/{{ devices.length }} online</span>
          </RouterLink>

          <UButton
            :icon="theme === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Toggle color theme"
            @click="toggleTheme"
          />

          <div class="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-200 dark:border-zinc-800">
            <span class="text-xs text-zinc-500 dark:text-zinc-400 max-w-40 truncate">
              {{ user?.name || user?.email }}
            </span>
            <UButton
              icon="i-lucide-log-out"
              color="neutral"
              variant="ghost"
              size="sm"
              aria-label="Sign out"
              @click="handleLogout"
            />
          </div>

          <UButton
            class="sm:hidden"
            icon="i-lucide-log-out"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Sign out"
            @click="handleLogout"
          />
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 sm:pb-10">
      <slot />
    </main>

    <!-- Mobile Bottom Tab Bar (PWA feel) -->
    <nav
      class="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div class="grid grid-cols-2 h-14">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex flex-col items-center justify-center gap-1 text-xs font-medium"
          :class="
            isActive(item.match)
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-zinc-500 dark:text-zinc-400'
          "
        >
          <UIcon :name="item.icon" class="w-5 h-5" />
          <span>{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>
