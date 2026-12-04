// Characterization Test ของ legacy/ticket-utils.ts
// เทสต์ชุดนี้บันทึก "พฤติกรรมปัจจุบัน" ไว้เป็นตาข่ายกันพลาดก่อนรีแฟคเตอร์ ไม่ใช่สเปกที่ถูกต้อง
// กรณีที่ดูเหมือนบั๊กกำกับไว้ด้วย // พฤติกรรมเดิม เมื่อแก้โค้ดจริงให้แก้เทสต์บรรทัดนั้นตามไปด้วย

import { describe, expect, it } from 'vitest'
import {
  THAI_MONTHS,
  formatThaiDate,
  formatThaiTime,
  priorityLabel,
  sortByCodeDesc,
  statusLabel,
  tierLabel,
  toCsv,
  toTicketRow,
  validateTicket
} from './ticket-utils'

describe('THAI_MONTHS', () => {
  it('มี 12 เดือนแบบย่อ เรียงจาก ม.ค. ถึง ธ.ค.', () => {
    expect(THAI_MONTHS).toEqual([
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.'
    ])
  })
})

describe('statusLabel', () => {
  it('แปลงสถานะที่ระบบรู้จักเป็นข้อความไทย', () => {
    expect(statusLabel('new')).toBe('ใหม่')
    expect(statusLabel('acknowledged')).toBe('ตอบรับแล้ว')
    expect(statusLabel('in_progress')).toBe('กำลังแก้ไข')
    expect(statusLabel('en_route')).toBe('ช่างกำลังเดินทาง')
    expect(statusLabel('waiting_customer')).toBe('รอลูกค้า')
    expect(statusLabel('resolved')).toBe('แก้ไขแล้ว')
  })

  it('คืนค่าที่รับมาเหมือนเดิมเมื่อไม่รู้จักสถานะ', () => {
    // พฤติกรรมเดิม: ค่าดิบจากฐานข้อมูลหลุดไปแสดงบนหน้าจอได้ ไม่มีการเตือนหรือ throw
    expect(statusLabel('archived')).toBe('archived')
    expect(statusLabel('')).toBe('')
    expect(statusLabel(undefined)).toBe(undefined)
    expect(statusLabel(null)).toBe(null)
    // พฤติกรรมเดิม: ไม่ใช่ String ก็คืนมาทั้งอย่างนั้น ไม่ได้แปลงเป็นข้อความ
    expect(statusLabel(5)).toBe(5)
  })
})

describe('priorityLabel', () => {
  it('แปลงระดับ 1-4 เป็นป้ายภาษาไทย', () => {
    expect(priorityLabel(1)).toBe('P1 วิกฤต')
    expect(priorityLabel(2)).toBe('P2 สูง')
    expect(priorityLabel(3)).toBe('P3 ปานกลาง')
    expect(priorityLabel(4)).toBe('P4 คำขอบริการ')
  })

  it('รับตัวเลขที่เป็นข้อความได้เพราะเทียบด้วย ==', () => {
    // พฤติกรรมเดิม: ใช้ == ไม่ใช่ === ดังนั้น '1' กับ 1 ให้ผลเดียวกัน
    expect(priorityLabel('1')).toBe('P1 วิกฤต')
    expect(priorityLabel('4')).toBe('P4 คำขอบริการ')
    // พฤติกรรมเดิม: true == 1 จึงได้ป้าย P1
    expect(priorityLabel(true)).toBe('P1 วิกฤต')
  })

  it('ต่อค่าที่รับมาท้ายตัว P เมื่อนอกช่วง 1-4', () => {
    // พฤติกรรมเดิม: ไม่ตรวจช่วง ได้ป้ายที่ไม่มีอยู่จริงออกไปแสดงบนหน้าจอ
    expect(priorityLabel(0)).toBe('P0')
    expect(priorityLabel(5)).toBe('P5')
    expect(priorityLabel(7)).toBe('P7')
    expect(priorityLabel(undefined)).toBe('Pundefined')
    expect(priorityLabel(null)).toBe('Pnull')
    expect(priorityLabel('')).toBe('P')
  })
})

