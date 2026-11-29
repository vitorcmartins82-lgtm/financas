// Configuração pública do Supabase.
// A chave publicável (sb_publishable_...) pode ficar no site: quem protege os
// dados é o login + as regras de RLS do banco. NUNCA coloque a service_role aqui.
window.FIN_CONFIG = {
  SUPABASE_URL: 'https://oxdbxmqgcsjgietithoa.supabase.co',
  SUPABASE_KEY: 'sb_publishable_i7kDeNNomei0dZK35htOVA_44JWBhTs',
  NOME: 'Vitor', // nome na saudação do painel
  CONTAS_OBRA: ['Inter', 'Cartão Obra'], // contas que são do caixa da obra
  CORTE_OBRA: '2026-11-30' // a partir daqui, gasto da obra pago com dinheiro pessoal (e reembolso) conta no Pessoal
};
