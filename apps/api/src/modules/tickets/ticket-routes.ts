import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { Db } from '../../db/client'
import { parseOrThrow } from '../../lib/validate'
import { createTicketInput, listTicketsQuery, ticketCodeParam } from './ticket-schema'
import { createTicket, getTicketByCode, listTickets } from './ticket-service'

// อ่าน JSON จาก Body ถ้าอ่านไม่ได้ให้ app.ts ตอบ 400 INVALID_JSON
const readJson = async (c: { req: { json: () => Promise<unknown> } }) => {
  try {
    return await c.req.json()
  } catch {
    throw new HTTPException(400)
  }
}

export const ticketRoutes = (db: Db, now: () => Date) =>
  new Hono()
    .get('/', async (c) => {
      const filter = parseOrThrow(listTicketsQuery, c.req.query())
      const items = await listTickets(db, now(), filter)
      return c.json({ items, total: items.length })
    })
    .post('/', async (c) => {
      const input = parseOrThrow(createTicketInput, await readJson(c))
      return c.json(await createTicket(db, input, now()), 201)
    })
    .get('/:code', async (c) => {
      const { code } = parseOrThrow(ticketCodeParam, c.req.param())
      return c.json(await getTicketByCode(db, code, now()))
    })
