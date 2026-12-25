import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "../actions/auth";
import { Alerts, type Search } from "../alerts";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  if (await getSession()) redirect("/app");
  return (
    <main className="wrap narrow">
      <h1>Entrar</h1>
      <p className="muted">Acesse o painel do seu negócio.</p>
      <Alerts searchParams={searchParams} />
      <form action={loginAction} className="card">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} />
        <p style={{ marginTop: "1rem" }}><button type="submit">Entrar</button></p>
      </form>
      <p className="muted">Ainda não tem conta? <Link href="/register">Criar conta</Link></p>
    </main>
  );
}
