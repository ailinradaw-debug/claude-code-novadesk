import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'

// AC-4: GET /api/tickets?q= ค้นจากเลข Ticket เรื่อง ชื่อลูกค้า เลขสัญญา และกรอง status, tier, customerId

describe('GET /api/tickets (ค้นหาและกรอง)', () => {
  let db: Db
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
    app = createApp({ db, now: () => TEST_NOW })
  })

  const codes = async (query: string) => {
    const res = await app.request(`/api/tickets${query}`)
    expect(res.status).toBe(200)
    const body = await res.json()
    return body.items.map((item: { code: string }) => item.code) as string[]
  }

  describe('กรณีปกติ: ค้นหา', () => {
    it('ค้นด้วยเลข Ticket บางส่วน', async () => {
      expect(await codes('?q=2042')).toEqual(['ND-2042'])
    })

    it('ค้นด้วยเรื่อง', async () => {
      expect(await codes('?q=Storage')).toEqual(['ND-2038'])
    })

    it('ค้นด้วยชื่อลูกค้า', async () => {
      expect(await codes('?q=เวชธารา')).toEqual(['ND-2038', 'ND-2042'])
    })

    it('ค้นด้วยเลขสัญญา', async () => {
      expect(await codes('?q=MA-2569-021')).toEqual(['ND-2040'])
    })
  })

  describe('กรณีปกติ: ตัวกรอง', () => {
    it('กรองตามลูกค้า', async () => {
      expect(await codes('?customerId=cus-vejthara')).toEqual(['ND-2038', 'ND-2042'])
    })

    it('กรองตามระดับสัญญา', async () => {
      expect(await codes('?tier=standard')).toEqual(['ND-2040', 'ND-2027'])
    })

    it('กรองตามสถานะ', async () => {
      expect(await codes('?status=new')).toEqual(['ND-2040'])
    })

    it('ใช้คำค้นร่วมกับตัวกรองได้', async () => {
      expect(await codes('?q=VPN&customerId=cus-napalai-logis')).toEqual(['ND-2044'])
    })

    it('ใช้หลายตัวกรองพร้อมกันได้', async () => {
      expect(await codes('?tier=premium&customerId=cus-vejthara&status=en_route')).toEqual([
        'ND-2038'
      ])
    })
  })

  describe('กรณีขอบ', () => {
    it('ไม่สนตัวพิมพ์ใหญ่เล็ก', async () => {
      expect(await codes('?q=storage')).toEqual(['ND-2038'])
      expect(await codes('?q=STORAGE')).toEqual(['ND-2038'])
    })

    it('เครื่องหมาย % ถือเป็นตัวอักษรธรรมดา ไม่กวาดทุกแถว', async () => {
      expect(await codes('?q=%25')).toEqual([])
    })

    it('เครื่องหมาย _ ถือเป็นตัวอักษรธรรมดา', async () => {
      expect(await codes('?q=_')).toEqual([])
    })

    it('ตัดช่องว่างหัวท้ายของคำค้น', async () => {
      expect(await codes('?q=%20%202042%20%20')).toEqual(['ND-2042'])
    })

    it('คำค้นว่างถือว่าไม่ได้ค้น', async () => {
      expect(await codes('?q=')).toEqual(['ND-2038', 'ND-2040', 'ND-2042', 'ND-2044', 'ND-2027'])
    })

    it('ตัวกรองค่าว่างถือว่าไม่ได้กรอง', async () => {
      expect(await codes('?customerId=&tier=&status=')).toHaveLength(5)
    })

    it('ค้นไม่พบคืนรายการว่าง ไม่ใช่ 404', async () => {
      const res = await app.request('/api/tickets?q=ไม่มีคำนี้แน่นอน')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.items).toEqual([])
      expect(body.total).toBe(0)
    })

    it('ตอบ 400 เมื่อ status ไม่อยู่ในรายการ', async () => {
      const res = await app.request('/api/tickets?status=ปิดแล้ว')

      expect(res.status).toBe(400)
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
    })

    it('ตอบ 400 เมื่อ tier ไม่อยู่ในรายการ', async () => {
      const res = await app.request('/api/tickets?tier=gold')

      expect(res.status).toBe(400)
      expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
    })

    it('ขอดูใบที่ปิดแล้วด้วย status=resolved', async () => {
      expect(await codes('?status=resolved')).toEqual(['ND-2001'])
    })
  })

  describe('ลำดับ (design.md §6)', () => {
    it('เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป น้อยไปมาก', async () => {
      expect(await codes('')).toEqual(['ND-2038', 'ND-2040', 'ND-2042', 'ND-2044', 'ND-2027'])
    })

    it('Ticket ที่เกิน SLA อยู่บนสุด', async () => {
      const res = await app.request('/api/tickets')
      const body = await res.json()

      expect(body.items[0].sla.state).toBe('breach')
      expect(body.items[0].sla.remainingMinutes).toBeLessThan(0)
    })

    it('Ticket ที่หยุดนับอยู่ท้ายสุด', async () => {
      const res = await app.request('/api/tickets')
      const body = await res.json()
      const last = body.items.at(-1)

      expect(last.code).toBe('ND-2027')
      expect(last.sla.state).toBe('paused')
    })
  })
})
