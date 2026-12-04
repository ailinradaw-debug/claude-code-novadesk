import { User } from 'lucide-react'
import type { TicketListItem } from '../lib/api'

// ช่างที่รับผิดชอบ มีช่างแสดงอักษรย่อใน Avatar ยังไม่มีช่างแสดงวงเส้นประ
// Mockup มีลิงก์ "ส่งช่าง" แต่หน้าส่งช่างเป็นงานวันที่ 2 จึงยังเป็นข้อความธรรมดา
export const EngineerCell = ({ engineer }: { engineer: TicketListItem['engineer'] }) =>
  engineer ? (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="inline-grid size-[26px] shrink-0 place-items-center rounded-full bg-avatar text-2xs font-semibold text-ink">
        {engineer.initials}
      </span>
      {engineer.name}
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-ink-2">
      <span className="inline-grid size-[26px] shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-line-strong text-ink-3">
        <User aria-hidden="true" className="size-3.5" />
      </span>
      ยังไม่มีช่าง
    </span>
  )
