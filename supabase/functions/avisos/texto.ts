// O que vai escrito no aviso. Os exemplos na tela do app (AV_EX) seguem este formato.
export type Conteudo = { dia: string; quinta: boolean; itens: { d: string; n: string; v: number }[]; atrasadas: number; g1: number; g2: number };
export function texto(c: Conteudo, valores: boolean): { title: string; body: string } | null {
  const n = c.itens.length; if (!n) return null; // nada vencendo: não manda
  const rs = (v: number) => "R$ " + Number(v).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sem = (d: string) => ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(d + "T12:00:00Z").getUTCDay()];
  const tot = valores ? ", " + rs(c.itens.reduce((t, x) => t + Number(x.v), 0)) : "";
  const title = c.quinta ? `Ainda ${n > 1 ? "vencem" : "vence"} ${n} conta${n > 1 ? "s" : ""} até domingo${tot}` : `Sua semana: ${n} conta${n > 1 ? "s" : ""} até domingo${tot}`;
  const linhas = [c.itens.slice(0, 3).map((x) => `${sem(x.d)}: ${x.n}${valores ? " " + rs(x.v) : ""}`).join(" · ") + (n > 3 ? ` · e mais ${n - 3}` : "")];
  if (!c.quinta) {
    if (c.atrasadas) linhas.push(`E ${c.atrasadas} conta${c.atrasadas > 1 ? "s atrasadas" : " atrasada"}.`);
    const a = Number(c.g1), b = Number(c.g2), como = b < 1 ? "" : a > b * 1.1 ? "mais que na anterior" : a < b * 0.9 ? "menos que na anterior" : "parecido com a anterior";
    if (a > 0 && (valores || como)) linhas.push(`Semana passada: ${valores ? rs(a) + " de gastos" + (como ? ", " : "") : "gastou "}${como}.`);
  }
  return { title, body: linhas.join("\n") };
}
