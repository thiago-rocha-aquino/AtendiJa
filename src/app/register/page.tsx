import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "../actions/auth";
import { Alerts, type Search } from "../alerts";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Criar conta" };

export default async function RegisterPage({ searchParams }: { searchParams: Search }) {
  if (await getSession()) redirect("/app");
  return (
    <main className="wrap narrow">
      <h1>Criar conta</h1>
      <p className="muted">14 dias grátis, sem cartão.</p>
      <Alerts searchParams={searchParams} />
      <form action={registerAction} className="card">
        <label htmlFor="name">Seu nome</label>
        <input id="name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={100} />
        <label htmlFor="business">Nome do negócio</label>
        <input id="business" name="business" type="text" autoComplete="organization" required minLength={2} maxLength={100} />
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <label htmlFor="password">Senha (mínimo 10 caracteres)</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={200} />
        <label className="inline" style={{ marginTop: "1rem" }}>
          <input type="checkbox" name="terms" required />
          <span>Li e aceito a <Link href="/privacidade" target="_blank">política de privacidade</Link>.</span>
        </label>
        <p style={{ marginTop: "1rem" }}><button type="submit">Criar conta</button></p>
      </form>
      <p className="muted">Já tem conta? <Link href="/login">Entrar</Link></p>
    </main>
  );
}
