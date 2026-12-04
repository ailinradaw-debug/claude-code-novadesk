// แปลงข้อมูล Ticket ให้พร้อมแสดงบนหน้าจอ แยกออกมาจาก legacy/ticket-utils.ts
// พฤติกรรมทุกข้อถูกตรึงไว้ด้วย legacy/ticket-utils.test.ts (Characterization Test)
// จึงคงกรณีแปลกของเดิมไว้ทั้งหมดและกำกับด้วย "พฤติกรรมเดิม" ห้ามแก้โดยไม่แก้เทสต์ด้วยเจตนา

// SLA ยังใช้ของเดิมตาม AC-6 (วันที่ 3 ของ Workshop จะแทนด้วย SLA Engine)
import { calcSla } from '../../legacy/sla'

/** ค่าที่ฟังก์ชันจัดรูปแบบวันเวลารับได้ ตามชนิดที่โค้ดเดิมเคยรับมา */
export type DateInput = string | number | Date | null | undefined

const THAI_OFFSET_MS = 7 * 60 * 60 * 1000

export const THAI_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.'
]

const STATUS_LABELS = new Map<unknown, string>([
  ['new', 'ใหม่'],
  ['acknowledged', 'ตอบรับแล้ว'],
  ['in_progress', 'กำลังแก้ไข'],
  ['en_route', 'ช่างกำลังเดินทาง'],
  ['waiting_customer', 'รอลูกค้า'],
  ['resolved', 'แก้ไขแล้ว']
])

const PRIORITY_LABELS = new Map<number, string>([
  [1, 'P1 วิกฤต'],
  [2, 'P2 สูง'],
  [3, 'P3 ปานกลาง'],
  [4, 'P4 คำขอบริการ']
])

const TIER_LABELS = new Map<string, string>([
  ['premium', 'Premium'],
  ['standard', 'Standard'],
  ['basic', 'Basic']
])

/**
 * สถานะเป็นข้อความไทย
 * พฤติกรรมเดิม: สถานะที่ไม่รู้จักถูกคืนกลับเหมือนเดิม (เช่น 'archived', null, 5) ไม่ throw
 */
export const statusLabel = <T>(status: T): string | T => STATUS_LABELS.get(status) ?? status

/**
 * ป้ายระดับความสำคัญ
 * พฤติกรรมเดิม: เทียบด้วย == จึงรับ '1' และ true เป็น 1 ด้วย ที่นี่ใช้ Number() ซึ่งให้ผลเท่ากัน
 * พฤติกรรมเดิม: ค่านอกช่วง 1-4 ถูกต่อท้ายตัว P ตรง ๆ เช่น P0, P7, Pundefined
 */
export const priorityLabel = (priority: unknown): string =>
  PRIORITY_LABELS.get(Number(priority)) ?? `P${String(priority)}`

/**
 * ชื่อระดับสัญญาที่ใช้บนหน้าจอ
 * พฤติกรรมเดิม: เทียบด้วย == และคืนค่าที่รับมาเหมือนเดิมเมื่อไม่รู้จักระดับสัญญา
 */
export const tierLabel = <T>(tier: T): string | T => TIER_LABELS.get(String(tier)) ?? tier

/** เลื่อนเวลาไป UTC+7 เพื่ออ่านค่าผ่านเมท็อด getUTC* วิธีเดียวกับโค้ดเดิม */
const toThaiClock = (date: Date) => new Date(date.getTime() + THAI_OFFSET_MS)

/** จริงเมื่อเป็นข้อความวันที่ล้วนแบบ YYYY-MM-DD (โค้ดเดิมดูแค่ความยาว 10 ตัวอักษร) */
const isDateOnly = (value: string | number | Date): value is string =>
  typeof value === 'string' && value.length === 10

const pad2 = (value: number) => String(value).padStart(2, '0')

/**
 * วันที่แบบไทย เช่น 30 ก.ย. 2569 คิดตามเวลาประเทศไทย
 * พฤติกรรมเดิม: ค่า Falsy ทุกตัวรวมทั้งเลข 0 คืนข้อความว่าง แม้ 0 จะเป็นวันที่ที่ถูกต้อง
 * พฤติกรรมเดิม: ค่าที่แปลงเป็นวันที่ไม่ได้คืน 'NaN undefined NaN' ไม่ throw
 */
export const formatThaiDate = (value: DateInput): string => {
  if (!value) return ''
  const utc = isDateOnly(value) ? new Date(`${value}T00:00:00+07:00`) : new Date(value)
  const thai = toThaiClock(utc)
  return `${thai.getUTCDate()} ${THAI_MONTHS[thai.getUTCMonth()]} ${thai.getUTCFullYear() + 543}`
}

