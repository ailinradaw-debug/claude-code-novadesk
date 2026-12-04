import { desc, sql } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { tickets } from '../../db/schema'

const PREFIX = 'ND-'

// เทียบเลขรันเป็นจำนวนเต็ม ไม่ใช่ข้อความ มิฉะนั้น 'ND-999' จะถูกมองว่ามากกว่า 'ND-1000'
// แล้วระบบจะออกเลขซ้ำจนบันทึกไม่ได้ (docs/issues/001-duplicate-ticket-code.md)
const codeNumber = sql<number>`cast(substr(${tickets.code}, ${PREFIX.length + 1}) as integer)`

/** หาเลข Ticket ถัดไปจากเลขที่มากที่สุดในระบบ เช่น ND-1000 → ND-1001 */
export const nextTicketCode = async (db: Db) => {
  const [last] = await db
    .select({ number: codeNumber })
    .from(tickets)
    .orderBy(desc(codeNumber))
    .limit(1)

  const lastNumber = Number(last?.number ?? 0)
  if (!Number.isInteger(lastNumber) || lastNumber < 0) {
    throw new Error(`อ่านเลข Ticket ล่าสุดไม่ได้ (ได้ค่า ${String(last?.number)})`)
  }
  return `${PREFIX}${lastNumber + 1}`
}
