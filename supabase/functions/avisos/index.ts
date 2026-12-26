// Aviso das contas no celular (v2.73). Três pedidos:
//   chave  → a pessoa logada recebe a chave pública para ligar o aviso (o par nasce aqui, na primeira vez)
//   teste  → a pessoa logada manda um aviso de teste para o próprio aparelho
//   enviar → só o relógio do banco (pg_cron), com a senha de avisos_segredo
// Publicar com verify_jwt = false: quem chama é conferido aqui dentro. Nada é gravado em lançamentos.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { mandar, novoPar } from "./webpush.ts";
import { texto } from "./texto.ts";

const APP = "https://vitorcmartins82-lgtm.github.io/financas/";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const aviso = (t: { title: string; body: string }) => ({ web_push: 8030, notification: { ...t, lang: "pt-BR", tag: "contas", navigate: APP + "#agenda", icon: APP + "icons/icon-192.png" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { acao, id } = await req.json().catch(() => ({}));
    const ler = async () => { const { data, error } = await sb.from("avisos_segredo").select("chamada,publica,privada").single(); if (error) throw error; return data; };
    let s = await ler();

    if (acao === "enviar") {
      if (!s.chamada || req.headers.get("x-avisos") !== s.chamada) return json({ erro: "nao" }, 401);
      if (!s.publica) return json({ enviados: 0 });
      const { data, error } = await sb.rpc("avisos_pegar"); if (error) throw error;
      let enviados = 0, sairam = 0, falhas = 0;
      await Promise.all((data || []).map(async (a: any) => {
        const t = texto(a.conteudo, a.valores); if (!t) return;
        try {
          const st = await mandar(a, s as any, aviso(t), APP);
          if (st === 404 || st === 410) { sairam++; await sb.from("avisos_aparelhos").delete().eq("id", a.id); } // o aparelho desligou o aviso
          else if (st >= 200 && st < 300) enviados++; else falhas++;
        } catch { falhas++; }
      }));
      return json({ enviados, sairam, falhas });
    }

    const { data: u } = await sb.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
    if (!u?.user) return json({ erro: "login" }, 401);
    if (acao === "chave") {
      if (!s.publica) { await sb.from("avisos_segredo").update(await novoPar()).is("publica", null).eq("um", true); s = await ler(); } // dois pedidos juntos: vale o primeiro
      return json({ chave: s.publica });
    }
    if (acao === "teste") {
      const { data: a } = await sb.from("avisos_aparelhos").select("*").eq("id", String(id || "")).eq("user_id", u.user.id).maybeSingle();
      if (!a) return json({ erro: "aparelho" });
      if (a.teste_em && Date.now() - Date.parse(a.teste_em) < 30000) return json({ erro: "espere" });
      await sb.from("avisos_aparelhos").update({ teste_em: new Date().toISOString() }).eq("id", a.id);
      const st = await mandar(a, s as any, aviso({ title: "Aviso ligado", body: "É assim que o Bichim vai lembrar das suas contas." }), APP);
      if (st === 404 || st === 410) { await sb.from("avisos_aparelhos").delete().eq("id", a.id); return json({ erro: "aparelho" }); }
      return json(st >= 200 && st < 300 ? { ok: true } : { erro: "envio", status: st });
    }
    return json({ erro: "acao" }, 400);
  } catch (e) {
    console.error(e); return json({ erro: "servidor" }, 500);
  }
});