describe('tierLabel', () => {
  it('แปลงระดับสัญญาที่รู้จักเป็นชื่อที่ใช้บนหน้าจอ', () => {
    expect(tierLabel('premium')).toBe('Premium')
    expect(tierLabel('standard')).toBe('Standard')
    expect(tierLabel('basic')).toBe('Basic')
  })

  it('คืนค่าที่รับมาเหมือนเดิมเมื่อไม่รู้จักระดับสัญญา', () => {
    // พฤติกรรมเดิม: ปัญหาเดียวกับ statusLabel คือค่าดิบหลุดไปหน้าจอ
    expect(tierLabel('gold')).toBe('gold')
    expect(tierLabel('')).toBe('')
    expect(tierLabel(undefined)).toBe(undefined)
    expect(tierLabel(null)).toBe(null)
  })
})

describe('formatThaiDate', () => {
  it('แปลงวันที่แบบ YYYY-MM-DD เป็นวันที่ไทย พ.ศ.', () => {
    expect(formatThaiDate('2026-09-30')).toBe('30 ก.ย. 2569')
    expect(formatThaiDate('2026-01-01')).toBe('1 ม.ค. 2569')
    expect(formatThaiDate('2026-12-31')).toBe('31 ธ.ค. 2569')
  })

  it('แปลงเวลาแบบ ISO เป็นวันที่ตามเวลาประเทศไทย (UTC+7)', () => {
    expect(formatThaiDate('2026-12-03T07:00:00.000Z')).toBe('3 ธ.ค. 2569')
    // 16:59 UTC = 23:59 ของวันเดียวกันตามเวลาไทย
    expect(formatThaiDate('2026-12-03T16:59:00.000Z')).toBe('3 ธ.ค. 2569')
    // 17:00 UTC = 00:00 ของวันถัดไปตามเวลาไทย
    expect(formatThaiDate('2026-12-03T17:00:00.000Z')).toBe('4 ธ.ค. 2569')
  })

  it('รับ Date object ได้ด้วย', () => {
    expect(formatThaiDate(new Date('2026-09-30T00:00:00.000Z'))).toBe('30 ก.ย. 2569')
  })

  it('คืนข้อความว่างเมื่อค่าเป็น Falsy', () => {
    expect(formatThaiDate('')).toBe('')
    expect(formatThaiDate(undefined)).toBe('')
    expect(formatThaiDate(null)).toBe('')
    // พฤติกรรมเดิม: 0 คือ 1 ม.ค. 1970 ตามมาตรฐาน Date แต่ที่นี่ถูกตัดเป็นข้อความว่าง
    expect(formatThaiDate(0)).toBe('')
  })

  it('คืนข้อความ NaN เมื่อแปลงวันที่ไม่ได้', () => {
    // พฤติกรรมเดิม: ไม่ throw และไม่คืนค่าว่าง ข้อความนี้หลุดไปแสดงบนหน้าจอได้
    expect(formatThaiDate('ไม่ใช่วันที่')).toBe('NaN undefined NaN')
    expect(formatThaiDate('2026-13-45')).toBe('NaN undefined NaN')
  })
})

describe('formatThaiTime', () => {
  it('แปลงเวลา ISO เป็นเวลาไทยแบบ HH:mm เติมศูนย์หน้า', () => {
    expect(formatThaiTime('2026-12-03T07:00:00.000Z')).toBe('14:00')
    expect(formatThaiTime('2026-12-03T00:05:00.000Z')).toBe('07:05')
    expect(formatThaiTime('2026-12-03T17:00:00.000Z')).toBe('00:00')
  })

  it('วันที่แบบ YYYY-MM-DD ให้เวลา 07:00', () => {
    // พฤติกรรมเดิม: formatThaiDate ตีความวันที่ล้วนเป็นเวลาไทย แต่ฟังก์ชันนี้ตีความเป็น UTC
    // เที่ยงคืน UTC + 7 ชั่วโมง จึงได้ 07:00 ไม่ใช่ 00:00 ของวันนั้นตามเวลาไทย
    expect(formatThaiTime('2026-09-30')).toBe('07:00')
  })

  it('คืนข้อความว่างเมื่อค่าเป็น Falsy และคืน NaN:NaN เมื่อแปลงไม่ได้', () => {
    expect(formatThaiTime('')).toBe('')
    expect(formatThaiTime(undefined)).toBe('')
    expect(formatThaiTime(null)).toBe('')
    // พฤติกรรมเดิม: 0 ถูกตัดเป็นข้อความว่างเหมือน formatThaiDate
    expect(formatThaiTime(0)).toBe('')
    // พฤติกรรมเดิม: ค่าที่แปลงไม่ได้หลุดเป็นข้อความ NaN:NaN
    expect(formatThaiTime('ไม่ใช่เวลา')).toBe('NaN:NaN')
  })
})

