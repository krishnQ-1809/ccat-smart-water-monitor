import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const deviceId: string = (import.meta.env.VITE_DEVICE_ID as string | undefined) || 'ccat-01'
export const isConfigured: boolean = supabase !== null

export function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('Supabase ยังไม่ได้ตั้งค่า')
  return supabase
}
