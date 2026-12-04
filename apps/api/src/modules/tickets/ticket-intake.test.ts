import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { ticketEvents, tickets } from '../../db/schema'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'

// AC-1, AC-2, AC-3: รับแจ้งเหตุผ่าน POST /api/tickets

const VALID = {
  customerId: 'cus-vejthara',
  contractId: 'ma-2569-014',
  title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
  priority: 3,
  channel: 'phone',
  requiresOnsite: false
}

const post = (app: ReturnType<typeof createApp>, body: unknown) =>
  app.request('/api/tickets', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })

const countTickets = async (db: Db) => (await db.select().from(tickets)).length

describe('POST /api/tickets', () => {
  let db: Db
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
    app = createApp({ db, now: () => TEST_NOW })
  })

  describe('กรณีปกติ (AC-1, AC-3)', () => {
    it('ตอบ 201 พร้อมเลขต่อจากเลขล่าสุด สถานะ new และเวลารับแจ้ง', async () => {
      const res = await post(app, VALID)

      expect(res.status).toBe(201)
      const body = await res.json()
      expect(body.code).toBe('ND-2045')
      expect(body.status).toBe('new')
      expect(body.reportedAt).toBe(TEST_NOW.toISOString())
    })

    it('บันทึก channel ลงฐานข้อมูล', async () => {
      await post(app, { ...VALID, channel: 'email' })

      const [row] = await db.select().from(tickets).where(eq(tickets.code, 'ND-2045'))
      expect(row?.channel).toBe('email')
    })

    it('รับได้ครบทั้ง 4 ช่องทาง', async () => {
      for (const channel of ['phone', 'email', 'line', 'portal']) {
        const res = await post(app, { ...VALID, channel })
        expect(res.status, `ช่องทาง ${channel}`).toBe(201)
      }
    })

    it('บันทึกเหตุการณ์ "รับแจ้งเหตุ" ของระบบ', async () => {
      await post(app, VALID)

      const [row] = await db.select().from(tickets).where(eq(tickets.code, 'ND-2045'))
      const events = await db
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, row?.id ?? -1))
      expect(events.map((event) => event.body)).toContain('รับแจ้งเหตุ ND-2045')
    })

    it('รับ P1 และ P4 ได้', async () => {
      expect((await post(app, { ...VALID, priority: 1 })).status).toBe(201)
      expect((await post(app, { ...VALID, priority: 4 })).status).toBe(201)
    })

    it('รับ requiresOnsite เป็น true ได้', async () => {
      const res = await post(app, { ...VALID, requiresOnsite: true })

      expect(res.status).toBe(201)
      expect((await res.json()).requiresOnsite).toBe(true)
    })

    it('เรื่องยาว 200 ตัวอักษรยังผ่าน', async () => {
      const res = await post(app, { ...VALID, title: 'ก'.repeat(200) })

      expect(res.status).toBe(201)
    })
  })

  describe('กรณีขอบ: ข้อมูลไม่ถูกต้อง ตอบ 400 (AC-1)', () => {
    const invalid: [string, unknown][] = [
      ['ไม่ได้เลือกลูกค้า', { ...VALID, customerId: undefined }],
      ['ไม่ได้เลือกสัญญา', { ...VALID, contractId: undefined }],
      ['ไม่ได้ระบุเรื่อง', { ...VALID, title: undefined }],
      ['เรื่องเป็นช่องว่าง', { ...VALID, title: '   ' }],
      ['เรื่องยาวเกิน 200 ตัวอักษร', { ...VALID, title: 'ก'.repeat(201) }],
      ['ไม่ได้ระบุช่องทางแจ้ง', { ...VALID, channel: undefined }],
      ['ช่องทางแจ้งนอกรายการ', { ...VALID, channel: 'fax' }],
      ['ไม่ได้ระบุระดับความสำคัญ', { ...VALID, priority: undefined }],
      ['ระดับความสำคัญเป็น 0', { ...VALID, priority: 0 }],
      ['ระดับความสำคัญเป็น 5', { ...VALID, priority: 5 }],
      ['ระดับความสำคัญเป็นทศนิยม', { ...VALID, priority: 1.5 }],
      ['ระดับความสำคัญเป็นข้อความ', { ...VALID, priority: '1' }],
      ['requiresOnsite ผิดชนิด', { ...VALID, requiresOnsite: 'yes' }]
    ]

    it.each(invalid)('ตอบ 400 เมื่อ%s', async (_name, body) => {
      const before = await countTickets(db)
      const res = await post(app, body)

      expect(res.status).toBe(400)
      const payload = await res.json()
      expect(payload.error.code).toBe('VALIDATION_ERROR')
      expect(payload.error.message).toMatch(/[ก-๙]/)
      expect(await countTickets(db)).toBe(before)
    })

    it('ตอบ 400 code INVALID_JSON เมื่อ body ไม่ใช่ JSON', async () => {
      const res = await app.request('/api/tickets', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: 'ไม่ใช่ JSON'
      })

      expect(res.status).toBe(400)
      expect((await res.json()).error.code).toBe('INVALID_JSON')
    })
  })

  describe('กรณีขอบ: สัญญาใช้ไม่ได้ ตอบ 422 (AC-2)', () => {
    it('สัญญาสิ้นสุดแล้ว พร้อมข้อความตาม design.md', async () => {
      const before = await countTickets(db)
      const res = await post(app, {
        ...VALID,
        customerId: 'cus-pruksa-foods',
        contractId: 'ma-2568-031'
      })

      expect(res.status).toBe(422)
      const body = await res.json()
      expect(body.error.message).toBe(
        'บันทึกไม่ได้ สัญญา MA-2568-031 สิ้นสุดแล้วเมื่อ 30 ก.ย. 2569 เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'
      )
      expect(await countTickets(db)).toBe(before)
    })

    it('สัญญาเป็นของลูกค้ารายอื่น', async () => {
      const before = await countTickets(db)
      const res = await post(app, { ...VALID, contractId: 'ma-2569-003' })

      expect(res.status).toBe(422)
      expect((await res.json()).error.message).toMatch(/[ก-๙]/)
      expect(await countTickets(db)).toBe(before)
    })

    it('ไม่มีสัญญารหัสนี้', async () => {
      const res = await post(app, { ...VALID, contractId: 'ma-ไม่มีจริง' })

      expect(res.status).toBe(422)
      expect((await res.json()).error.message).toMatch(/[ก-๙]/)
    })

    it('สัญญายังไม่ถึงวันเริ่ม', async () => {
      // MA-2569-030 เริ่ม 1 ส.ค. 2026 ทดสอบด้วยเวลาก่อนหน้านั้น
      const early = createApp({ db, now: () => new Date('2026-07-30T03:00:00.000Z') })
      const res = await post(early, {
        ...VALID,
        customerId: 'cus-chaopraya-school',
        contractId: 'ma-2569-030'
      })

      expect(res.status).toBe(422)
      expect((await res.json()).error.message).toMatch(/[ก-๙]/)
    })

    it('หน้างานไม่ใช่ของลูกค้ารายนี้', async () => {
      const before = await countTickets(db)
      const res = await post(app, { ...VALID, siteId: 'site-pruksa-hq' })

      expect(res.status).toBe(422)
      expect((await res.json()).error.message).toMatch(/[ก-๙]/)
      expect(await countTickets(db)).toBe(before)
    })
  })

  describe('กรณีขอบ: วันสิ้นสุดและวันเริ่มของสัญญา (AC-2)', () => {
    // MA-2569-003 ของ บจ. นภาลัยโลจิสติกส์ มีผล 1 ม.ค. 2026 ถึง 31 ธ.ค. 2026
    const napalai = { ...VALID, customerId: 'cus-napalai-logis', contractId: 'ma-2569-003' }

    it('31 ธ.ค. 2026 เวลา 23:59 ตามเวลาไทย ยังรับแจ้งเหตุได้', async () => {
      // 2026-12-31T16:59Z = 2026-12-31 23:59 ตามเวลาไทย
      const lastDay = createApp({ db, now: () => new Date('2026-12-31T16:59:00.000Z') })

      expect((await post(lastDay, napalai)).status).toBe(201)
    })

    it('1 ม.ค. 2027 เวลา 00:00 ตามเวลาไทย รับแจ้งเหตุไม่ได้', async () => {
      // 2026-12-31T17:00Z = 2027-01-01 00:00 ตามเวลาไทย
      const nextDay = createApp({ db, now: () => new Date('2026-12-31T17:00:00.000Z') })

      expect((await post(nextDay, napalai)).status).toBe(422)
    })

    it('1 ม.ค. 2026 เวลา 00:00 ตามเวลาไทย ซึ่งเป็นวันเริ่ม รับแจ้งเหตุได้', async () => {
      // 2025-12-31T17:00Z = 2026-01-01 00:00 ตามเวลาไทย
      const firstDay = createApp({ db, now: () => new Date('2025-12-31T17:00:00.000Z') })

      expect((await post(firstDay, napalai)).status).toBe(201)
    })

    it('31 ธ.ค. 2025 เวลา 23:59 ตามเวลาไทย ซึ่งก่อนวันเริ่ม รับแจ้งเหตุไม่ได้', async () => {
      const beforeStart = createApp({ db, now: () => new Date('2025-12-31T16:59:00.000Z') })

      expect((await post(beforeStart, napalai)).status).toBe(422)
    })
  })
})
