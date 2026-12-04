// ชนิดข้อมูลและตัวช่วยเรียก NovaDesk API (Vite ส่งต่อ /api ไปที่พอร์ต 3000)

export type ContractTier = 'premium' | 'standard' | 'basic'
export type TicketStatus =
  'new' | 'acknowledged' | 'in_progress' | 'en_route' | 'waiting_customer' | 'resolved'
export type SlaState = 'ok' | 'risk' | 'breach' | 'paused'
export type TicketChannel = 'phone' | 'email' | 'line' | 'portal'
export type TicketPriority = 1 | 2 | 3 | 4

export type TicketListItem = {
  id: number
  code: string
  title: string
  priority: TicketPriority
  status: TicketStatus
  statusLabel: string
  requiresOnsite: boolean
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: ContractTier; tierLabel: string }
  engineer: { id: string; name: string; initials: string } | null
  sla: { state: SlaState; label: string; target: string; usedPercent: number }
}

export type Customer = {
  id: string
  name: string
  contactName: string
  contactPhone: string
}

export type Contract = {
  id: string
  number: string
  customerId: string
  tier: ContractTier
  startDate: string
  endDate: string
}

/** ข้อมูลที่ส่งไป POST /api/tickets ปล่อยเป็น undefined ได้เพื่อให้ API เป็นผู้บอกว่าขาดอะไร */
export type NewTicketInput = {
  customerId: string
  contractId: string
  title: string
  priority: TicketPriority | undefined
  channel: TicketChannel | undefined
  requiresOnsite: boolean
}

export type CreatedTicket = { id: number; code: string }

type ApiError = { error: { code: string; message: string } }

const readError = async (res: Response, fallback: string) => {
  const body = (await res.json().catch(() => null)) as ApiError | null
  return new Error(body?.error.message ?? `${fallback} (${res.status})`)
}

/** fetch ที่แปลงความผิดพลาดระดับเครือข่าย (เช่น API ไม่ได้เปิด) ให้เป็นข้อความไทย */
const request = async (path: string, init?: RequestInit) => {
  try {
    return await fetch(path, init)
  } catch (cause) {
    // การยกเลิกคำขอเป็นเรื่องปกติของหน้าจอ ต้องส่งต่อให้ผู้เรียกแยกแยะเองได้
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new Error('ติดต่อ API ไม่ได้', { cause })
  }
}

export const getJson = async <T>(path: string, signal?: AbortSignal): Promise<T> => {
  const res = await request(path, { signal })
  if (!res.ok) throw await readError(res, `เรียก ${path} ไม่สำเร็จ`)
  return (await res.json()) as T
}

export const postJson = async <T>(path: string, body: unknown): Promise<T> => {
  const res = await request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!res.ok) throw await readError(res, 'บันทึกไม่สำเร็จ')
  return (await res.json()) as T
}

/** วันที่แบบไทย เช่น 31 มี.ค. 2570 รับค่า YYYY-MM-DD จาก API */
export const thaiDate = (isoDate: string) =>
  new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(`${isoDate}T00:00:00`)
  )
