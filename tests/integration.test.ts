/**
 * Testes de integração com PostgreSQL real. Rodam só quando TEST_DATABASE_URL
 * está definida:  TEST_DATABASE_URL=postgres://... npm test
 */
import { and, eq } from "drizzle-orm";
import { DateTime } from "luxon";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CreateMessage } from "@/lib/ai/agent";
import type { InboundDeps } from "@/lib/inbound";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("integração (banco real)", () => {
  let mod: {
    db: typeof import("@/db").db; pool: typeof import("@/db").pool; s: typeof import("@/db/schema");
    handleInbound: typeof import("@/lib/inbound").handleInbound; makeToolExecutor: typeof import("@/lib/ai/tools").makeToolExecutor;
  };
  const sent: { to: string; body: string }[] = [];
  let aiCalls = 0;
  let script: unknown[] = [];
  const text = (t: string) => ({ content: [{ type: "text", text: t }], stop_reason: "end_turn", usage: { input_tokens: 100, output_tokens: 20 } });
  const tool = (name: string, input: unknown) => ({ content: [{ type: "tool_use", id: `tu_${Math.random()}`, name, input }], stop_reason: "tool_use", usage: { input_tokens: 100, output_tokens: 20 } });
  const deps = (): InboundDeps => ({
    db: mod.db(),
    createMessage: (async () => { aiCalls++; return script.shift() ?? text("ok"); }) as unknown as CreateMessage,
    send: async (_t, to, body) => { sent.push({ to, body }); return `wamid.out.${sent.length}`; },
  });
  const inbound = (phoneNumberId: string, from: string, id: string, body: string | null = "Oi") =>
    ({ phoneNumberId, from, contactName: "Cliente", messageId: id, text: body });

  // Próxima terça-feira às 10:00 (dentro do expediente padrão).
  const day = DateTime.now().setZone("America/Sao_Paulo").plus({ days: 7 }).set({ weekday: 2 });
  const date = day.toISODate()!;
  let A: string, B: string, expired: string;
  const suffix = Date.now().toString().slice(-8);

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.ENCRYPTION_KEY = "ab".repeat(32);
    const [dbm, s, inboundMod, tools, mig, sched] = await Promise.all([
      import("@/db"), import("@/db/schema"), import("@/lib/inbound"), import("@/lib/ai/tools"), import("@/db/migrate"), import("@/lib/scheduling"),
    ]);
    mod = { db: dbm.db, pool: dbm.pool, s, handleInbound: inboundMod.handleInbound, makeToolExecutor: tools.makeToolExecutor };
    await mig.runMigrations();
    const mk = async (name: string, phone: string, trialEndsAt: Date) => {
      const [t] = await mod.db().insert(s.tenants).values({
        name, openingHours: sched.DEFAULT_OPENING_HOURS, slotMinutes: 60, waPhoneNumberId: phone, trialEndsAt, businessInfo: "Corte R$ 50",
      }).returning();
      return t!.id;
    };
    const future = new Date(Date.now() + 7 * 86400_000);
    A = await mk("Negócio A", `1${suffix}`, future);
    B = await mk("Negócio B", `2${suffix}`, future);
    expired = await mk("Vencido", `3${suffix}`, new Date(Date.now() - 86400_000));
  });

  afterAll(async () => {
    for (const id of [A, B, expired]) if (id) await mod.db().delete(mod.s.tenants).where(eq(mod.s.tenants.id, id));
    await mod.pool().end();
  });

  it("responde, agenda pela ferramenta, grava mensagens e contabiliza o uso", async () => {
    script = [tool("agendar", { data: date, hora: "10:00", servico: "Corte" }), text("Agendado para terça às 10h!")];
    await mod.handleInbound(inbound(`1${suffix}`, "5511900000001", `m1-${suffix}`, "Quero cortar terça 10h"), deps());
    expect(sent.at(-1)).toEqual({ to: "5511900000001", body: "Agendado para terça às 10h!" });
    const appts = await mod.db().select().from(mod.s.appointments).where(eq(mod.s.appointments.tenantId, A));
    expect(appts).toHaveLength(1);
    expect(appts[0]!.startsAt.toISOString()).toBe(DateTime.fromISO(`${date}T10:00`, { zone: "America/Sao_Paulo" }).toUTC().toISO());
    const msgs = await mod.db().select().from(mod.s.messages).where(eq(mod.s.messages.tenantId, A));
    expect(msgs.map((m) => m.sender).sort()).toEqual(["ai", "customer"]);
    const [u] = await mod.db().select().from(mod.s.usage).where(eq(mod.s.usage.tenantId, A));
    expect(u).toMatchObject({ aiReplies: 1, inputTokens: 200, outputTokens: 40 });
  });

  it("ignora mensagem repetida pela Meta (idempotência)", async () => {
    const before = { sent: sent.length, ai: aiCalls };
    await mod.handleInbound(inbound(`1${suffix}`, "5511900000001", `m1-${suffix}`), deps());
    expect({ sent: sent.length, ai: aiCalls }).toEqual(before);
  });

  it("impede dois clientes no mesmo horário", async () => {
    script = [tool("agendar", { data: date, hora: "10:00", servico: "Barba" }), text("Esse horário não está livre.")];
    await mod.handleInbound(inbound(`1${suffix}`, "5511900000002", `m2-${suffix}`), deps());
    const appts = await mod.db().select().from(mod.s.appointments)
      .where(and(eq(mod.s.appointments.tenantId, A), eq(mod.s.appointments.status, "booked")));
    expect(appts).toHaveLength(1);
  });

  it("isola os negócios: a IA de B não enxerga nem cancela agendamento de A", async () => {
    const [tenantB] = await mod.db().select().from(mod.s.tenants).where(eq(mod.s.tenants.id, B));
    const [contactB] = await mod.db().insert(mod.s.contacts).values({ tenantId: B, waId: "5511900000001" }).returning();
    const exec = mod.makeToolExecutor(mod.db(), tenantB!, contactB!);
    expect(await exec("meus_agendamentos", {})).toBe("O cliente não tem agendamentos futuros.");
    expect(await exec("cancelar_agendamento", { data: date, hora: "10:00" })).toContain("Nenhum agendamento");
    expect(await exec("consultar_horarios", { data: date })).toContain("10:00"); // livre em B, ocupado só em A
    expect(await exec("agendar", { data: "2020-01-01'; drop table tenants;--", hora: "10:00", servico: "x" })).toContain("inválidos");
    const [still] = await mod.db().select().from(mod.s.appointments).where(eq(mod.s.appointments.tenantId, A));
    expect(still!.status).toBe("booked");
  });

  it("para de responder quando a conversa foi passada para um humano", async () => {
    script = [tool("chamar_atendente", { motivo: "reclamação" }), text("Um atendente vai falar com você.")];
    await mod.handleInbound(inbound(`1${suffix}`, "5511900000003", `m3-${suffix}`, "Quero reclamar"), deps());
    const [c] = await mod.db().select().from(mod.s.contacts)
      .where(and(eq(mod.s.contacts.tenantId, A), eq(mod.s.contacts.waId, "5511900000003")));
    expect(c!.humanHandoff).toBe(true);
    const before = { sent: sent.length, ai: aiCalls };
    await mod.handleInbound(inbound(`1${suffix}`, "5511900000003", `m4-${suffix}`, "Alô?"), deps());
    expect({ sent: sent.length, ai: aiCalls }).toEqual(before);
  });

  it("não chama a IA com teste vencido: avisa e transfere", async () => {
    const before = aiCalls;
    await mod.handleInbound(inbound(`3${suffix}`, "5511900000004", `m5-${suffix}`), deps());
    expect(aiCalls).toBe(before);
    expect(sent.at(-1)!.body).toContain("atendente");
  });

  it("limita rajadas do mesmo contato (rate limit)", async () => {
    const before = aiCalls;
    for (let i = 0; i < 20; i++) await mod.handleInbound(inbound(`2${suffix}`, "5511900000009", `burst-${i}-${suffix}`), deps());
    expect(aiCalls - before).toBe(12);
  });

  it("ignora número de WhatsApp não cadastrado", async () => {
    const before = sent.length;
    await mod.handleInbound(inbound("999999999", "5511900000005", `m6-${suffix}`), deps());
    expect(sent.length).toBe(before);
  });
});