describe('toTicketRow', () => {
  const NOW = new Date('2026-12-03T07:00:00.000Z')

  const makeRow = () => ({
    ticket: {
      id: 42,
      code: 'ND-2042',
      title: 'Wi-Fi ชั้น 3 อาคารผู้ป่วยนอกใช้งานไม่ได้',
      priority: 2,
      status: 'acknowledged',
      requiresOnsite: 1,
      reportedAt: '2026-12-03T05:25:00.000Z',
      acknowledgedAt: '2026-12-03T05:32:00.000Z',
      onsiteAt: null,
      resolvedAt: null
    },
    customer: { id: 'cus-vejthara', name: 'รพ.เวชธารา', contactPhone: '02-555-0142' },
    contract: { id: 'ma-2569-014', number: 'MA-2569-014', tier: 'premium', endDate: '2027-03-31' },
    engineer: { id: 'eng-wichai', name: 'วิชัย สายทอง', initials: 'วส', team: 'network' }
  })

  it('ประกอบแถวพร้อมป้ายภาษาไทยและ SLA ขั้นถัดไป', () => {
    expect(toTicketRow(makeRow(), NOW)).toEqual({
      id: 42,
      code: 'ND-2042',
      title: 'Wi-Fi ชั้น 3 อาคารผู้ป่วยนอกใช้งานไม่ได้',
      priority: 2,
      // พฤติกรรมเดิม: ส่ง priorityLabel และ reportedAtText ออกไปทุกครั้ง
      // แม้ฝั่งเว็บไม่ได้ประกาศไว้ใน Type และไม่มีหน้าจอใดใช้
      priorityLabel: 'P2 สูง',
      status: 'acknowledged',
      statusLabel: 'ตอบรับแล้ว',
      // พฤติกรรมเดิม: requiresOnsite จาก SQLite เป็นเลข 1 ถูกบีบเป็น Boolean ที่นี่
      requiresOnsite: true,
      reportedAt: '2026-12-03T05:25:00.000Z',
      reportedAtText: '3 ธ.ค. 2569 12:25',
      // พฤติกรรมเดิม: เลือกเฉพาะ id กับ name ของลูกค้า เบอร์ติดต่อถูกตัดทิ้ง
      customer: { id: 'cus-vejthara', name: 'รพ.เวชธารา' },
      // พฤติกรรมเดิม: วันสิ้นสุดสัญญาถูกตัดทิ้งเช่นกัน
      contract: {
        id: 'ma-2569-014',
        number: 'MA-2569-014',
        tier: 'premium',
        tierLabel: 'Premium'
      },
      // พฤติกรรมเดิม: ทีมของช่างถูกตัดทิ้ง
      engineer: { id: 'eng-wichai', name: 'วิชัย สายทอง', initials: 'วส' },
      sla: {
        stage: 'onsite',
        stageName: 'ถึงหน้างาน',
        state: 'risk',
        remainingMinutes: 25,
        usedPercent: 79,
        label: 'ถึงหน้างาน เหลือ 25 นาที',
        target: 'SLA 2 ชม.'
      }
    })
  })

  it('engineer เป็น null เมื่อยังไม่มีช่าง', () => {
    const row = { ...makeRow(), engineer: null }

    expect(toTicketRow(row, NOW).engineer).toBe(null)
  })

  it('engineer เป็น null เมื่อข้อมูลช่างไม่มี id', () => {
    // พฤติกรรมเดิม: มีชื่อช่างแต่ไม่มี id ถือว่าไม่มีช่าง ข้อมูลที่เหลือหายไปเงียบ ๆ
    const row = { ...makeRow(), engineer: { name: 'ไม่มี id' } }

    expect(toTicketRow(row, NOW).engineer).toBe(null)
  })

  it('requiresOnsite เป็น false เมื่อค่าเดิมเป็น 0', () => {
    const base = makeRow()
    const row = { ...base, ticket: { ...base.ticket, requiresOnsite: 0 } }

    expect(toTicketRow(row, NOW).requiresOnsite).toBe(false)
  })

  it('ใช้เวลาจริงของเครื่องเมื่อไม่ส่ง now เข้ามา', () => {
    // พฤติกรรมเดิม: ไม่ส่ง now แล้ว calcSla เรียก new Date() เอง ผลลัพธ์ส่วน state กับ label
    // จึงขึ้นกับเวลาที่รันเทสต์ ทดสอบได้แค่ส่วนที่ไม่ขึ้นกับเวลา
    const result = toTicketRow(makeRow())

    expect(result.sla.stage).toBe('onsite')
    expect(result.reportedAtText).toBe('3 ธ.ค. 2569 12:25')
  })
})

