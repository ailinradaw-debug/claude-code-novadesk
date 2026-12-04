// ลำดับของคิวงานตาม design.md §6
// เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไปจากน้อยไปมาก Ticket ที่หยุดนับอยู่ท้าย
// และ Ticket ที่ปิดแล้ว (ไม่มีขั้นถัดไป) เรียงจากเลขใหม่ไปเก่า

export type SortableTicket = {
  code: string
  sla: { stage: string | null; state: string; remainingMinutes: number }
}

/** เลขรันของ Ticket เช่น ND-2042 → 2042 ใช้เทียบเมื่อเวลาที่เหลือเท่ากัน */
const codeNumber = (code: string) => {
  const parsed = Number(code.replace(/^ND-/, ''))
  return Number.isFinite(parsed) ? parsed : 0
}

/** 0 = กำลังนับ, 1 = หยุดนับ, 2 = ปิดแล้ว */
const group = (ticket: SortableTicket) => {
  if (ticket.sla.stage === null) return 2
  return ticket.sla.state === 'paused' ? 1 : 0
}

export const sortTickets = <T extends SortableTicket>(rows: T[]): T[] =>
  [...rows].sort((a, b) => {
    const groupA = group(a)
    const groupB = group(b)
    if (groupA !== groupB) return groupA - groupB
    if (groupA === 2) return codeNumber(b.code) - codeNumber(a.code)
    if (groupA === 1) return codeNumber(a.code) - codeNumber(b.code)

    const remaining = a.sla.remainingMinutes - b.sla.remainingMinutes
    return remaining !== 0 ? remaining : codeNumber(a.code) - codeNumber(b.code)
  })

/**
 * เรียงตามรหัส Ticket จากใหม่ไปเก่า ย้ายมาจาก legacy/ticket-utils.ts โค้ดใหม่ให้ใช้ sortTickets
 * พฤติกรรมเดิม: เทียบรหัสเป็นข้อความ จึงได้ ND-9 มาก่อน ND-1000 (บั๊กตระกูลเดียวกับ docs/issues/001)
 * พฤติกรรมเดิม: เรียง Array ของผู้เรียกในที่และคืน Array ตัวเดิมกลับไป ไม่คัดลอกก่อนเหมือน sortTickets
 */
export const sortByCodeDesc = <T extends { code: string }>(rows: T[]): T[] =>
  rows.sort((a, b) => (a.code < b.code ? 1 : a.code > b.code ? -1 : 0))
