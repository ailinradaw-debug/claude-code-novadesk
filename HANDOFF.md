# HANDOFF — 4 ธ.ค. 2569

Branch `feature/ticket-intake` · ฟีเจอร์ "รับแจ้งเหตุและค้นหา Ticket" ตามแผน `docs/plans/day1-ticket-intake.md`

## เสร็จวันนี้

- AC-1 ถึง AC-4 (API): `POST /api/tickets`, ตรวจสัญญาไม่ผ่านตอบ 422, ออกเลข `ND-<n>` สถานะเริ่มต้น `new`, `GET /api/tickets?q=` พร้อมกรอง `status` `tier` `customerId`
- AC-5, AC-6 (UI): ช่องค้นหา (กด `/` เพื่อโฟกัส), ตัวกรองลูกค้าและระดับสัญญา, ปุ่มและ Dialog "รับแจ้งเหตุ", ตารางตาม Mockup พร้อม SLA Fuse
- แก้บั๊ก `docs/issues/001` เลข Ticket ข้ามหลัก โดยเรียงเป็นจำนวนเต็มแทนข้อความ มีเทสต์คุมแล้ว
- ตรวจผ่าน: `npm test` 77/77, `npm run typecheck`, `npm run lint` และขับเบราว์เซอร์จริงผ่าน 26 ข้อ

## ไฟล์สำคัญ

- API: `apps/api/src/modules/tickets/` — `ticket-service.ts`, `ticket-routes.ts`, `ticket-schema.ts`, `ticket-code.ts`, `ticket-sort.ts` และเทสต์ใหม่ `ticket-intake.test.ts` (30 ข้อ), `ticket-search.test.ts` (22 ข้อ)
- Migration ใหม่: `apps/api/drizzle/0002_perpetual_redwing.sql` เพิ่มคอลัมน์ `channel` แบบ nullable
- UI: `apps/web/src/pages/TicketListPage.tsx` และ `components/` — `TicketTable`, `TicketFilters`, `NewTicketDialog`, `SlaFuse`, `EngineerCell`

## ยังค้าง

- ยังไม่ commit และยังไม่เปิด PR แผนระบุให้ทำเมื่อสั่ง และต้องให้ทีมรีวิวก่อนรวม
- นอกขอบเขตวันนี้: แท็บกรอง, ตัวกรองทีมและช่าง, แบ่งหน้า, หน้ารายละเอียด Ticket และการส่งช่าง
- หนี้ที่รู้ตัว: ไม่มี Transaction ครอบการเขียน Ticket กับ event (ใช้ retry ไม่เกิน 3 ครั้งแทน เพราะ `db.transaction()` ยังไม่ได้ต่อผ่าน `sqlite-proxy`) และข้อความ 400 จาก `lib/validate.ts` ยังแสดงชื่อ field ดิบ เช่น `customerId: ต้องเลือกลูกค้า`
- เว็บไม่มีเครื่องมือเทสต์และห้ามติดตั้งเพิ่ม การตรวจ UI จึงใช้สคริปต์ชั่วคราวที่ไม่ได้เก็บไว้ในโปรเจกต์

## ข้อควรระวัง

- ฐานพัฒนารัน Migration 0002 ไปแล้วโดยไม่ล้างข้อมูล มี Ticket ทดสอบ **ND-2045** กับ **ND-2046** ค้างอยู่ และ `server.ts` ไม่รัน Migration ตอนเปิด ถ้าเพิ่ม Migration ใหม่ต้องสั่ง `npm run db:reset` เอง ไม่อย่างนั้น API จะตอบ 500
- สำรองไฟล์ก่อนแก้ไว้ที่ `C:\dev\novadesk-backup\` โฟลเดอร์ `20261204-112443`, `20261204-114021-db`, `20261204-114703-ui`
- Vite เคย cache โมดูลเปล่าเมื่อไฟล์ถูกเขียนทับขณะที่มันกำลังอ่าน อาการคือหน้าขาว แก้ด้วยการแตะไฟล์หรือรีสตาร์ท Vite
- SLA ของ Standard และ Basic ยังนับตามนาฬิกาปกติ ไม่ใช่เวลาทำการ ลำดับคิวจึงยังต่างจาก Mockup