describe('validateTicket', () => {
  const valid = { title: 'เรื่องปกติ', customerId: 'cus-1', contractId: 'ma-1', priority: 3 }

  it('คืน Array ว่างเมื่อข้อมูลครบ', () => {
    expect(validateTicket(valid)).toEqual([])
  })

  it('คืนข้อความเดียวเมื่อไม่มีข้อมูลเลย', () => {
    expect(validateTicket(undefined)).toEqual(['ไม่มีข้อมูล'])
    expect(validateTicket(null)).toEqual(['ไม่มีข้อมูล'])
  })

  it('คืนข้อความครบทุกช่องที่ขาดเมื่อเป็น Object ว่าง', () => {
    // พฤติกรรมเดิม: ข้อความไม่บอกว่าต้องทำอะไรต่อ และไม่ใช่รูปแบบ { error: { code, message } }
    // ตามมาตรฐานของโปรเจกต์ ฟังก์ชันนี้ถูกแทนด้วย Zod ใน modules/tickets/ticket-schema.ts แล้ว
    expect(validateTicket({})).toEqual([
      'ต้องระบุเรื่อง',
      'ต้องระบุลูกค้า',
      'ต้องระบุสัญญา',
      'ต้องระบุระดับความสำคัญ'
    ])
  })

  it('เรื่องที่มีแต่ช่องว่างถือว่าไม่ได้ระบุ และยาวได้ถึง 200 ตัวอักษร', () => {
    expect(validateTicket({ ...valid, title: '   ' })).toEqual(['ต้องระบุเรื่อง'])
    expect(validateTicket({ ...valid, title: 'ก'.repeat(200) })).toEqual([])
    expect(validateTicket({ ...valid, title: 'ก'.repeat(201) })).toEqual(['เรื่องยาวเกิน 200 ตัวอักษร'])
  })

  it('ระดับความสำคัญนอกช่วง 1-4 ไม่ผ่าน', () => {
    expect(validateTicket({ ...valid, priority: 0 })).toEqual(['ระดับความสำคัญต้องเป็น 1-4'])
    expect(validateTicket({ ...valid, priority: 5 })).toEqual(['ระดับความสำคัญต้องเป็น 1-4'])
  })

  it('priority เป็น null นับว่าไม่ได้ระบุ และตัวเลขที่เป็นข้อความผ่านได้', () => {
    // พฤติกรรมเดิม: เทียบด้วย == undefined ซึ่งจริงสำหรับ null ด้วย จึงได้ข้อความ "ต้องระบุ"
    expect(validateTicket({ ...valid, priority: null })).toEqual(['ต้องระบุระดับความสำคัญ'])
    // พฤติกรรมเดิม: ไม่ตรวจชนิดข้อมูล '2' จึงผ่าน ทั้งที่คอลัมน์ priority เป็น Integer
    expect(validateTicket({ ...valid, priority: '2' })).toEqual([])
    expect(validateTicket({ ...valid, priority: '9' })).toEqual(['ระดับความสำคัญต้องเป็น 1-4'])
  })
})

