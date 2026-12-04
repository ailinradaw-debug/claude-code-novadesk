// Export รายการ Ticket เป็น CSV ย้ายมาจาก legacy/ticket-utils.ts
// พฤติกรรมถูกตรึงไว้ด้วย legacy/ticket-utils.test.ts (Characterization Test)

export type TicketCsvRow = {
  code: string
  title: string
  customer: { name: string }
  contract: { number: string; tier: string }
  priority: number
  status: string
  sla: { label: string }
}

const CSV_HEADER = 'code,title,customer,contract,tier,priority,status,sla\n'

/**
 * หนึ่งบรรทัดต่อหนึ่ง Ticket
 * พฤติกรรมเดิม: ครอบ Quote และแปลง " เป็น "" แค่ช่องเรื่อง ช่องอื่นเขียนลงไปตรง ๆ
 * ชื่อลูกค้าที่มีลูกน้ำจึงทำให้คอลัมน์เลื่อน และเรื่องที่มีการขึ้นบรรทัดใหม่ทำให้แถวขาด
 */
const toCsvLine = (row: TicketCsvRow) => {
  const title = row.title.replace(/"/g, '""')
  return (
    `${row.code},"${title}",${row.customer.name},${row.contract.number},` +
    `${row.contract.tier},${row.priority},${row.status},${row.sla.label}\n`
  )
}

/** พฤติกรรมเดิม: ไม่มี BOM นำหน้า เปิดใน Excel แล้วภาษาไทยเพี้ยน */
export const toCsv = (rows: TicketCsvRow[]): string =>
  rows.reduce((out, row) => out + toCsvLine(row), CSV_HEADER)
