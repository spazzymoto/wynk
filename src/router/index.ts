import { createRouter, createWebHistory } from 'vue-router'
import { pb } from '@/lib/pb'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true }
    },
    {
      path: '/share/:token',
      name: 'public-dashboard',
      component: () => import('@/views/PublicDashboardView.vue'),
      meta: { public: true }
    },
    {
      path: '/',
      redirect: '/dashboards'
    },
    {
      path: '/dashboards',
      name: 'dashboards',
      component: () => import('@/views/DashboardsListView.vue')
    },
    {
      path: '/dashboards/:id',
      name: 'dashboard-detail',
      component: () => import('@/views/DashboardDetailView.vue')
    },
    {
      path: '/devices',
      name: 'devices',
      component: () => import('@/views/DevicesListView.vue')
    },
    {
      path: '/devices/:id',
      name: 'device-detail',
      component: () => import('@/views/DeviceDetailView.vue')
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboards'
    }
  ]
})

router.beforeEach((to) => {
  const isAuthed = pb.authStore.isValid
  if (!to.meta.public && !isAuthed) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'login' && isAuthed) {
    return { name: 'dashboards' }
  }
})

export default router
