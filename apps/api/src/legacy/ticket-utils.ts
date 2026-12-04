// ตัวช่วยเรื่อง Ticket แบบเดิม (Legacy) ย้ายออกไปที่ src/modules/tickets/ หมดแล้ว
// ไฟล์นี้เหลือเพียง re-export เพื่อให้ผู้เรียกใช้เดิม (รวมสคริปต์รายงานภายนอก) ไม่พัง
// โค้ดใหม่ให้ import จาก modules/tickets/ โดยตรง และลบไฟล์นี้ได้เมื่อไม่มีผู้เรียกใช้แล้ว

export {
  THAI_MONTHS,
  formatThaiDate,
  formatThaiTime,
  priorityLabel,
  statusLabel,
  tierLabel,
  toTicketRow
} from '../modules/tickets/format-ticket'
export { toCsv } from '../modules/tickets/ticket-csv'
export { sortByCodeDesc } from '../modules/tickets/ticket-sort'
export { validateTicket } from '../modules/tickets/ticket-validate'
