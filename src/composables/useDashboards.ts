import { ref } from 'vue'
import { pb } from '@/lib/pb'
import type { DashboardRecord, WidgetRecord, WidgetSize, WidgetType } from '@/lib/types'

const dashboards = ref<DashboardRecord[]>([])
const loadingDashboards = ref(false)

export function useDashboards() {
  async function fetchDashboards() {
    loadingDashboards.value = true
    try {
      dashboards.value = await pb.collection('dashboards').getFullList<DashboardRecord>({
        sort: '-updated'
      })
    } finally {
      loadingDashboards.value = false
    }
  }

  async function fetchDashboard(id: string): Promise<DashboardRecord> {
    return pb.collection('dashboards').getOne<DashboardRecord>(id)
  }

  async function createDashboard(payload: { name: string; description?: string }) {
    const owner = pb.authStore.record?.id
    if (!owner) throw new Error('Not authenticated')
    const rec = await pb.collection('dashboards').create<DashboardRecord>({
      owner,
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      share_enabled: false
    })
    dashboards.value = [rec, ...dashboards.value]
    return rec
  }

  async function updateDashboard(
    id: string,
    payload: Partial<Pick<DashboardRecord, 'name' | 'description' | 'share_enabled' | 'share_token'>>
  ) {
    const rec = await pb.collection('dashboards').update<DashboardRecord>(id, payload)
    dashboards.value = dashboards.value.map((d) => (d.id === id ? rec : d))
    return rec
  }

  async function deleteDashboard(id: string) {
    await pb.collection('dashboards').delete(id)
    dashboards.value = dashboards.value.filter((d) => d.id !== id)
  }

  async function fetchWidgets(dashboardId: string): Promise<WidgetRecord[]> {
    return pb.collection('widgets').getFullList<WidgetRecord>({
      filter: `dashboard = "${dashboardId}"`,
      sort: 'order,created'
    })
  }

  async function createWidget(payload: {
    dashboard: string
    type: WidgetType
    title: string
    size: WidgetSize
    order: number
    config: Record<string, any>
  }): Promise<WidgetRecord> {
    return pb.collection('widgets').create<WidgetRecord>(payload)
  }

  async function updateWidget(
    id: string,
    payload: Partial<Pick<WidgetRecord, 'title' | 'size' | 'order' | 'config' | 'type'>>
  ): Promise<WidgetRecord> {
    return pb.collection('widgets').update<WidgetRecord>(id, payload)
  }

  async function deleteWidget(id: string) {
    await pb.collection('widgets').delete(id)
  }

  async function persistWidgetOrder(widgets: WidgetRecord[]) {
    await Promise.all(
      widgets.map((w, idx) =>
        pb.collection('widgets').update(w.id, { order: idx })
      )
    )
  }

  return {
    dashboards,
    loadingDashboards,
    fetchDashboards,
    fetchDashboard,
    createDashboard,
    updateDashboard,
    deleteDashboard,
    fetchWidgets,
    createWidget,
    updateWidget,
    deleteWidget,
    persistWidgetOrder
  }
}
