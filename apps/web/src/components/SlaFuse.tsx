import type { CSSProperties } from 'react'
import type { SlaState } from '../lib/api'

// SLA Fuse ตาม design.md หัวข้อ 4: แถบสัดส่วนเวลาที่ใช้ไปของ "ขั้นถัดไป"
// ห้ามแสดงแถบโดยไม่มีข้อความ จึงรับ label และ target มาคู่กันเสมอ
export const SlaFuse = ({
  state,
  usedPercent,
  label,
  target
}: {
  state: SlaState
  usedPercent: number
  label: string
  target: string
}) => (
  <div className="fuse" data-state={state} style={{ '--used': usedPercent } as CSSProperties}>
    <div className="fuse-track">
      <div className="fuse-fill" />
    </div>
    <div className="fuse-label">
      <strong>{label}</strong>
      <span>{target}</span>
    </div>
  </div>
)
