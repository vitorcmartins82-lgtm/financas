// Busca contas e movimentos no Pluggy (uso pessoal, Pluggy Passport) e guarda
// em banco_contas / banco_mov para a pessoa CONFERIR no app.
// Nunca cria lançamentos nem mexe em saldo.
// Cada pessoa usa SÓ as próprias chaves do Pluggy (painel Supabase → Edge Functions → Secrets):
//   sem app_metadata.pluggy_chaves     → PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET
//   com app_metadata.pluggy_chaves = X → PLUGGY_CLIENT_ID_X e PLUGGY_CLIENT_SECRET_X
// app_metadata só o administrador muda (o app não consegue). Se faltar a chave da pessoa,
// a busca para com "sem_chaves": nunca usa a chave de outra.
// Opcional: PLUGGY_ITEMS ou PLUGGY_ITEMS_X (itemIds separados por vírgula).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const API = "https://api.pluggy.ai";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });


const diaBR = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") || "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (!u?.user) return json({ erro: "login" }, 401);
    // As chaves do Pluggy são de UMA pessoa (o titular das contas). Só quem tem
    // app_metadata.pluggy = true (definido pelo administrador, não pelo app) pode usar.
    if (u.user.app_metadata?.pluggy !== true) return json({ erro: "nao_liberado" });

    const dono = u.user.app_metadata?.pluggy_chaves ?? null;
    if (dono !== null && !/^[A-Z0-9]{2,30}$/.test(String(dono))) return json({ erro: "sem_chaves" });
    const suf = dono === null ? "" : `_${dono}`;
    const cid = (Deno.env.get(`PLUGGY_CLIENT_ID${suf}`) || "").trim(), sec = (Deno.env.get(`PLUGGY_CLIENT_SECRET${suf}`) || "").trim();
    if (!cid || !sec) return json({ erro: "sem_chaves" });

    const body = await req.json().catch(() => ({}));
    const a = await fetch(`${API}/auth`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: cid, clientSecret: sec }) });
    if (!a.ok) return json({ erro: "chaves_erradas", status: a.status });
    const { apiKey } = await a.json();
    const H = { "X-API-KEY": apiKey, Accept: "application/json" };
    const get = async (path: string) => {
      const r = await fetch(path.startsWith("http") ? path : API + path, { headers: H });
      if (!r.ok) throw new Error(`${r.status} ${path.split("?")[0]}`);
      return r.json();
    };

    // Quais conexões (itens) usar
    // 1º: itens guardados pelo administrador (app_metadata.pluggy_itens), pedido ou secret; 2º: listar na API
    const diag: string[] = [];
    let itens: string[] = (Array.isArray(u.user.app_metadata?.pluggy_itens) ? u.user.app_metadata.pluggy_itens : [])
      .concat(Array.isArray(body.itens) ? body.itens : [], (Deno.env.get(`PLUGGY_ITEMS${suf}`) || "").split(","));
    itens = [...new Set(itens.map((s: string) => String(s).trim()).filter(Boolean))];
    for (const path of ["/v2/items", "/items"]) {
      if (itens.length) break;
      try { const r = await get(path); const l = Array.isArray(r) ? r : (r.results || []); itens = l.map((i: any) => i.id).filter(Boolean); diag.push(`${path}: ${l.length}`); }
      catch (e) { diag.push(`${path}: ${(e as Error).message}`); }
    }
    if (!itens.length) return json({ erro: "sem_itens", diag });

    const desde = /^\d{4}-\d{2}-\d{2}$/.test(body.desde || "") ? body.desde : new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
    const out: any[] = [];
    for (const itemId of itens) {
      const res: any = { item: itemId, contas: 0, movimentos: 0 };
      try {
        const it = await get(`/items/${itemId}`);
        res.banco = it.connector?.name; res.status = it.status; res.erro_banco = it.error?.code || null;
        res.atualizado = it.lastUpdatedAt || it.updatedAt; res.consentimento_ate = it.consentExpiresAt || null;
        const ac = await get(`/accounts?itemId=${itemId}`);
        for (const c of ac.results || []) {
          const cartao = c.type === "CREDIT";
          await sb.from("banco_contas").upsert({
            user_id: u.user.id, account_id: c.id, item_id: itemId, banco: res.banco, nome: c.name || c.marketingName,
            tipo: c.type, subtipo: c.subtype, final: String(c.number || "").replace(/\D/g, "").slice(-4) || null,
            saldo: c.balance, dados: cartao ? { limite: c.creditData?.creditLimit, disponivel: c.creditData?.availableCreditLimit, fecha: c.creditData?.balanceCloseDate, vence: c.creditData?.balanceDueDate } : { agencia: c.bankData?.transferNumber || null },
            atualizado_em: new Date().toISOString(),
          }, { onConflict: "user_id,account_id" });
          res.contas++;
          // Movimentos (v2 com cursor; cai no antigo se precisar)
          const linhas: any[] = [];
          let url: string | null = `/v2/transactions?accountId=${c.id}&dateFrom=${desde}`;
          let v2 = true;
          for (let pg = 0; url && pg < 20; pg++) {
            let r: any;
            try { r = await get(url); } catch (e) {
              if (v2 && pg === 0) { v2 = false; url = `/transactions?accountId=${c.id}&from=${desde}&pageSize=500&page=1`; pg--; continue; }
              throw e;
            }
            linhas.push(...(r.results || []));
            if (v2) {
              const n = r.next;
              url = !n ? null : String(n).startsWith("http") || String(n).startsWith("/") ? String(n) : `/v2/transactions?accountId=${c.id}&dateFrom=${desde}&next=${encodeURIComponent(n)}`;
            } else url = r.page < r.totalPages ? `/transactions?accountId=${c.id}&from=${desde}&pageSize=500&page=${r.page + 1}` : null;
          }
          const rows = linhas.map((t) => {
            const v = Number(t.amount) || 0;
            const saida = cartao ? v > 0 : (t.type ? t.type === "DEBIT" : v < 0);
            return {
              user_id: u.user.id, tx_id: t.id, account_id: c.id, data: diaBR(t.date), descricao: t.description,
              valor: Math.abs(v), tipo: saida ? "saida" : "entrada", situacao: t.status, categoria_banco: t.category,
              dados: { parcela: t.creditCardMetadata?.installmentNumber || null, parcelas: t.creditCardMetadata?.totalInstallments || null, compra: t.creditCardMetadata?.purchaseDate ? diaBR(t.creditCardMetadata.purchaseDate) : null, pagador: t.paymentData?.payer?.name || null, recebedor: t.paymentData?.receiver?.name || null,
                // compra em outra moeda: quanto deu em reais (sem o IOF, que vem em outra linha)
                ...(t.currencyCode && t.currencyCode !== "BRL" ? { moeda: t.currencyCode, valor_real: t.amountInAccountCurrency != null ? Math.abs(Number(t.amountInAccountCurrency)) : null } : {}) },
            };
          });
          for (let i = 0; i < rows.length; i += 400) {
            const { error } = await sb.from("banco_mov").upsert(rows.slice(i, i + 400), { onConflict: "user_id,tx_id" });
            if (error) throw new Error(error.message);
          }
          // O banco às vezes troca o código do movimento quando ele deixa de ser "pendente".
          // O antigo é só marcado como sumido (o app ignora); nada é apagado.
          if (rows.length && !url) {
            const ids = new Set(rows.map((r) => r.tx_id)), corte = rows.reduce((m, r) => (r.data < m ? r.data : m), rows[0].data);
            const { data: ant } = await sb.from("banco_mov").select("tx_id").eq("account_id", c.id).gt("data", corte).is("dados->sumiu", null).limit(5000);
            const foi = (ant || []).map((x: any) => x.tx_id).filter((id: string) => !ids.has(id));
            for (let i = 0; i < foi.length; i += 100) await sb.from("banco_mov").update({ dados: { sumiu: true } }).in("tx_id", foi.slice(i, i + 100));
          }
          res.movimentos += rows.length;
        }
      } catch (e) { res.falha = String((e as Error).message || e); }
      out.push(res);
    }
    return json({ ok: true, desde, itens: out, diag });
  } catch (e) {
    return json({ erro: "falha", detalhe: String((e as Error).message || e) }, 500);
  }
});
