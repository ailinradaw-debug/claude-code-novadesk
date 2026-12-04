import type { SlaState, TicketListItem } from '../lib/api'
import { EngineerCell } from './EngineerCell'
import { SlaFuse } from './SlaFuse'
import { PriorityBars, StatusLabel, TierBadge } from './TicketBadges'

// เส้นสีด้านซ้าย 3px ตามสถานะ SLA (design.md หัวข้อ 4) เฉพาะที่ใกล้เกินและเกินแล้ว
const EDGE: Partial<Record<SlaState, string>> = {
  risk: 'shadow-[inset_3px_0_0_var(--color-sla-risk)]',
  breach: 'shadow-[inset_3px_0_0_var(--color-sla-breach)]'
}

const HEAD = 'border-b border-line px-3 py-2 text-left text-sm font-medium text-ink-2'

export const TicketTable = ({ items }: { items: TicketListItem[] }) => (
  <div className="overflow-hidden rounded-md border border-line bg-surface">
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className={`${HEAD} w-[84px]`}>Ticket</th>
          <th className={HEAD}>เรื่องและลูกค้า</th>
          <th className={`${HEAD} w-[86px]`}>สัญญา</th>
          <th className={`${HEAD} w-[76px]`}>ระดับ</th>
          <th className={`${HEAD} w-[150px]`}>สถานะ</th>
          <th className={`${HEAD} w-[150px]`}>ช่าง</th>
          <th className={`${HEAD} w-[226px]`}>SLA ขั้นถัดไป</th>
        </tr>
      </thead>
      <tbody>
        {items.map((ticket) => (
          <tr
            key={ticket.id}
            className={`border-b border-line last:border-b-0 hover:bg-row-hover ${EDGE[ticket.sla.state] ?? ''}`}
          >
            <td className="px-3 py-3 text-sm whitespace-nowrap text-ink-2 normal-nums">
              {ticket.code}
            </td>
            <td className="px-3 py-3">
              <div className="font-medium text-ink">{ticket.title}</div>
              <span className="text-sm text-ink-2">{ticket.customer.name}</span>
            </td>
            <td className="px-3 py-3">
              <TierBadge tier={ticket.contract.tier} label={ticket.contract.tierLabel} />
            </td>
            <td className="px-3 py-3">
              <PriorityBars level={ticket.priority} />
            </td>
            <td className="px-3 py-3 whitespace-nowrap">
              <StatusLabel status={ticket.status} label={ticket.statusLabel} />
            </td>
            <td className="px-3 py-3">
              <EngineerCell engineer={ticket.engineer} />
            </td>
            <td className="px-3 py-3">
              <SlaFuse
                state={ticket.sla.state}
                usedPercent={ticket.sla.usedPercent}
                label={ticket.sla.label}
                target={ticket.sla.target}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)
