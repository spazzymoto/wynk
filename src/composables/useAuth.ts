import { computed, ref } from 'vue'
import { pb } from '@/lib/pb'
import type { UserRecord } from '@/lib/types'

const user = ref<UserRecord | null>((pb.authStore.record as unknown as UserRecord) || null)
const token = ref<string>(pb.authStore.token)

pb.authStore.onChange((newToken, model) => {
  token.value = newToken
  user.value = (model as unknown as UserRecord) || null
})

export function useAuth() {
  const isAuthenticated = computed(() => Boolean(token.value && user.value && pb.authStore.isValid))

  async function login(email: string, password: string) {
    const res = await pb.collection('users').authWithPassword(email.trim(), password)
    user.value = res.record as unknown as UserRecord
    token.value = res.token
    return res
  }

  function logout() {
    pb.authStore.clear()
    user.value = null
    token.value = ''
  }

  async function refresh() {
    if (!pb.authStore.isValid) return
    try {
      await pb.collection('users').authRefresh()
    } catch {
      logout()
    }
  }

  return {
    user,
    isAuthenticated,
    login,
    logout,
    refresh
  }
}
