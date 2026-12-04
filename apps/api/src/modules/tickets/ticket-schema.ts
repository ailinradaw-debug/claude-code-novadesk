import { z } from 'zod'
import { CONTRACT_TIERS, TICKET_CHANNELS, TICKET_STATUSES } from '../../db/schema'

export const ticketCodeParam = z.object({
  code: z.string().regex(/^ND-\d+$/, 'เลข Ticket ต้องอยู่ในรูปแบบ ND-1234')
})

export const createTicketInput = z.object({
  customerId: z.string({ error: 'ต้องเลือกลูกค้า' }).min(1, 'ต้องเลือกลูกค้า'),
  contractId: z.string({ error: 'ต้องเลือกสัญญา' }).min(1, 'ต้องเลือกสัญญา'),
  siteId: z.string({ error: 'หน้างานต้องเป็นข้อความ' }).min(1).optional(),
  title: z
    .string({ error: 'ต้องระบุเรื่อง' })
    .trim()
    .min(1, 'ต้องระบุเรื่อง')
    .max(200, 'เรื่องยาวเกิน 200 ตัวอักษร'),
  description: z.string({ error: 'รายละเอียดต้องเป็นข้อความ' }).max(5000).optional(),
  priority: z
    .number({ error: 'ต้องระบุระดับความสำคัญเป็นตัวเลข 1 ถึง 4' })
    .int('ระดับความสำคัญต้องเป็นจำนวนเต็ม 1 ถึง 4')
    .min(1, 'ระดับความสำคัญต้องอยู่ระหว่าง 1 ถึง 4')
    .max(4, 'ระดับความสำคัญต้องอยู่ระหว่าง 1 ถึง 4'),
  channel: z.enum(TICKET_CHANNELS, { error: 'ต้องเลือกช่องทางแจ้ง' }),
  requiresOnsite: z.boolean({ error: 'ต้องระบุว่าต้องไปหน้างานหรือไม่' }).default(false)
})

export type CreateTicketInput = z.infer<typeof createTicketInput>

const blank = (value: string | undefined) => (value?.trim() ? value.trim() : undefined)

export const listTicketsQuery = z
  .object({
    q: z.string().optional(),
    status: z
      .union([z.literal(''), z.enum(TICKET_STATUSES)], { error: 'สถานะไม่อยู่ในรายการที่รองรับ' })
      .optional(),
    tier: z
      .union([z.literal(''), z.enum(CONTRACT_TIERS)], { error: 'ระดับสัญญาไม่อยู่ในรายการที่รองรับ' })
      .optional(),
    customerId: z.string().optional()
  })
  .transform((value) => ({
    q: blank(value.q),
    status: value.status === '' ? undefined : value.status,
    tier: value.tier === '' ? undefined : value.tier,
    customerId: blank(value.customerId)
  }))

export type ListTicketsFilter = z.infer<typeof listTicketsQuery>
