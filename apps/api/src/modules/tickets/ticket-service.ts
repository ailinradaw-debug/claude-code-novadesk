import { and, asc, eq, ne, or, sql, type SQL } from 'drizzle-orm'
import type { Db } from '../../db/client'
import {
  contracts,
  customers,
  engineers,
  sites,
  ticketEvents,
  tickets,
  type Contract
} from '../../db/schema'
import { notFound, unprocessable } from '../../lib/errors'
import { calcSla } from '../../legacy/sla'
import { formatThaiDate, toTicketRow } from '../../legacy/ticket-utils'
import { isContractActive, thaiDateOf } from '../contracts/contract-service'
import { nextTicketCode } from './ticket-code'
import type { CreateTicketInput, ListTicketsFilter } from './ticket-schema'
import { sortTickets } from './ticket-sort'

const ticketRows = (db: Db) =>
  db
    .select({ ticket: tickets, customer: customers, contract: contracts, engineer: engineers })
    .from(tickets)
    .innerJoin(customers, eq(tickets.customerId, customers.id))
    .innerJoin(contracts, eq(tickets.contractId, contracts.id))
    .leftJoin(engineers, eq(tickets.engineerId, engineers.id))

/**
 * คำค้นตรงกับเลข Ticket เรื่อง ชื่อลูกค้า หรือเลขสัญญา
 * ใช้ instr() แทน LIKE เพื่อให้ % และ _ เป็นตัวอักษรธรรมดา ไม่ใช่ตัวแทนอักขระ
 */
const matchesQuery = (q: string) => {
  const needle = q.toLowerCase()
  return or(
    sql`instr(lower(${tickets.code}), ${needle}) > 0`,
    sql`instr(lower(${tickets.title}), ${needle}) > 0`,
    sql`instr(lower(${customers.name}), ${needle}) > 0`,
    sql`instr(lower(${contracts.number}), ${needle}) > 0`
  )
}

/**
 * รายการ Ticket พร้อมค้นหาและกรอง ไม่ระบุสถานะ = เฉพาะที่ยังไม่ปิด
 * (ยังใช้ legacy/ticket-utils ประกอบแถว ตาม AC-6)
 */
export const listTickets = async (db: Db, now: Date, filter: Partial<ListTicketsFilter> = {}) => {
  const conditions: (SQL | undefined)[] = [
    filter.status ? eq(tickets.status, filter.status) : ne(tickets.status, 'resolved')
  ]
  if (filter.tier) conditions.push(eq(contracts.tier, filter.tier))
  if (filter.customerId) conditions.push(eq(tickets.customerId, filter.customerId))
  if (filter.q) conditions.push(matchesQuery(filter.q))

  const rows = await ticketRows(db).where(and(...conditions))
  return sortTickets(rows.map((row) => toTicketRow(row, now)))
}