/**
 * เวลาแบบไทย เช่น 12:45
 * พฤติกรรมเดิม: วันที่ล้วนถูกตีความเป็น UTC ต่างจาก formatThaiDate จึงได้ 07:00 ไม่ใช่ 00:00
 * พฤติกรรมเดิม: ค่า Falsy คืนข้อความว่าง ค่าที่แปลงไม่ได้คืน 'NaN:NaN'
 */
export const formatThaiTime = (value: DateInput): string => {
  if (!value) return ''
  const thai = toThaiClock(new Date(value))
  return `${pad2(thai.getUTCHours())}:${pad2(thai.getUTCMinutes())}`
}

/** มุมมอง SLA ที่ได้จาก legacy/sla.ts */
export type TicketSlaView = ReturnType<typeof calcSla>

/** ข้อมูลช่างเท่าที่ toTicketRow ต้องใช้ ปล่อยว่างได้เพราะข้อมูลเดิมไม่ครบทุกแถว */
export type EngineerSource = { id?: string | null; name?: string; initials?: string }

/** แถวดิบจาก Query แบบ Join ที่ toTicketRow รับได้ */
export type TicketRowSource = {
  ticket: {
    id: number
    code: string
    title: string
    priority: number
    status: string
    requiresOnsite: boolean | number
    reportedAt: string
    acknowledgedAt?: string | null
    onsiteAt?: string | null
    resolvedAt?: string | null
    pausedReason?: string | null
  }
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: string }
  engineer?: EngineerSource | null
}

export type TicketRowEngineer = {
  id: string
  // พฤติกรรมเดิม: ถ้าต้นทางมี id แต่ไม่มีชื่อหรืออักษรย่อ ค่าที่ส่งออกจะเป็น undefined ตามต้นทาง
  name: string | undefined
  initials: string | undefined
}

/** แถวที่ API ส่งให้หน้าเว็บ */
export type TicketRow = {
  id: number
  code: string
  title: string
  priority: number
  priorityLabel: string
  status: string
  statusLabel: string
  requiresOnsite: boolean
  reportedAt: string
  reportedAtText: string
  customer: { id: string; name: string }
  contract: { id: string; number: string; tier: string; tierLabel: string }
  engineer: TicketRowEngineer | null
  sla: TicketSlaView
}

/** พฤติกรรมเดิม: ส่งให้หน้าเว็บแค่ id กับชื่อ เบอร์ติดต่อถูกตัดทิ้ง */
const toCustomerSummary = (customer: TicketRowSource['customer']) => ({
  id: customer.id,
  name: customer.name
})

/** พฤติกรรมเดิม: ส่งให้หน้าเว็บแค่ 4 ช่องนี้ วันสิ้นสุดสัญญาถูกตัดทิ้ง */
const toContractSummary = (contract: TicketRowSource['contract']) => ({
  id: contract.id,
  number: contract.number,
  tier: contract.tier,
  tierLabel: tierLabel(contract.tier)
})

/** พฤติกรรมเดิม: ข้อมูลช่างที่ไม่มี id ถือว่ายังไม่มีช่าง และทีมของช่างถูกตัดทิ้ง */
const toEngineerSummary = (
  engineer: EngineerSource | null | undefined
): TicketRowEngineer | null =>
  engineer?.id ? { id: engineer.id, name: engineer.name, initials: engineer.initials } : null

/** วันเวลาที่รับแจ้งแบบไทย เช่น 3 ธ.ค. 2569 12:25 */
const toReportedAtText = (reportedAt: DateInput) =>
  `${formatThaiDate(reportedAt)} ${formatThaiTime(reportedAt)}`

/**
 * ประกอบแถวของรายการ Ticket ให้หน้าเว็บ
 * พฤติกรรมเดิม: ไม่ส่ง now เข้ามา calcSla จะเรียก new Date() เอง ผลจึงขึ้นกับเวลาที่รัน
 * พฤติกรรมเดิม: ยังส่ง priorityLabel และ reportedAtText ออกไป แม้ยังไม่มีหน้าจอใดใช้
 */
export const toTicketRow = (row: TicketRowSource, now?: DateInput): TicketRow => {
  const ticket = row.ticket
  return {
    id: ticket.id,
    code: ticket.code,
    title: ticket.title,
    priority: ticket.priority,
    priorityLabel: priorityLabel(ticket.priority),
    status: ticket.status,
    statusLabel: statusLabel(ticket.status),
    // พฤติกรรมเดิม: ค่าจาก SQLite อาจเป็นเลข 1 หรือ 0 จึงบีบเป็น Boolean ที่นี่
    requiresOnsite: Boolean(ticket.requiresOnsite),
    reportedAt: ticket.reportedAt,
    reportedAtText: toReportedAtText(ticket.reportedAt),
    customer: toCustomerSummary(row.customer),
    contract: toContractSummary(row.contract),
    engineer: toEngineerSummary(row.engineer),
    sla: calcSla(ticket, row.contract.tier, now)
  }
}
