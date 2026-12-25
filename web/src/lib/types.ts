export type EventKind = 'drink' | 'refill'
export type CommandKind = 'tare' | 'calibrate' | 'chirp'

export interface CatRow {
  id: number
  name: string
  weight_kg: number
  daily_goal_ml: number | null
  updated_at: string
}

export interface EventRow {
  id: number
  client_id: string
  device_id: string
  kind: EventKind
  ml: number
  bowl_ml: number
  at: string
  is_sample: boolean
}

export interface DeviceStatusRow {
  device_id: string
  weight_g: number
  ssid: string | null
  rssi: number | null
  updated_at: string
}

export interface CommandRow {
  id: number
  device_id: string
  kind: CommandKind
  arg: number | null
  created_at: string
  done_at: string | null
  result: string | null
}
