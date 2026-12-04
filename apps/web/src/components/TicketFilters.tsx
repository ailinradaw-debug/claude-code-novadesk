import { ChevronDown } from 'lucide-react'
import type { Customer } from '../lib/api'

type Option = { value: string; label: string }

// ตัวกรองใช้ <select> ของเบราว์เซอร์ เพื่อให้ใช้คีย์บอร์ดได้ตาม design.md หัวข้อ 8
// หน้าตาเลียนปุ่มใน Mockup ด้วย appearance-none แล้ววางไอคอน chevron-down ทับ
const FilterSelect = ({
  label,
  value,
  options,
  onChange
}: {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}) => (
  <label className="relative inline-flex items-center">
    <span className="sr-only">{label}</span>
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="appearance-none rounded-sm border border-line-strong bg-surface py-1 pr-7 pl-2.5 text-sm hover:bg-paper focus:ring-2 focus:ring-brand/35 focus:outline-none"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {label}: {option.label}
        </option>
      ))}
    </select>
    <ChevronDown
      aria-hidden="true"
      className="pointer-events-none absolute right-2 size-3.5 text-ink-2"
    />
  </label>
)

const TIER_OPTIONS: Option[] = [
  { value: '', label: 'ทั้งหมด' },
  { value: 'premium', label: 'Premium' },
  { value: 'standard', label: 'Standard' },
  { value: 'basic', label: 'Basic' }
]

export const TicketFilters = ({
  customers,
  customerId,
  tier,
  onCustomerChange,
  onTierChange
}: {
  customers: Customer[]
  customerId: string
  tier: string
  onCustomerChange: (value: string) => void
  onTierChange: (value: string) => void
}) => (
  <div className="mb-3 flex items-center gap-2">
    <FilterSelect
      label="ลูกค้า"
      value={customerId}
      onChange={onCustomerChange}
      options={[
        { value: '', label: 'ทั้งหมด' },
        ...customers.map((customer) => ({ value: customer.id, label: customer.name }))
      ]}
    />
    <FilterSelect label="สัญญา" value={tier} onChange={onTierChange} options={TIER_OPTIONS} />
    <span className="ml-auto text-sm text-ink-2">เรียงตาม: เวลาที่เหลือของ SLA (น้อยไปมาก)</span>
  </div>
)
