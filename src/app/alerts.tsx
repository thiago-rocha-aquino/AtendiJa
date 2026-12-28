import { errorText, noticeText } from "@/lib/messages";

export type Search = Promise<Record<string, string | string[] | undefined>>;

/** Mostra o aviso de erro/sucesso a partir dos códigos ?erro= e ?ok= da URL. */
export async function Alerts({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const err = errorText(sp.erro);
  const ok = noticeText(sp.ok);
  return (
    <>
      {err && <div className="alert err" role="alert">{err}</div>}
      {ok && <div className="alert ok" role="status">{ok}</div>}
    </>
  );
}
