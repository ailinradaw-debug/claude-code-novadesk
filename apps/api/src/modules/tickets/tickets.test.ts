import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'
import { createTicket } from './ticket-service'

describe('Tickets API', () => {
  let db: Db
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
    app = createApp({ db, now: () => TEST_NOW })
  })

  describe('GET /api/tickets', () => {
    it('คืนเฉพาะ Ticket ที่ยังไม่ปิด เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป', async () => {
      const res = await app.request('/api/tickets')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.items.map((t: { code: string }) => t.code)).toEqual([
        'ND-2038',
        'ND-2040',
        'ND-2042',
        'ND-2044',
        'ND-2027'
      ])
      expect(body.total).toBe(5)
    })

    it('แต่ละรายการมีลูกค้า สัญญา และ SLA ขั้นถัดไป', async () => {
      const res = await app.request('/api/tickets')
      const body = await res.json()
      const nd2042 = body.items.find((t: { code: string }) => t.code === 'ND-2042')

      expect(nd2042.customer.name).toBe('รพ.เวชธารา')
      expect(nd2042.contract.tier).toBe('premium')
      expect(nd2042.statusLabel).toBe('ตอบรับแล้ว')
      expect(nd2042.sla.label).toBe('ถึงหน้างาน เหลือ 25 นาที')
      expect(nd2042.sla.state).toBe('risk')
    })
  })

  describe('GET /api/tickets/:code', () => {
    it('คืนรายละเอียด Ticket พร้อมหน้างานและประวัติ', async () => {
      const res = await app.request('/api/tickets/ND-2038')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.site.name).toBe('อาคารอำนวยการ')
      expect(body.engineer.name).toBe('วิชัย สายทอง')
      expect(body.events[0].body).toBe('รับแจ้งเหตุ ND-2038')
    })

    it('ตอบ 404 เมื่อไม่พบ Ticket', async () => {
      const res = await app.request('/api/tickets/ND-9999')

      expect(res.status).toBe(404)
      const body = await res.json()
      expect(body.error.message).toBe('ไม่พบ Ticket ND-9999 ตรวจเลข Ticket อีกครั้ง')
    })

    it('ตอบ 400 เมื่อเลข Ticket ผิดรูปแบบ', async () => {
      const res = await app.request('/api/tickets/2042')

      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error.code).toBe('VALIDATION_ERROR')
    })
  })
})

describe('createTicket', () => {
  it('สร้าง Ticket ใหม่ต่อจากเลขล่าสุด สถานะเริ่มต้นเป็น new', async () => {
    const db = createTestDb()
    await seedBasic(db)

    const ticket = await createTicket(
      db,
      {
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
        priority: 3,
        channel: 'phone',
        requiresOnsite: false
      },
      TEST_NOW
    )

    expect(ticket.code).toBe('ND-2045')
    expect(ticket.status).toBe('new')
    expect(ticket.reportedAt).toBe(TEST_NOW.toISOString())
    expect(ticket.channel).toBe('phone')
    expect(ticket.contract.tier).toBe('premium')
  })

  it('สองคำขอพร้อมกันได้คนละเลข', async () => {
    const db = createTestDb()
    await seedBasic(db)
    const input = {
      customerId: 'cus-vejthara',
      contractId: 'ma-2569-014',
      title: 'แจ้งพร้อมกัน',
      priority: 3,
      channel: 'phone' as const,
      requiresOnsite: false
    }

    const [first, second] = await Promise.all([
      createTicket(db, input, TEST_NOW),
      createTicket(db, input, TEST_NOW)
    ])

    expect(first.code).not.toBe(second.code)
  })
})

describe('nextTicketCode', () => {
  it('ใช้เลข ND-1 เมื่อยังไม่มี Ticket', async () => {
    expect(await nextTicketCode(createTestDb())).toBe('ND-1')
  })

  it('ต่อจากเลขล่าสุด', async () => {
    const db = createTestDb()
    await seedBasic(db)

    expect(await nextTicketCode(db)).toBe('ND-2045')
  })
})

describe('nextTicketCode: ข้ามหลัก (docs/issues/001)', () => {
  const seedCodes = async (db: Db, codes: string[]) => {
    await seedReference(db)
    await seedTickets(
      db,
      codes.map((code) => ({
        code,
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'นำเข้าจากระบบเดิม',
        priority: 3,
        status: 'resolved' as const,
        reportedAgo: 10000
      })),
      TEST_NOW
    )
  }

  it('มี ND-1 ถึง ND-1000 แล้วได้ ND-1001', async () => {
    const db = createTestDb()
    await seedCodes(
      db,
      Array.from({ length: 1000 }, (_, i) => `ND-${i + 1}`)
    )

    expect(await nextTicketCode(db)).toBe('ND-1001')
  })

  it('มี ND-9 กับ ND-10 แล้วได้ ND-11', async () => {
    const db = createTestDb()
    await seedCodes(db, ['ND-9', 'ND-10'])

    expect(await nextTicketCode(db)).toBe('ND-11')
  })

  it('มี ND-9999 กับ ND-10000 แล้วได้ ND-10001', async () => {
    const db = createTestDb()
    await seedCodes(db, ['ND-9999', 'ND-10000'])

    expect(await nextTicketCode(db)).toBe('ND-10001')
  })
})
