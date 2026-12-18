export interface UserRecord {
  id: string
  email: string
  name: string
  avatar?: string
  created: string
  updated: string
}

export interface DeviceRecord {
  id: string
  owner?: string
  name: string
  description: string
  token?: string
  offline_timeout_seconds: number
  last_seen: string
  created?: string
  updated?: string
}

export interface PinRecord {
  id: string
  device: string
  key: string
  reported_value: unknown
  reported_at: string
  desired_value?: unknown
  desired_at?: string
  created?: string
  updated?: string
}

export interface DashboardRecord {
  id: string
  owner?: string
  name: string
  description: string
  share_enabled: boolean
  share_token: string
  created?: string
  updated?: string
}

export type WidgetType = 'value' | 'gauge' | 'chart' | 'led'
export type WidgetSize = 'sm' | 'md' | 'lg' | 'full'
export type HistoryRange = '1h' | '6h' | '24h' | '7d' | '30d'

export interface ThresholdRule {
  op: 'gt' | 'gte' | 'lt' | 'lte'
  value: number
  color: 'emerald' | 'sky' | 'amber' | 'rose' | 'violet'
}

export interface ValueWidgetConfig {
  deviceId: string
  pinKey: string
  unit?: string
  prefix?: string
  decimals?: number
  thresholds?: ThresholdRule[]
}

export interface GaugeZone {
  upTo: number
  color: string
}

export interface GaugeWidgetConfig {
  deviceId: string
  pinKey: string
  unit?: string
  min: number
  max: number
  decimals?: number
  zones?: GaugeZone[]
}

export interface ChartSeriesConfig {
  deviceId: string
  pinKey: string
  label?: string
  color: string
}

export interface ChartWidgetConfig {
  range: HistoryRange
  unit?: string
  showLegend?: boolean
  fillArea?: boolean
  series: ChartSeriesConfig[]
}

export interface LedWidgetConfig {
  deviceId: string
  pinKey: string
  mode: 'boolean' | 'threshold' | 'equals'
  thresholdOp?: 'gt' | 'gte' | 'lt' | 'lte'
  thresholdValue?: number
  matchValue?: string
  onColor: 'emerald' | 'sky' | 'amber' | 'rose' | 'violet'
  offColor: 'zinc' | 'rose' | 'amber' | 'emerald'
  onLabel?: string
  offLabel?: string
}

export type WidgetConfig =
  | ValueWidgetConfig
  | GaugeWidgetConfig
  | ChartWidgetConfig
  | LedWidgetConfig

export interface WidgetRecord {
  id: string
  dashboard: string
  type: WidgetType
  title: string
  size: WidgetSize
  order: number
  config: Record<string, any>
  created?: string
  updated?: string
}

export interface HistoryPoint {
  ts: string
  avg: number
  min: number
  max: number
  count: number
}

export interface HistoryResponse {
  range: HistoryRange
  downsampled: boolean
  points: HistoryPoint[]
}

export interface PublicDashboardPayload {
  dashboard: {
    id: string
    name: string
    description: string
  }
  widgets: WidgetRecord[]
  devices: DeviceRecord[]
  pins: PinRecord[]
}
