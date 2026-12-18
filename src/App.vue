<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useDevices } from '@/composables/useDevices'

const { isAuthenticated, refresh } = useAuth()
const { fetchAll, subscribeRealtime, unsubscribeRealtime, resetStore } = useDevices()

onMounted(async () => {
  if (isAuthenticated.value) {
    await refresh()
    if (isAuthenticated.value) {
      await fetchAll()
      await subscribeRealtime()
    }
  }
})

watch(isAuthenticated, async (authed) => {
  if (authed) {
    await fetchAll(true)
    await subscribeRealtime()
  } else {
    await unsubscribeRealtime()
    resetStore()
  }
})
</script>

<template>
  <UApp class="isolate">
    <RouterView />
  </UApp>
</template>
