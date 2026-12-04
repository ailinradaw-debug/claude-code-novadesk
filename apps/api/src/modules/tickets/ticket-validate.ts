// ตรวจข้อมูลรับแจ้งเหตุแบบเดิม (ก่อนใช้ Zod) ย้ายมาจาก legacy/ticket-utils.ts
// โค้ดใหม่ให้ใช้ Zod ใน ticket-schema.ts ซึ่งตอบ Error เป็นรูปแบบ { error: { code, message } }
// ไฟล์นี้คงไว้เพื่อผู้เรียกใช้เดิม พฤติกรรมถูกตรึงด้วย legacy/ticket-utils.test.ts

export type TicketDraft = {
  title?: string
  customerId?: string
  contractId?: string
  priority?: number | string | null
}

/**
 * คืนรายการข้อความ Error ของข้อมูลที่กรอกมา Array ว่างคือผ่าน
 * พฤติกรรมเดิม: ข้อความไม่บอกว่าต้องทำอะไรต่อ ต่างจากมาตรฐานข้อความของโปรเจกต์
 */
export const validateTicket = (draft: TicketDraft | null | undefined): string[] => {
  if (!draft) return ['ไม่มีข้อมูล']

  const errors: string[] = []
  if (!draft.title || draft.title.trim() === '') errors.push('ต้องระบุเรื่อง')
  if (draft.title && draft.title.length > 200) errors.push('เรื่องยาวเกิน 200 ตัวอักษร')
  if (!draft.customerId) errors.push('ต้องระบุลูกค้า')
  if (!draft.contractId) errors.push('ต้องระบุสัญญา')

  // พฤติกรรมเดิม: เทียบด้วย == undefined ซึ่งเป็นจริงกับ null ด้วย
  if (draft.priority === undefined || draft.priority === null) {
    errors.push('ต้องระบุระดับความสำคัญ')
  } else {
    // พฤติกรรมเดิม: ไม่ตรวจชนิดข้อมูล '2' จึงผ่าน เพราะ JS แปลงเป็นตัวเลขก่อนเทียบ < >
    const level = Number(draft.priority)
    if (level < 1 || level > 4) errors.push('ระดับความสำคัญต้องเป็น 1-4')
  }
  return errors
}
