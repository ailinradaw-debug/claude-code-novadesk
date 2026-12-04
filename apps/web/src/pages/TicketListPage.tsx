import { Plus, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NewTicketDialog } from '../components/NewTicketDialog'
import { TicketFilters } from '../components/TicketFilters'
import { TicketTable } from '../components/TicketTable'
import { getJson, type Customer, type TicketListItem } from '../lib/api'

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: TicketListItem[]; total: number }

const SEARCH_DELAY_MS = 300

export const TicketListPage = () => {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [customers, setCustomers] = useState<Customer[]>([])
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [tier, setTier] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)

  // หน่วงคำค้นไว้ก่อน เพื่อไม่ให้ยิงคำขอทุกตัวอักษรที่พิมพ์
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  // รายชื่อลูกค้าใช้กับตัวกรองและฟอร์มรับแจ้งเหตุ โหลดครั้งเดียว
  useEffect(() => {
    const controller = new AbortController()
    getJson<{ items: Customer[] }>('/api/customers', controller.signal)
      .then((data) => setCustomers(data.items))
      .catch(() => {
        // โหลดรายชื่อลูกค้าไม่ได้ก็ยังดูรายการ Ticket ต่อได้ ตัวกรองจะเหลือแค่ "ทั้งหมด"
      })
    return () => controller.abort()
  }, [])

  // ทุกครั้งที่คำค้นหรือตัวกรองเปลี่ยน ยกเลิกคำขอเดิมแล้วถามใหม่ ผลลัพธ์เก่าจึงไม่แซงผลใหม่
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (q.trim()) params.set('q', q.trim())
    if (customerId) params.set('customerId', customerId)
    if (tier) params.set('tier', tier)
    const query = params.toString()

    getJson<{ items: TicketListItem[]; total: number }>(
      `/api/tickets${query ? `?${query}` : ''}`,
      controller.signal
    )
      .then((data) => setState({ kind: 'ready', items: data.items, total: data.total }))
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        const message = cause instanceof Error ? cause.message : 'โหลดรายการ Ticket ไม่สำเร็จ'
        setState({ kind: 'error', message })
      })
    return () => controller.abort()
  }, [q, customerId, tier, reloadKey])

  // กด / เพื่อเริ่มค้นหา ยกเว้นตอนพิมพ์อยู่ในช่องอื่น กดร่วมปุ่มบังคับ หรือมี Dialog เปิดอยู่
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return
      }
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filtered = Boolean(q.trim() || customerId || tier)
  const summary =
    state.kind === 'ready'
      ? `${filtered ? 'พบ' : 'Ticket ที่ยังไม่ปิด'} ${state.total} รายการ จาก ${
          new Set(state.items.map((ticket) => ticket.contract.id)).size
        } สัญญา เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป`
      : 'Ticket ที่ยังไม่ปิด เรียงตามเวลาที่เหลือของ SLA ขั้นถัดไป'

  return (
    <>
      <header className="flex items-center gap-4 border-b border-line bg-surface px-8 py-3">
        <div
          role="search"
          className="flex max-w-[480px] flex-1 items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 py-1.5 focus-within:ring-2 focus-within:ring-brand/35"
        >
          <Search aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
          <input
            ref={searchRef}
            type="search"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            aria-label="ค้นหา Ticket"
            placeholder="ค้นหาเลข Ticket, เรื่อง, ลูกค้า หรือเลขสัญญา"
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
          />
          <kbd className="rounded-sm border border-line-strong bg-surface px-1.5 text-xs text-ink-2">
            /
          </kbd>
        </div>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-white hover:bg-brand-hover focus:ring-2 focus:ring-brand/35 focus:outline-none"
        >
          <Plus aria-hidden="true" className="size-4" />
          รับแจ้งเหตุ
        </button>
      </header>

      <main className="px-8 pt-6 pb-8">
        <div className="mb-4">
          <h1 className="text-xl font-semibold">คิวงาน</h1>
          <p className="mt-0.5 text-sm text-ink-2">{summary}</p>
        </div>

        {notice && (
          <p
            role="status"
            className="mb-3 flex items-center justify-between gap-4 rounded-sm border border-line bg-surface px-3 py-2 text-sm"
          >
            {notice}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded-sm text-brand hover:underline focus:ring-2 focus:ring-brand/35 focus:outline-none"
            >
              ปิด
            </button>
          </p>
        )}

        <TicketFilters
          customers={customers}
          customerId={customerId}
          tier={tier}
          onCustomerChange={setCustomerId}
          onTierChange={setTier}
        />

        {state.kind === 'loading' && <p className="text-ink-2">กำลังโหลดรายการ Ticket...</p>}

        {state.kind === 'error' && (
          <p role="alert" className="rounded-md border border-line bg-surface px-4 py-3">
            {state.message} ตรวจว่า API ทำงานอยู่ (npm run dev) แล้วโหลดหน้านี้อีกครั้ง
          </p>
        )}

        {state.kind === 'ready' &&
          (state.items.length === 0 ? (
            <p className="rounded-md border border-line bg-surface px-4 py-8 text-center text-ink-2">
              ไม่พบ Ticket ที่ตรงกับการค้นหา ลองคำค้นอื่นหรือล้างตัวกรอง
            </p>
          ) : (
            <TicketTable items={state.items} />
          ))}

        <NewTicketDialog
          open={dialogOpen}
          customers={customers}
          onClose={() => setDialogOpen(false)}
          onCreated={(code) => {
            setDialogOpen(false)
            setNotice(`รับแจ้งเหตุแล้ว ${code}`)
            setReloadKey((key) => key + 1)
          }}
        />
      </main>
    </>
  )
}
