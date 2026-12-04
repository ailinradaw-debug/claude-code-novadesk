import { Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  getJson,
  postJson,
  thaiDate,
  type Contract,
  type ContractTier,
  type CreatedTicket,
  type Customer,
  type NewTicketInput,
  type TicketChannel,
  type TicketPriority
} from '../lib/api'

const TIER_LABEL: Record<ContractTier, string> = {
  premium: 'Premium',
  standard: 'Standard',
  basic: 'Basic'
}

// ป้ายระดับความสำคัญใช้คำเดียวกับที่ API ส่งมาในรายการ (legacy/ticket-utils.ts)
const PRIORITY_OPTIONS = [
  { value: '1', label: 'P1 วิกฤต' },
  { value: '2', label: 'P2 สูง' },
  { value: '3', label: 'P3 ปานกลาง' },
  { value: '4', label: 'P4 คำขอบริการ' }
]

const CHANNEL_OPTIONS = [
  { value: 'phone', label: 'โทรศัพท์' },
  { value: 'email', label: 'อีเมล' },
  { value: 'line', label: 'LINE' },
  { value: 'portal', label: 'Portal' }
]

const CONTROL =
  'w-full rounded-sm border border-line-strong bg-surface px-2.5 py-1.5 focus:ring-2 focus:ring-brand/35 focus:outline-none disabled:bg-paper disabled:text-ink-3'

type Form = {
  customerId: string
  contractId: string
  title: string
  priority: string
  channel: string
  requiresOnsite: boolean
}

// ไม่เลือกค่าใดไว้ล่วงหน้า เพื่อให้เจ้าหน้าที่ยืนยันทุกช่องเอง
const EMPTY: Form = {
  customerId: '',
  contractId: '',
  title: '',
  priority: '',
  channel: '',
  requiresOnsite: false
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1">
    <span className="text-sm text-ink-2">{label}</span>
    {children}
  </label>
)

export const NewTicketDialog = ({
  open,
  customers,
  onClose,
  onCreated
}: {
  open: boolean
  customers: Customer[]
  onClose: () => void
  onCreated: (code: string) => void
}) => {
  const ref = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState<Form>(EMPTY)
  const [contracts, setContracts] = useState<Contract[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      setForm(EMPTY)
      setError(null)
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  // สัญญาของลูกค้าที่เลือก ให้ API เป็นผู้ตัดสินว่าสัญญาไหนใช้ได้ตอนบันทึก
  // รายการเดิมถูกล้างตอนเปลี่ยนลูกค้า เอฟเฟกต์นี้จึงมีหน้าที่โหลดอย่างเดียว
  useEffect(() => {
    if (!form.customerId) return
    const controller = new AbortController()
    getJson<{ items: Contract[] }>(
      `/api/contracts?customerId=${encodeURIComponent(form.customerId)}`,
      controller.signal
    )
      .then((data) => setContracts(data.items))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setError(cause instanceof Error ? cause.message : 'โหลดรายการสัญญาไม่สำเร็จ')
      })
    return () => controller.abort()
  }, [form.customerId])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    const input: NewTicketInput = {
      customerId: form.customerId,
      contractId: form.contractId,
      title: form.title,
      priority: form.priority ? (Number(form.priority) as TicketPriority) : undefined,
      channel: form.channel ? (form.channel as TicketChannel) : undefined,
      requiresOnsite: form.requiresOnsite
    }
    try {
      const ticket = await postJson<CreatedTicket>('/api/tickets', input)
      onCreated(ticket.code)
    } catch (cause: unknown) {
      // ข้อความภาษาไทยจาก API เช่นสัญญาสิ้นสุดแล้ว แสดงในฟอร์มโดยไม่ล้างข้อมูลที่กรอกไว้
      setError(cause instanceof Error ? cause.message : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="new-ticket-title"
      // m-auto จำเป็นเพราะ Preflight ของ Tailwind ตั้ง margin: 0 ทับ margin: auto ของ <dialog>
      className="m-auto w-[520px] max-w-[calc(100vw-2rem)] rounded-md border border-line bg-surface p-0 text-ink backdrop:bg-ink/40"
    >
      <form onSubmit={submit} className="grid gap-4 p-5">
        <div className="flex items-center justify-between gap-4">
          <h2 id="new-ticket-title" className="text-lg font-semibold">
            รับแจ้งเหตุ
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded-sm p-1 text-ink-2 hover:bg-paper focus:ring-2 focus:ring-brand/35 focus:outline-none"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        <Field label="ลูกค้า">
          <select
            className={CONTROL}
            value={form.customerId}
            onChange={(event) => {
              setContracts([])
              setForm((current) => ({
                ...current,
                customerId: event.target.value,
                contractId: ''
              }))
            }}
          >
            <option value="">เลือกลูกค้า</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="สัญญา">
          <select
            className={CONTROL}
            value={form.contractId}
            disabled={!form.customerId}
            onChange={(event) =>
              setForm((current) => ({ ...current, contractId: event.target.value }))
            }
          >
            <option value="">{form.customerId ? 'เลือกสัญญา' : 'เลือกลูกค้าก่อน'}</option>
            {contracts.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {contract.number} · {TIER_LABEL[contract.tier]} · สิ้นสุด {thaiDate(contract.endDate)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="เรื่อง">
          <input
            type="text"
            className={CONTROL}
            maxLength={200}
            value={form.title}
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="ระดับความสำคัญ">
            <select
              className={CONTROL}
              value={form.priority}
              onChange={(event) =>
                setForm((current) => ({ ...current, priority: event.target.value }))
              }
            >
              <option value="">เลือกระดับ</option>
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="ช่องทางแจ้ง">
            <select
              className={CONTROL}
              value={form.channel}
              onChange={(event) =>
                setForm((current) => ({ ...current, channel: event.target.value }))
              }
            >
              <option value="">เลือกช่องทาง</option>
              {CHANNEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={form.requiresOnsite}
            onChange={(event) =>
              setForm((current) => ({ ...current, requiresOnsite: event.target.checked }))
            }
          />
          ต้องไปหน้างาน
        </label>

        {error && (
          <p role="alert" className="rounded-sm border border-line bg-paper px-3 py-2 text-sm">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-sm border border-line-strong bg-surface px-3.5 py-1.5 hover:bg-paper focus:ring-2 focus:ring-brand/35 focus:outline-none"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-white hover:bg-brand-hover focus:ring-2 focus:ring-brand/35 focus:outline-none disabled:opacity-60"
          >
            <Plus aria-hidden="true" className="size-4" />
            {saving ? 'กำลังบันทึก...' : 'รับแจ้งเหตุ'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
