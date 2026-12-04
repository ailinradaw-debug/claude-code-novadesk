import { describe, expect, it } from 'vitest'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'

describe('nextTicketCode เมื่อเลขเกิน 3 หลัก', () => {
  it('มี ND-1 ถึง ND-1000 แล้วเลขถัดไปคือ ND-1001', async () => {
    const db = createTestDb()
    await seedReference(db)

    // นำเข้า Ticket เก่า ND-1 ถึง ND-1000 เหมือนย้ายข้อมูลมาจากระบบเดิม
    const imported = Array.from({ length: 1000 }, (_, i) => ({
      code: `ND-${i + 1}`,
      customerId: 'cus-vejthara',
      contractId: 'ma-2569-014',
      title: 'นำเข้าจากระบบเดิม',
      priority: 3,
      status: 'resolved' as const,
      reportedAgo: 10000
    }))
    await seedTickets(db, imported, TEST_NOW)

    expect(await nextTicketCode(db)).toBe('ND-1001')
  })
})