describe('toCsv', () => {
  const HEADER = 'code,title,customer,contract,tier,priority,status,sla\n'

  const csvRow = () => ({
    code: 'ND-2042',
    title: 'Wi-Fi ชั้น 3',
    customer: { name: 'รพ.เวชธารา' },
    contract: { number: 'MA-2569-014', tier: 'premium' },
    priority: 2,
    status: 'acknowledged',
    sla: { label: 'ถึงหน้างาน เหลือ 25 นาที' }
  })

  it('คืนเฉพาะหัวตารางเมื่อไม่มีข้อมูล', () => {
    // พฤติกรรมเดิม: ไม่มี BOM นำหน้า เปิดใน Excel แล้วภาษาไทยเพี้ยน
    expect(toCsv([])).toBe(HEADER)
  })

  it('เขียนหนึ่งบรรทัดต่อหนึ่ง Ticket ครอบ Quote แค่ช่องเรื่อง', () => {
    expect(toCsv([csvRow()])).toBe(
      HEADER +
        'ND-2042,"Wi-Fi ชั้น 3",รพ.เวชธารา,MA-2569-014,premium,2,acknowledged,' +
        'ถึงหน้างาน เหลือ 25 นาที\n'
    )
  })

  it('เครื่องหมายคำพูดในเรื่องถูกแปลงเป็นสองตัวตามรูปแบบ CSV', () => {
    expect(toCsv([{ ...csvRow(), title: 'เครื่อง "หลัก" ดับ' }])).toBe(
      HEADER +
        'ND-2042,"เครื่อง ""หลัก"" ดับ",รพ.เวชธารา,MA-2569-014,premium,2,acknowledged,' +
        'ถึงหน้างาน เหลือ 25 นาที\n'
    )
  })

  it('ลูกน้ำในเรื่องปลอดภัยเพราะมี Quote ครอบ', () => {
    expect(toCsv([{ ...csvRow(), title: 'ดับ, ซ้ำ' }])).toBe(
      HEADER +
        'ND-2042,"ดับ, ซ้ำ",รพ.เวชธารา,MA-2569-014,premium,2,acknowledged,' +
        'ถึงหน้างาน เหลือ 25 นาที\n'
    )
  })

  it('ลูกน้ำในชื่อลูกค้าทำให้คอลัมน์เลื่อน', () => {
    // พฤติกรรมเดิม: ช่องอื่นนอกจากเรื่องไม่ได้ครอบ Quote ชื่อลูกค้าที่มีลูกน้ำจึงกลายเป็น 2 คอลัมน์
    // ทำให้ไฟล์ที่ได้มี 9 คอลัมน์ ขณะที่หัวตารางมี 8
    const csv = toCsv([{ ...csvRow(), customer: { name: 'บจ. นภาลัย, จำกัด' } }])

    expect(csv).toBe(
      HEADER +
        'ND-2042,"Wi-Fi ชั้น 3",บจ. นภาลัย, จำกัด,MA-2569-014,premium,2,acknowledged,' +
        'ถึงหน้างาน เหลือ 25 นาที\n'
    )
    expect(csv.trim().split('\n')[1]?.split(',').length).toBe(9)
  })

  it('เรื่องที่มีการขึ้นบรรทัดใหม่ทำให้หนึ่ง Ticket กินสองบรรทัด', () => {
    // พฤติกรรมเดิม: ไม่ได้แทนที่ \n ในข้อมูล ไฟล์ที่ได้จึงมีจำนวนบรรทัดไม่ตรงกับจำนวน Ticket
    const csv = toCsv([{ ...csvRow(), title: 'บรรทัด1\nบรรทัด2' }])

    expect(csv.trim().split('\n').length).toBe(3)
  })
})

describe('sortByCodeDesc', () => {
  it('เรียงรหัส Ticket จากมากไปน้อยแบบข้อความ ไม่ใช่ตัวเลข', () => {
    // พฤติกรรมเดิม: เทียบรหัสเป็นข้อความ จึงได้ลำดับผิดเมื่อเลขไม่เท่าหลักกัน
    // (ND-9 มาก่อน ND-1000 และ ND-10 ไปอยู่ท้ายสุด) เป็นบั๊กตระกูลเดียวกับ docs/issues/001
    const rows = [{ code: 'ND-9' }, { code: 'ND-10' }, { code: 'ND-1000' }, { code: 'ND-2042' }]

    expect(sortByCodeDesc(rows).map((r) => r.code)).toEqual(['ND-9', 'ND-2042', 'ND-1000', 'ND-10'])
  })

  it('เรียง Array เดิมในที่และคืน Array ตัวเดียวกันกลับมา', () => {
    // พฤติกรรมเดิม: ผู้เรียกที่ยังถือ Array เดิมอยู่จะเห็นลำดับเปลี่ยนตามไปด้วย
    const rows = [{ code: 'ND-1' }, { code: 'ND-2' }]
    const result = sortByCodeDesc(rows)

    expect(result).toBe(rows)
    expect(rows.map((r) => r.code)).toEqual(['ND-2', 'ND-1'])
  })

  it('รหัสซ้ำกันคงลำดับเดิมไว้', () => {
    expect(sortByCodeDesc([{ code: 'ND-1' }, { code: 'ND-1' }]).map((r) => r.code)).toEqual([
      'ND-1',
      'ND-1'
    ])
  })
})