/** สัญญาที่ใช้รับแจ้งเหตุได้: มีอยู่จริง เป็นของลูกค้ารายนี้ และยังไม่สิ้นสุด */
const requireUsableContract = async (db: Db, input: CreateTicketInput, now: Date) => {
  const [contract] = await db.select().from(contracts).where(eq(contracts.id, input.contractId))
  if (!contract) {
    throw unprocessable(
      'CONTRACT_INVALID',
      `บันทึกไม่ได้ ไม่พบสัญญารหัส ${input.contractId} เลือกสัญญาของลูกค้ารายนี้อีกครั้ง`
    )
  }
  if (contract.customerId !== input.customerId) {
    throw unprocessable(
      'CONTRACT_INVALID',
      `บันทึกไม่ได้ สัญญา ${contract.number} ไม่ใช่ของลูกค้าที่แจ้งเหตุ เลือกสัญญาของลูกค้ารายนี้`
    )
  }

  const today = thaiDateOf(now)
  if (!isContractActive(contract, today)) {
    const notStarted = today < contract.startDate
    const when = String(formatThaiDate(notStarted ? contract.startDate : contract.endDate))
    throw unprocessable(
      'CONTRACT_INVALID',
      notStarted
        ? `บันทึกไม่ได้ สัญญา ${contract.number} เริ่มมีผล ${when} เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
        : `บันทึกไม่ได้ สัญญา ${contract.number} สิ้นสุดแล้วเมื่อ ${when} เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า`
    )
  }
  return contract
}

/** หน้างานต้องเป็นของลูกค้าที่แจ้งเหตุ */
const requireCustomerSite = async (db: Db, customerId: string, siteId: string) => {
  const [site] = await db
    .select()
    .from(sites)
    .where(and(eq(sites.id, siteId), eq(sites.customerId, customerId)))
  if (!site) {
    throw unprocessable(
      'SITE_INVALID',
      'บันทึกไม่ได้ หน้างานที่เลือกไม่ใช่ของลูกค้าที่แจ้งเหตุ เลือกหน้างานของลูกค้ารายนี้'
    )
  }
}

/** จริงเมื่อบันทึกไม่ได้เพราะเลข Ticket ซ้ำ (Drizzle ห่อ Error ของ SQLite ไว้ใน cause) */
const isDuplicateCode = (error: unknown) => {
  let current: unknown = error
  for (let depth = 0; current instanceof Error && depth < 5; depth++) {
    if (current.message.includes('UNIQUE constraint failed: tickets.code')) return true
    current = current.cause
  }
  return false
}

const insertTicket = async (
  db: Db,
  input: CreateTicketInput,
  contract: Contract,
  code: string,
  reportedAt: string
) => {
  const [ticket] = await db
    .insert(tickets)
    .values({
      code,
      customerId: input.customerId,
      contractId: input.contractId,
      siteId: input.siteId ?? null,
      title: input.title,
      description: input.description ?? '',
      priority: input.priority,
      channel: input.channel,
      requiresOnsite: input.requiresOnsite,
      status: 'new',
      reportedAt
    })
    .returning()
  if (!ticket) throw new Error('บันทึก Ticket ไม่สำเร็จ')

  await db.insert(ticketEvents).values({
    ticketId: ticket.id,
    kind: 'system',
    author: 'ระบบ',
    body: `รับแจ้งเหตุ ${ticket.code}`,
    createdAt: reportedAt
  })

  return { ...ticket, contract }
}

/**
 * สร้าง Ticket ใหม่พร้อมบันทึกเหตุการณ์ "รับแจ้งเหตุ"
 *
 * ขั้นตอน
 * 1. ตรวจสัญญาและหน้างานก่อน จึงค่อยออกเลข (ข้อมูลใช้ไม่ได้จะไม่กินเลข)
 * 2. ออกเลขแล้วบันทึก ถ้าชนเลขซ้ำเพราะมีคำขออื่นแทรก ให้ออกเลขใหม่ไม่เกิน 3 ครั้ง
 */
export const createTicket = async (db: Db, input: CreateTicketInput, now: Date) => {
  const reportedAt = now.toISOString()
  const contract = await requireUsableContract(db, input, now)
  if (input.siteId) await requireCustomerSite(db, input.customerId, input.siteId)

  const MAX_ATTEMPTS = 3
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const code = await nextTicketCode(db)
    try {
      return await insertTicket(db, input, contract, code, reportedAt)
    } catch (error) {
      if (attempt === MAX_ATTEMPTS || !isDuplicateCode(error)) throw error
    }
  }
  throw new Error('ออกเลข Ticket ไม่สำเร็จ ลองใหม่อีกครั้ง')
}

/** รายละเอียด Ticket พร้อมลูกค้า สัญญา หน้างาน ช่าง SLA และประวัติ */
export const getTicketByCode = async (db: Db, code: string, now: Date) => {
  const [row] = await ticketRows(db).where(eq(tickets.code, code))
  if (!row) throw notFound(`ไม่พบ Ticket ${code} ตรวจเลข Ticket อีกครั้ง`)

  const [site] = row.ticket.siteId
    ? await db.select().from(sites).where(eq(sites.id, row.ticket.siteId))
    : []
  const events = await db
    .select()
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, row.ticket.id))
    .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))

  return {
    ...row.ticket,
    customer: row.customer,
    contract: row.contract,
    site: site ?? null,
    engineer: row.engineer,
    sla: calcSla(row.ticket, row.contract.tier, now),
    events
  }
}
