/* Finanças Vitor · Etapa 1
   Painel, lançamentos, contas, categorias e contas fixas.
   Sem build: JS puro + supabase-js. Modo demonstração com ?demo (dados só no navegador). */
(() => {
  'use strict';

  const VERSION = '2.74.0';
  const CFG = window.FIN_CONFIG || {};
  const DEMO = new URLSearchParams(location.search).has('demo') || !CFG.SUPABASE_KEY;

  // =====================================================================
  // Utilidades
  // =====================================================================
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const hoje = () => ymd(new Date());
  const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const mesDe = s => s.slice(0, 7);
  const addMeses = (mes, n) => { const [y, m] = mes.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const mesRange = mes => { const [y, m] = mes.split('-').map(Number); return { ini: `${mes}-01`, fim: ymd(new Date(y, m, 0)) }; };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmt = v => BRL.format(Number(v) || 0);
  const fmtSigned = (v, tipo) => (tipo === 'despesa' ? '− ' : tipo === 'receita' ? '+ ' : '') + fmt(Math.abs(v));
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const nomeMes = mes => { const [y, m] = mes.split('-').map(Number); return `${MESES[m - 1]} ${y}`; };
  const DIN = '\u2060'; // marca invisível: número que é dinheiro, mas aparece sem R$
  const fmtDia = s => {
    const h = hoje();
    if (s === h) return 'Hoje';
    if (s === addDays(h, -1)) return 'Ontem';
    if (s === addDays(h, 1)) return 'Amanhã';
    const d = parseYmd(s);
    return `${DIAS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
  };
  const fmtCurto = s => { const d = parseYmd(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  const parseMoney = str => {
    let s = String(str ?? '').trim().replace(/[R$\s]/g, '');
    if (!s) return NaN;
    const neg = s.startsWith('-'); s = s.replace(/^[-+]/, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
    const v = Number(s);
    return isNaN(v) ? NaN : (neg ? -v : v);
  };
  const moneyInput = v => (v === null || v === undefined || v === '') ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const hexA = (hex, a) => { const h = (hex || '#64748b').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  // marca do app: Bichim ("Segura o Bichim!"). O tema do Vasco é um recurso extra. Trocar recarrega a página.
  // (no CSS, o visual do Bichim continua com o nome interno data-marca="merreis")
  const MARCA = store.get('fin_marca', 'bichim') === 'vasco' ? 'vasco' : 'bichim';
  const BICHIM = MARCA === 'bichim', MER = BICHIM, APP = BICHIM ? 'Bichim' : 'Finanças';
  const LEMA = BICHIM ? 'Segura o Bichim!' : 'Bora, Gigante!';
  const MASC_BICHIM = { '': 'bichim-zz', seria: 'bichim-atk', festa: 'bichim-hold' };
  const mascote = (tipo = '') => `<span class="masc ${BICHIM ? 'bich' : ''}" aria-hidden="true" style="background-image:url('icons/${BICHIM ? MASC_BICHIM[tipo] || 'bichim-zz' : 'mascote' + (tipo ? '-' + tipo : '')}.svg')"></span>`;
  const recado = (txt, tipo = '', go = '') => `<div class="recado ${tipo}" ${go ? `role="button" data-go="${go}"` : ''}>${mascote(tipo)}<span>${txt}</span></div>`;

  const ICON = {
    olho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    olhoNao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.5 6.7A16.5 16.5 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    up: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    down: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    cal: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M12 14v4M10 16h4"/></svg>',
    cam: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
  };

  const CORES = ['#7c6cff', '#3b82f6', '#06b6d4', '#10b981', '#22c55e', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#a855f7', '#64748b'];
  const ICONES_CONTA = ['🏦', '💳', '👛', '💵', '📈', '🐷', '🟠', '🟣', '🔵', '🟡'];
  const TIPOS_CONTA = { corrente: 'Conta corrente', poupanca: 'Poupança', carteira: 'Carteira digital', dinheiro: 'Dinheiro vivo', investimento: 'Investimento', outro: 'Outro' };

  // Mesmas categorias do Pierre (usadas no modo demonstração; no banco vêm de criar_dados_iniciais()).
  const CATEGORIAS_PADRAO = [
    ['Receitas', 'receita', '#22c55e', '💰', ['Salário', '13º e férias', 'Reembolsos', 'Rendimentos', 'Outras receitas']],
    ['Moradia', 'despesa', '#f97316', '🏠', ['Aluguel ou prestação', 'Condomínio', 'Energia', 'Água', 'Gás', 'Manutenção', 'Itens para casa']],
    ['Alimentação', 'despesa', '#ef4444', '🍽️', ['Supermercado', 'Restaurantes, bares e lanchonetes', 'Delivery de alimentos', 'Padaria e lanche', 'Bebidas', 'Café']],
    ['Telecomunicação', 'despesa', '#06b6d4', '📱', ['Celular', 'Internet', 'TV']],
    ['Transporte', 'despesa', '#3b82f6', '🚗', ['Postos de gasolina', 'Estacionamentos', 'App de transporte', 'Pedágio', 'Manutenção do carro', 'IPVA e licenciamento', 'Locação de veículos']],
    ['Saúde e bem-estar', 'despesa', '#10b981', '💊', ['Farmácia', 'Ótica', 'Consultas e exames', 'Plano de saúde', 'Academia']],
    ['Compras', 'despesa', '#a855f7', '🛍️', ['Eletrônicos', 'Vestuário', 'Casa e decoração', 'Marketplace', 'Presentes']],
    ['Lazer e entretenimento', 'despesa', '#ec4899', '🎉', ['Bares e saídas', 'Viagens', 'Passeios e eventos', 'Hobbies']],
    ['Serviços digitais', 'despesa', '#8b5cf6', '☁️', ['Apple e iCloud', 'Streaming', 'Apps e softwares']],
    ['Seguros', 'despesa', '#0ea5e9', '🛡️', ['Vida', 'Auto', 'Residencial']],
    ['Impostos e taxas', 'despesa', '#78716c', '🧾', ['Taxas de cartão de crédito', 'Tarifas bancárias', 'Impostos']],
    ['Dívidas e juros', 'despesa', '#dc2626', '📉', ['Juros de cheque especial', 'Juros de cartão', 'Empréstimos']],
    ['Pessoas e família', 'despesa', '#f59e0b', '👨‍👩‍👧', ['Ajuda a familiares', 'Mesada', 'Presentes em dinheiro', 'Serviços pagos a pessoas']],
    ['Apostas e jogos', 'despesa', '#e11d48', '🎲', ['Apostas']],
    ['A classificar', 'despesa', '#94a3b8', '❓', []],
    ['Caixa da obra', 'neutro', '#eab308', '🏗️', []],
    ['Não é gasto', 'neutro', '#64748b', '🔁', ['Transferência mesma titularidade', 'Pagamento de fatura', 'Aplicação e resgate']]
  ];
  // ícone próprio de cada subcategoria (o resto usa o da categoria-mãe)
  const ICONE_SUB = { 'Dogs': '🐶', 'Pets': '🐶', 'Pet': '🐶', 'Supermercado': '🛒', 'Restaurantes, bares e lanchonetes': '🍽️', 'Delivery de alimentos': '🛵', 'Padaria e lanche': '🥐', 'Bebidas': '🍺', 'Café': '☕', 'Aluguel ou prestação': '🔑', 'Condomínio': '🏢', 'Energia': '💡', 'Água': '🚿', 'Gás': '🔥', 'Postos de gasolina': '⛽', 'App de transporte': '🚕', 'Estacionamentos': '🅿️', 'Farmácia': '💊', 'Academia': '🏋️', 'Streaming': '📺', 'Celular': '📱', 'Internet': '🌐', 'TV': '📺', 'Eletricidade': '💡', 'Manutenção': '🔧', 'Itens para casa': '🛋️',
    'Pet Shops e veterinários': '🐾', 'Pet shop e veterinário': '🐾', 'Presentes': '🎁', 'Eletrônicos': '🎧', 'Vestuário': '👕', 'Casa e decoração': '🛋️', 'Viagens': '✈️', 'Passeios e eventos': '🎟️', 'Bares e saídas': '🍻', 'Futebol e ingressos': '⚽', 'Hobbies': '🎨',
    'Pedágio': '🛣️', 'IPVA e licenciamento': '📋', 'Locação de veículos': '🚙', 'Serviços automotivos': '🔧', 'Manutenção do carro': '🔧', 'Plano de saúde': '🏥', 'Consultas e exames': '🩺', 'Ótica': '👓',
    'Auto': '🏍️', 'Apps e softwares': '📲', 'Apple e iCloud': '🍎', 'Tarifas bancárias': '🏦', 'Taxas de cartão de crédito': '💳', 'Pagamento de fatura': '💳', 'Aplicação e resgate': '🐷', 'Rendimentos': '📈', 'Reembolsos': '↩️',
    'Benefícios (refeição e combustível)': '🎫', '13º e férias': '🎄', 'Acerto de saldo': '⚖️', 'Serviços pagos a pessoas': '🧑‍🔧', 'Ajuda a familiares': '💞' };
  // subcategoria que só repete o ícone da categoria-mãe ganha um próprio na tela (o ícone que você escolheu nunca muda)
  const iconesSub = cats => { const p = {}; cats.forEach(c => { p[c.id] = c; }); return cats.map(c => { const pai = c.pai_id && p[c.pai_id], n = ICONE_SUB[c.nome]; return pai && n && (!c.icone || c.icone === pai.icone || c.icone === '🏷️') ? { ...c, icone: n } : c; }); };
  // conjuntos sugeridos de subcategorias (Mais → Categorias → Sugestões), para qualquer pessoa montar as suas
  const SUBS_SUGERIDAS = {
    'Alimentação': ['Supermercado', 'Restaurantes, bares e lanchonetes', 'Delivery de alimentos', 'Padaria e lanche', 'Bebidas', 'Café', 'Açougue e hortifrúti'],
    'Moradia': ['Aluguel ou prestação', 'Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Manutenção', 'Itens para casa', 'Diarista'],
    'Transporte': ['Postos de gasolina', 'App de transporte', 'Estacionamentos', 'Pedágio', 'Manutenção do carro', 'Seguro do veículo', 'IPVA e licenciamento', 'Ônibus e metrô'],
    'Saúde e bem-estar': ['Farmácia', 'Consultas e exames', 'Plano de saúde', 'Academia', 'Fisioterapia', 'Dentista', 'Ótica'],
    'Lazer e entretenimento': ['Bares e saídas', 'Viagens', 'Passeios e eventos', 'Hobbies', 'Futebol e ingressos'],
    'Pessoas e família': ['Ajuda a familiares', 'Mesada', 'Presentes em dinheiro', 'Serviços pagos a pessoas', 'Pets', 'Filhos e escola'],
    'Compras': ['Eletrônicos', 'Vestuário', 'Casa e decoração', 'Marketplace', 'Presentes', 'Beleza e cuidados']
  };

  // =====================================================================
  // Backend: Supabase
  // =====================================================================
  function supaBackend() {
    const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'fin-auth' },
      global: { fetch: async (url, o = {}) => {
        // sem sinal, o login pode não se renovar e o pedido sairia sem dono: o banco responderia "vazio" como se não houvesse nada
        const u = String(url.url || url), aberto = /\/rpc\/roteiro_amostra/.test(u);
        if (uid && !aberto && /\/(rest|storage)\/v1\//.test(u) && new Headers(o.headers || {}).get('Authorization') === 'Bearer ' + CFG.SUPABASE_KEY) throw erroRede();
        try { return await fetch(url, o); } catch (e) { if (e && e.name === 'AbortError') throw e; throw erroRede(); }
      } }
    });
    const q = async p => { const { data, error } = await p; if (error) throw ehRede(error) ? erroRede() : error; return data; };
    let uid = null;
    const guardado = () => { const x = store.get('fin-auth', null); return (x && x.user) || null; }; // quem estava logado neste aparelho
    // v2.48.1 configurações na tabela "preferencias" (supabase/005_preferencias.sql), não mais dentro do login:
    // o que está no login viaja em todo pedido e, grande demais, faz o servidor recusar a busca no banco e as fotos.
    const NO_LOGIN = ['nome', 'senha_ok', 'email', 'email_verified', 'phone_verified', 'sub']; // pequenos, continuam no login
    const semTabela = e => !!e && (e.code === 'PGRST205' || e.code === '42P01');
    let prefP = null, renovou = false;
    async function lerPrefs() {
      const linhas = async () => { const { data, error } = await sb.from('preferencias').select('chave,valor'); if (error) throw error; return Object.fromEntries(data.map(x => [x.chave, x.valor])); };
      const { data: u, error } = await sb.auth.getUser(); if (error) throw error;
      const login = (u.user && u.user.user_metadata) || {};
      let tab; try { tab = await linhas(); } catch (e) { if (semTabela(e)) return { tab: null, login }; throw e; }
      const velhas = Object.keys(login).filter(k => !NO_LOGIN.includes(k) && login[k] != null);
      if (velhas.length) {
        const faltam = velhas.filter(k => !(k in tab));
        if (faltam.length) { await q(sb.from('preferencias').upsert(faltam.map(k => ({ chave: k, valor: login[k] })), { onConflict: 'user_id,chave', ignoreDuplicates: true })); tab = await linhas(); }
        // só limpa o login depois de ver tudo guardado na tabela
        if (velhas.every(k => k in tab)) { try { await q(sb.auth.updateUser({ data: Object.fromEntries(velhas.map(k => [k, null])) })); } catch (e) { /* tenta de novo na próxima abertura */ } }
      }
      // o acesso guardado no aparelho ainda carrega os dados antigos: troca por um novo, pequeno
      if (!renovou) { const { data: s } = await sb.auth.getSession(); if (((s.session && s.session.access_token) || '').length > 6000) { renovou = true; try { await sb.auth.refreshSession(); } catch (e) {} } }
      return { tab, login };
    }
    // as telas pedem várias configurações seguidas: uma leitura serve para todas por 2 segundos
    const prefs = () => { if (!prefP) { const p = prefP = lerPrefs(); const solta = () => { if (prefP === p) prefP = null; }; p.then(() => setTimeout(solta, 2000), solta); } return prefP; };
    const prefGet = async k => { const { tab, login } = await prefs(); const v = tab && !NO_LOGIN.includes(k) ? tab[k] : login[k]; return v == null ? null : JSON.parse(JSON.stringify(v)); };
    const prefSet = async (k, v) => {
      const { tab } = await prefs();
      try {
        if (!tab || NO_LOGIN.includes(k)) return await q(sb.auth.updateUser({ data: { [k]: v } }));
        if (v == null) return await q(sb.from('preferencias').delete().eq('chave', k));
        return await q(sb.from('preferencias').upsert({ chave: k, valor: v, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id,chave' }));
      } finally { prefP = null; }
    };
    const crud = (table, order) => ({
      list: () => q(sb.from(table).select('*').order(order[0], { ascending: true }).order(order[1] || 'criado_em', { ascending: true })),
      save: async o => {
        const { id, ...rest } = o;
        if (id) return q(sb.from(table).update(rest).eq('id', id).select().single());
        return q(sb.from(table).insert(rest).select().single());
      },
      remove: id => q(sb.from(table).delete().eq('id', id))
    });
    return {
      demo: false,
      uid: () => uid,
      // sem internet, vale o login guardado no aparelho. Se ele não valer mais, o Supabase já o apagou daqui.
      async session() {
        const g = guardado(); let u = null;
        if (!g || navigator.onLine !== false) try { const { data } = await (g ? comPrazo(sb.auth.getSession(), 4000) : sb.auth.getSession()); u = data.session?.user || null; } catch (e) { if (!ehRede(e)) throw e; }
        this.semLogin = !u; u = u || guardado(); uid = u ? u.id : null; return u;
      },
      async sinal() { try { await comPrazo(fetch(CFG.SUPABASE_URL + '/auth/v1/health', { headers: { apikey: CFG.SUPABASE_KEY }, cache: 'no-store' }), 6000); if (!uid) return true; const { data } = await comPrazo(sb.auth.getSession(), 35000); return !!data.session; } catch (e) { return false; } }, // há rede e o login já se renovou
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => { const antes = uid; uid = s?.user?.id || (ev !== 'SIGNED_OUT' && guardado()?.id) || null; if (uid !== antes) { prefP = null; renovou = false; } cb(ev, s?.user || null); }); },
      async signIn(email, password) { const { data, error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; uid = data.user.id; return data.user; },
      // aviso das contas no celular (supabase/009_avisos.sql e functions/avisos). Sem a tabela, a opção não aparece.
      avisos: {
        async pode() { const { error } = await sb.from('avisos_aparelhos').select('id').limit(1); if (error && !semTabela(error)) throw error; return !error; },
        async este() { const a = store.get('fin_aviso', null); if (!a || a.u !== uid) return null; return (await q(sb.from('avisos_aparelhos').select('id,hora,valores').eq('id', a.id)))[0] || null; },
        async chamar(body) { const { data, error } = await sb.functions.invoke('avisos', { body }); if (error) throw ehRede(error) || error.name === 'FunctionsFetchError' ? erroRede() : new Error('o servidor não respondeu. Tente mais tarde'); return data || {}; },
        async ligar(o) {
          const reg = await comPrazo(navigator.serviceWorker.ready, 8000), { chave } = await this.chamar({ acao: 'chave' }); if (!chave) throw new Error('o servidor não respondeu. Tente mais tarde');
          const k = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
          let s = await reg.pushManager.getSubscription();
          if (s && s.options.applicationServerKey && String(new Uint8Array(s.options.applicationServerKey)) !== String(k)) { await s.unsubscribe(); s = null; }
          s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
          const j = s.toJSON(), id = await q(sb.rpc('avisos_ligar', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_hora: o.hora, p_valores: o.valores, p_fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo', p_cfg: o.cfg }));
          store.set('fin_aviso', { u: uid, id }); return { id, hora: o.hora, valores: o.valores };
        },
        mudar: (id, o) => q(sb.from('avisos_aparelhos').update(o).eq('id', id)),
        async desligar() {
          const a = store.get('fin_aviso', null); if (!a) return;
          if (a.u === uid) await q(sb.from('avisos_aparelhos').delete().eq('id', a.id));
          localStorage.removeItem('fin_aviso');
          try { const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { /* a linha já saiu do servidor */ }
        },
        teste(id) { return this.chamar({ acao: 'teste', id }); }
      },
      async signOut() { try { await comPrazo(this.avisos.desligar(), 5000); } catch (e) { console.warn('aviso', e); } const { error } = await sb.auth.signOut(); if (error) { localStorage.removeItem('fin-auth'); location.reload(); } }, // sem internet, sai pelo menos deste aparelho
      resetPw: email => q(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })),
      updatePw: password => q(sb.auth.updateUser({ password })),
      seed: () => q(sb.rpc('criar_dados_iniciais')),
      gerarFixas: ate => q(sb.rpc('gerar_fixas', { p_ate: ate })),
      contas: crud('contas', ['ordem', 'nome']),
      cats: crud('categorias', ['ordem', 'nome']),
      fixas: crud('fixas', ['dia_vencimento', 'descricao']),
      // cartões: usa a tabela "cartoes" se existir; senão guarda nas preferências da pessoa
      cartoes: (() => {
        const tabela = crud('cartoes', ['ordem', 'nome']);
        let meta = null;
        const ler = async () => (await prefGet('cartoes')) || [];
        const gravar = list => prefSet('cartoes', list);
        const ord = l => l.sort((a, b) => (a.ordem || 0) - (b.ordem || 0) || String(a.nome).localeCompare(b.nome));
        return {
          async list() { try { const r = await tabela.list(); meta = false; return r; } catch (e) { if (ehRede(e)) throw e; meta = true; return ord(await ler()); } },
          async save(o) {
            if (meta === null) await this.list();
            if (!meta) return tabela.save(o);
            const list = await ler();
            let out;
            if (o.id) { const i = list.findIndex(x => x.id === o.id); out = { ...list[i], ...o }; if (i >= 0) list[i] = out; else list.push(out); }
            else { out = { id: uuid(), criado_em: new Date().toISOString(), ...o }; list.push(out); }
            await gravar(list); return out;
          },
          async remove(id) { if (meta === null) await this.list(); if (!meta) return tabela.remove(id); await gravar((await ler()).filter(x => x.id !== id)); }
        };
      })(),
      async saldos() { const r = await q(sb.from('saldos').select('*')); return Object.fromEntries(r.map(x => [x.conta_id, Number(x.saldo)])); },
      meta: { get: prefGet, set: prefSet },
      lanc: {
        range: (ini, fim) => q(sb.from('lancamentos').select('*').gte('data', ini).lte('data', fim).order('data', { ascending: false }).order('criado_em', { ascending: false })),
        pendentes: ate => q(sb.from('lancamentos').select('*').eq('pago', false).lte('data', ate).order('data')),
        async uso(desde) { const r = await q(sb.from('lancamentos').select('categoria_id').gte('data', desde).not('categoria_id', 'is', null).limit(5000)); const m = {}; r.forEach(x => { m[x.categoria_id] = (m[x.categoria_id] || 0) + 1; }); return m; },
        busca: termo => {
          const t = termo.replace(/[%_,()]/g, ' ').trim();
          return q(sb.from('lancamentos').select('*').or(`descricao.ilike.%${t}%,observacao.ilike.%${t}%`).order('data', { ascending: false }).limit(200));
        },
        porFixa: id => q(sb.from('lancamentos').select('*').eq('fixa_id', id).order('data', { ascending: false }).limit(500)),
        porEtiqueta: tag => q(sb.from('lancamentos').select('*').contains('etiquetas', [tag]).order('data', { ascending: false }).limit(500)),
        async todos() { const out = []; for (let i = 0; i < 200000; i += 1000) { const r = await q(sb.from('lancamentos').select('*').order('data').order('id').range(i, i + 999)); out.push(...r); if (r.length < 1000) break; } return out; },
        async totaisCategorias(ids) {
          if (!ids.length) return { rec: 0, desp: 0 };
          const r = await q(sb.from('lancamentos').select('tipo,valor').in('categoria_id', ids).eq('pago', true).range(0, 19999));
          return r.reduce((t, l) => { if (l.tipo === 'receita') t.rec += +l.valor; else if (l.tipo === 'despesa') t.desp += +l.valor; return t; }, { rec: 0, desp: 0 });
        },
        dicionario: () => q(sb.from('lancamentos').select('descricao,categoria_id,conta_id,tipo').not('descricao', 'is', null).order('data', { ascending: false }).limit(3000)),
        novo: o => q(sb.from('lancamentos').insert(o).select().single()), // já vem com o número (id): repetir o envio não cria outro
        save: async o => { const { id, ...rest } = o; if (id) return q(sb.from('lancamentos').update(rest).eq('id', id).select().single()); return q(sb.from('lancamentos').insert(rest).select().single()); },
        remove: id => q(sb.from('lancamentos').delete().eq('id', id)),
        marcarPagos: (ids, pago) => q(sb.from('lancamentos').update({ pago }).in('id', ids)),
        get: id => q(sb.from('lancamentos').select('*').eq('id', id).single()),
        atualizarFuturosDaFixa: (fixaId, patch, desde) => q(sb.from('lancamentos').update(patch).eq('fixa_id', fixaId).eq('pago', false).gte('data', desde)),
        apagarFuturosDaFixa: (fixaId, desde) => q(sb.from('lancamentos').delete().eq('fixa_id', fixaId).eq('pago', false).gte('data', desde))
      },
      comprovante: {
        async upload(file) {
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
          const path = `${uid}/${uuid()}.${ext}`;
          await q(sb.storage.from('comprovantes').upload(path, file, { contentType: file.type, upsert: false }));
          return path;
        },
        async url(path) { const r = await q(sb.storage.from('comprovantes').createSignedUrl(path, 600)); return r.signedUrl; },
        remove: path => q(sb.storage.from('comprovantes').remove([path]))
      },
      figurinha: {
        async upload(blob, pasta = 'figurinhas') {
          const png = blob.type === 'image/png', path = `${uid}/${pasta}/${uuid()}.${png ? 'png' : 'jpg'}`;
          await q(sb.storage.from('comprovantes').upload(path, blob, { contentType: png ? 'image/png' : 'image/jpeg', upsert: false }));
          return path;
        },
        urls: paths => q(sb.storage.from('comprovantes').createSignedUrls(paths, 3600)),
        remove: path => q(sb.storage.from('comprovantes').remove([path]))
      },
      // v2.44 Casa do casal: tabelas casas/casa_membros + funções casa_* (supabase/004_casa.sql). Os lançamentos continuam só de cada um.
      casa: {
        async minha() {
          const ms = await q(sb.from('casa_membros').select('casa_id,user_id,nome,cats,entrou_em').order('entrou_em'));
          const eu = ms.find(m => m.user_id === uid); if (!eu) return null;
          const c = await q(sb.from('casas').select('*').eq('id', eu.casa_id).single());
          return { ...c, membros: ms.filter(m => m.casa_id === eu.casa_id), eu };
        },
        criar: (nome, meu) => q(sb.rpc('casa_criar', { p_nome: nome, p_meu_nome: meu })),
        entrar: (cod, meu) => q(sb.rpc('casa_entrar', { p_codigo: cod, p_meu_nome: meu })),
        gastos: (casa, ini, fim) => q(sb.rpc('casa_gastos', { p_casa: casa, p_ini: ini, p_fim: fim })),
        salvarEu: (casa, patch) => q(sb.from('casa_membros').update(patch).eq('casa_id', casa).eq('user_id', uid)),
        sair: casa => q(sb.from('casa_membros').delete().eq('casa_id', casa).eq('user_id', uid))
      },
      // v2.67 Roteiro de viagem a dois: tabelas roteiros/roteiro_* (supabase/006_roteiro.sql). Só dia, hora, passeio, anotação e link; valor e código de reserva nunca vão.
      roteiro: {
        async meus() { const ms = await q(sb.from('roteiro_membros').select('roteiro_id,user_id,nome,entrou_em').order('entrou_em')); if (!ms.length) return []; const rs = await q(sb.from('roteiros').select('*')); return rs.map(r => ({ ...r, eu: uid, membros: ms.filter(m => m.roteiro_id === r.id) })); },
        itens: id => q(sb.from('roteiro_itens').select('*').eq('roteiro_id', id).order('criado_em').order('id')),
        criar: o => q(sb.rpc('roteiro_criar', { p_proj: o.proj, p_nome: o.nome, p_para: o.para, p_ini: o.ini, p_fim: o.fim, p_meu_nome: o.meu })),
        entrar: (cod, meu) => q(sb.rpc('roteiro_entrar', { p_codigo: cod, p_meu_nome: meu })),
        async codigo(id) { return (await q(sb.from('roteiro_convites').select('codigo').eq('roteiro_id', id).single())).codigo; },
        dados: (id, o) => q(sb.from('roteiros').update(o).eq('id', id)),
        incluir: (id, linhas) => q(sb.from('roteiro_itens').insert(linhas.map(x => ({ ...x, roteiro_id: id })))),
        mudar: (item, o) => q(sb.from('roteiro_itens').update(o).eq('id', item)),
        tirar: ids => q(sb.from('roteiro_itens').delete().in('id', ids)),
        quero: (item, sim) => q(sb.rpc('roteiro_quero', { p_item: item, p_quero: sim })),
        tirarPessoa: (id, quem) => q(sb.from('roteiro_membros').delete().eq('roteiro_id', id).eq('user_id', quem)),
        apagar: id => q(sb.from('roteiros').delete().eq('id', id))
      },
      // v2.68 link do roteiro: guarda uma cópia do que o dono escolheu (supabase/007_compartilhar.sql). A amostra é a única leitura sem login.
      link: {
        meus: () => q(sb.from('roteiro_links').select('*')),
        publicar: (proj, amostra, cheio) => q(sb.rpc('roteiro_publicar', { p_proj: proj, p_amostra: amostra, p_cheio: cheio })),
        parar: slug => q(sb.from('roteiro_links').delete().eq('slug', slug)),
        amostra: slug => q(sb.rpc('roteiro_amostra', { p_slug: slug })),
        cheio: slug => q(sb.rpc('roteiro_cheio', { p_slug: slug }))
      },
      // v2.71 apagar a própria conta (supabase/008_apagar_conta.sql). Ordem: senha de novo, conferir com o banco, fotos, e só então a conta.
      conta: {
        // o botão só aparece quando a função já existe no banco. Sem a palavra APAGAR, ela só responde e não apaga nada.
        async pode() { const { error } = await sb.rpc('apagar_minha_conta', { p_confirma: '' }); return !!error && /falta confirmar|senha antiga/.test(error.message); },
        async apagar(email, senha, passo) {
          const { error } = await sb.auth.signInWithPassword({ email, password: senha }); if (error) throw error;
          const c = await sb.rpc('apagar_minha_conta', { p_confirma: '' }); if (!c.error || !/falta confirmar/.test(c.error.message)) throw new Error('o servidor não respondeu como esperado');
          passo('Apagando as fotos…');
          const bucket = sb.storage.from('comprovantes'), limpar = async pasta => {
            for (let i = 0; i < 200; i++) {
              const ls = await q(bucket.list(pasta, { limit: 100 })), arqs = ls.filter(x => x.id), pastas = ls.filter(x => !x.id);
              for (const x of pastas) await limpar(`${pasta}/${x.name}`);
              if (!arqs.length) return; await q(bucket.remove(arqs.map(x => `${pasta}/${x.name}`)));
            }
            throw new Error('não consegui apagar todas as fotos');
          };
          await limpar(uid);
          passo('Apagando a conta…'); await q(sb.rpc('apagar_minha_conta', { p_confirma: 'APAGAR' }));
          try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* o login já não existe mais */ }
        }
      },
      banco: {
        async pode() { try { const { data } = await sb.auth.getUser(); return data?.user?.app_metadata?.pluggy === true; } catch (e) { return false; } },
        async sync(body = {}) { const { data, error } = await sb.functions.invoke('bancos', { body }); if (error) { let d = null; try { d = await error.context.json(); } catch (e) {} if (d) return d; throw error; } return data; },
        contas: () => q(sb.from('banco_contas').select('*').order('banco')),
        pendentes: desde => q(sb.from('banco_mov').select('tx_id,account_id,data,descricao,valor,tipo,situacao').is('conferido', null).is('dados->sumiu', null).gte('data', desde).order('data').limit(3000)),
        doCartao: (accs, desde) => accs.length ? q(sb.from('banco_mov').select('tx_id,account_id,data,descricao,valor,tipo,situacao,categoria_banco,conferido,dados').in('account_id', accs).gte('data', desde).order('data').limit(3000)) : Promise.resolve([]),
        marcar: (txs, v) => txs.length ? q(sb.from('banco_mov').update({ conferido: v }).in('tx_id', txs)) : null,
        ligar: (acc, conta) => q(sb.from('banco_contas').update({ conta_id: conta || null }).eq('account_id', acc))
      }
    };
  }

  // =====================================================================
  // Backend: demonstração (localStorage) — mesma interface
  // =====================================================================
  function demoBackend() {
    const KEY = 'fin_demo_v2';
    let db = store.get(KEY, null);
    const save = () => store.set(KEY, db);
    const now = () => new Date().toISOString();
    const clone = x => JSON.parse(JSON.stringify(x));
    const fotos = {};
    function seed() {
      db = { contas: [], cats: [], fixas: [], lanc: [] };
      let ord = 0;
      CATEGORIAS_PADRAO.forEach(([nome, tipo, cor, icone, subs]) => {
        const id = uuid(); ord++;
        db.cats.push({ id, pai_id: null, nome, tipo, cor, icone, ordem: ord, ativa: true, criado_em: now() });
        subs.forEach((s, i) => db.cats.push({ id: uuid(), pai_id: id, nome: s, tipo, cor, icone: ICONE_SUB[s] || icone, ordem: i + 1, ativa: true, criado_em: now() }));
      });
      const h = hoje(); const ini = addDays(h, -40);
      const conta = (nome, icone, cor, saldo, tipo = 'corrente') => { const c = { id: uuid(), nome, tipo, instituicao: nome, cor, icone, saldo_inicial: saldo, data_saldo_inicial: ini, incluir_no_total: true, ativa: true, ordem: db.contas.length, criado_em: now() }; db.contas.push(c); return c.id; };
      const inter = conta('Inter', '🟠', '#f97316', 4200);
      const itau = conta('Itaú', '🔵', '#3b82f6', 900);
      conta('Mercado Pago', '🟡', '#06b6d4', 0, 'carteira');
      const din = conta('Dinheiro', '💵', '#22c55e', 150, 'dinheiro');
      const cat = n => db.cats.find(c => c.nome === n)?.id || null;
      const L = (dias, tipo, valor, desc, conta_id, catn, extra = {}) => db.lanc.push({ id: uuid(), tipo, valor, data: addDays(h, dias), descricao: desc, observacao: null, conta_id, conta_destino_id: null, categoria_id: cat(catn), pago: dias <= 0, etiquetas: [], comprovante_path: null, fixa_id: null, competencia: null, origem: 'manual', criado_em: now(), ...extra });
      L(-1, 'receita', 2957.21, 'Salário', inter, 'Salário');
      L(-33, 'receita', 7059.80, 'Salário', inter, 'Salário');
      L(-2, 'despesa', 412.35, 'Supermercado BH', inter, 'Supermercado');
      L(-2, 'despesa', 58.90, 'iFood', inter, 'Delivery de alimentos');
      L(-3, 'despesa', 187.00, 'Posto Shell', itau, 'Postos de gasolina');
      L(-4, 'despesa', 96.40, 'Drogaria Araujo', inter, 'Farmácia');
      L(-6, 'despesa', 142.00, 'Restaurante', inter, 'Restaurantes, bares e lanchonetes', { etiquetas: ['fim de semana'] });
      L(-8, 'despesa', 34.50, 'Uber', inter, 'App de transporte');
      L(-9, 'despesa', 23.00, 'Padaria', din, 'Padaria e lanche');
      L(-12, 'despesa', 320.00, 'Shopee', inter, 'Marketplace');
      L(-14, 'despesa', 77.15, 'Seguro de vida', itau, 'Vida');
      L(-15, 'despesa', 61.20, 'Compra sem categoria', inter, 'A classificar');
      L(11, 'despesa', 189.90, 'Restaurante (cartão)', itau, 'Restaurantes, bares e lanchonetes', { etiquetas: ['cartao-platinum'] });
      L(11, 'despesa', 74.30, 'Farmácia (cartão)', itau, 'Farmácia', { etiquetas: ['cartao-platinum'] });
      db.lanc.push({ id: uuid(), tipo: 'transferencia', valor: 300, data: addDays(h, -1), descricao: 'Passei para o Itaú', observacao: null, conta_id: inter, conta_destino_id: itau, categoria_id: null, pago: true, etiquetas: [], comprovante_path: null, fixa_id: null, competencia: null, origem: 'manual', criado_em: now() });
      L(-2, 'despesa', 86.00, 'Bar do Zé', inter, 'Bares e saídas');
      L(-5, 'despesa', 64.50, 'Bar do Zé', inter, 'Bares e saídas');
      L(-9, 'despesa', 90.00, 'Show na praça', inter, 'Passeios e eventos');
      // meses anteriores ao saldo inicial: não mexem no saldo, só dão história para os gráficos
      for (let i = 1; i <= 6; i++) { const mm = addMeses(mesDe(h), -i), dt = d => Math.round((new Date(`${mm}-${d}T12:00:00`) - new Date(h + 'T12:00:00')) / 864e5), k = 1 + ((i * 37) % 11 - 5) / 20;
        [['07', 149.90, 'Vivo', 'Celular', itau], ['07', 14.90, 'Apple iCloud', 'Apple e iCloud', itau], ['10', 540 * k, 'Supermercado BH', 'Supermercado', inter], ['12', 160 * k, 'iFood', 'Delivery de alimentos', inter], ['14', 77.15, 'Seguro de vida', 'Vida', itau], ['16', 210 / k, 'Posto Shell', 'Postos de gasolina', itau], ['18', 120 * k, 'Bar do Zé', 'Bares e saídas', inter], ['20', 240, 'Energia', 'Energia', inter], ['22', 150 / k, 'Shopee', 'Marketplace', inter]]
          .forEach(([d, v, n, c, ct]) => { if (dt(d) < -40) L(dt(d), 'despesa', Math.round(v * 100) / 100, n, ct, c); }); }
      const F = (descricao, valor, conta_id, catn, dia, debito_auto = true) => db.fixas.push({ id: uuid(), descricao, tipo: 'despesa', valor, conta_id, categoria_id: cat(catn), dia_vencimento: dia, inicio: `${mesDe(addDays(h, -40))}-01`, fim: null, debito_auto, ativa: true, gerada_ate: null, criado_em: now() });
      F('Vivo', 149.90, itau, 'Celular', 7);
      F('Apple iCloud', 14.90, itau, 'Apple e iCloud', 7);
      F('Apple', 5.90, itau, 'Apple e iCloud', 10);
      F('Energia', 240.00, inter, 'Energia', Math.min(28, new Date().getDate() + 3), false);
      save();
    }
    if (!db) seed();
    if (!db.cartoes) {
      const itau = (db.contas.find(c => c.nome === 'Itaú') || db.contas[0] || {}).id;
      db.cartoes = [
        { id: uuid(), nome: 'Platinum', final: '9927', etiqueta: 'cartao-platinum', conta_id: itau, dia_vencimento: 10, dia_fechamento: 3, limite: 6000, cor: '#64748b', ativo: true, ordem: 1, criado_em: now() },
        { id: uuid(), nome: 'Passaí', final: '3712', etiqueta: 'cartao-passai', conta_id: itau, dia_vencimento: 21, dia_fechamento: 14, limite: 2850, cor: '#f97316', ativo: true, ordem: 2, criado_em: now() }
      ];
      save();
    }
    const crud = (k, sortFn) => ({
      list: async () => clone(db[k]).sort(sortFn),
      save: async o => {
        if (o.id) { const i = db[k].findIndex(x => x.id === o.id); db[k][i] = { ...db[k][i], ...o }; save(); return clone(db[k][i]); }
        const n = { id: uuid(), criado_em: now(), ...o }; db[k].push(n); save(); return clone(n);
      },
      remove: async id => {
        if (k === 'contas' && db.lanc.some(l => l.conta_id === id || l.conta_destino_id === id)) throw new Error('violates foreign key constraint');
        db[k] = db[k].filter(x => x.id !== id);
        if (k === 'cats') { db.cats = db.cats.filter(x => x.pai_id !== id); db.lanc.forEach(l => { if (l.categoria_id === id) l.categoria_id = null; }); }
        if (k === 'fixas') db.lanc.forEach(l => { if (l.fixa_id === id) l.fixa_id = null; });
        save();
      }
    });
    const byOrd = (a, b) => (a.ordem - b.ordem) || String(a.nome).localeCompare(b.nome);
    const sortLanc = (a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em);
    return {
      demo: true,
      async session() { return { id: 'demo', email: 'demonstracao@local' }; },
      onAuth() {},
      async signIn() { return { id: 'demo' }; },
      async signOut() { localStorage.removeItem(KEY); location.reload(); },
      conta: { async pode() { return true; }, async apagar(email, senha, passo) { passo('Apagando a conta…'); localStorage.removeItem(KEY); } },
      avisos: { async pode() { return true; }, async este() { return store.get('fin_demo_aviso', null); }, async ligar(o) { const a = { id: 'demo', hora: o.hora, valores: o.valores }; store.set('fin_demo_aviso', a); return a; }, async mudar(id, o) { store.set('fin_demo_aviso', { ...store.get('fin_demo_aviso', {}), ...o }); }, async desligar() { localStorage.removeItem('fin_demo_aviso'); }, async teste() { return { ok: true }; } },
      async resetPw() {}, async updatePw() {},
      async seed() {},
      async gerarFixas(ate) {
        let n = 0;
        db.fixas.filter(f => f.ativa).forEach(f => {
          const ult = mesDe(f.fim && f.fim < ate ? f.fim : ate);
          let m = mesDe(f.inicio);
          if (f.gerada_ate) { const prox = addMeses(mesDe(f.gerada_ate), 1); if (prox > m) m = prox; }
          while (m <= ult) {
            const { fim } = mesRange(m);
            const dt = `${m}-${pad(Math.min(f.dia_vencimento, Number(fim.slice(8))))}`;
            const comp = `${m}-01`;
            if (dt >= f.inicio && (!f.fim || dt <= f.fim) && !db.lanc.some(l => l.fixa_id === f.id && l.competencia === comp)) {
              db.lanc.push({ id: uuid(), tipo: f.tipo, valor: f.valor, data: dt, descricao: f.descricao, observacao: null, conta_id: f.conta_id, conta_destino_id: null, categoria_id: f.categoria_id, pago: dt < hoje() && f.debito_auto, etiquetas: [], comprovante_path: null, fixa_id: f.id, competencia: comp, origem: 'fixa', criado_em: now() });
              n++;
            }
            f.gerada_ate = comp; m = addMeses(m, 1);
          }
        });
        save(); return n;
      },
      contas: crud('contas', byOrd),
      cats: crud('cats', byOrd),
      fixas: crud('fixas', (a, b) => a.dia_vencimento - b.dia_vencimento),
      cartoes: crud('cartoes', byOrd),
      meta: { async get(k) { return clone((db.meta || {})[k] ?? null); }, async set(k, v) { db.meta = db.meta || {}; db.meta[k] = clone(v); save(); } },
      async saldos() {
        const r = {};
        db.contas.forEach(c => {
          let s = Number(c.saldo_inicial);
          db.lanc.forEach(l => {
            if (!l.pago || l.data < c.data_saldo_inicial) return;
            if (l.conta_id === c.id) s += l.tipo === 'receita' ? l.valor : -l.valor;
            else if (l.conta_destino_id === c.id && l.tipo === 'transferencia') s += l.valor;
          });
          r[c.id] = Math.round(s * 100) / 100;
        });
        return r;
      },
      lanc: {
        range: async (ini, fim) => clone(db.lanc.filter(l => l.data >= ini && l.data <= fim)).sort(sortLanc),
        pendentes: async ate => clone(db.lanc.filter(l => !l.pago && l.data <= ate)).sort((a, b) => a.data.localeCompare(b.data)),
        uso: async desde => { const m = {}; db.lanc.filter(l => l.data >= desde && l.categoria_id).forEach(l => { m[l.categoria_id] = (m[l.categoria_id] || 0) + 1; }); return m; },
        busca: async t => { const s = t.toLowerCase(); return clone(db.lanc.filter(l => (l.descricao || '').toLowerCase().includes(s) || (l.observacao || '').toLowerCase().includes(s))).sort(sortLanc).slice(0, 200); },
        porFixa: async id => clone(db.lanc.filter(l => l.fixa_id === id)).sort(sortLanc),
        porEtiqueta: async tag => clone(db.lanc.filter(l => (l.etiquetas || []).includes(tag))).sort(sortLanc),
        todos: async () => clone(db.lanc).sort((a, b) => a.data.localeCompare(b.data)),
        totaisCategorias: async ids => db.lanc.filter(l => l.pago && ids.includes(l.categoria_id)).reduce((t, l) => { if (l.tipo === 'receita') t.rec += +l.valor; else if (l.tipo === 'despesa') t.desp += +l.valor; return t; }, { rec: 0, desp: 0 }),
        dicionario: async () => clone(db.lanc.filter(l => l.descricao)).sort(sortLanc).slice(0, 3000).map(({ descricao, categoria_id, conta_id, tipo }) => ({ descricao, categoria_id, conta_id, tipo })),
        save: async o => {
          if (o.id) { const i = db.lanc.findIndex(x => x.id === o.id); db.lanc[i] = { ...db.lanc[i], ...o }; save(); return clone(db.lanc[i]); }
          const n = { id: uuid(), criado_em: now(), observacao: null, etiquetas: [], fixa_id: null, competencia: null, origem: 'manual', ...o }; db.lanc.push(n); save(); return clone(n);
        },
        remove: async id => { db.lanc = db.lanc.filter(x => x.id !== id); save(); },
        marcarPagos: async (ids, pago) => { db.lanc.forEach(l => { if (ids.includes(l.id)) l.pago = pago; }); save(); },
        get: async id => clone(db.lanc.find(l => l.id === id)),
        atualizarFuturosDaFixa: async (fid, patch, desde) => { db.lanc.forEach(l => { if (l.fixa_id === fid && !l.pago && l.data >= desde) Object.assign(l, patch); }); save(); },
        apagarFuturosDaFixa: async (fid, desde) => { db.lanc = db.lanc.filter(l => !(l.fixa_id === fid && !l.pago && l.data >= desde)); save(); }
      },
      comprovante: {
        async upload(file) { const p = 'demo/' + uuid(); fotos[p] = URL.createObjectURL(file); return p; },
        async url(p) { return fotos[p] || ''; },
        async remove() {}
      },
      figurinha: {
        async upload(b) { const p = 'demo/fig-' + uuid(); fotos[p] = URL.createObjectURL(b); return p; },
        async urls(ps) { return ps.map(p => ({ path: p, signedUrl: fotos[p] || '' })); },
        async remove() {}
      },
      link: {
        async meus() { return clone(db.links || []); },
        async publicar(proj, amostra, cheio) { const ls = db.links = db.links || []; let l = ls.find(x => x.proj === proj); if (!l) ls.push(l = { slug: uuid().replace(/-/g, '').slice(0, 12), proj }); Object.assign(l, clone({ amostra, cheio })); save(); return clone(l); },
        async parar(slug) { db.links = db.links.filter(x => x.slug !== slug); save(); },
        async amostra(slug) { const l = (db.links || []).find(x => x.slug === slug); return l ? clone(l.amostra) : null; },
        async cheio(slug) { const l = (db.links || []).find(x => x.slug === slug); return l ? clone({ amostra: l.amostra, cheio: l.cheio }) : null; }
      },
      roteiro: (() => { // no exemplo, a outra pessoa é o "Léo" e entra sozinha logo depois do convite
        const R = () => (db.rots = db.rots || []), acha = id => R().find(r => r.id === id), it = id => R().flatMap(r => r.itens).find(x => x.id === id);
        const linha = (x, quem) => ({ d: null, pe: null, h: '', n: '', ln: '', tel: '', fz: false, re: false, ref: null, ...x, id: uuid(), criado_por: quem, quer: [quem] });
        return {
          async meus() { return clone(R().map(({ itens, ...r }) => ({ ...r, eu: 'eu' }))); },
          async itens(id) { return clone((acha(id) || { itens: [] }).itens); },
          async criar(o) { let r = R().find(x => x.proj === o.proj && x.dono === 'eu'); if (!r) { r = { id: uuid(), dono: 'eu', proj: o.proj, nome: o.nome, para: o.para, ini: o.ini, fim: o.fim, cod: 'A1B2C3D4', membros: [{ user_id: 'eu', nome: o.meu }], itens: [] }; R().push(r); save(); } return clone(r); },
          async entrar(cod, meu) { if (String(cod).length < 6) throw new Error('Código não encontrado'); const d = addDays(hoje(), 40), r = { id: uuid(), dono: 'bia', proj: 'x', nome: 'Natal a dois', para: 'Natal', ini: d, fim: addDays(d, 3), cod: '', membros: [{ user_id: 'bia', nome: 'Bia (exemplo)' }, { user_id: 'eu', nome: meu }], itens: [] }; r.itens.push(linha({ t: 'Ida: Passagem de avião', d, h: '08:10', ref: 'r:x:a' }, 'bia'), linha({ t: 'Passeio de camelo', d: addDays(d, 1), pe: 1, n: 'Fica nas dunas' }, 'bia')); R().push(r); save(); return clone(r); },
          async codigo(id) { return acha(id).cod; },
          async dados(id, o) { Object.assign(acha(id), o); save(); },
          async incluir(id, ls) { acha(id).itens.push(...ls.map(x => linha(x, 'eu'))); save(); },
          async mudar(i, o) { Object.assign(it(i), o); save(); },
          async tirar(ids) { R().forEach(r => { r.itens = r.itens.filter(x => !ids.includes(x.id)); }); save(); },
          async quero(i, sim) { const x = it(i); x.quer = x.quer.filter(u => u !== 'eu').concat(sim ? ['eu'] : []); save(); return x.quer; },
          async tirarPessoa(id, quem) { const r = acha(id); if (quem === 'eu') db.rots = R().filter(x => x !== r); else r.membros = r.membros.filter(m => m.user_id !== quem); save(); },
          async apagar(id) { db.rots = R().filter(r => r.id !== id); save(); },
          async demoEntra(id) { const r = acha(id); if (r && r.membros.length < 2) { r.membros.push({ user_id: 'leo', nome: 'Léo (exemplo)' }); r.itens.push(linha({ t: 'Passeio de camelo', d: r.ini || null, pe: 1, n: 'Vi no Instagram' }, 'leo')); save(); } }
        };
      })(),
      casa: {
        async minha() { if (!db.casa) return null; const eu = db.casa.membros[0]; return clone({ ...db.casa, eu }); },
        async criar(nome, meu) { const parc = { casa_id: 'demo-casa', user_id: 'demo-parc', nome: 'Ludmilla (exemplo)', cats: [] }; db.casa = { id: 'demo-casa', nome: nome || 'Nossa casa', codigo: 'K7P2QX', membros: [{ casa_id: 'demo-casa', user_id: 'demo-eu', nome: meu || 'Eu', cats: [] }] }; db.casaParc = parc; save(); return clone(db.casa); },
        async entrar(cod, meu) { await this.criar('Nossa casa', meu); db.casa.membros.push(db.casaParc); save(); return clone(db.casa); },
        async gastos(casa, ini, fim) {
          if (!db.casa) return [];
          const eu = db.casa.membros[0], cm = Object.fromEntries(db.cats.map(c => [c.id, c]));
          const auto = l => { const c = cm[l.categoria_id]; return !!c && (eu.cats.includes(c.id) || (c.pai_id && eu.cats.includes(c.pai_id))); };
          const rot = c => !c ? 'A classificar' : c.pai_id && cm[c.pai_id] ? cm[c.pai_id].nome + ' › ' + c.nome : c.nome;
          const meus = db.lanc.filter(l => l.tipo === 'despesa' && l.data >= ini && l.data <= fim && !(l.etiquetas || []).includes('nao-casa') && ((l.etiquetas || []).includes('casa') || auto(l)))
            .map(l => ({ id: l.id, user_id: 'demo-eu', quem: eu.nome, data: l.data, valor: +l.valor, descricao: l.descricao, categoria: rot(cm[l.categoria_id]), icone: (cm[l.categoria_id] || {}).icone || '🏷️', pago: l.pago, meu: true }));
          if (db.casa.membros.length < 2) return meus;
          const [y, m] = ini.split('-'), d = n => `${y}-${m}-${pad(Math.min(n, +fim.slice(8)))}`;
          const parc = [[5, 'Condomínio', 743, 'Moradia › Condomínio', '🏢', true], [9, 'Supermercado', 386.4, 'Alimentação › Supermercado', '🛒', true], [11, 'Cemig', 96.2, 'Moradia › Energia', '💡', true], [22, 'Feira', 84, 'Alimentação › Supermercado', '🛒', false]]
            .map(([dd, desc, v, cat, ic, pg], i) => ({ id: 'demo-p' + i, user_id: 'demo-parc', quem: db.casa.membros[1].nome, data: d(dd), valor: v, descricao: desc, categoria: cat, icone: ic, pago: pg && d(dd) <= hoje(), meu: false }));
          return [...meus, ...parc].sort((a, b) => b.data.localeCompare(a.data));
        },
        async salvarEu(casa, patch) { Object.assign(db.casa.membros[0], patch); save(); },
        async sair() { db.casa = null; save(); }
      },
      banco: {
        async pode() { return true; },
        async sync() { db.banco = demoBanco(); save(); return { ok: true, itens: [{ banco: 'Itaú', contas: 2, movimentos: db.banco.movs.length }] }; },
        async contas() { return clone((db.banco || {}).contas || []); },
        async pendentes(desde) { return clone(((db.banco || {}).movs || []).filter(m => !m.conferido && m.data >= desde)); },
        async doCartao(accs, desde) { return clone(((db.banco || {}).movs || []).filter(m => accs.includes(m.account_id) && m.data >= desde)); },
        async marcar(txs, v) { ((db.banco || {}).movs || []).forEach(m => { if (txs.includes(m.tx_id)) m.conferido = v; }); save(); },
        async ligar(acc, conta) { ((db.banco || {}).contas || []).forEach(c => { if (c.account_id === acc) c.conta_id = conta || null; }); save(); }
      }
    };
    function demoBanco() {
      const itau = db.contas.find(c => c.nome === 'Itaú'), h = hoje(), movs = [];
      db.lanc.filter(l => l.pago && l.data <= h && l.data >= addDays(h, -30) && (l.conta_id === itau.id || l.conta_destino_id === itau.id) && !(l.etiquetas || []).some(t => /^cartao-/.test(t)))
        .forEach(l => movs.push({ tx_id: 'd-' + l.id, account_id: 'demo-itau', data: l.data, descricao: (l.descricao || '').toUpperCase(), valor: +l.valor, tipo: l.tipo === 'receita' || l.conta_destino_id === itau.id ? 'entrada' : 'saida' }));
      [[-1, 'PIX ENVIADO PADARIA PAO QUENTE', 18.5, 'saida'], [-5, 'NETFLIX.COM', 44.9, 'saida'], [-6, 'RENDIMENTO POUPANCA', 0.42, 'entrada'], [-9, 'PAG FATURA PLATINUM', 584.2, 'saida'], [6, 'CONSORCIO AGENDADO', 605.91, 'saida'], [-4, 'TED RECEBIDA', 1331.02, 'entrada'], [-4, 'TED ENVIADA', 1331.02, 'saida']]
        .forEach(([d, t, v, k], i) => movs.push({ tx_id: 'd-n' + i, account_id: 'demo-itau', data: addDays(h, d), descricao: t, valor: v, tipo: k }));
      const pl = db.cartoes && db.cartoes.find(c => c.etiqueta === 'cartao-platinum');
      if (pl) {
        const C = (d, t, v, k = 'saida', dados = {}) => movs.push({ tx_id: 'd-c' + movs.length, account_id: 'demo-plat', data: addDays(h, d), descricao: t, valor: v, tipo: k, dados });
        C(-1, 'IFD*PIZZARIA DO BAIRROBELO HORIZONTBRA', 62.9); C(-2, 'DROGARIA CENTRALBELO HORIZONTBRA', 31.4);
        C(-3, 'ANTHROPICSAN FRANCISCOUSA', 10, 'saida', { moeda: 'USD', valor_real: 60 }); C(-3, 'IOF INTERNACIONAL - ANTHROPICSAN FRANCISCOUSA', 2.1);
        C(-4, 'LOJA DE TENISSAO PAULOBRA01/03', 99.9, 'saida', { parcela: 1, parcelas: 3 }); C(26, 'LOJA DE TENISSAO PAULOBRA02/03', 99.9, 'saida', { parcela: 2, parcelas: 3 }); C(56, 'LOJA DE TENISSAO PAULOBRA03/03', 99.9, 'saida', { parcela: 3, parcelas: 3 });
        C(-5, 'PAGAMENTO COM SALDO', 584.2, 'entrada');
      }
      return { contas: [
        { account_id: 'demo-itau', item_id: 'demo', banco: 'MeuPluggy', nome: 'itau', tipo: 'BANK', final: '4521', saldo: 412.63, conta_id: null, atualizado_em: new Date().toISOString() },
        { account_id: 'demo-plat', item_id: 'demo', banco: 'MeuPluggy', nome: 'ITAU MASTERCARD PLATINUM', tipo: 'CREDIT', final: '9927', saldo: 584.2, dados: { limite: 6000, disponivel: 5415.8, vence: addDays(h, 5) }, conta_id: null, atualizado_em: new Date().toISOString() }
      ], movs };
    }
  }

  // =====================================================================
  // v2.72 Sem internet: guarda no aparelho a última leitura e os lançamentos feitos sem sinal
  // =====================================================================
  const MSG_REDE = 'sem internet, confira a conexão';
  const erroRede = () => Object.assign(new Error(MSG_REDE), { semRede: true });
  const ehRede = e => !!e && (e.semRede === true || String(e.message || e).includes(MSG_REDE));
  const comPrazo = (p, ms) => { let t; return Promise.race([p, new Promise((_, nao) => { t = setTimeout(() => nao(erroRede()), ms); })]).finally(() => clearTimeout(t)); };
  // caixinha do navegador (IndexedDB): um pacote por pessoa. Se o navegador não deixar, o app segue como antes.
  const caixinha = (() => {
    let db = null;
    const abre = () => db || (db = new Promise((ok, nao) => { const r = indexedDB.open('bichim-aparelho', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error); }).catch(e => { db = null; throw e; }));
    const faz = async (modo, fn) => { const d = await abre(); return new Promise((ok, nao) => { const t = d.transaction('kv', modo), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => nao(t.error); }); };
    return { get: k => faz('readonly', s => s.get(k)), set: (k, v) => faz('readwrite', s => s.put(v, k)), del: k => faz('readwrite', s => s.delete(k)) };
  })();
  function comMemoria(b) {
    const copia = v => v == null ? v : JSON.parse(JSON.stringify(v)), igual = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
    const N = { fora: false, t: 0, visto: 0, enviando: false, velho: false, aoMudar: () => {} };
    let M = null, dono = null, abrindo = null, tmr = null;
    const velhas = new Set(); // configurações que vieram da memória: só podem ser gravadas se o servidor ainda estiver igual

    // ---- sinal
    const voltou = () => { N.visto = Date.now(); if (N.fora) { N.fora = false; N.aoMudar(); } };
    const caiu = () => { N.t = Date.now(); N.visto = 0; if (!N.fora) { N.fora = true; N.aoMudar(); } };
    const semSinal = () => (N.fora ? Date.now() - N.t < 15000 || navigator.onLine === false : navigator.onLine === false && Date.now() - N.visto > 60000);

    // ---- memória
    async function mem() {
      const u = b.uid(); if (M && dono === u) return M;
      if (!abrindo || abrindo.u !== u) { const p = (async () => { let x = null; if (u) try { x = await caixinha.get(u); } catch (e) { console.warn('memória', e); } if (b.uid() === u) { M = x || { k: {}, l: {}, per: [], pend: '', ts: 0 }; dono = u; velhas.clear(); } return M; })(); p.u = u; abrindo = p; }
      return abrindo;
    }
    const grava = () => { clearTimeout(tmr); const u = dono, x = M; if (!u || !x) return; tmr = setTimeout(() => { if (M === x) caixinha.set(u, x).catch(e => console.warn('memória', e)); }, 400); };
    // busca no servidor; se não houver sinal, devolve o que o aparelho lembra
    async function ler(fn, lembrar, guardar) {
      const x = await mem(), tem = lembrar(x);
      const daMemoria = e => { if (tem === undefined) throw e; N.velho = true; return copia(lembrar(x)); };
      if (semSinal()) { if (!N.fora) caiu(); return daMemoria(erroRede()); }
      let v;
      try { v = await (tem === undefined ? fn() : comPrazo(fn(), 7000)); } catch (e) { if (!ehRede(e)) throw e; caiu(); return daMemoria(e); }
      voltou(); if (M === x) { guardar(x, copia(v)); grava(); }
      return v;
    }
    const nome = (k, fn) => ler(fn, x => x.k[k], (x, v) => { x.k[k] = v ?? null; });
    // quem grava exige sinal, e o que foi lido da memória não passa por cima do que mudou em outro aparelho
    const gravar = async fn => { if (semSinal()) throw erroRede(); try { const r = await fn(); voltou(); return r; } catch (e) { if (ehRede(e)) caiu(); throw e; } };

    // ---- fila: fica no localStorage, que grava na hora, mesmo se o app fechar em seguida
    const chave = () => 'fin_fila_' + b.uid();
    const fila = () => (b.uid() && store.get(chave(), [])) || [];
    const filaGrava = l => { if (l.length) localStorage.setItem(chave(), JSON.stringify(l)); else localStorage.removeItem(chave()); N.aoMudar(); };
    const linha = x => ({ user_id: b.uid(), observacao: null, etiquetas: [], fixa_id: null, competencia: null, origem: 'manual', hash_importacao: null, comprovante_path: null, criado_em: x.em, ...x.p, _fila: true, ...(x.erro ? { _erro: x.erro } : {}) });
    const junta = (l, ok, ordem) => { const ja = new Set(l.map(x => x.id)), mais = fila().map(linha).filter(x => !ja.has(x.id) && ok(x)); return mais.length ? [...l, ...mais].sort(ordem) : l; };
    const desc = (x, y) => y.data.localeCompare(x.data) || String(y.criado_em).localeCompare(String(x.criado_em)), asc = (x, y) => x.data.localeCompare(y.data);
    const conta1 = (saldos, contas, l, sinal = 1) => { // o que um lançamento pago faz no saldo (mesma conta que o banco faz)
      if (!l.pago) return; const poe = (id, v) => { const c = (contas || []).find(y => y.id === id); if (c && id in saldos && l.data >= c.data_saldo_inicial) saldos[id] = Math.round((saldos[id] + v * sinal) * 100) / 100; };
      poe(l.conta_id, l.tipo === 'receita' ? +l.valor : -l.valor); if (l.tipo === 'transferencia') poe(l.conta_destino_id, +l.valor);
    };
    // já está no servidor: entra na memória, para não sumir se o sinal cair antes da próxima leitura
    const entrou = async l => { const x = await mem(); if (x.l[l.id]) return; x.l[l.id] = copia(l); if (x.k.saldos) conta1(x.k.saldos, x.k.contas, l); grava(); };

    // ---- lançamentos por período
    const cobre = (x, ini, fim) => { const h = hoje(); if (ini > h) return x.per.length > 0; const f = fim < h ? fim : h; return x.per.some(([de, ate]) => de <= ini && (ate >= f || ate >= x.dia)); };
    const somaPer = (x, ini, fim) => { const l = [...x.per, [ini, fim]].sort((p, q) => p[0].localeCompare(q[0])), out = []; l.forEach(p => { const u = out[out.length - 1]; if (u && p[0] <= addDays(u[1], 1)) { if (p[1] > u[1]) u[1] = p[1]; } else out.push([...p]); }); x.per = out; x.dia = hoje(); };
    // o servidor manda no máximo 1.000 linhas: uma resposta desse tamanho pode estar cortada, então ela só acrescenta
    const troca = (x, sai, v) => { Object.keys(x.l).forEach(id => { if (sai(x.l[id])) delete x.l[id]; }); v.forEach(l => { x.l[l.id] = l; }); };
    const L = {
      ...b.lanc,
      range: async (ini, fim) => junta(await ler(() => b.lanc.range(ini, fim), x => cobre(x, ini, fim) ? Object.values(x.l).filter(l => l.data >= ini && l.data <= fim).sort(desc) : undefined, (x, v) => { if (v.length >= 1000) return troca(x, () => false, v); troca(x, l => l.data >= ini && l.data <= fim, v); somaPer(x, ini, fim); }), l => l.data >= ini && l.data <= fim, desc),
      pendentes: async ate => junta(await ler(() => b.lanc.pendentes(ate), x => x.pend ? Object.values(x.l).filter(l => !l.pago && l.data <= ate).sort(asc) : undefined, (x, v) => { troca(x, l => v.length < 1000 && !l.pago && l.data <= ate, v); if (ate > x.pend) x.pend = ate; }), l => !l.pago && l.data <= ate, asc),
      uso: desde => nome('uso', () => b.lanc.uso(desde)),
      dicionario: () => nome('dic', () => b.lanc.dicionario()),
      porFixa: id => nome('fixa:' + id, () => b.lanc.porFixa(id)),
      porEtiqueta: async tag => junta(await nome('tag:' + tag, () => b.lanc.porEtiqueta(tag)), l => (l.etiquetas || []).includes(tag), desc),
      busca: async t => { const s = t.toLowerCase(); return junta(await gravar(() => b.lanc.busca(t)), l => `${l.descricao || ''} ${l.observacao || ''}`.toLowerCase().includes(s), desc); },
      todos: async () => junta(await gravar(() => b.lanc.todos()), () => true, asc),
      async totaisCategorias(ids) { const r = { ...(await nome('totais', () => b.lanc.totaisCategorias(ids))) }; fila().forEach(({ p }) => { if (p.pago && ids.includes(p.categoria_id)) { if (p.tipo === 'receita') r.rec += +p.valor; else if (p.tipo === 'despesa') r.desp += +p.valor; } }); return r; },
      get: async id => { const f = fila().find(x => x.p.id === id); return f ? linha(f) : ler(() => b.lanc.get(id), x => x.l[id], (x, v) => { x.l[id] = v; }); },
      // lançamento novo do "+": vai para o servidor ou, sem sinal, para a fila. item = pagamento de um item de projeto, para acertar o A pagar depois
      async guardar(o, item) {
        const p = { ...o, id: uuid() };
        if (!semSinal()) try { const l = await comPrazo(b.lanc.novo(p), 10000); voltou(); await entrou(l); return l; } catch (e) { if (!ehRede(e)) throw e; }
        caiu(); const x = { p, em: new Date().toISOString(), ...(item ? { item } : {}) };
        try { filaGrava([...fila(), x]); } catch (e) { throw new Error('sem internet e sem espaço neste aparelho. Anote o gasto e lance depois'); }
        try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
        return linha(x);
      },
      async save(o) {
        const { _fila, _erro, ...r } = o, l = fila(), i = r.id ? l.findIndex(x => x.p.id === r.id) : -1;
        if (i < 0) return gravar(() => b.lanc.save(r));
        l[i] = { ...l[i], p: { ...l[i].p, ...r } }; delete l[i].erro; filaGrava(l); enviar(); return linha(l[i]);
      },
      async remove(id) { const l = fila(), i = l.findIndex(x => x.p.id === id); if (i < 0) return gravar(() => b.lanc.remove(id)); l.splice(i, 1); filaGrava(l); },
      async marcarPagos(ids, pago) { const l = fila(), meus = new Set(l.filter(x => ids.includes(x.p.id)).map(x => x.p.id)), resto = ids.filter(i => !meus.has(i)); if (resto.length) await gravar(() => b.lanc.marcarPagos(resto, pago)); if (meus.size) filaGrava(fila().map(x => meus.has(x.p.id) ? { ...x, p: { ...x.p, pago } } : x)); },
      atualizarFuturosDaFixa: (...a) => gravar(() => b.lanc.atualizarFuturosDaFixa(...a)),
      apagarFuturosDaFixa: (...a) => gravar(() => b.lanc.apagarFuturosDaFixa(...a))
    };

    // uma vez por dia, com calma, lembra os meses que as telas de categoria e de mês costumam abrir
    async function aquecer() {
      const x = M; if (!x || N.fora || x.quente === hoje()) return; x.quente = hoje();
      try { for (let i = -6; i <= 3; i++) { const { ini, fim } = mesRange(addMeses(mesDe(hoje()), i)); if (M !== x || N.fora) throw erroRede(); await L.range(ini, fim); } } catch (e) { x.quente = ''; }
    }

    // ---- envio: um por vez, na ordem. O número (id) nasce no aparelho, então repetir nunca duplica
    let emCurso = null;
    const tranca = fn => navigator.locks && navigator.locks.request ? navigator.locks.request('bichim-fila', fn) : fn(); // duas abas abertas não enviam juntas
    async function envia() {
      const foram = [];
      for (const x of fila()) {
        const id = x.p.id; let l = null; if (!fila().some(y => y.p.id === id)) continue; // outra aba já mandou, ou a pessoa apagou
        try { l = await comPrazo(b.lanc.novo(x.p), 15000); }
        catch (e) {
          if (ehRede(e)) { caiu(); break; }
          if (/^PGRST30/.test(e.code || '')) break; // login se renovando: tenta na próxima
          if (e.code === '23505') { try { l = await b.lanc.get(id); } catch (y) { break; } } // já tinha chegado; só a resposta se perdeu
          else { filaGrava(fila().map(y => y.p.id === id ? { ...y, erro: e.message || String(e) } : y)); continue; }
        }
        const agora = fila().find(y => y.p.id === id);
        try { // mexeram nele enquanto ia: o servidor fica igual ao aparelho
          if (!agora) { await b.lanc.remove(id); continue; }
          if (!igual(agora.p, x.p) || l.valor != x.p.valor || l.pago !== x.p.pago) l = await b.lanc.save(agora.p);
        } catch (e) { if (ehRede(e)) caiu(); break; }
        await entrou(l); filaGrava(fila().filter(y => y.p.id !== id)); foram.push(x);
      }
      return foram;
    }
    function enviar() {
      if (emCurso) return emCurso; if (!b.uid() || !fila().length) return Promise.resolve([]);
      N.enviando = true; N.aoMudar();
      return emCurso = Promise.resolve(tranca(envia)).then(async f => { if (f.length) { voltou(); if (N.aoEnviar) await N.aoEnviar(f); } return f; }).catch(e => { console.warn('fila', e); return []; }).finally(() => { emCurso = null; N.enviando = false; N.aoMudar(); });
    }

    const lista = (k, c) => ({ list: () => nome(k, () => c.list()), save: o => gravar(() => c.save(o)), remove: id => gravar(() => c.remove(id)) });
    return {
      ...b, lanc: L,
      contas: lista('contas', b.contas), cats: lista('cats', b.cats), fixas: lista('fixas', b.fixas), cartoes: lista('cartoes', b.cartoes),
      gerarFixas: ate => gravar(() => b.gerarFixas(ate)), seed: () => gravar(() => b.seed()),
      async session() { const u = await b.session(); if (u && b.semLogin) caiu(); return u; },
      async saldos() { const r = { ...(await nome('saldos', () => b.saldos())) }, c = (await mem()).k.contas; fila().forEach(x => conta1(r, c, x.p)); return r; },
      meta: {
        async get(k) {
          let novo = false; const v = await ler(() => b.meta.get(k), x => x.k['m:' + k], (x, z) => { novo = true; x.k['m:' + k] = z ?? null; });
          if (novo) velhas.delete(k); else velhas.add(k); return v;
        },
        set: (k, v) => gravar(async () => {
          const x = await mem();
          if (velhas.has(k)) { const la = await b.meta.get(k); if (!igual(la, x.k['m:' + k])) { x.k['m:' + k] = la ?? null; velhas.delete(k); grava(); throw new Error('isto mudou em outro aparelho. Atualize a tela e tente de novo'); } velhas.delete(k); }
          const r = await b.meta.set(k, v); x.k['m:' + k] = copia(v) ?? null; grava(); return r;
        })
      },
      casa: { ...b.casa, minha: () => nome('casa', () => b.casa.minha()) },
      link: { ...b.link, meus: () => nome('links', () => b.link.meus()) },
      roteiro: { ...b.roteiro, meus: () => nome('rots', () => b.roteiro.meus()) },
      conta: { ...b.conta, async apagar(...a) { const u = b.uid(); await b.conta.apagar(...a); clearTimeout(tmr); M = null; localStorage.removeItem('fin_fila_' + u); await caixinha.del(u).catch(() => {}); } },
      async signOut() { const u = b.uid(); clearTimeout(tmr); M = null; dono = null; abrindo = null; if (u) await caixinha.del(u).catch(() => {}); return b.signOut(); },
      net: {
        get fora() { return N.fora || semSinal(); }, get velho() { return N.velho; }, set velho(v) { N.velho = v; }, get enviando() { return N.enviando; }, get ts() { return M ? M.ts : 0; },
        fila, enviar, caiu,
        set aoMudar(f) { N.aoMudar = f; }, set aoEnviar(f) { N.aoEnviar = f; },
        async sinal() { const ok = await b.sinal(); if (ok) voltou(); else caiu(); return ok; },
        completo() { if (!M || N.velho) return; M.ts = Date.now(); grava(); if (M.quente !== hoje()) setTimeout(aquecer, 2500); },
        esquecer() { clearTimeout(tmr); const u = dono; M = null; dono = null; abrindo = null; if (u) caixinha.del(u).catch(() => {}); } // saiu da conta: a cópia dos dados some deste aparelho; a fila espera a pessoa voltar
      }
    };
  }

  const api = DEMO ? demoBackend() : comMemoria(supaBackend());
  { const lista = api.cats.list; api.cats.list = async (...a) => iconesSub(await lista(...a)); }

  // =====================================================================
  // Estado
  // =====================================================================
  const S = {
    user: null, view: 'painel', ready: false,
    contas: [], cats: [], fixas: [], saldos: {}, atual: [], pend: [], uso: {},
    mes: mesDe(hoje()), lancMes: null, filtro: 'todos', filtroConta: null, filtroCat: null, busca: '', buscaRes: null,
    caixa: store.get('fin_caixa', 'pessoal'), obraTot: { rec: 0, desp: 0 }, dic: [],
    recovery: false
  };
  const catMap = () => Object.fromEntries(S.cats.map(c => [c.id, c]));
  const contaMap = () => Object.fromEntries(S.contas.map(c => [c.id, c]));
  const topCat = (c, m = catMap()) => (c && c.pai_id ? m[c.pai_id] || c : c);
  const catLabel = (id, m = catMap()) => { const c = m[id]; if (!c) return 'A classificar'; const p = c.pai_id ? m[c.pai_id] : null; return p ? `${p.nome} › ${c.nome}` : c.nome; };
  const catVisual = (id, m = catMap()) => { const c = m[id]; if (!c) return { icone: '❓', cor: '#94a3b8' }; const t = topCat(c, m); return { icone: c.icone || t.icone, cor: t.cor }; };
  const isAClassificar = (l, m = catMap()) => l.tipo !== 'transferencia' && (!l.categoria_id || m[l.categoria_id]?.nome === 'A classificar');
  const isNeutro = (l, m = catMap()) => { const c = m[l.categoria_id]; return c && topCat(c, m).tipo === 'neutro'; };
  // acerto de saldo (etiqueta "acerto"): mexe nos saldos, mas nunca conta como gasto ou renda, nem na Obra
  const isAjuste = l => (l.etiquetas || []).includes('acerto');
  // v2.46: diversão = tudo que está em Lazer (bares, saídas, passeios, viagens…)
  const ehDiversao = (c, m = catMap()) => { const t = topCat(c, m); return !!t && /lazer|divers|entreten/i.test(t.nome); };
  // Caixa da obra = categoria "Caixa da obra" e suas subcategorias. O resto é pessoal.
  // v2.35: CONTROLE SEPARADO (meta "controle" = { nome, curto, ic, contas: [ids], cat }). Sem meta = jeito antigo (Caixa da obra + contas do config), mesmos números.
  const ctrlCat = () => { const m = S.controle; return (m && m.cat && S.cats.find(c => c.id === m.cat)) || S.cats.find(c => !c.pai_id && c.nome === ((m && m.nome) || 'Caixa da obra')) || null; };
  function ctrl() {
    const m = S.controle || {}, nome = m.nome || 'Caixa da obra';
    return { nome, curto: m.curto || (/^caixa d[ao] /i.test(nome) ? nome.replace(/^caixa d[ao] /i, '').replace(/^./, x => x.toUpperCase()) : nome), ic: m.ic || '🏗️', cat: ctrlCat(), contas: Array.isArray(m.contas) ? m.contas : null };
  }
  const CX = () => ctrl().nome, CXc = () => ctrl().curto, CXi = () => ctrl().ic;
  const CTRL_SUG = [
    [/obra|reforma|constru/i, ['Material de construção', 'Mão de obra', 'Ferramentas e equipamentos', 'Frete e transporte', 'Alimentação da equipe', 'Contas e taxas', 'Outros']],
    [/esposa|marido|mulher|namorad|c[oô]njuge/i, ['Roupas e acessórios', 'Beleza e salão', 'Saúde', 'Lazer', 'Outros']],
    [/filh|crian|beb[eê]/i, ['Escola e cursos', 'Roupas', 'Saúde', 'Lazer e brinquedos', 'Mesada', 'Outros']],
    [/empresa|neg[oó]cio|loja|mei/i, ['Mercadoria', 'Impostos', 'Funcionários', 'Aluguel e contas', 'Marketing', 'Outros']],
    [/./, ['Compras', 'Contas', 'Saúde', 'Lazer', 'Outros']]
  ];
  const ICONE_PARTE = { 'Material de construção': '🧱', 'Mão de obra': '👷', 'Ferramentas e equipamentos': '🔧', 'Frete e transporte': '🚚', 'Alimentação da equipe': '🍱', 'Contas e taxas': '🧾', 'Outros': '📦', 'Roupas e acessórios': '👗', 'Beleza e salão': '💅', 'Saúde': '💊', 'Lazer': '🎉', 'Escola e cursos': '🎒', 'Roupas': '👕', 'Lazer e brinquedos': '🧸', 'Mesada': '💵', 'Mercadoria': '📦', 'Impostos': '🧾', 'Funcionários': '👥', 'Aluguel e contas': '🏢', 'Marketing': '📣', 'Compras': '🛍️', 'Contas': '🧾' };
  const ctrlSug = nome => CTRL_SUG.find(([re]) => re.test(nome))[1];
  const obraIds = () => { const top = ctrlCat(); return top ? new Set([top.id, ...S.cats.filter(c => c.pai_id === top.id).map(c => c.id)]) : new Set(); };
  const isObra = (l, ids = obraIds()) => ids.has(l.categoria_id);
  // A partir do corte, gasto da obra pago com conta/cartão pessoal (e o reembolso dele) mexe no SEU dinheiro:
  // aparece no Pessoal (marcado como obra, fora do consumo) e não altera o caixa da obra.
  const CORTE_OBRA = (window.FIN_CONFIG && window.FIN_CONFIG.CORTE_OBRA) || '2026-11-30';
  const contaBenef = c => !!c && /ifood|benef|vale|refei|alimenta/i.test(c.nome || '');
  const noTotal = c => !!c && c.ativa && c.incluir_no_total && !contaBenef(c);
  const cartaoObra = c => !!c && (c.etiqueta === 'cartao-obra' || contaObra(c.conta_id));
  // v2.30: recursos extras (obra, rateio, FGTS, álbum, Vasco). Cliente novo começa sem nenhum; quem já usa continua com eles.
  const RECURSOS = [
    { k: 'obra', ic: '🗂️', n: 'Controle separado', d: 'Um dinheiro que não é o seu do dia a dia: caixa do trabalho, filhos, empresa… Fica em Projetos' },
    { k: 'rateio', ic: '🤝', n: 'Dividir conta (rateio)', d: 'Quem já pagou a parte de uma conta dividida, com cobrança pelo WhatsApp' },
    { k: 'fgts', ic: '🏦', n: 'FGTS', d: 'Saldo do FGTS guardado à parte' },
    { k: 'album', ic: '🃏', n: 'Álbum de figurinhas', d: 'Suas fotos como figurinhas, guardadas só na sua área' },
    { k: 'vasco', ic: '⚽', n: 'Tema do Vasco', d: 'Opção de trocar o visual pelo do Vasco' }
  ];
  const usaObraHa = () => !!S.obraTot && (S.obraTot.rec + S.obraTot.desp) > 0.004; // perfil de quem já tinha lançamentos da obra
  function recurso(k) {
    const r = S.recursos; if (r && typeof r[k] === 'boolean') return r[k];
    if (k === 'obra') return usaObraHa();
    if (k === 'rateio') return !!S.rateio || usaObraHa();
    if (k === 'fgts') return !!(S.fgts && (S.fgts.contas || []).length);
    if (k === 'album') return (S.figs || []).length > 0;
    if (k === 'vasco') return usaObraHa() || (S.figs || []).length > 0 || store.get('fin_marca', '') === 'vasco';
    return false;
  }
  const contaObra = id => { if (!recurso('obra')) return false; const cl = ctrl().contas; if (cl) return cl.includes(id); const c = S.contas.find(x => x.id === id); const ns = (window.FIN_CONFIG && window.FIN_CONFIG.CONTAS_OBRA) || ['Inter', 'Cartão Obra']; return !!c && ns.some(n => c.nome.toLowerCase().startsWith(n.toLowerCase())); };
  const obraPessoal = (l, ids = obraIds()) => isObra(l, ids) && !isAjuste(l) && l.tipo !== 'transferencia' && (l.venc || l.data) >= CORTE_OBRA && ((l.etiquetas || []).includes('reembolso') || !contaObra(l.conta_id));
  const noCaixa = (l, ids = obraIds()) => S.caixa === 'tudo' || (S.caixa === 'obra' ? isObra(l, ids) && !obraPessoal(l, ids) : !isObra(l, ids) || obraPessoal(l, ids));
  // entra nas somas de entrada/saída do modo atual? (consumo neutro fica fora, exceto obra paga com seu dinheiro)
  const contaNoFluxo = (l, m, ids) => l.tipo !== 'transferencia' && !isAjuste(l) && (S.caixa === 'obra' || (S.caixa === 'tudo' && isObra(l, ids)) || !isNeutro(l, m) || obraPessoal(l, ids) || (l.etiquetas || []).includes('fatura-paga'));
  const catTree = id => new Set([id, ...S.cats.filter(c => c.pai_id === id).map(c => c.id)]);
  const saldoObraCat = () => Math.round((S.obraTot.rec - S.obraTot.desp - ((S.obraPes && S.obraPes.rec) || 0) + ((S.obraPes && S.obraPes.desp) || 0)) * 100) / 100;
  const saldoContasObra = () => Math.round(S.contas.filter(c => c.ativa && contaObra(c.id)).reduce((t, c) => t + (S.saldos[c.id] || 0), 0) * 100) / 100;
  // quanto do dinheiro da obra está nas suas contas pessoais (+ você deve à obra; − a obra te deve)
  const dividaObra = () => {
    const xs = new Map([...(S.pend || []), ...(S.posPend || [])].filter(l => !l.pago && l.tipo === 'transferencia' && (l.etiquetas || []).includes('emprestimo-obra')).map(l => [l.id, l]));
    let t = 0; xs.forEach(l => { if (contaObra(l.conta_destino_id)) t += +l.valor; else if (contaObra(l.conta_id)) t -= +l.valor; });
    return Math.round(t * 100) / 100;
  };
  // caixa da obra = saldo real das contas da obra (Inter + Cartão Obra) + devolução ainda a fazer (só a etiqueta emprestimo-obra).
  // Itens "Caixa da obra" em contas pessoais (gastos pagos com seu dinheiro e reembolsos) não entram aqui.
  const saldoObra = () => Math.round((saldoContasObra() + dividaObra()) * 100) / 100;
  // no jeito novo não há pílulas: o controle separado mora em Projetos (tela "caixaobra")
  const caixaSeg = () => !recurso('obra') || jeitoNovo() ? '' : `<div class="pl-modos">${[['pessoal', 'Pessoal'], ['obra', esc(CXc())], ['tudo', 'Tudo']].map(([k, n]) => `<button class="${S.caixa === k ? 'on' : ''}" data-action="caixa" data-c="${k}">${n}</button>`).join('')}</div>`;

  async function loadAll() {
    const h = hoje();
    if (api.net) api.net.velho = false;
    const { ini, fim } = mesRange(mesDe(h));
    const [contas, cats, fixas, saldos, atual, pend, uso, seguintes] = await Promise.all([
      api.contas.list(), api.cats.list(), api.fixas.list(), api.saldos(),
      api.lanc.range(ini, fim), api.lanc.pendentes(addDays(h, 31)), api.lanc.uso(addDays(h, -90)),
      api.lanc.range(addDays(fim, 1), mesRange(addMeses(mesDe(h), 2)).fim) // compras deste mês que caem nas próximas faturas
    ]);
    Object.assign(S, { contas, cats, fixas, saldos, atual, pend, uso });
    S.usoAtual = [...atual, ...seguintes].map(comUso).filter(l => mesDe(l.data) === mesDe(h));
    try { S.cartoes = await api.cartoes.list(); S.semTabelaCartoes = false; } catch (e) { S.cartoes = []; S.semTabelaCartoes = true; }
    try { S.cartAbertos = (await api.lanc.pendentes(addDays(h, 420))).filter(l => tagCartao(l)); } catch (e) { S.cartAbertos = []; }
    if (!S._limpando && !(api.net && api.net.velho)) { S._limpando = true; try { if (await limparFixasRepetidas()) return loadAll(); } finally { S._limpando = false; } }
    S.obraTot = await api.lanc.totaisCategorias([...obraIds()]);
    try { S.fechamentos = (await api.meta.get('fechamentos')) || {}; } catch (e) { S.fechamentos = S.fechamentos || {}; }
    try { S.avisosReg = (await api.meta.get('avisos')) || []; } catch (e) { S.avisosReg = S.avisosReg || []; }
    try { S.rateio = (await api.meta.get('rateio')) || null; } catch (e) { S.rateio = S.rateio || null; }
    try { S.figs = (await api.meta.get('figurinhas')) || []; } catch (e) { S.figs = S.figs || []; }
    try { S.logos = (await api.meta.get('logos')) || {}; } catch (e) { S.logos = S.logos || {}; }
    try { S.consCfg = (await api.meta.get('consorcio')) || null; } catch (e) { S.consCfg = S.consCfg || null; }
    try { S.fgts = (await api.meta.get('fgts')) || null; } catch (e) { S.fgts = S.fgts || null; }
    try { S.orc = (await api.meta.get('orcamento')) || null; } catch (e) { S.orc = S.orc || null; }
    try { S.regras = (await api.meta.get('regras')) || []; } catch (e) { S.regras = S.regras || []; }
    try { S.estOk = (await api.meta.get('estranhos_ok')) || []; } catch (e) { S.estOk = S.estOk || []; }
    try { S.metas = (await api.meta.get('metas')) || []; } catch (e) { S.metas = S.metas || []; }
    try { S.recursos = (await api.meta.get('recursos')) || null; } catch (e) { S.recursos = S.recursos || null; }
    try { S.controle = (await api.meta.get('controle')) || null; } catch (e) { S.controle = S.controle || null; }
    try { // conta nova e demonstração já começam no jeito novo; quem já usava continua como estava até trocar em Mais
      const j = await api.meta.get('jeito'), novo = !j && (api.demo || !contas.length);
      S.jeito = j || (novo ? 'novo' : 'atual'); if (novo && !api.demo) await api.meta.set('jeito', 'novo');
    } catch (e) { S.jeito = S.jeito || 'atual'; }
    if (jeitoNovo() && S.caixa !== 'obra') S.caixa = 'pessoal';
    try { S.oiVisto = !!(await api.meta.get('apresentado')); } catch (e) { S.oiVisto = S.oiVisto !== false; } // se a leitura falhar, não mostra
    try { S.goiabal = (await api.meta.get('goiabal')) || {}; } catch (e) { S.goiabal = S.goiabal || null; }
    try { S.hu = (await api.meta.get('humor')) || {}; } catch (e) { S.hu = S.hu || null; } // se a leitura falhar, não pergunta
    try { S.ess = (await api.meta.get('essenciais')) || {}; } catch (e) { S.ess = S.ess || {}; }
    try { S.projetos = (await api.meta.get('projetos')) || []; } catch (e) { S.projetos = S.projetos || []; }
    if (S.projetos.length) await carregarProjLanc(S.projetos.filter(p => !p.fim_em || p.id === S.pjId).map(p => p.id));
    try { S.casa = await api.casa.minha(); S.casaOff = false; } catch (e) { S.casa = null; S.casaOff = true; }
    try { S.links = await api.link.meus(); S.lkOff = false; } catch (e) { S.lkOff = !S.links; S.links = S.links || []; }
    try { S.rots = await api.roteiro.meus(); S.rotOff = false; } catch (e) { S.rotOff = !S.rots; S.rots = S.rots || []; } // sem a tabela, a parte de montar junto some
    if (!recurso('obra') && S.caixa !== 'pessoal') S.caixa = 'pessoal';
    S.estHist = null;
    try { S.imports = (await api.meta.get('importacoes')) || []; } catch (e) { S.imports = S.imports || []; }
    try { const pc = await api.meta.get('painel'); if (pc) { S.painelCfg = pc; store.set('fin_painel', pc); } } catch (e) {}
    carregarFigUrls();
    // completa o "nome no Pix" de quem ainda está sem (nomes conhecidos do extrato)
    if (S.rateio && S.rateio.pessoas) {
      const conh = { eduardo: 'eduardo', zoi: 'guilherme martins rabelo', guilherme: 'guilherme martins rabelo', carlos: 'carlos magno', aira: 'ayra', ayra: 'ayra', magno: 'magno do carmo', vitinho: 'victor lima', victor: 'victor lima', leticia: 'leticia castro' };
      let mudou = false;
      // lista confirmada pelo Vitor em 29/11: 6 pessoas a R$ 130 + Letícia R$ 390 (Dudu saiu; Zói = Guilherme, Vitinho = Victor, Aira = Ayra)
      if (!S.rateio.v2) {
        const ren = { zoi: 'Guilherme', vitinho: 'Victor', aira: 'Ayra', leticia: 'Letícia (3 linhas)' };
        S.rateio.pessoas = S.rateio.pessoas.filter(x => semAcento(x.nome).trim() !== 'dudu').map(x => { const k = semAcento(x.nome).trim(); return ren[k] ? { ...x, nome: ren[k], extrato: x.extrato || conh[k] } : x; });
        S.rateio.v2 = true; mudou = true;
      }
      S.rateio.pessoas.forEach(x => { const k = semAcento(x.nome).trim(); if (!x.extrato && conh[k]) { x.extrato = conh[k]; mudou = true; } });
      if (mudou) { try { await api.meta.set('rateio', S.rateio); } catch (e) {} }
    }
    try { S.hist = await api.lanc.range(addDays(h, -125), addDays(h, 3)); } catch (e) { S.hist = S.hist || []; }
    // obra paga com dinheiro pessoal (desde o corte): sai do caixa da obra e vai para o pessoal
    S.obraPes = { rec: 0, desp: 0 };
    try {
      const ids = obraIds(), xs = await api.lanc.range(CORTE_OBRA, addDays(h, 62));
      xs.filter(l => l.pago && obraPessoal(l, ids)).forEach(l => { if (l.tipo === 'receita') S.obraPes.rec += +l.valor; else S.obraPes.desp += +l.valor; });
    } catch (e) { console.warn('obra pessoal', e); }
    try { S.posPend = await api.lanc.pendentes(mesRange(mesDe(addDays(h, 20))).fim); } catch (e) { S.posPend = null; }
    S.lancMes = S.mes === mesDe(h) ? atual : await api.lanc.range(mesRange(S.mes).ini, mesRange(S.mes).fim);
    if (api.net) api.net.completo();
  }

  // Conta fixa gerada pelo app que já foi paga de verdade (lançada pelo extrato ou no cartão) aparece como "atrasada".
  // Se existir outro lançamento do mesmo tipo e mesmo valor até 12 dias antes/depois, a cópia da fixa é apagada.
  async function limparFixasRepetidas() {
    const h = hoje();
    const dataCompra = x => { if (!tagCartao(x)) return x.data; const m1 = /^cartao-[^:]+:[^:]+:(\d{4}-\d{2}-\d{2})/.exec(x.hash_importacao || ''); if (m1) return m1[1]; const m2 = /Compra em (\d{2})\/(\d{2})\/(\d{4})/.exec(x.observacao || ''); return m2 ? `${m2[3]}-${m2[2]}-${m2[1]}` : x.data; };
    // marcados para apagar (observação começa com "DUPLICADO:"), só se ainda não pagos
    const marcados = [...new Map([...S.pend, ...S.atual].filter(l => !l.pago && /^DUPLICADO:/i.test(l.observacao || '')).map(l => [l.id, l])).values()];
    // marcados para apagar valem sempre; a limpeza automática respeita o "Desfazer" (fin_sem_limpeza)
    if (store.get('fin_sem_limpeza', false)) return marcados.length ? apagarMarcados(marcados) : false;
    const cands = S.pend.filter(l => l.fixa_id && !l.pago && !tagCartao(l) && l.data <= addDays(h, 5) && !marcados.includes(l));
    if (!cands.length && !marcados.length) return false;
    if (!cands.length) return apagarMarcados(marcados);
    const ini = cands.reduce((a, l) => l.data < a ? l.data : a, h), fim = cands.reduce((a, l) => l.data > a ? l.data : a, ini);
    let pool;
    try { pool = await api.lanc.range(addDays(ini, -12), addDays(fim, 12)); } catch (e) { return false; }
    pool = pool.concat(S.cartAbertos || []);
    const usados = new Set(), apagar = [];
    cands.forEach(f => {
      const par = pool.find(x => x.id !== f.id && !usados.has(x.id) && !x.fixa_id && x.tipo === f.tipo && Math.abs(+x.valor - +f.valor) < 0.005
        && (x.pago || tagCartao(x)) && Math.abs((new Date(dataCompra(x)) - new Date(f.data)) / 864e5) <= 12);
      if (par) { usados.add(par.id); apagar.push(f); }
    });
    const r1 = await apagarMarcados(marcados), r2 = await apagarComDesfazer(apagar);
    return r1 || r2;
  }

  // lançamentos marcados como repetidos (observação "DUPLICADO:"): apaga e só avisa, sem desfazer
  async function apagarMarcados(xs) {
    if (!xs.length) return false;
    try {
      for (const f of xs) await api.lanc.remove(f.id);
      setTimeout(() => toast(`Apaguei ${xs.length > 1 ? xs.length + ' lançamentos repetidos' : '1 lançamento repetido'} (marcados como duplicados). O saldo não muda: eles não estavam pagos.`), 600);
      return true;
    } catch (e) { console.warn('limpeza duplicados', e); return false; }
  }

  async function apagarComDesfazer(apagar) {
    if (!apagar.length) return false;
    try {
      for (const f of apagar) await api.lanc.remove(f.id);
      setTimeout(() => toast(`Tirei ${apagar.length > 1 ? apagar.length + ' lançamentos repetidos' : '1 lançamento repetido'}: ${apagar.map(f => `${f.descricao} ${fmt(f.valor)}`).join(', ')}`, 'Desfazer', async () => {
        for (const f of apagar) { if (/^DUPLICADO:/i.test(f.observacao || '')) continue; const { criado_em, ...o } = f; await api.lanc.save({ ...o, id: undefined }); }
        store.set('fin_sem_limpeza', true); await refresh();
      }), 600);
      return true;
    } catch (e) { console.warn('limpeza fixas', e); return false; }
  }

  async function boot() {
    try {
      S.user = await api.session();
      api.onAuth((ev, user) => {
        if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; renderLogin(); return; }
        if (ev === 'SIGNED_OUT') { if (api.net) api.net.esquecer(); if (S.apagou) return; travaTira(); S.user = null; S.ready = false; renderLogin(); }
      });
      if (!S.user) return rbSlug() ? renderPublico(rbSlug()) : renderLogin();
      if (travaMinha() && !(await travar())) return; // com a trava ligada, nada é carregado antes de destrancar
      await startApp();
    } catch (e) {
      console.error(e);
      $('#app').innerHTML = `<div class="login"><div class="box"><h1>Ops</h1><p>${esc(e.message || e)}</p><button class="btn" onclick="location.reload()">Tentar de novo</button></div></div>`;
    }
  }

  async function startApp() {
    $('#app').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    if (!api.demo) {
      const { count } = { count: (await api.cats.list()).length };
      if (!count) await api.seed();
    }
    if (!sessionStorage.getItem('fin_fixas_ok')) {
      try { await api.gerarFixas(mesRange(addMeses(mesDe(hoje()), 1)).fim); sessionStorage.setItem('fin_fixas_ok', '1'); }
      catch (e) { if (!ehRede(e)) throw e; } // sem internet: fica para quando o sinal voltar
    }
    await loadAll();
    // pessoa nova (sem contas) que entrou com senha provisória: cria a própria senha antes de tudo
    if (!api.demo && !S.contas.length && !S.senhaOk && !(S.user && S.user.user_metadata && S.user.user_metadata.senha_ok)) { S.recovery = true; S.primeira = true; return renderLogin(); }
    try { S.dic = await api.lanc.dicionario(); } catch (e) { S.dic = []; }
    S.ready = true;
    $('#nav').classList.remove('hidden');
    if (MER) { const b = $('#nav [data-go="cartoes"]'); if (b) { b.dataset.go = 'jogo'; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>Mapa'; } }
    const v = location.hash.replace('#', '');
    if (!S.contas.length && !store.get('fin_boas', 0)) S.view = 'boas';
    else if (['painel', 'jogo', 'recursos', 'boas', 'lancamentos', 'fixas', 'mais', 'contas', 'categorias', 'porcat', 'cartoes', 'previsao', 'fechar', 'avisos', 'rateio', 'album', 'agenda', 'separar', 'mes', 'consorcio', 'fgts', 'montar', 'orcamento', 'importar', 'exportar', 'metas', 'patrimonio', 'controle', 'projetos', 'proj-novo'].includes(v)) S.view = v;
    if (jeitoNovo()) { const d = v === 'caixaobra' && recurso('obra'); S.caixa = d ? 'obra' : 'pessoal'; if (d) { S.view = 'lancamentos'; S.lancMes = S.atual; } }
    if (!rbAbrir()) render(); rtConvite(); avAtualiza();
  }

  async function refresh(keepMes = true) {
    try {
      await loadAll();
      if (S.buscaRes && S.busca) S.buscaRes = await runSearch(S.busca);
      S.pcHist = null;
      if (S.view === 'catdet' && S.det) await carregarDetalhe();
      if (S.prev) S.prev = null;
      if (S.lancPer) { S.lancPer = null; }
      if (S.fech) S.fech.calc = null;
      S.fxCache = {}; S.fxSal = {}; S.rmCache = {}; S.spCache = {}; S.casaCache = {}; S.consLanc = null; S.movDep = {}; S.apCache = {};
      if (S.view === 'conta' && S.cx) carregarConta();
      render();
    } catch (e) { toast('Erro ao atualizar: ' + (e.message || e)); }
  }

  // =====================================================================
  // Login
  // =====================================================================
  function renderLogin() {
    $('#nav').classList.add('hidden');
    closeSheet(true);
    if (S.recovery) {
      $('#app').innerHTML = `<div class="login"><form class="box" id="pw-form">
        <img class="logo" src="icons/icon.svg" alt="">
        <h1>${S.primeira ? 'Crie a sua senha' : 'Nova senha'}</h1><p>${S.primeira ? 'Bem-vinda(o)! A senha que você entrou é provisória. Escolha agora uma senha só sua, que ninguém mais sabe.' : 'Escolha uma senha nova para entrar.'}</p>
        <input class="input" type="password" id="pw1" placeholder="Nova senha" autocomplete="new-password" minlength="8" required>
        <input class="input" type="password" id="pw2" placeholder="Repita a senha" autocomplete="new-password" minlength="8" required>
        <div class="err" id="err"></div><button class="btn" type="submit">Salvar senha</button></form></div>`;
      $('#pw-form').onsubmit = async ev => {
        ev.preventDefault();
        if ($('#pw1').value !== $('#pw2').value) { $('#err').textContent = 'As senhas não batem.'; return; }
        try { await api.updatePw($('#pw1').value); if (!api.demo) { try { await api.meta.set('senha_ok', true); } catch (e) {} } S.recovery = false; S.primeira = false; S.senhaOk = true; history.replaceState(null, '', location.pathname); S.user = await api.session(); toast('Senha salva'); await startApp(); }
        catch (e) { $('#err').textContent = e.message; }
      };
      return;
    }
    $('#app').innerHTML = `<div class="login"><form class="box" id="login-form">
      <img class="logo" src="icons/icon.svg" alt="">
      <h1>${APP}</h1><p>Entre para ver suas contas.</p>
      <input class="input" type="email" id="email" placeholder="E-mail" autocomplete="username" required value="${esc(store.get('fin_email', ''))}">
      <input class="input" type="password" id="senha" placeholder="Senha" autocomplete="current-password" required>
      <div class="err" id="err"></div>
      <button class="btn" type="submit" id="entrar">Entrar</button>
      <button class="linkbtn" type="button" id="esqueci">Esqueci a senha</button>
    </form></div>`;
    $('#login-form').onsubmit = async ev => {
      ev.preventDefault();
      const b = $('#entrar'); b.disabled = true; b.textContent = 'Entrando…'; $('#err').textContent = '';
      try { const email = $('#email').value.trim(); S.user = await api.signIn(email, $('#senha').value); store.set('fin_email', email); await startApp(); }
      catch (e) { $('#err').textContent = /invalid/i.test(e.message) ? 'E-mail ou senha incorretos.' : e.message; b.disabled = false; b.textContent = 'Entrar'; }
    };
    $('#esqueci').onclick = async () => {
      const email = $('#email').value.trim();
      if (!email) { $('#err').textContent = 'Digite seu e-mail primeiro.'; return; }
      try { await api.resetPw(email); $('#err').style.color = 'var(--green)'; $('#err').textContent = 'Enviamos um link para seu e-mail.'; }
      catch (e) { $('#err').textContent = e.message; }
    };
  }

  // =====================================================================
  // Render principal
  // =====================================================================
  function render() {
    if (!S.ready) return;
    const views = { painel: viewPainel, lancamentos: viewLancamentos, fixas: viewFixas, mais: viewMais, contas: viewContas, categorias: viewCategorias, porcat: viewPorCategoria, catdet: viewDetalhe, conta: viewConta, cartoes: viewCartoes, previsao: viewPrevisao, fechar: viewFechar, avisos: viewAvisos, rateio: viewRateio, album: viewAlbum, agenda: viewAgenda, separar: viewSeparar, mes: viewResumoMes, consorcio: viewConsorcio, fgts: viewFgts, montar: viewMontar, orcamento: viewOrcamento, controle: viewControle, importar: viewImportar, exportar: viewExportar, metas: viewMetas, patrimonio: viewPatrimonio, jogo: viewJogo, recursos: viewRecursos, boas: viewBoas, casa: viewCasa, gordura: viewGordura, humor: viewHumor, projetos: viewProjetos, 'proj-novo': viewProjNovo, 'proj-montar': viewProjMontar, projeto: viewProjeto, 'proj-extras': viewProjExtras, 'proj-etapa': viewProjEtapa, 'proj-contar': viewContar, 'rot-junto': viewRotJunto, 'proj-comp': viewCompartilhar, 'proj-comp-ver': viewCompVer, 'rot-recebido': viewRecebido, 'proj-item': viewProjItem, oi: viewOi };
    if (jeitoNovo() && S.caixa !== 'pessoal' && !(S.caixa === 'obra' && OBRA_VIEWS.includes(S.view))) S.caixa = 'pessoal';
    if (S.view === 'painel' && jeitoNovo() && S.oiVisto === false) { S.view = 'oi'; S.oiP = 0; }
    navJeito();
    const semRodape = S.view === 'montar' || (S.view === 'painel' && store.get('fin_visual', 'limpo') === 'limpo' && blocosOn().includes('vasco'));
    $('#app').innerHTML = (views[S.view] || viewPainel)() + (semRodape ? '' : rodapeVasco());
    const navView = VIEWS_PROJ.includes(S.view) || (jeitoNovo() && S.caixa === 'obra') || (S.view === 'casa' && jeitoNovo()) ? (jeitoNovo() ? 'projetos' : 'mais') : (S.view === 'jogo' && jeitoNovo()) || S.view === 'gordura' || S.view === 'humor' ? 'mais' : S.view === 'mes' || S.view === 'montar' ? 'painel' : ['contas', 'conta', 'categorias', 'fixas', 'fechar', 'avisos', 'rateio', 'album', 'agenda', 'separar', 'consorcio', 'fgts', 'orcamento', 'importar', 'exportar', 'metas', 'patrimonio', 'recursos', 'controle', 'casa'].includes(S.view) ? 'mais' : ['porcat', 'catdet'].includes(S.view) ? (S.view === 'catdet' && S.det && S.det.volta === 'categorias' ? 'mais' : 'lancamentos') : S.view;
    $$('#nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === navView));
    $('#nav').classList.toggle('hidden', S.view === 'boas' || S.view === 'oi');
    netFaixa();
    if ((S.view === 'projeto' || /^proj-(contar|comp)/.test(S.view)) && pjPor(S.pjId)) carregarPjFotos(pjPor(S.pjId));
    if (S.view === 'painel' || S.view === 'jogo') goiabalGuardar();
    if (S.view === 'lancamentos') mountLancamentos();
    if (S.view === 'previsao' && !S.prev) carregarPrevisao();
    if (S.view === 'mais' && S.podeApagar === undefined) { S.podeApagar = false; api.conta.pode().then(v => { if (v) { S.podeApagar = true; if (S.view === 'mais') render(); } }).catch(() => { S.podeApagar = undefined; }); }
    if (['mais', 'agenda'].includes(S.view) && S.podeAviso === undefined) { S.podeAviso = false; api.avisos.pode().then(async v => { if (!v) return; S.av = await api.avisos.este(); S.podeAviso = true; if (['mais', 'agenda'].includes(S.view)) render(); }).catch(() => { S.podeAviso = undefined; }); }
    if (S.view === 'fechar') mountFechar();
    if (S.view === 'album') mountAlbum();
    if (S.view === 'importar') mountImportar();
    if ((S.view === 'consorcio' || S.view === 'mais') && !S.consLanc) carregarConsorcio();
    if (S.view === 'mes') { const mm = S.rmMes || mesDe(hoje()); if (!(S.rmCache && S.rmCache[mm])) carregarResumoMes(mm); }
    if (S.view === 'porcat' && !(S.pcHist && S.pcHist.ate === histAte())) carregarHist(histAte()).then(() => { if (S.view === 'porcat') render(); });
    if (S.view === 'fixas' && !S.pcHist) carregarHist(mesDe(hoje())).then(() => { if (S.view === 'fixas') render(); });
    if (S.view === 'humor' && !S.pcHist) carregarHist(mesDe(hoje())).then(() => { if (S.view === 'humor') render(); });
    if (S.view === 'gordura' && !S.pcHist) carregarHist(mesDe(hoje())).then(() => { if (S.view === 'gordura') render(); });
    if (S.view === 'separar') { const m0 = S.spMes || mesDe(hoje()); [0, -1, -2, -3].forEach(i => { const mm = addMeses(m0, i); if (!(S.spCache && S.spCache[mm])) carregarSeparar(mm); }); }
    if (S.view === 'agenda' && !(S.agCache && S.agCache[S.agMes || mesDe(hoje())])) carregarAgenda(S.agMes || mesDe(hoje()));
    if (S.view === 'fixas' && S.fxMes && S.fxMes !== mesDe(hoje()) && !(S.fxCache && S.fxCache[S.fxMes])) carregarFxMes(S.fxMes);
    if (S.view === 'fixas' && S.caixa !== 'obra' && !(S.fxSal && S.fxSal[S.fxMes || mesDe(hoje())])) carregarFxSaldo(S.fxMes || mesDe(hoje()));
  }

  const OBRA_VIEWS = ['lancamentos', 'cartoes', 'conta']; // telas que podem estar abertas "por dentro" do controle separado
  function go(view) {
    if (/^mais-/.test(view)) { S.maisG = view.slice(5); view = 'mais'; } else if (['painel', 'lancamentos', 'projetos'].includes(view)) S.maisG = ''; // ao voltar de uma tela, o Mais reabre no grupo de onde ela saiu
    if (jeitoNovo()) {
      const dentro = view === 'caixaobra' && recurso('obra'), sai = S.caixa === 'obra' && !dentro && !(view === 'cartoes' && S.view === 'lancamentos');
      if (dentro) { if (S.caixa !== 'obra' || S.view !== 'cartoes') { S.lnLado = null; S.mes = mesDe(hoje()); S.lancMes = S.atual; } S.caixa = 'obra'; S.filtro = 'todos'; S.filtroCat = S.filtroConta = null; }
      else if (sai) { S.caixa = 'pessoal'; S.lnLado = null; }
    }
    if (view === 'caixaobra') view = recurso('obra') ? 'lancamentos' : 'projetos';
    if (view === 'porcat' && !['porcat', 'catdet'].includes(S.view)) { S.pcVolta = S.view === 'fixas' || S.view === 'categorias' || S.view === 'painel' || S.view === 'mais' || S.view === 'mes' ? S.view : 'lancamentos'; S.fatia = { ...S.fatia, pc: null }; }
    if (view === 'gordura' && S.view !== 'lancamentos') S.goVolta = 'mais';
    S.view = view;
    if (view !== 'lancamentos') { S.lnVer = null; S.lnBusca = false; S.busca = ''; S.buscaRes = null; }
    history.replaceState(null, '', '#' + (view === 'lancamentos' && jeitoNovo() && S.caixa === 'obra' ? 'caixaobra' : view));
    render();
    window.scrollTo(0, 0);
  }

  // =====================================================================
  // v2.50 JEITO NOVO (meta "jeito" = 'novo'): Início simples com o Bichim no papel principal + PROJETOS.
  // Desligado para todo mundo até a pessoa ligar em Mais; voltar é um toque. Nenhum lançamento, saldo ou a Casa muda.
  // PROJETOS (meta "projetos"): nome, quanto planejou, partes, guardado (só anotação) e extras.
  // O gasto do projeto É um lançamento normal, com as etiquetas proj:<id> e parte:<id>. Marcar ou tirar nunca mexe no valor nem no saldo.
  // =====================================================================
  const ART = window.BICHIM_ART;
  const jeitoNovo = () => BICHIM && S.jeito === 'novo';
  const VIEWS_PROJ = ['proj-contar', 'rot-junto', 'proj-comp', 'proj-comp-ver', 'rot-recebido', 'projetos', 'proj-novo', 'proj-montar', 'projeto', 'proj-extras', 'proj-etapa', 'proj-item'];
  const r2 = v => Math.round((+v || 0) * 100) / 100;
  const fmtP = v => { const n = r2(v); return n % 1 ? fmt(n) : fmt(n).replace(/,00$/, ''); }; // nos projetos, valor redondo sem centavos
  const pjTag = (l, k) => { const t = (l.etiquetas || []).find(x => x.startsWith(k + ':')); return t ? t.slice(k.length + 1) : null; };
  const semTagProj = ts => (ts || []).filter(t => !/^(proj|parte|plano|item):/.test(t));
  const pjPor = id => (S.projetos || []).find(p => p.id === id) || null;
  const pjAtivos = () => (S.projetos || []).filter(p => !p.fim_em);
  const pjModelo = p => ART.MD[p.mod] || ART.MD.zero;
  const pjLancs = p => (S.pjLanc || {})[p.id] || [];
  const pjValor = (p, l) => l.tipo === 'despesa' && !pjAg(p, l) ? +l.valor : 0; // receita do projeto é entrada (pjConta().ent), não desconta do gasto
  const pjGasto = (p, parte) => r2(pjLancs(p).filter(l => parte === undefined || pjParteDe(p, l) === parte).reduce((t, l) => t + pjValor(p, l), 0));
  function pjConta(p) {
    const h = hoje(), total = +p.total || 0, sv = r2((p.guardado || []).reduce((t, g) => t + +g.v, 0)), sp = pjGasto(p), soma = pago => r2(pjLancs(p).filter(l => l.tipo === 'receita' && !!l.pago === pago).reduce((t, l) => t + +l.valor, 0)), ent = soma(true), areceber = soma(false), junto = r2(sv + ent), apagar = r2(pjLancs(p).filter(l => !l.pago).reduce((t, l) => t + pjValor(p, l), 0));
    // com parcelas o dinheiro vai entrando mês a mês: a conta é contra o total, e não contra o que já foi separado
    const cx = junto > 0 && !pjPlanos(p).length, base = cx ? junto : total, tem = r2(base - sp), falta = Math.max(0, r2(total - junto)), dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
    const rolando = !!(p.ini && p.fim && p.ini <= h && h <= p.fim), resta = rolando ? dias(h, p.fim) + 1 : 0;
    return { cx, total, sv, ent, areceber, junto, sp, apagar, tem, falta, rolando, dia: rolando ? Math.max(0, Math.floor(tem / resta)) : 0, nDia: rolando ? dias(p.ini, h) + 1 : 0, nDias: rolando ? dias(p.ini, p.fim) + 1 : 0, meses: p.ini && p.ini > h ? Math.max(1, mesesAte(p.ini.slice(0, 7))) : 0 };
  }
  async function carregarProjLanc(ids) {
    const novo = { ...(S.pjLanc || {}) };
    await Promise.all(ids.map(async id => { try { novo[id] = await api.lanc.porEtiqueta('proj:' + id); } catch (e) { console.warn('projeto', e); } }));
    // parcela ligada a uma conta fixa: o lançamento já existe por causa da fixa. Quando é paga, conta no projeto; nada é gravado nela.
    const fx = { ...(S.pjFx || {}) }, planos = ids.flatMap(id => { const p = pjPor(id); return p ? pjPlanos(p).filter(q => q.fx).map(q => ({ id, q })) : []; });
    await Promise.all(planos.map(async ({ id, q }) => { try {
      const ls = fx[q.fx] = await api.lanc.porFixa(q.fx), ja = new Set((novo[id] || []).map(l => l.id));
      novo[id] = [...(novo[id] || []), ...ls.filter(l => l.pago && !ja.has(l.id) && !pjTag(l, 'proj')).map(l => ({ ...l, etiquetas: [...(l.etiquetas || []), 'proj:' + id, ...(q.parte ? ['parte:' + q.parte] : [])] }))].sort((x, y) => y.data.localeCompare(x.data));
    } catch (e) { console.warn('parcelas do projeto', e); } }));
    S.pjFx = fx; S.pjLanc = novo;
  }
  // sempre parte da lista que está no servidor: outro aparelho pode ter mudado o projeto. Se a leitura falhar, não grava nada.
  async function pjMudar(fn, msg, desfazer) {
    try { const lista = (await api.meta.get('projetos')) || [], nova = fn(lista) || lista; await api.meta.set('projetos', nova); S.projetos = nova; }
    catch (e) { console.error(e); toast('Não consegui salvar o projeto: ' + (e.message || e)); return false; }
    render(); if (msg) toast(msg, desfazer && 'Desfazer', desfazer); return true;
  }
  const pjEditar = (id, fn, msg, desfazer) => pjMudar(l => { const p = l.find(x => x.id === id); if (!p) throw new Error('ele não existe mais'); fn(p); return l; }, msg, desfazer);

  // ---------- o Bichim: cena, fala com dica e versão pequena ----------
  // fala = { m: humor, q: frase, d: dica, go, a: acessório, t: objeto }. Regras: toda piada vem com dica útil; no aperto, sem piada.
  const bxMini = (m, a, t, q, d = '') => `<div class="bx-mini">${ART.bich(m, a, t)}<div><q>${q}</q>${d ? `<p>${d}</p>` : ''}</div></div>`;
  const bxVez = fs => fs[(S.bxLn || 0) % fs.length];

  function falasInicio(P) {
    const h = hoje(), { fim } = mesRange(mesDe(h)), falta = +fim.slice(8) - +h.slice(8), at = (P.atrasadas || []).length, md = h.slice(5), out = [], m = catMap(), ids = obraIds();
    if (at) out.push({ m: 'calmo', q: 'Tem conta que passou do dia.', d: at === 1 ? `${esc(P.atrasadas[0].descricao || catLabel(P.atrasadas[0].categoria_id, m))}, ${fmt(+P.atrasadas[0].valor)}, venceu ${fmtCurto(P.atrasadas[0].data)}. Se já resolveu, é só marcar.` : `São ${at} contas atrasadas. Veja quais já foram pagas e só falta marcar.`, go: 'act:ver-pendentes' });
    if (P.saldoTotal < -0.004) out.push({ m: 'calmo', q: 'A conta está no vermelho.', d: 'O cheque especial cobra juros por dia. Se tiver dinheiro em outra conta, cubra primeiro.', go: 'contas' });
    if (P.previsao < -0.004) out.push({ m: 'calmo', q: 'Vamos com calma até o fim do mês.', d: `A previsão é fechar no vermelho e ${falta > 1 ? `faltam ${falta} dias` : 'o mês está acabando'}. Veja o que dá para adiar.`, go: 'previsao' });
    if (out.length) return out;
    const rend = (S.atual || []).filter(l => l.tipo === 'receita' && l.pago && l.data <= h && l.data >= addDays(h, -4) && noCaixa(l, ids) && !isAjuste(l) && !isNeutro(l, m) && !/ifood|benef/i.test((contaMap()[l.conta_id] || {}).nome || '') && +l.valor >= (P.entr || 0) * 0.2).sort((a, b) => +b.valor - +a.valor)[0], rs = metaReserva();
    if (rend) out.push({ m: 'come', t: 'goiaba', q: 'Entrou goiaba nova! Separa a sua antes que eu separe a minha.', d: 'É muito mais fácil guardar um pouco agora do que esperar sobrar no fim do mês. Comece com o valor que não aperta.', go: rs ? 'act:colchao' : 'projetos' });
    let o = []; try { o = orcStatus().filter(x => x.pct >= 1); } catch (e) {}
    if (o.length) out.push({ m: 'susto', q: `${esc(o[0].nome)} passou do limite. Desta vez não fui eu.`, d: `Passou ${fmt(o[0].gasto - o[0].lim)}. Dá para segurar o resto do mês ou rever o limite.`, go: 'orcamento' });
    const prox = agruparFaturas((S.pend || []).filter(l => l.tipo === 'despesa' && noCaixa(l, ids) && l.data >= h && l.data <= addDays(h, 3))).sort((a, b) => a.data.localeCompare(b.data))[0];
    if (prox) out.push({ m: 'maroto', q: '“Depois eu pago”, disse você. Eu anotei.', d: `${esc(prox.fatura ? 'Fatura ' + nomeCartao(prox.tag) : prox.descricao || catLabel(prox.categoria_id, m))}, ${fmt(+prox.valor)}, vence ${fmtDia(prox.data).toLowerCase()}.`, go: 'act:ver-pendentes' });
    if (md >= '12-18' && md <= '12-26') out.push({ m: 'come', t: 'goiaba', q: 'Uva-passa no arroz divide famílias. Goiabada une.', d: 'Anote os presentes no dia da compra. A fatura de janeiro lembra de todos.', go: 'act:novo' });
    if (md >= '12-27' || md <= '01-10') out.push({ m: 'maroto', q: 'Ano novo, folha nova. A minha eu já mordi.', d: 'IPVA, IPTU e material escolar chegam em janeiro. Separe um pouco para eles.' });
    const pj = pjAtivos().map(p => ({ p, k: pjConta(p) })).find(x => x.k.falta > 0 && x.p.mod !== 'casa');
    if (pj) out.push({ m: 'maroto', t: pjModelo(pj.p).t, q: `Estou de olho em “${esc(pj.p.nome)}”. De olho, não de boca.`, d: `Faltam ${fmtP(pj.k.falta)} para o valor previsto.${pj.k.meses ? ` Guardando ${fmtP(Math.ceil(pj.k.falta / pj.k.meses))} por mês, chega no dia.` : ''}`, go: 'pj:' + pj.p.id });
    else if (!pjAtivos().length) out.push({ m: 'maroto', t: 'mala', q: 'Viagem, reforma, festa: inventa que eu levo a fome.', d: 'Em Projetos você diz quanto quer gastar e vê quanto já foi.', go: 'projetos' });
    if (!rend) out.push(rs ? { m: 'oculos', t: 'moedas', q: 'Goiaba no colchão, sono bom. Até eu durmo.', d: `Você já tem ${fmtP(rs.guardado)} de reserva. Guarde assim que o dinheiro entrar, e não com o que sobrar.`, go: 'act:colchao' } : { m: 'maroto', t: 'moedas', q: 'Quem espera sobrar no fim do mês me encontra lá, de barriga cheia.', d: 'Separe um pouco assim que o dinheiro entrar. Esse é o começo do colchão, a reserva para imprevisto.', go: 'projetos' });
    const ass = S.fixas.filter(f => f.ativa && f.tipo === 'despesa' && ehAssinatura(f, m));
    if (ass.length > 1) out.push({ m: 'maroto', q: 'Assinatura é igual a mim: pequena, quietinha e come todo mês.', d: `Você tem ${ass.length}, que somam ${fmt(ass.reduce((t, f) => t + +f.valor, 0))} por mês. Cancele a que não usa.`, go: 'fixas' });
    let rep = null; try { rep = bichinhos().find(x => x.k === 'rep'); } catch (e) {}
    if (rep) out.push({ m: 'come', t: 'goiaba', q: `${esc(rep.n)}, ${rep.vezes} vezes no mês? Isso é banquete.`, d: `Já somou ${fmt(rep.v)}. Pequeno e repetido é o que mais passa sem a gente ver.` });
    out.push({ m: 'oculos', q: 'Hoje eu estou quietinho. Aproveita.', d: `A previsão é fechar o mês no azul, com ${fmt(P.previsao)}.`, go: 'previsao' });
    return out;
  }
  // o Bichim ao lado da fala, num cartão baixo: o saldo vem antes dele. Um aviso por vez; "Fala mais" mostra o próximo.
  const inicioBichim = P => bxPequeno(ART.scn.casa(), falasInicio(P));
  function bxPequeno(cena, fs) {
    const f = bxVez(fs), calmo = f.m === 'calmo';
    return `<div class="bx-ini"><div class="bx-ini-c">${cena}<div>${ART.bich(f.m, calmo ? '' : f.a || '', calmo ? '' : f.t || '')}</div></div><div class="bx-ini-f"><q>${f.q}</q><p><b>Dica:</b> ${f.d}</p><div class="bx-fb">${f.go ? `<button ${jogoGo(f.go)}>Ver isso ›</button>` : ''}${fs.length > 1 ? `<button data-action="bx-mais">${calmo ? 'Próximo aviso' : 'Fala mais'}</button>` : ''}</div></div></div>`;
  }
  function pjCard(p) {
    const k = pjConta(p), mx = Math.max(k.total, k.junto, k.sp, 1);
    return `<button class="bx-pj" data-action="pj-abrir" data-id="${p.id}"><span class="bx-pj-c">${ART.scn[ART.scn[p.mod] ? p.mod : 'zero']().replace('xMidYMax', 'xMaxYMax')}</span><span class="bx-pj-m"><b>${esc(p.nome)}</b><small>${k.tem < 0 ? `passou ${fmtP(-k.tem)}` : k.cx ? `ainda tenho ${fmtP(k.tem)}` : pjPlanos(p).length ? `faltam ${fmtP(k.tem)} para o total` : `ainda posso gastar ${fmtP(k.tem)}`}</small><span class="bx-pote"><i style="width:${Math.max(0, Math.min(100, k.sp / mx * 100))}%"></i>${k.cx ? `<i class="g" style="width:${Math.max(0, Math.min(100, k.tem / mx * 100))}%"></i>` : ''}</span></span></button>`;
  }
  // ---------- colchão: é a meta de reserva que já existe em Metas, com lugar próprio em Projetos ----------
  const metaReserva = () => (S.metas || []).find(x => /reserva|emerg|colch/i.test(x.nome));
  function cartaoColchao() {
    const r = metaReserva(), g = r ? +r.guardado || 0 : 0, alvo = r ? +r.alvo || 0 : 0;
    return `<button class="bx-pj bx-colchao" data-action="colchao"><span class="bx-pj-c">${ART.colchao(alvo ? g / alvo : 0)}</span><span class="bx-pj-m"><b>Meu colchão</b><small>${r ? `${fmtP(g)}${alvo ? ` de ${fmtP(alvo)}` : ''} para imprevisto` : 'A reserva para imprevisto. Separe quando o dinheiro entrar, e não quando sobrar.'}</small>${alvo ? `<span class="bx-pote"><i class="g" style="width:${Math.max(0, Math.min(100, g / alvo * 100))}%"></i></span>` : ''}</span></button>`;
  }

  // ---------- lista e criação ----------
  function viewProjetos() {
    const at = pjAtivos(), enc = (S.projetos || []).filter(p => p.fim_em);
    return `${topbar('Projetos', 'Junte antes, gaste sem susto', `<button class="icon-btn" data-go="proj-novo" aria-label="Novo projeto">${ICON.plus}</button>`, jeitoNovo() ? '' : 'mais')}
      ${at.length ? '' : bxMini('maroto', '', 'mala', 'Nenhum projeto? E eu aqui de mala pronta.', 'Escolha um modelo, diga quanto quer gastar e pronto.')}
      <div class="bx-lista">${at.map(pjCard).join('')}${rotCartoes()}
        ${jeitoNovo() ? cartaoColchao() : ''}
        ${S.casaOff ? '' : `<button class="bx-pj" data-go="casa"><span class="bx-pj-c">${ART.scn.casa().replace('xMidYMax', 'xMaxYMax')}</span><span class="bx-pj-m"><b>${S.casa ? esc(S.casa.nome) : 'Casa do casal'}</b><small>${S.casa ? 'Quanto a casa custou e quem pagou' : 'Os gastos da casa, divididos com alguém'}</small></span></button>`}
        ${jeitoNovo() && recurso('obra') ? cartaoObraProj() : ''}
        <button class="bx-novo" data-go="proj-novo">${ICON.plus}<span>Novo projeto</span></button></div>
      ${rotEntrada()}
      ${enc.length ? `<div class="section-title">Encerrados</div><div class="bx-lista bx-enc">${enc.map(pjCard).join('')}</div>` : ''}
      ${(S.metas || []).length ? `<button class="pl-link" data-go="metas">🏆 Suas metas continuam em Metas ›</button>` : ''}`;
  }
  // o controle separado (caixa da obra ou outro nome) só aparece para quem ligou, e só aqui
  function cartaoObraProj() {
    const dv = dividaObra();
    return `<button class="bx-pj" data-go="caixaobra"><span class="bx-pj-c">${ART.scn.reforma().replace('xMidYMax', 'xMaxYMax')}</span><span class="bx-pj-m"><b>${esc(CX())}</b><small>tem hoje ${fmt(saldoObra())}, separado do seu dinheiro</small>${dv > 0.009 ? `<small class="neg">Falta devolver ${fmt(dv)}</small>` : ''}</span></button>`;
  }
  function viewProjNovo() {
    return `${topbar('Novo projeto', '', '', 'projetos')}${bxMini('maroto', '', '', 'O que vamos aprontar desta vez?', 'Escolha um modelo. Ele já vem com o básico, e dá para mudar tudo.')}
      <div class="bx-lista">${Object.entries(ART.MD).map(([k, m]) => `<button class="bx-pj" ${k === 'casa' ? 'data-go="casa"' : `data-action="pj-modelo" data-k="${k}"`}><span class="bx-pj-c">${ART.scn[k]().replace('xMidYMax', 'xMaxYMax')}</span><span class="bx-pj-m"><b>${m.n}</b><small>${m.d}</small></span></button>`).join('')}</div>
      <p class="faint bx-nota">Vale qualquer projeto que seja dentro da lei.</p>`;
  }
  const pjPasso = v => v >= 50000 ? 5000 : v >= 10000 ? 1000 : 250;
  const pjNum = v => v ? r2(v).toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) : '';
  function viewProjMontar() {
    const D = S.pjD; if (!D) return viewProjNovo();
    const M = ART.MD[D.mod], v = parseMoney(D.total) || 0;
    return `${topbar(D.id ? 'Mudar o projeto' : M.n, '', '', D.id ? 'projeto' : 'proj-novo')}
      ${D.id ? '' : bxMini(M.a === 'capacete' ? 'susto' : 'maroto', M.a, M.t, M.q)}
      <label class="field-label" for="pj-nome">Nome do projeto</label><input class="input" id="pj-nome" data-pjf="nome" maxlength="40" autocomplete="off" placeholder="Ex.: formatura da Ana" value="${esc(D.nome)}">
      <div class="card bx-c"><label for="pj-total"><b>Quero gastar no total</b></label><div class="bx-tot"><span>R$</span><input id="pj-total" data-pjf="total" inputmode="decimal" autocomplete="off" maxlength="13" placeholder="0" value="${esc(D.total)}"></div>
        <small class="muted">Toque no valor para digitar o total.</small>
        <div class="btn-row"><button class="btn ghost" data-action="pj-passo" data-n="-1">Menos ${pjNum(pjPasso(v))}</button><button class="btn ghost" data-action="pj-passo" data-n="1">Mais ${pjNum(pjPasso(v))}</button></div></div>
      <div class="card bx-c"><b>Para onde vai o dinheiro</b><p class="muted">${D.partes.length ? 'Toque para tirar o que não usa.' : 'Escreva a primeira parte. Ex.: inscrição, uniforme.'}</p>
        <div class="chips wrap">${D.partes.map((x, i) => `<button class="chip ${x.off ? '' : 'on'}" aria-pressed="${!x.off}" data-action="pj-parte-on" data-i="${i}">${esc(x.n)}</button>`).join('')}</div>
        <div class="bx-add"><input class="input" id="pj-nova" data-pjf="nova" maxlength="24" autocomplete="off" placeholder="Outra parte" aria-label="Outra parte" value="${esc(D.nova || '')}"><button class="btn ghost" data-action="pj-parte-nova">Incluir</button></div></div>
      <div class="card bx-c"><b>Quando vai ser</b><p class="muted">Se quiser. Com a data eu calculo quanto guardar por mês e quanto dá para gastar por dia.</p>
        <div class="bx-datas"><label>Começa<input class="input" type="date" data-pjf="ini" value="${D.ini || ''}"></label><label>Termina<input class="input" type="date" data-pjf="fim" value="${D.fim || ''}"></label></div></div>
      <button class="btn bx-cheio" data-action="pj-criar">${D.id ? 'Salvar' : 'Criar projeto'}</button>
      ${D.id ? `<div class="btn-row"><button class="btn ghost" data-action="pj-encerrar">${pjPor(D.id) && pjPor(D.id).fim_em ? 'Reabrir projeto' : 'Encerrar projeto'}</button><button class="btn danger" data-action="pj-apagar">${S.pjApagar ? 'Toque para confirmar' : 'Apagar'}</button></div><p class="faint bx-nota">Encerrar guarda o projeto como histórico. Apagar tira só o projeto: os gastos continuam nos seus lançamentos.</p>` : ''}`;
  }
  async function pjCriar(btn) {
    const D = S.pjD, nome = D.nome.trim(), total = r2(parseMoney(D.total));
    if (!nome) return toast('Dê um nome para o projeto');
    if (!(total > 0)) return toast('Digite quanto quer gastar no total');
    if (D.ini && D.fim && D.fim < D.ini) return toast('A data do fim está antes do começo');
    const dados = { nome, total, partes: D.partes.filter(x => !x.off).map(({ off, ...x }) => x), ini: D.ini || null, fim: D.fim || null };
    btn.disabled = true;
    const novo = !D.id, id = D.id || uuid().slice(0, 8);
    const ok = await pjMudar(l => novo ? [{ id, mod: D.mod, criado: hoje(), guardado: [], ex: { on: [], it: {} }, ...dados }, ...l] : l.map(p => p.id === id ? { ...p, ...dados } : p), novo ? '' : 'Projeto salvo');
    if (!ok) { btn.disabled = false; return; }
    S.pjD = null; S.pjId = id; S.bxLn = 0; if (novo) S.pjAba = 'resumo'; go('projeto'); if (novo) festa();
  }

  // ---------- a tela do projeto ----------
  function falasProjeto(p, k) {
    const M = pjModelo(p), base = { a: M.a, t: M.t };
    if (S.bxMsg && S.bxMsg.id === p.id && k.tem >= 0) return [S.bxMsg, ...falasProjeto2(p, k, M, base)];
    return falasProjeto2(p, k, M, base);
  }
  function falasProjeto2(p, k, M, base) {
    const A = lig(p).et && !leve(p) && !p.fim_em && k.tem >= 0 ? pjAndamento(p) : null;
    if (A && A.tem && A.gasto !== null && A.pronto < 100 && A.gasto - A.pronto >= FRENTE) return [{ ...base, m: 'oculos', q: 'O dinheiro correu mais que o trabalho. Eu reparei.', d: `Está ${A.pronto}% pronto e ${A.gasto}% do previsto já saiu. Se não foi material comprado antes, confira antes de pagar mais.` }, ...falasProjeto3(p, k, M, base)];
    return falasProjeto3(p, k, M, base);
  }
  function falasProjeto3(p, k, M, base) {
    if (lig(p).it && !leve(p) && k.tem >= 0) return [{ ...base, m: 'maroto', q: 'Um orçamento só? É o meu prato preferido.', d: 'Peça preço para duas ou três pessoas antes de fechar. A diferença costuma aparecer.' }, { ...base, m: 'oculos', q: 'Pagar tudo adiantado me dá uma fome.', d: 'Combine o pagamento por etapa pronta, e não tudo no começo.' }, ...(lig(p).no ? [{ ...base, m: 'come', q: 'Nota perdida é goiaba minha.', d: 'Guarde a foto no dia do pagamento. Ela serve para garantia, troca e para conferir o que foi pago.' }] : [])];
    if (k.tem < 0) return [{ m: 'calmo', q: `Passou um pouco do que você ${k.cx ? 'guardou' : 'previu'}. Acontece.`, d: k.cx ? `Faltam ${fmtP(-k.tem)}. Dá para guardar esse valor ou cortar algo que ainda não foi pago.` : `Passou ${fmtP(-k.tem)}. Dá para cortar algo que ainda não foi pago ou aumentar o total em Mudar.` }];
    if (k.rolando) { const f = { ...base, m: 'oculos', q: 'Chegou o dia! Eu só vim pela comida.', d: `Dá para gastar até ${fmtP(k.dia)} por dia, de hoje até ${fmtCurto(p.fim)}, sem passar.` };
      if (k.dia < k.total / k.nDias * 0.4) return [{ ...f, m: 'calmo', q: 'Vamos com calma nos próximos dias.' }];
      return [f, ...M.l.map(([m, q, d]) => ({ ...base, m, q, d }))]; }
    const perto = p.ini > hoje() && difDias(hoje(), p.ini) < 31, guardar = perto && k.falta ? (k.junto ? '' : ` Falta juntar ${fmtP(k.falta)} até ${fmtCurto(p.ini)}.`) : k.meses && k.falta ? ` Guardando ${fmtP(Math.ceil(k.falta / k.meses))} por mês, fecha até ${fmtCurto(p.ini)}.` : '';
    const f = !k.falta ? { ...base, m: 'come', q: 'Fechou! Vou fingir que eu ajudei.', d: 'Você guardou tudo que estava previsto. O que entrar a mais vira folga.' }
      : k.junto ? { ...base, m: 'maroto', q: `Estou de olho nesses ${fmtP(k.cx ? k.tem : k.junto)}. De olho, não de boca.`, d: `Faltam ${fmtP(k.falta)}.${guardar}` }
      : { ...base, m: 'maroto', q: k.sp ? 'Já tem coisa paga. Assim eu fico sem assunto.' : 'Projeto novinho e nem uma moeda para eu morder.', d: `${guardar.trim() || 'Separe qualquer valor para começar. R$ 20 já servem.'}` };
    return [f, ...M.l.map(([m, q, d]) => ({ ...base, m, q, d }))];
  }
  function viewProjeto() {
    const p = pjPor(S.pjId); if (!p) return viewProjetos();
    const k = pjConta(p), pr = Math.min(1, k.total ? k.junto / k.total : 0), mx = Math.max(k.total, k.junto, k.sp, 1), pc = v => Math.max(0, Math.min(100, v / mx * 100));
    const L0 = lig(p), agora = L0.et && !leve(p) && !p.fim_em && etOrdem(p).filter(e => e.ini && e.ini <= hoje() && !e.ok).pop(), placa = p.fim_em ? 'Encerrado' : (viaMod(p) || evMod(p)) && p.ini > hoje() ? viaFalta(p) : agora ? `Agora: ${esc(agora.n)}` : k.rolando ? `Dia ${k.nDia} de ${k.nDias}` : pr >= 1 ? (k.ent ? 'Entrou tudo!' : 'Tudo guardado!') : k.junto ? `${Math.floor(pr * 100)}% ${k.ent ? 'entrou' : 'guardado'}` : k.sp ? `${Math.round(k.sp / (k.total || 1) * 100)}% gasto` : 'Vamos começar';
    const partes = p.partes.map((c, i) => ({ c, i, v: pjGasto(p, c.id) })), solto = pjGasto(p, null), ls = (lig(p).it ? pjJunta : z => z)(pjLancs(p).filter(l => !pjAg(p, l))), m = catMap(), cm = contaMap(), n = S.pjTodos ? ls.length : 5;
    const abertos = pjItens(p).filter(i => !itSimples(p, i).k).length + pjPlanos(p).filter(q => plInfo(p, q).datas.length).length, L = lig(p), cresce = L.et || L.no || (L.ro && viaMod(p)) || (L.co && evMod(p));
    const lista = [['resumo', cresce ? 'Resumo' : 'Até agora'], !L.it && ['itens', `Lista${abertos && !cresce ? ` (${abertos})` : ''}`], L.et && ['etapas', pal(p).Ets], L.ro && viaMod(p) && ['roteiro', 'Roteiro'], L.co && evMod(p) && ['convidados', 'Convidados'], L.pe && ['pessoas', leve(p) ? 'Contatos' : 'Pessoas'], L.no && ['notas', viaMod(p) ? 'Reservas' : 'Notas']].filter(Boolean);
    const quer = L.it && S.pjAba === 'itens' ? 'etapas' : S.pjAba, aba = lista.some(x => x[0] === quer) ? quer : 'resumo', abas = `<div class="seg bx-abas ${lista.length > 2 ? 'mais' : ''}">${lista.map(x => `<button class="${aba === x[0] ? 'on' : ''}" data-action="pj-aba" data-a="${x[0]}">${x[1]}</button>`).join('')}</div>`;

    const temSolto = ls.some(l => l.tipo === 'despesa' && !pjParteDe(p, l));
    return `${topbar(esc(p.nome), '', `<button class="icon-btn" data-action="pj-mudar" aria-label="Mudar o projeto">✏️</button>`, 'projetos')}
      ${abas}${aba === 'itens' ? viewProjItens(p) : aba === 'etapas' ? viewEtapas(p) : aba === 'roteiro' ? viewRoteiro(p) : aba === 'convidados' ? viewConvidados(p) : aba === 'pessoas' ? viewPessoas(p) : aba === 'notas' ? viewNotas(p) : `
      ${L.it ? pjCompleto(p, k, placa) : `<div class="card bx-c"><div class="pj-cab"><span>${k.tem < 0 ? (k.cx ? 'Gastei mais do que guardei' : 'Passei do previsto') : k.cx ? 'Ainda tenho' : pjPlanos(p).length ? 'Falta para o total' : 'Ainda posso gastar'}</span><em>${placa}</em></div><div class="bx-big num ${k.tem < 0 ? 'neg' : 'pos'}">${fmtP(Math.abs(k.tem))}</div>
        <div class="bx-pote" role="img" aria-label="Gastei ${fmtP(k.sp)} de ${fmtP(k.total)}"><i style="width:${pc(k.sp)}%"></i>${k.cx ? `<i class="g" style="width:${pc(k.tem)}%"></i>` : ''}</div>
        <div class="bx-tri"><div><span>Previsto</span><b class="num">${fmtP(k.total)}</b></div><div><span class="g">${k.ent ? 'Entrou' : 'Guardado'}</span><b class="num">${fmtP(k.junto)}</b></div><div><span class="s">Gasto</span><b class="num">${fmtP(k.sp)}</b></div></div>
        ${k.junto && !k.cx ? `<small class="muted">${k.junto >= k.sp ? `Do que entrou, sobram ${fmtP(r2(k.junto - k.sp))}.` : `Saíram ${fmtP(r2(k.sp - k.junto))} a mais do que entrou.`}</small>` : ''}${k.ent && k.sv ? `<small class="muted">Entrou soma ${fmtP(k.ent)} que você recebeu e ${fmtP(k.sv)} que separou.</small>` : ''}${k.areceber > 0.004 ? `<small class="muted">Ainda vai entrar ${fmtP(k.areceber)}.</small>` : ''}${k.apagar > 0.004 ? `<small class="muted">Do que gastei, ${fmtP(k.apagar)} ainda vou pagar (fatura ou conta marcada).</small>` : ''}</div>`}
      ${p.fim_em ? '' : `<div class="btn-row bx-dois"><button class="btn verde" data-action="pj-entrar">Entrou</button><button class="btn" data-action="pj-gastar">Gastei</button></div>`}
      ${bxPequeno(ART.scn[ART.scn[p.mod] ? p.mod : 'zero'](), falasProjeto(p, k))}
      ${viaMod(p) ? cardViagem(p, k) : evMod(p) ? cardEvento(p, k) : ''}${viaConvite(p)}${linhaAndamento(p)}
      ${cresce ? pjResolver(p) : ''}${plResumo(p)}
      ${L.et ? '' : `<div class="section-title">Para onde vai</div>
      <div class="list">${partes.map(({ c, i, v }) => `<button class="bx-ln" data-action="pj-parte" data-id="${c.id}">${ART.icone(c.n, i, esc)}<b>${esc(c.n)}</b><span class="num">${fmtP(v)}</span><small>${c.v ? (v > c.v ? `passou ${fmtP(v - c.v)} dos ${fmtP(c.v)} previstos` : `de ${fmtP(c.v)} previstos`) : v ? `${Math.round(v / (k.total || 1) * 100)}% do total` : 'nenhum gasto ainda'}</small></button>`).join('')}${temSolto ? `<button class="bx-ln" data-action="pj-parte" data-id="">${ART.icone('?', 4, esc)}<b>Sem parte</b><span class="num">${fmtP(solto)}</span><small>toque para ver</small></button>` : ''}${!partes.length && !temSolto ? '<div class="empty" style="padding:16px">Sem partes. Toque em ✏️ para criar.</div>' : ''}</div>`}
      ${ls.length ? `<div class="section-title">${k.ent || k.areceber ? 'Entradas e gastos do projeto' : 'Gastos do projeto'}</div><div class="list">${ls.slice(0, n).map(l => L.it ? gastoLinha(p, l) : itemLanc(l, { m, cm, showDate: true })).join('')}</div>${ls.length > 5 ? `<button class="pb-mais" data-action="pj-todos">${S.pjTodos ? 'Mostrar menos' : `Mostrar todos (${ls.length})`}</button>` : ''}` : ''}
      ${p.ex.on.filter(e => !exCoberto(p, e)).map(e => pjExtra(p, e)).join('')}
      <button class="btn ghost bx-cheio" data-go="proj-extras">${cresce || (p.ex.on.length && !leve(p)) ? 'Ligar ou desligar partes' : pal(p).quero}</button>`}`;
  }
  // ---------- itens (v2.51): o que falta comprar ou pagar. É lista de planejamento: só vira gasto quando a pessoa lança. ----------
  const pjItens = p => p.itens || [];
  function pjItensConta(p) {
    const its = pjItens(p).map(i => itSimples(p, i)), abertos = its.filter(i => !i.k), falta = r2(abertos.reduce((t, i) => t + (+i.v || 0), 0));
    const k = pjConta(p), parc = r2(pjPlanos(p).reduce((t, q) => t + plInfo(p, q).falta, 0)), comP = pjPlanos(p).length > 0;
    return { parc, comP, total: r2(falta + parc), sobra: r2(k.tem - falta - parc), its, abertos, feitos: its.filter(i => i.k), falta, semPreco: abertos.filter(i => !i.v).length };
  }
  function viewProjItens(p) {
    const I = pjItensConta(p), D = S.pjIt = S.pjIt && S.pjIt.id === p.id ? S.pjIt : { id: p.id, t: '', v: '', parte: '' };
    const sug = (ART.ITENS[p.mod] || ART.ITENS.zero).filter(t => !I.its.some(i => semAcento(i.t) === semAcento(t)));
    const linha = i => { const pt = p.partes.find(x => x.id === i.parte); return `<div class="bx-it"><button class="bx-ok ${i.k ? 'on' : ''}" role="checkbox" aria-checked="${!!i.k}" aria-label="${esc(i.t)}" data-action="pj-it-ok" data-id="${i.id}">${i.k ? '✓' : ''}</button><button class="bx-itm" data-action="pj-it-abrir" data-id="${i.id}"><b class="${i.k ? 'feito' : ''}">${esc(i.t)}</b><span class="num ${i.v ? '' : 'muted'}">${i.v ? fmtP(i.v) : 'sem preço'}</span>${pt || i.n ? `<small>${[pt && pt.n, i.n].filter(Boolean).map(esc).join(' · ')}</small>` : ''}</button>${ctIcones(i, i.t, i.k ? '' : pedirPreco(i, p))}</div>`; };
    const form = `${p.fim_em ? '' : `<div class="card bx-c"><label for="it-t"><b>O que precisa comprar ou pagar?</b></label>
        <input class="input" id="it-t" data-pji="t" maxlength="80" autocomplete="off" enterkeyhint="next" placeholder="Ex.: ${esc((sug[0] || 'transporte').toLowerCase())}" value="${esc(D.t)}" style="margin-top:8px">
        <div class="bx-add"><input class="input num" id="it-v" data-pji="v" inputmode="decimal" autocomplete="off" placeholder="Quanto custa (se souber)" aria-label="Quanto custa" value="${esc(D.v)}"><button class="btn" data-action="pj-it-add">Incluir</button></div>
        ${p.partes.length ? `<div class="chips wrap it-pt" role="group" aria-label="Em qual parte">${p.partes.map(x => `<button class="chip ${D.parte === x.id ? 'on' : ''}" aria-pressed="${D.parte === x.id}" data-action="pj-it-parte" data-id="${x.id}">${esc(x.n)}</button>`).join('')}</div>` : ''}
        <button class="btn ghost bx-cheio pl-add" data-action="pl-novo">É em parcelas, uma por mês</button>
        ${!I.its.length && !I.comP ? `<p class="muted" style="margin-top:12px">Ou toque numa ideia:</p><div class="chips wrap">${sug.map(t => `<button class="chip it-sug" data-action="pj-it-sug" data-t="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>` : ''}</div>`}`, resumo = `${I.its.length || I.comP ? `<div class="it-res ${I.sobra < 0 ? 'neg' : ''}"><div><span>${I.comP ? 'Falta pagar' : 'Falta comprar'}</span><b class="num">${fmtP(I.total)}</b></div><div><span>${I.sobra < 0 ? (I.comP ? 'Passa do previsto' : 'Vai passar') : 'Depois sobra'}</span><b class="num">${fmtP(Math.abs(I.sobra))}</b></div>${I.semPreco ? `<small>${I.semPreco === 1 ? '1 item ainda está sem preço' : `${I.semPreco} itens ainda estão sem preço`} e não entra${I.semPreco === 1 ? '' : 'm'} nessa conta.</small>` : ''}</div>` : bxMini('maroto', pjModelo(p).a, pjModelo(p).t, 'Lista vazia é a minha preferida: ninguém lembra de nada.', 'Anote o que falta. Eu somo e digo se cabe no projeto.')}`;
    // com parcelas, primeiro o que falta pagar; o formulário vem depois
    return `${I.comP ? resumo + plLista(p) + '<div class="section-title">Incluir</div>' + form : form + resumo}
      ${I.abertos.length ? `<div class="section-title">${I.comP ? 'Uma vez só' : 'Falta'}</div><div class="list">${I.abertos.map(linha).join('')}</div>` : I.its.length ? '<div class="card empty" style="padding:16px">Tudo resolvido. Nada falta na lista.</div>' : ''}
      ${I.feitos.length ? `<div class="section-title">Já resolvi</div><div class="list it-feitos">${I.feitos.map(linha).join('')}</div>` : ''}`;
  }
  async function pjItAdd(p, t, v) {
    t = (t || '').trim(); if (!t) { toast('Escreva o que é'); const el = $('#it-t'); if (el) el.focus(); return; }
    const parte = S.pjIt.parte, n = parseMoney(v);
    if (await pjEditar(p.id, q => { q.itens = [...(q.itens || []), { id: uuid().slice(0, 8), t, v: n > 0 ? r2(n) : 0, parte, n: '', k: false }]; })) { S.pjIt = { id: p.id, t: '', v: '', parte }; render(); }
  }
  const pjItEditar = (p, id, fn, msg, desf) => pjEditar(p.id, q => { const i = (q.itens || []).find(x => x.id === id); if (i) fn(i, q); }, msg, desf);
  const pjItLancar = (p, i) => abrirLancamento(null, { proj: p.id, item: itSimples(p, i) });
  function pjItOk(p, i) {
    if (!i.k && itSimples(p, i).k) return toast('Já tem gasto lançado para ele. Para voltar, tire o gasto do projeto.');
    if (i.k || p.fim_em) return pjItEditar(p, i.id, x => { x.k = !x.k; });
    openSheet(`${shTit(esc(i.t))}<div class="bx-lista"><button class="bx-esc" data-act="lancar"><b>Comprei: lançar o gasto</b><small>Abre o lançamento já preenchido${i.v ? ` com ${fmtP(i.v)}` : ''}. Ao salvar, o item é riscado.</small></button><button class="bx-esc" data-act="riscar"><b>Só riscar da lista</b><small>Para o que já está lançado ou não custou nada.</small></button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'lancar') return pjItLancar(p, i);
        if (b.dataset.act === 'riscar') { b.disabled = true; if (!(await pjItEditar(p, i.id, x => { x.k = true; }))) { b.disabled = false; return; } }
        closeSheet(); };
    });
  }
  function pjItSheet(p, i) {
    let parte = i.parte || '';
    openSheet(`${shTit('Item do projeto')}${ctBarra(i, i.t, { mandar: mandarItem(p, i) })}<label class="field-label" for="ie-t">O que é</label><input class="input" id="ie-t" maxlength="80" value="${esc(i.t)}">
      <label class="field-label" for="ie-v">Quanto custa</label><input class="input num" id="ie-v" inputmode="decimal" placeholder="0,00" value="${i.v ? moneyInput(i.v) : ''}">
      ${p.partes.length ? `<div class="field-label">Em qual parte?</div><div class="chips wrap" style="padding-top:0">${p.partes.map(x => `<button class="chip ${x.id === parte ? 'on' : ''}" data-p="${x.id}">${esc(x.n)}</button>`).join('')}</div>` : ''}
      <label class="field-label" for="ie-n">Anotação</label><textarea class="input" id="ie-n" maxlength="400" placeholder="Loja, medida, cor">${esc(i.n || '')}</textarea>
      ${ctCampos(i)}${p.fim_em ? '' : `<button class="btn ghost bx-cheio" data-act="orc">Comparar orçamentos</button>`}
      <div class="btn-row"><button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button><button class="btn" data-act="ok">Salvar</button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.p) { parte = parte === b.dataset.p ? '' : b.dataset.p; $$('[data-p]', body).forEach(x => x.classList.toggle('on', x.dataset.p === parte)); return; }
        if (b.dataset.act === 'fechar') return closeSheet();
        b.disabled = true;
        if (b.dataset.act === 'tirar') { if (await pjEditar(p.id, q => { q.itens = (q.itens || []).filter(x => x.id !== i.id); }, 'Item tirado da lista', () => pjEditar(p.id, q => { q.itens = [...(q.itens || []), i]; }))) closeSheet(); else b.disabled = false; return; }
        const t = $('#ie-t', body).value.trim(), v = parseMoney($('#ie-v', body).value), n = $('#ie-n', body).value.trim();
        if (!t) { b.disabled = false; return toast('Escreva o que é'); }
        const ct = lkLer(body); if (!ct) { b.disabled = false; return; }
        const dados = { t, v: v > 0 ? r2(v) : 0, n, parte, ...ct };
        if (b.dataset.act === 'orc') { // a pessoa quer comparar: liga só o que isso precisa e já abre o item
          if (await pjEditar(p.id, q => { Object.assign(pjItens(q).find(x => x.id === i.id) || {}, dados); itParaLista(q); q.lig = { ...lig(q), et: true, it: true, pe: true }; }, 'Liguei os orçamentos neste projeto')) { closeSheet(); S.pjAba = 'etapas'; await carregarProjLanc([p.id]); abrirItemPj(pjPor(p.id), i.id); } else b.disabled = false; return; }
        if (await pjItEditar(p, i.id, x => { Object.assign(x, dados); }, 'Item salvo')) closeSheet(); else b.disabled = false; };
    });
  }

  // ---------- projeto que cresce (v2.58). p.lig = { et, it, pe, no }: Etapas, Materiais e serviços, Orçamentos e pessoas, Notas. Sem nada ligado, o projeto é o simples de sempre.
  // Etapa = parte com { ini, ok }. Item ganha { tp: 's'|'m', q, orcs: [{ id, p, v }], f: orçamento fechado }. Pessoas em p.pessoas = [{ id, n, tp: 'f'|'p', o, tel }].
  // Pagamento de item = lançamento normal com item:<id>. O que foi fechado e ainda não foi pago fica como lançamento pendente em A pagar: conta como "falta", nunca como gasto. ----------
  const LIGA = [['et', 'Etapas', 'Quando começa e quanto deve custar cada uma'], ['it', 'Materiais e serviços', 'A lista do que comprar e contratar em cada etapa'], ['pe', 'Orçamentos e pessoas', 'Comparar preços, fornecedores e prestadores'], ['no', 'Notas guardadas', 'Foto ou PDF de cada pagamento, com aviso do que falta']];
  const lig = p => p.lig || {};
  // o mesmo projeto fala a língua do assunto: na viagem, etapa vira parte, e serviço vira reserva
  const viaMod = p => p.mod === 'viagem';
  const evMod = p => p.mod === 'festa' || p.mod === 'casamento', coMod = p => p.mod === 'compra';
  const leve = p => viaMod(p) || evMod(p) || coMod(p); // partes sem data nem "quanto está pronto": conta o que já foi resolvido
  const PAL = { obra: { et: 'etapa', Et: 'Etapa', Ets: 'Etapas', s: 'Serviço', m: 'Material', ss: 'Serviços', ms: 'Materiais', um: 'material ou serviço', o: 'o material ou serviço', nenhum: 'Nenhum material ou serviço', dele: 'ele', exS: 'pedreiro', exM: 'cimento', exEt: 'muro e portão', exQ: '90 sacos', exN: 'Medida, marca, link', quero: 'Quero um projeto mais completo', tudo: 'Ligar tudo' },
    viagem: { et: 'parte', Et: 'Parte', Ets: 'Partes', s: 'Reserva', m: 'Compra', ss: 'Reservas', ms: 'Compras', um: 'reserva ou compra', o: 'a reserva ou compra', nenhum: 'Nenhuma reserva ou compra', dele: 'ela', exS: 'hotel', exM: 'combustível', exEt: 'compras', exQ: '7 noites', exN: 'Link, bairro, o que está incluso', exDe: 'pousada, locadora, site', exOf: 'aluguel de carro', ct: 'contato da viagem', ctNada: 'Hotel, locadora e guia aparecem aqui quando você anota um orçamento.', verbo: 'Reservar', feito: 'Reservado', quero: 'Quero organizar a viagem inteira', tudo: 'Ligar tudo e organizar a viagem', kit: 'Montar a lista do que reservar?',
      res: { ic: '🎫', guardar: 'Guardar a reserva', tit: 'Reserva guardada', cod: 'Código da reserva', exCod: 'ABC123', tirou: 'Reserva tirada', arq: 'comprovante' } },
    evento: { et: 'parte', Et: 'Parte', Ets: 'Partes', s: 'Serviço', m: 'Compra', ss: 'Contratar', ms: 'Comprar', um: 'serviço ou compra', o: 'o serviço ou a compra', nenhum: 'Nenhum serviço ou compra', dele: 'esse item', exS: 'decoração', exM: 'bebidas', exEt: 'lembrancinhas', exQ: '80 pessoas', exN: 'O que está incluso, link, medida', exDe: 'buffet, salão, loja', exOf: 'bolo e doces', ct: 'contato da festa', ctNada: 'Salão, buffet e fotógrafo aparecem aqui quando você anota um orçamento.', verbo: 'Fechar', feito: 'Resolvido', quero: 'Quero organizar a festa inteira', tudo: 'Ligar tudo e organizar a festa', kit: 'Montar a lista da festa?',
      res: { ic: '📄', guardar: 'Guardar o contrato', tit: 'Contrato guardado', cod: 'Número do contrato (se tiver)', exCod: '2027-15', tirou: 'Contrato tirado', arq: 'contrato' } },
    compra: { et: 'parte', Et: 'Parte', Ets: 'Partes', s: 'Serviço', m: 'Compra', ss: 'Serviços', ms: 'Compras', um: 'compra ou serviço', o: 'a compra ou o serviço', nenhum: 'Nenhuma compra ou serviço', dele: 'esse item', exS: 'entrega', exM: 'bicicleta', exEt: 'manutenção', exQ: '1 unidade', exN: 'Modelo, cor, link', exDe: 'loja do centro, site', exOf: 'loja de bicicletas', ct: 'contato da compra', ctNada: 'As lojas e vendedores aparecem aqui quando você anota um orçamento.', verbo: 'Escolher', feito: 'Resolvido', quero: 'Quero comparar orçamentos e guardar as notas', tudo: 'Ligar tudo', kit: 'Montar a lista da compra?' } };
  PAL.casamento = { ...PAL.evento, ct: 'contato do casamento', quero: 'Quero organizar o casamento inteiro', tudo: 'Ligar tudo e organizar o casamento', kit: 'Montar a lista do casamento?' };
  PAL.reforma = { ...PAL.obra, tudo: 'Ligar tudo, é uma construção' };
  const pal = p => PAL[p.mod === 'festa' ? 'evento' : p.mod] || PAL.obra;
  const LIGA_VIA = [['et', 'Partes da viagem', 'Passagem, hotel, comida: quanto deve custar cada uma'], ['it', 'Reservas e compras', 'A lista do que reservar e comprar'], ['pe', 'Orçamentos e contatos', 'Comparar preços de hotel, locadora e passeio, com WhatsApp'], ['ro', 'Roteiro', 'O que fazer em cada dia, e as ideias ainda sem dia'], ['no', 'Reservas guardadas', 'Código, horário e comprovante num lugar só']];
  const LIGA_EV = [['et', 'Partes da festa', 'Espaço, comida, decoração: quanto deve custar cada uma'], ['it', 'O que contratar e comprar', 'A lista de cada parte, com aviso do que fechar primeiro'], ['pe', 'Orçamentos e contatos', 'Comparar salão, buffet e fotógrafo, com WhatsApp'], ['co', 'Convidados', 'Quem vem, quantos são e quanto custa cada um'], ['no', 'Contratos e notas', 'Foto ou PDF do contrato e de cada pagamento']];
  const LIGA_CO = [['et', 'Partes da compra', 'O item, a entrega, os documentos: quanto deve custar cada um'], ['it', 'Lista do que comprar', 'Tudo que entra na conta, além do item'], ['pe', 'Orçamentos e lojas', 'Comparar lojas e vendedores, com WhatsApp'], ['no', 'Notas e garantia', 'Foto ou PDF da nota de cada pagamento']];
  const ligas = p => viaMod(p) ? LIGA_VIA : p.mod === 'casamento' ? LIGA_EV.map(x => x[0] === 'et' ? ['et', 'Partes do casamento', x[2]] : x) : evMod(p) ? LIGA_EV : coMod(p) ? LIGA_CO : LIGA;
  const obraMod = p => p.mod === 'reforma' || p.mod === 'zero';
  // agendado = conta de item que está em A pagar. Compra no cartão já é gasto, mesmo com a fatura aberta.
  const pjAg = (p, l) => !!lig(p).it && l.tipo === 'despesa' && !l.pago && !!pjTag(l, 'item') && !tagCartao(l);
  const pjParteDe = (p, l) => { const it = lig(p).it && pjTag(l, 'item'), i = it && pjItens(p).find(x => x.id === it), t = i ? i.parte : pjTag(l, 'parte'); return p.partes.some(x => x.id === t) ? t : null; };
  // ao sair do simples, o item ganha tipo e, se o nome bate com uma parte, vai para ela
  const itParaLista = q => pjItens(q).forEach(i => { if (!i.tp) i.tp = viaMod(q) || evMod(q) ? 's' : 'm'; if (!i.parte) { const e = q.partes.find(x => semAcento(x.n) === semAcento(i.t)); if (e) i.parte = e.id; } });
  const itTipo = i => i.tp === 's' ? 's' : 'm';
  const pesPor = (p, id) => (p.pessoas || []).find(x => x.id === id) || null;
  function itInfo(p, i) {
    const ls = pjLancs(p).filter(l => l.tipo === 'despesa' && pjTag(l, 'item') === i.id), ag = ls.filter(l => pjAg(p, l)).sort((a, b) => a.data.localeCompare(b.data)), pagos = ls.filter(l => !pjAg(p, l));
    const pe = !!lig(p).pe, orcs = i.orcs || [], orc = orcs.find(o => o.id === i.f) || null, som = xs => r2(xs.reduce((t, l) => t + +l.valor, 0)), pago = som(pagos), marcado = som(ag);
    const comb = orc ? +orc.v || 0 : pe ? 0 : +i.v || 0, resta = i.k ? 0 : Math.max(0, r2(comb - pago)), falta = Math.max(resta, marcado);
    const decidir = orcs.length > 0 && !orc, feito = !falta && (!!i.k || (pago > 0 && !decidir)), fatura = som(pagos.filter(l => !l.pago)); // fatura = parcelas no cartão que ainda vão vencer
    return { fatura, orcs, orc, pagos, ag, pago, marcado, comb, resta, falta, feito, fe: r2(pago + falta), semData: r2(Math.max(0, resta - marcado)), aberto: !feito && !comb && !falta };
  }
  // no projeto simples, o que já foi lançado para o item sai do que falta comprar
  function itSimples(p, i) {
    const o = (i.orcs || []).find(y => y.id === i.f), v = o ? +o.v || 0 : +i.v || 0, g = r2(pjLancs(p).filter(l => l.tipo === 'despesa' && pjTag(l, 'item') === i.id).reduce((t, l) => t + +l.valor, 0));
    return { ...i, v: i.k || !g ? v : g >= v - 0.004 ? g : r2(v - g), k: !!i.k || (g > 0 && g >= v - 0.004), lancado: g };
  }
  const itDaEtapa = (p, id) => pjItens(p).filter(i => (p.partes.some(x => x.id === i.parte) ? i.parte : '') === (id || ''));
  function etInfo(p, e) { // e = etapa, ou null para o que está sem etapa
    const its = lig(p).it ? itDaEtapa(p, e && e.id) : [], inf = its.map(i => itInfo(p, i)), pago = pjGasto(p, e ? e.id : null);
    const parc = pjPlanos(p).filter(q => (p.partes.some(x => x.id === q.parte) ? q.parte : '') === (e ? e.id : '')).reduce((t, q) => t + plInfo(p, q).falta, 0);
    return { its, inf, pago, fe: r2(pago + inf.reduce((t, x) => t + x.falta, 0) + parc), abertos: inf.filter(x => x.aberto).length };
  }
  const etOrdem = p => p.partes.map((e, i) => ({ e, i })).sort((a, b) => (a.e.ini || '9').localeCompare(b.e.ini || '9') || a.i - b.i).map(x => x.e);
  const etQuando = e => e.ok ? 'terminada' : e.ini ? `${e.ini <= hoje() ? 'começou' : 'começa'} ${plDia(e.ini)}` : 'sem data de início';
  const barra3 = (pago, fe, t) => { const m = Math.max(t, fe, 1); return `<div class="bx-pote et-bar"><i style="width:${pago / m * 100}%"></i><i class="g" style="width:${Math.max(0, fe - pago) / m * 100}%"></i></div>`; };
  const tri3 = (a, b, c) => `<div class="bx-tri et-tri"><div><span>Previsto</span><b class="num">${a ? fmtP(a) : 'sem valor'}</b></div><div><span class="g">Fechado</span><b class="num">${fmtP(b)}</b></div><div><span class="s">Gasto</span><b class="num">${fmtP(c)}</b></div></div>`;
  // ---------- andamento (v2.61): a pessoa diz quanto da etapa está pronto; o projeto soma pesando pelo previsto de cada uma ----------
  const etPronto = e => e.ok ? 100 : Math.max(0, Math.min(99, +e.and || 0));
  const FRENTE = 20; // pontos de diferença entre gasto e pronto que já merecem aviso
  function pjAndamento(p) {
    const es = p.partes, com = es.filter(e => +e.v > 0), soma = com.reduce((t, e) => t + +e.v, 0), sem = es.length - com.length;
    // etapa ainda sem valor divide o que sobra do total; se não sobra nada, pesa como a média das outras
    const pesoSem = !sem ? 0 : p.total > soma ? (p.total - soma) / sem : com.length ? soma / com.length : 1, base = soma + pesoSem * sem;
    const pronto = base ? Math.round(es.reduce((t, e) => t + (+e.v || pesoSem) * etPronto(e), 0) / base) : 0, sp = pjGasto(p), prev = com.length || p.total ? r2(base) : 0;
    return { pronto: pronto === 100 && es.some(e => !e.ok) ? 99 : pronto, sp, prev, gasto: prev ? Math.round(sp / prev * 100) : null, tem: es.some(e => etPronto(e) > 0) };
  }
  const barraDe = (n, pc, cl) => `<div class="an-l"><span>${n}</span><b class="num">${pc}%</b><div class="bx-pote" role="img" aria-label="${n} ${pc}%"><i class="${cl}" style="width:${Math.min(100, pc)}%"></i></div></div>`;
  function andCompara(pronto, gasto) {
    if (gasto === null) return '';
    if (gasto > 100) return `<small class="at">Já saiu mais do que o previsto.</small>`;
    if (pronto < 100 && gasto - pronto >= FRENTE) return `<small class="at">O dinheiro está na frente do trabalho. Se foi material comprado antes, tudo bem. Se não, confira antes de pagar mais.</small>`;
    return pronto - gasto >= FRENTE ? '<small class="muted">O trabalho está na frente do dinheiro. Confira se falta lançar algum pagamento.</small>' : '';
  }
  function cardAndamento(p) {
    if (leve(p)) return cardReservado(p);
    const A = pjAndamento(p); if (!p.partes.length || (!A.tem && !A.sp)) return '';
    return `<div class="card bx-c an-c">${barraDe('Pronto', A.pronto, 'g')}${A.gasto === null ? '' : barraDe('Gasto', A.gasto, '')}${A.prev ? `<small class="muted">Gastei <b class="num">${fmtP(A.sp)}</b> de <b class="num">${fmtP(A.prev)}</b> previstos.</small>` : ''}${A.tem ? andCompara(A.pronto, A.gasto) : '<small class="muted">Abra uma etapa e toque em quanto já está pronto.</small>'}</div>`;
  }
  function etLinha(p, e) {
    const x = etInfo(p, e), v = e && +e.v || 0, it = lig(p).it, pr = e ? etPronto(e) : 0, passa = r2((it ? x.fe : x.pago) - v);
    const dir = !e || leve(p) ? '' : pr === 100 ? '<em class="ok">✓ pronta</em>' : pr ? `<em>${pr}% pronta</em>` : '';
    return `<button class="et-ln" data-action="pj-et" data-id="${e ? e.id : ''}"><b>${e ? esc(e.n) : `Sem ${pal(p).et}`}</b>${dir}<small class="et-din">${x.pago || v ? `Gastei <b class="num">${fmtP(x.pago)}</b>${v ? ` de <b class="num">${fmtP(v)}</b>` : e ? ', sem previsto' : ''}` : e ? 'Sem valor previsto' : `Toque para escolher a ${pal(p).et} de cada um`}</small>${v ? barra3(x.pago, it ? x.fe : x.pago, v) : ''}${(q => q.length ? `<small class="et-pas">${q.join(' · ')}</small>` : '')([e && !e.ok && !leve(p) && etQuando(e).replace(/^./, c => c.toUpperCase()), x.abertos && `<i class="ad">${x.abertos} a decidir</i>`].filter(Boolean))}${v && passa > 0.004 ? `<small class="at et-pas">${pr === 100 ? 'Custou' : 'Passa'} ${fmtP(passa)} ${pr === 100 ? 'a mais que o' : 'do'} previsto</small>` : v && pr === 100 && x.pago && passa < -0.004 ? `<small class="ok et-pas">Custou ${fmtP(-passa)} a menos que o previsto</small>` : ''}</button>`;
  }
  const ET_OBRA = [['Terreno e papelada', [['s', 'Topografia'], ['s', 'Limpar e nivelar'], ['s', 'Projeto e licença']]], ['Fundação', [['s', 'Pedreiro da fundação'], ['m', 'Cimento'], ['m', 'Ferro'], ['m', 'Areia e brita']]], ['Paredes', [['s', 'Pedreiro das paredes'], ['m', 'Tijolo'], ['m', 'Cimento'], ['m', 'Areia']]], ['Telhado', [['s', 'Carpinteiro'], ['m', 'Madeira'], ['m', 'Telhas'], ['m', 'Calhas']]], ['Elétrica e água', [['s', 'Eletricista'], ['s', 'Encanador'], ['m', 'Fios e disjuntores'], ['m', 'Tubos e conexões'], ['m', 'Caixa d’água']]], ['Acabamento', [['s', 'Pintor'], ['m', 'Piso'], ['m', 'Tinta'], ['m', 'Portas e janelas'], ['m', 'Louças e metais']]]];
  const semEtapa = p => (lig(p).it && itDaEtapa(p, '').length > 0) || pjLancs(p).some(l => l.tipo === 'despesa' && !pjAg(p, l) && !pjParteDe(p, l));
  function viewEtapas(p) {
    const L = lig(p), es = etOrdem(p), soma = r2(p.partes.reduce((t, e) => t + (+e.v || 0), 0)), dif = r2(soma - p.total), kit = obraMod(p) && !p.fim_em && !ET_OBRA.some(k => p.partes.some(e => semAcento(e.n) === semAcento(k[0])));
    return `${viaKit(p)}${kit ? `<div class="card bx-c"><b>É uma construção?</b><p class="muted">Eu coloco seis etapas prontas, do terreno ao acabamento. Depois você muda o que quiser.</p><button class="btn bx-cheio" data-action="pj-et-kit" style="margin-top:6px">Usar etapas de construção</button></div>` : ''}
      ${cardAndamento(p)}<div class="list">${es.map(e => etLinha(p, e)).join('')}${semEtapa(p) ? etLinha(p, null) : ''}${!es.length && !semEtapa(p) ? `<div class="empty" style="padding:16px">Nenhuma ${pal(p).et} ainda.</div>` : ''}</div>
      ${p.fim_em ? '' : `<button class="btn ghost bx-cheio" data-action="pj-et-nova">Nova ${pal(p).et}</button>`}
      ${soma && Math.abs(dif) > 0.004 ? `<div class="et-som"><span>As ${pal(p).Ets.toLowerCase()} somam <b class="num">${fmtP(soma)}</b>. ${dif > 0 ? `São ${fmtP(dif)} a mais` : `Ainda sobram ${fmtP(-dif)}`} ${dif > 0 ? 'do que o' : 'do'} total do projeto.</span>${p.fim_em || dif < 0 ? '' : `<button class="chip" data-action="pj-et-total">Usar ${fmtP(soma)} como total</button>`}</div>` : ''}
      ${L.it ? `${plLista(p)}${p.fim_em || !plLivres().length ? '' : '<button class="pb-mais" data-action="pl-novo">Trazer uma conta fixa para o projeto</button>'}` : ''}`;
  }
  function itLinha(p, i) {
    const x = itInfo(p, i), pe = lig(p).pe, pes = x.orc && pesPor(p, x.orc.p), n = x.orcs.length;
    const st = x.feito ? `<em class="ok">${x.pago ? 'pago' : 'resolvido'}</em>` : x.aberto ? `<em class="at">${pe ? (n ? `${n} orçamento${n > 1 ? 's' : ''}` : 'sem orçamento') : 'sem valor'}</em>` : x.falta ? `<em>falta ${fmtP(x.falta)}</em>` : '';
    const ic = ctIcones(i, i.t, x.aberto ? pedirPreco(i, p) : ''), em = h => ic ? `<div class="ps-ln">${h}${ic}</div>` : h;
    return em(`<button class="et-ln" data-action="pj-item-ver" data-id="${i.id}"><b class="${x.feito ? 'feito' : ''}">${esc(i.t)}</b><b class="num">${x.fe ? fmtP(x.fe) : ''}</b><small>${[i.q && esc(i.q), pes && esc(pes.n), x.aberto && (pe && i.v ? `previsto ${fmtP(i.v)}` : 'a decidir')].filter(Boolean).join(' · ')}</small>${st}</button>`);
  }
  function viewProjEtapa() {
    const p = pjPor(S.pjId); if (!p) return viewProjetos(); const e = p.partes.find(x => x.id === S.pjEt) || null, L = lig(p), x = etInfo(p, e), m = catMap(), cm = contaMap();
    const bloco = (tp, n) => { const xs = x.its.filter(i => itTipo(i) === tp); return xs.length ? `<div class="section-title">${n}</div><div class="list">${xs.map(i => itLinha(p, i)).join('')}</div>` : ''; };
    const kit = e && L.it && (leve(p) ? [e.n, viaIdeias(p, e)] : obraMod(p) && ET_OBRA.find(k => semAcento(k[0]) === semAcento(e.n))), sug = kit ? kit[1].filter(([, n]) => !x.its.some(i => semAcento(i.t) === semAcento(n))) : [];
    const soltos = pjLancs(p).filter(l => l.tipo === 'despesa' && !pjAg(p, l) && pjParteDe(p, l) === (e ? e.id : null) && !(L.it && pjItens(p).some(i => i.id === pjTag(l, 'item'))));
    return `${topbar(e ? esc(e.n) : `Sem ${pal(p).et}`, esc(p.nome), e && !p.fim_em ? '<button class="icon-btn" data-action="pj-et-mudar" aria-label="Mudar">✏️</button>' : '', 'projeto')}
      ${e ? `<div class="card bx-c"><div class="et-topo"><span>${leve(p) ? (x.its.length ? `${x.its.length} na lista` : 'Quanto deve custar?') : e.ok ? 'Etapa <b>terminada</b>' : e.ini ? `${e.ini <= hoje() ? 'Começou em' : 'Começa em'} <b>${plDia(e.ini)}</b>` : 'Sem data de início'}</span>${p.fim_em ? '' : `<button data-action="pj-et-mudar">${leve(p) ? (e.v ? 'Mudar o previsto' : 'Pôr o previsto') : e.ini || e.ok ? 'Mudar' : 'Pôr a data'}</button>`}</div>
        ${barra3(x.pago, L.it ? x.fe : x.pago, +e.v || 0)}${L.it ? tri3(+e.v || 0, x.fe, x.pago) : `<div class="bx-tri et-tri"><div><span>Previsto</span><b class="num">${e.v ? fmtP(e.v) : 'sem valor'}</b></div><div><span class="s">Gasto</span><b class="num">${fmtP(x.pago)}</b></div></div>`}
        ${p.fim_em || leve(p) ? '' : `<div class="an-q"><span id="an-q">Quanto já está pronto?</span><div class="seg" role="group" aria-labelledby="an-q">${[0, 25, 50, 75, 100].map(n => `<button class="${etPronto(e) === n ? 'on' : ''}" aria-pressed="${etPronto(e) === n}" data-action="pj-et-and" data-v="${n}">${n}%</button>`).join('')}</div></div>`}${e.v && etPronto(e) && !leve(p) ? andCompara(etPronto(e), Math.round(x.pago / e.v * 100)) : ''}</div>` : `<p class="faint bx-nota">Abra cada item e escolha a ${pal(p).et}.</p>`}
      ${L.it ? `${bloco('s', pal(p).ss)}${bloco('m', pal(p).ms)}${!x.its.length && !sug.length ? `<div class="card empty" style="padding:16px">${pal(p).nenhum} ainda.</div>` : ''}
        ${p.fim_em ? '' : `${sug.length ? `<div class="field-label">${x.its.length ? 'Falta algum destes?' : 'Costuma precisar de:'}</div><div class="chips wrap" style="padding-top:0">${sug.map(([tp, n]) => `<button class="chip it-sug" data-action="pj-mat-sug" data-tp="${tp}" data-t="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}<div class="btn-row"><button class="btn ghost" data-action="pj-mat-novo">Incluir na lista</button><button class="btn" data-action="pj-lancar" data-et="1">Lançar gasto</button></div><p class="faint bx-nota">Incluir só anota o que falta. Lançar registra o pagamento, à vista ou parcelado.</p>`}` : ''}
      ${soltos.length || !L.it ? `<div class="section-title">${L.it ? `Gastos sem ${pal(p).um}` : `Gastos desta ${pal(p).et}`}</div><div class="list">${soltos.map(l => L.it ? gastoLinha(p, l) : itemLanc(l, { m, cm, showDate: true })).join('') || '<div class="empty" style="padding:16px">Nenhum gasto ainda.</div>'}</div>` : ''}
      ${!L.it && !p.fim_em ? '<button class="btn bx-cheio" data-action="pj-gastar">Gastei</button>' : ''}`;
  }
  function pjEtSheet(p, e) {
    let ok = !!(e && e.ok), tirar = false; const n = e ? pjItens(p).filter(i => i.parte === e.id).length : 0;
    openSheet(`${shTit(e ? `Mudar a ${pal(p).et}` : `Nova ${pal(p).et}`)}<label class="field-label" for="et-n">Nome</label><input class="input" id="et-n" maxlength="40" autocomplete="off" placeholder="Ex.: ${pal(p).exEt}" value="${esc(e ? e.n : '')}">
      <div class="grid2"><div><label class="field-label" for="et-v">Quanto deve custar</label><input class="input num" id="et-v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${e && e.v ? moneyInput(e.v) : ''}"></div>${leve(p) ? '' : `<div><label class="field-label" for="et-i">Quando começa</label><input class="input" type="date" id="et-i" value="${esc(e && e.ini || '')}"></div>`}</div>
      ${e && !leve(p) ? `<button class="pl-av" role="switch" aria-checked="${ok}" data-act="pronta"><span><b>Etapa terminada</b><small>Ela para de aparecer nos avisos.</small></span><span class="switch ${ok ? 'on' : ''}"></span></button>` : ''}
      <div class="btn-row">${e ? '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>' : ''}<button class="btn" data-act="ok">Salvar</button></div>${e ? `<p class="faint bx-nota" id="et-av"></p>` : ''}`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'pronta') { ok = !ok; b.setAttribute('aria-checked', ok); $('.switch', b).classList.toggle('on', ok); return; }
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; $('#et-av', body).textContent = `Os gastos${n ? ' e a lista' : ''} desta ${pal(p).et} não se apagam: vão para "Sem ${pal(p).et}".`; return; }
          b.disabled = true; const pos = p.partes.findIndex(x => x.id === e.id);
          if (await pjEditar(p.id, q => { q.partes = q.partes.filter(x => x.id !== e.id); }, `${pal(p).Et} tirada`, () => pjEditar(p.id, q => { q.partes.splice(pos, 0, e); }))) { closeSheet(); go('projeto'); } else b.disabled = false; return; }
        const nome = $('#et-n', body).value.trim(), v = parseMoney($('#et-v', body).value), ini = leve(p) ? e && e.ini || null : $('#et-i', body).value || null;
        if (!nome) return toast(`Dê um nome para a ${pal(p).et}`);
        if (p.partes.some(x => (!e || x.id !== e.id) && semAcento(x.n) === semAcento(nome))) return toast(`Já existe uma ${pal(p).et} com esse nome`);
        b.disabled = true; const dados = { n: nome, v: v > 0 ? r2(v) : 0, ini, ok };
        if (await pjEditar(p.id, q => { if (e) Object.assign(q.partes.find(x => x.id === e.id) || {}, dados); else q.partes.push({ id: uuid().slice(0, 8), ...dados }); }, `${pal(p).Et} salva`)) closeSheet(); else b.disabled = false; };
    });
  }
  // material ou serviço: criar e mudar
  function pjMatSheet(p, i, pre = {}) {
    const pe = lig(p).pe, novo = !i, D = { tp: i ? itTipo(i) : pre.tp || (viaMod(p) || evMod(p) ? 's' : 'm'), parte: i ? i.parte || '' : pre.parte || '', k: !!(i && i.k) }, x = i && itInfo(p, i); let tirar = false;
    openSheet(`${shTit(novo ? 'Incluir na lista' : 'Mudar')}<div class="seg" id="ma-tp"><button data-tp="s">${pal(p).s}</button><button data-tp="m">${pal(p).m}</button></div>
      <label class="field-label" for="ma-t">O que é</label><input class="input" id="ma-t" maxlength="80" autocomplete="off" value="${esc(i ? i.t : '')}">
      <div class="grid2"><div><label class="field-label" for="ma-q">Quantidade</label><input class="input" id="ma-q" maxlength="40" autocomplete="off" placeholder="Ex.: ${pal(p).exQ}" value="${esc(i && i.q || '')}"></div><div><label class="field-label" for="ma-v">Valor previsto</label><input class="input num" id="ma-v" inputmode="decimal" autocomplete="off" placeholder="se souber" value="${i && i.v ? moneyInput(i.v) : ''}"></div></div>
      ${p.partes.length ? `<div class="field-label">Em qual ${pal(p).et}?</div><div class="chips wrap" id="ma-e" style="padding-top:0">${etOrdem(p).map(e => `<button class="chip" data-e="${e.id}">${esc(e.n)}</button>`).join('')}</div>` : ''}
      <label class="field-label" for="ma-n">Anotação</label><textarea class="input" id="ma-n" maxlength="400" placeholder="${pal(p).exN}">${esc(i && i.n || '')}</textarea>${ctCampos(i)}
      ${novo ? '' : `<button class="pl-av" role="switch" aria-checked="${D.k}" data-act="k"><span><b>Já resolvi</b><small>Não falta comprar nem pagar mais nada.</small></span><span class="switch ${D.k ? 'on' : ''}"></span></button>`}
      <div class="btn-row">${novo ? '' : '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>'}<button class="btn" data-act="ok">Salvar</button></div><p class="faint bx-nota" id="ma-av"></p>`, body => {
      const des = () => { $$('[data-tp]', body).forEach(b => b.classList.toggle('on', b.dataset.tp === D.tp)); $$('[data-e]', body).forEach(b => b.classList.toggle('on', b.dataset.e === D.parte)); $('#ma-t', body).placeholder = `Ex.: ${D.tp === 's' ? pal(p).exS : pal(p).exM}`; };
      des();
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.tp) { D.tp = b.dataset.tp; return des(); }
        if (b.dataset.e) { D.parte = D.parte === b.dataset.e ? '' : b.dataset.e; return des(); }
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'k') { D.k = !D.k; b.setAttribute('aria-checked', D.k); $('.switch', b).classList.toggle('on', D.k); return; }
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; $('#ma-av', body).textContent = `${x.ag.length ? `${x.ag.length === 1 ? 'A conta dele sai' : `As ${x.ag.length} contas dele saem`} de A pagar. ` : ''}${x.pagos.length ? `O que já foi pago continua no projeto, em Gastos sem ${pal(p).um}.` : ''}`; return; }
          b.disabled = true;
          try { await itLimparAg(x.ag); } catch (er) { toast('Não consegui tirar de A pagar: ' + (er.message || er)); b.disabled = false; return; }
          if (await pjEditar(p.id, q => { q.itens = pjItens(q).filter(y => y.id !== i.id); }, 'Tirado da lista')) { closeSheet(); if (i.res && i.res.f) Promise.resolve(api.comprovante.remove(i.res.f)).catch(() => {}); if (S.view === 'proj-item') { S.pjEt = i.parte || ''; go('proj-etapa'); } if (x.ag.length) await refresh(); } else b.disabled = false; return; }
        if (b.dataset.act !== 'ok') return;
        const t = $('#ma-t', body).value.trim(), v = parseMoney($('#ma-v', body).value); if (!t) return toast('Escreva o que é');
        const ct = lkLer(body); if (!ct) return;
        b.disabled = true; const dados = { t, q: $('#ma-q', body).value.trim(), v: v > 0 ? r2(v) : 0, n: $('#ma-n', body).value.trim(), tp: D.tp, parte: D.parte, k: D.k, ...ct };
        if (D.k && x && x.ag.length) { b.disabled = false; return toast('Ainda há conta dele em A pagar. Pague ou apague antes de marcar como resolvido.'); }
        if (await pjEditar(p.id, q => { if (novo) q.itens = [...pjItens(q), { id: uuid().slice(0, 8), ...dados }]; else Object.assign(pjItens(q).find(y => y.id === i.id) || {}, dados); }, novo ? 'Incluído' : 'Salvo')) closeSheet(); else b.disabled = false; };
    });
  }
  const itLimparAg = async ag => { for (const l of ag) await api.lanc.remove(l.id); };
  // depois de um pagamento, o que estava marcado em A pagar não pode passar do que ainda falta: tira ou diminui a partir da conta mais próxima
  async function itAbater(pid, iid) {
    const p = pjPor(pid), i = p && lig(p).it && pjItens(p).find(x => x.id === iid); if (!i) return;
    await carregarProjLanc([pid]);
    const x = itInfo(p, i); if (!x.comb) return; let sobra = r2(x.marcado - x.resta); if (sobra < 0.005) return;
    for (const l of x.ag) { if (sobra < 0.005) break; const v = +l.valor; if (v <= sobra + 0.004) { await api.lanc.remove(l.id); sobra = r2(sobra - v); } else { await api.lanc.save({ id: l.id, valor: r2(v - sobra) }); sobra = 0; } }
    await refresh(); toast('Pagamento anotado. Acertei o que falta em A pagar.');
  }
  function viewProjItem() {
    const p = pjPor(S.pjId), i = p && pjItens(p).find(x => x.id === S.pjI); if (!i) return p ? viewProjeto() : viewProjetos();
    const L = lig(p), x = itInfo(p, i), e = p.partes.find(y => y.id === i.parte), pes = x.orc && pesPor(p, x.orc.p), h = hoje(), men = x.orcs.length > 1 ? Math.min(...x.orcs.map(o => +o.v)) : 0, vivo = !p.fim_em;
    const pagar = !vivo || x.ag.length ? '' : `<button class="btn ${x.feito ? 'ghost' : ''} bx-cheio" data-action="pj-pagar">${x.pago ? 'Lançar outro pagamento' : 'Lançar gasto'}</button>`;
    return `${topbar(esc(i.t), [itTipo(i) === 's' ? pal(p).s : pal(p).m, i.q && esc(i.q), e && esc(e.n)].filter(Boolean).join(' · '), vivo ? '<button class="icon-btn" data-action="pj-mat-mudar" aria-label="Mudar">✏️</button>' : '', 'proj-etapa')}
      ${x.fe || x.orc ? `<div class="card bx-c"><span>${x.feito ? 'Pago' : !x.falta ? 'Já paguei' : x.pago ? 'Ainda falta pagar' : 'Fechado, falta pagar'}${pes ? ` · ${esc(pes.n)}` : ''}</span><div class="bx-big num ${x.feito ? 'pos' : ''}">${fmtP(x.falta || x.pago)}</div>${barra3(x.pago, x.fe, x.fe)}<div class="bx-tri et-tri"><div><span class="g">Fechado</span><b class="num">${fmtP(x.fe)}</b></div><div><span class="s">Pago</span><b class="num">${fmtP(x.pago)}</b></div></div>${x.fatura ? `<small class="muted">${fmtP(x.fatura)} ainda vão sair nas faturas do cartão.</small>` : ''}</div>` : ''}
      ${!x.fe && !x.orc && vivo ? `<button class="ln-link" data-action="pj-mat-mudar"><span>${i.v ? `Valor previsto: <b class="num">${fmtP(i.v)}</b>` : 'Pôr o valor previsto'}</span><em>${i.v ? 'mudar ›' : '›'}</em></button>` : ''}
      ${ctBarra(i, i.t, { txt: x.aberto ? pedirPreco(i, p) : '', mandar: mandarItem(p, i), mais: vivo ? '<button class="chip" data-action="pj-mat-link">+ Link ou telefone</button>' : '' })}
      ${i.n ? `<p class="faint bx-nota" style="white-space:pre-wrap">${lkTexto(i.n)}</p>` : ''}
      ${x.ag.length ? `<div class="section-title">Em A pagar</div><div class="list">${x.ag.map(l => `<div class="or-c"><span><b>${fmt(l.valor)}</b><small class="${l.data < h ? 'at' : ''}">${l.data < h ? 'venceu' : 'vence'} ${plDia(l.data)}</small></span><button class="chip on" data-action="pj-ag-pagar" data-id="${l.id}">Paguei</button></div>`).join('')}</div>${vivo ? '<button class="pb-mais" data-action="pj-pagar">Paguei de outro jeito</button>' : ''}` : ''}
      ${pal(p).res ? cardReserva(p, i) : ''}${pagar}
      ${L.pe ? `<div class="section-title">Orçamentos</div>${x.orcs.length ? `<div class="list">${x.orcs.map(o => { const q = pesPor(p, o.p), on = o.id === i.f; return `<div class="or-c ${on ? 'on' : ''}"><button data-action="pj-orc" data-id="${o.id}"><b>${esc(q ? q.n : 'Sem nome')}</b><small>${fmtP(o.v)}${men && +o.v === men && !on ? ' · <span class="ok">menor preço</span>' : ''}</small></button>${on ? '<em class="ok">✓ fechado</em>' : !i.f && vivo ? `<button class="chip" data-action="pj-fechar" data-id="${o.id}">Fechar com este</button>` : ''}${q ? `<span class="ps-ct">${lkA(o, q.n) || lkA(q, q.n)}${contato(q, on ? '' : pedirPreco(i, p))}</span>` : ''}</div>`; }).join('')}</div>` : `<div class="card empty" style="padding:16px">Peça preço ${leve(p) ? 'em dois ou três lugares' : 'para duas ou três pessoas'} e anote aqui.</div>`}
        ${vivo ? `${i.f ? '<button class="pb-mais" data-action="pj-reabrir">Reabrir e escolher outro</button>' : '<button class="btn ghost bx-cheio" data-action="pj-orc" data-id="">' + 'Incluir orçamento' + '</button>'}` : ''}` : ''}
      ${x.pagos.length ? `<div class="section-title">Pagamentos</div><div class="list">${pjJunta(x.pagos).map(l => L.no ? notaLinhaPj(p, l) : itemLanc(l, { m: catMap(), cm: contaMap(), showDate: true })).join('')}</div>` : ''}`;
  }
  async function pjAgPagar(id) { // paga uma conta que estava marcada; se pagou antes do dia, a data vira hoje
    const l = Object.values(S.pjLanc || {}).flat().find(x => x.id === id); if (!l) return; const antes = { id, pago: false, data: l.data };
    try { await api.lanc.save({ id, pago: true, ...(l.data > hoje() ? { data: hoje() } : {}) }); await refresh();
      const p = pjPor(S.pjId); toast(p && lig(p).no && !l.comprovante_path ? 'Pago. Agora guarde a nota.' : 'Pago', 'Desfazer', async () => { await api.lanc.save(antes); await refresh(); }); } catch (e) { toast('Erro: ' + (e.message || e)); }
  }
  // ---------- lançar no projeto (v2.59): um caminho só. Etapa → material ou serviço → quanto → à vista ou em parcelas.
  // Todo gasto nasce ligado ao item. O que já foi pago vira gasto; o resto fica pendente em A pagar (ou nas faturas, se for no cartão). ----------
  const DIVIDE = (total, n) => { const c = Math.round(total * 100), b = Math.floor(c / n); return Array.from({ length: n }, (_, k) => (k === n - 1 ? c - b * (n - 1) : b) / 100); };
  function pjLancarSheet(p, ctx = {}) {
    const L = lig(p), h = hoje(), contas = S.contas.filter(c => c.ativa && !contaObra(c.id) && !contaBenef(c)), cartoes = listaCartoes().filter(c => !cartaoObra(c)), ult = store.get('fin_last_conta', null);
    const orc = ctx.orc || null, fixo = !!ctx.item, itemDe = id => pjItens(p).find(x => x.id === id) || null, es = etOrdem(p);
    const andando = es.filter(e => e.ini && e.ini <= h && !e.ok).pop(), ultProj = pjLancs(p).find(l => l.tipo === 'despesa' && l.categoria_id);
    const D = { et: ctx.item ? ctx.item.parte || '' : ctx.et !== undefined ? ctx.et : es.length === 1 ? es[0].id : andando ? andando.id : '', it: ctx.item ? ctx.item.id : '', novo: false, t: ctx.t || '', tp: 'm', v: ctx.v ? moneyInput(ctx.v) : '', parc: false, n: 2, d: ctx.d || h, onde: ctx.onde || (contas.some(c => c.id === ult) ? ult : (contas[0] || {}).id) || '', pago: true, quem: '', cat: '', file: null };
    const valorDe = i => { const x = itInfo(p, i); return orc ? Math.max(0, r2(+orc.v - x.pago - x.marcado)) : x.comb ? x.semData : +i.v || 0; };
    const comItem = i => { D.it = i.id; D.novo = false; if (!ctx.v) { const v = valorDe(i); D.v = v ? moneyInput(v) : ''; } D.quem = ''; };
    if (ctx.item) comItem(ctx.item);
    const aberto = i => !itInfo(p, i).feito, cartao = () => cartoes.find(c => 'c:' + c.etiqueta === D.onde) || null;
    const datas = () => { const c = cartao(), n = D.parc ? D.n : 1, v0 = c && vencDaCompra(c, D.d); return Array.from({ length: n }, (_, k) => c ? diaNoMes(addMeses(v0.slice(0, 7), k), c.dia_vencimento) : somaMeses(D.d, k)); };
    openSheet('', body => {
      const ler = () => { ['t', 'v', 'd', 'onde', 'quem', 'cat'].forEach(k => { const el = $('#lp-' + k, body); if (el) D[k] = el.value; }); const n = $('#lp-n', body); if (n) D.n = Math.max(2, Math.min(120, parseInt(n.value, 10) || 2)); };
      const resumo = () => { const v = r2(parseMoney(D.v)); if (!(v > 0) || !D.d) return ''; const c = cartao(), ds = datas(), vs = DIVIDE(v, ds.length), i = D.it && itemDe(D.it), x = i && itInfo(p, i), agora = c || (D.pago && D.d <= h), passa = x && (orc ? +orc.v : x.comb) ? r2(v - (!orc && x.ag.length && agora ? x.resta : valorDe(i))) : 0;
        const pg = c ? 0 : D.pago ? ds.filter(d => d <= h).length : 0, linhas = [];
        if (D.parc) linhas.push(`<b>${ds.length} parcelas de ${fmt(vs[0])}</b>, até ${plDia(ds[ds.length - 1])}.`);
        linhas.push(c ? `Entra na fatura ${D.parc ? 'de cada mês, a partir da que' : 'que'} vence em ${plDia(ds[0])}.` : pg === ds.length ? 'Sai da conta como pago.' : pg ? `${pg === 1 ? 'A primeira fica paga' : `As ${pg} primeiras ficam pagas`} e ${ds.length - pg === 1 ? 'a outra vai' : 'as outras vão'} para A pagar.` : `${ds.length > 1 ? 'Todas vão' : 'Vai'} para A pagar${D.parc ? '' : `, com vencimento em ${plDia(ds[0])}`}.`);
        if (passa > 0.004) linhas.push(`<span class="at">Passa ${fmtP(passa)} do que falta neste item.</span>`); else if (passa < -0.004) linhas.push(`Depois ainda faltam ${fmtP(-passa)}.`);
        return linhas.join(' '); };
      const atual = () => { const r = $('#lp-r', body); if (r) r.innerHTML = resumo(); const cada = $('#lp-cada', body); if (cada && document.activeElement !== cada) { const v = r2(parseMoney(D.v)); cada.value = v > 0 ? moneyInput(DIVIDE(v, D.n)[0]) : ''; } };
      const des = () => {
        const i = D.it && itemDe(D.it), et = p.partes.find(e => e.id === D.et), x = i && itInfo(p, i), pes = orc ? pesPor(p, orc.p) : x && x.orc && pesPor(p, x.orc.p), abertoOrc = i && !x.orc && !orc ? x.orcs : [], temQue = !!i || D.novo;
        const its = itDaEtapa(p, D.et).sort((a, b) => (aberto(a) ? 0 : 1) - (aberto(b) ? 0 : 1)), c = cartao(), venceu = D.d && D.d <= h, tp = i ? itTipo(i) : D.tp;
        const quemLista = (p.pessoas || []).filter(z => z.tp === (tp === 's' ? 'p' : 'f')).slice(-6);
        body.innerHTML = `${shTit(orc ? `Fechar com ${esc(pes ? pes.n : 'este')}` : 'Lançar gasto')}
          ${i ? `<div class="lp-que"><span><b>${esc(i.t)}</b><small>${[et && esc(et.n), !orc && pes && esc(pes.n)].filter(Boolean).join(' · ') || `Sem ${pal(p).et}`}</small></span>${fixo ? '' : '<button data-act="trocar">Trocar</button>'}</div>`
            : `${ctx.et !== undefined ? `<div class="lp-que"><b>${et ? esc(et.n) : `Sem ${pal(p).et}`}</b></div>` : p.partes.length ? `<div class="field-label">Em qual ${pal(p).et}?</div><div class="chips wrap" style="padding-top:0">${es.map(e => `<button class="chip ${D.et === e.id ? 'on' : ''}" aria-pressed="${D.et === e.id}" data-et="${e.id}">${esc(e.n)}</button>`).join('')}</div>` : ''}
              ${D.et || !p.partes.length || its.length ? `<div class="field-label">O que foi?</div><div class="chips wrap" style="padding-top:0">${its.map(y => `<button class="chip ${aberto(y) ? '' : 'lp-ok'}" data-it="${y.id}">${aberto(y) ? '' : '✓ '}${esc(y.t)}</button>`).join('')}<button class="chip lp-novo ${D.novo ? 'on' : ''}" aria-pressed="${D.novo}" data-act="novo">+ Outro</button></div>` : ''}
              ${D.novo ? `<div class="seg lp-tp"><button data-tp="s" class="${D.tp === 's' ? 'on' : ''}">${pal(p).s}</button><button data-tp="m" class="${D.tp === 'm' ? 'on' : ''}">${pal(p).m}</button></div><input class="input" id="lp-t" maxlength="80" autocomplete="off" aria-label="Nome" placeholder="Ex.: ${D.tp === 's' ? pal(p).exS : pal(p).exM}" value="${esc(D.t)}">` : ''}`}
          ${!temQue ? `<p class="faint bx-nota">Escolha acima ${pal(p).o}. O gasto fica ligado a ${pal(p).dele}.</p>` : `
          ${abertoOrc.length ? `<div class="field-label">Fechou com quem?</div><div class="chips wrap" style="padding-top:0">${abertoOrc.map(o => { const z = pesPor(p, o.p); return z ? `<button class="chip ${semAcento(D.quem) === semAcento(z.n) ? 'on' : ''}" data-quem="${esc(z.n)}" data-v="${o.v}">${esc(z.n)} · ${fmtP(o.v)}</button>` : ''; }).join('')}</div>` : L.pe && !pes ? `<label class="field-label" for="lp-quem">${viaMod(p) ? (tp === 's' ? 'Com quem reservou' : 'Onde comprou') : tp === 's' ? 'Quem fez o serviço' : 'Onde comprou'} (se quiser)</label><input class="input" id="lp-quem" maxlength="60" autocomplete="off" placeholder="${tp === 's' ? 'Ex.: Antônio' : 'Ex.: depósito do bairro'}" value="${esc(D.quem)}">${quemLista.length ? `<div class="chips wrap" style="padding-top:8px">${quemLista.map(z => `<button class="chip ${semAcento(D.quem) === semAcento(z.n) ? 'on' : ''}" data-quem="${esc(z.n)}">${esc(z.n)}</button>`).join('')}</div>` : ''}` : ''}
          <div class="field-label">Como vai pagar?</div><div class="seg"><button data-parc="" class="${D.parc ? '' : 'on'}" aria-pressed="${!D.parc}">À vista</button><button data-parc="1" class="${D.parc ? 'on' : ''}" aria-pressed="${D.parc}">Parcelado</button></div>
          ${D.parc ? `<div class="chips wrap" style="padding-top:12px">${[2, 3, 4, 6, 10].map(n => `<button class="chip ${D.n === n ? 'on' : ''}" data-n="${n}">${n}x</button>`).join('')}</div>
            <div class="grid2 lp-tres"><div><label class="field-label" for="lp-n">Parcelas</label><input class="input num" id="lp-n" inputmode="numeric" maxlength="3" value="${D.n}"></div><div><label class="field-label" for="lp-cada">Cada uma</label><input class="input num" id="lp-cada" inputmode="decimal" autocomplete="off" placeholder="0,00"></div><div><label class="field-label" for="lp-v">Total</label><input class="input num" id="lp-v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(D.v)}"></div></div>`
            : `<label class="field-label" for="lp-v">Valor</label><input class="input num lp-val" id="lp-v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(D.v)}">`}
          <div class="grid2"><div><label class="field-label" for="lp-onde">De onde sai</label><select class="input" id="lp-onde">${contas.map(y => `<option value="${y.id}" ${D.onde === y.id ? 'selected' : ''}>${esc(y.nome)}</option>`).join('')}${cartoes.length ? `<optgroup label="Cartão">${cartoes.map(y => `<option value="c:${esc(y.etiqueta)}" ${D.onde === 'c:' + y.etiqueta ? 'selected' : ''}>${esc(y.nome)}</option>`).join('')}</optgroup>` : ''}</select></div>
            <div><label class="field-label" for="lp-d">${c ? 'Dia da compra' : D.parc ? 'Primeira parcela' : 'Dia'}</label><input class="input" type="date" id="lp-d" value="${esc(D.d)}" ${c ? `max="${h}"` : ''}></div></div>
          ${!c && venceu ? `<button class="pl-av" role="switch" aria-checked="${D.pago}" data-act="pago"><span><b>${D.parc ? 'Já paguei a primeira' : 'Já paguei'}</b><small>${D.pago ? 'Desligue se ainda vai pagar.' : 'Fica em A pagar até você marcar.'}</small></span><span class="switch ${D.pago ? 'on' : ''}"></span></button>` : ''}
          <div class="lp-foto"><label class="chip" style="cursor:pointer">${ICON.cam} ${D.file ? '✓ Nota escolhida' : 'Guardar a nota'}<input type="file" id="lp-f" accept="image/*,application/pdf" class="nt-f"></label><details ${D.cat ? 'open' : ''}><summary>Categoria</summary><select class="input" id="lp-cat" aria-label="Categoria"><option value="">Automática</option>${catOptions(D.cat, 'despesa')}</select></details></div>
          <p class="lp-res" id="lp-r" aria-live="polite"></p>
          <button class="btn bx-cheio" data-act="ok" style="margin-top:6px">${orc ? 'Fechar e lançar' : 'Lançar'}</button>`}
          ${orc ? '<button class="btn ghost bx-cheio" data-act="so">Só fechar, decidir o pagamento depois</button>' : temQue ? '<button class="pb-mais" data-act="ja">O gasto já está no app</button>' : ''}`;
        atual();
        const f = $('#lp-f', body); if (f) f.onchange = () => { const y = f.files[0]; if (y && !/^image\/|pdf$/.test(y.type)) return toast('Escolha uma foto ou um PDF'); ler(); D.file = y || null; des(); };
        ['onde', 'd'].forEach(k => { const el = $('#lp-' + k, body); if (el) el.onchange = () => { ler(); if (cartao() && D.d > h) D.d = h; des(); }; });
      };
      body.oninput = ev => { const el = ev.target; if (el.id === 'lp-cada') { const v = parseMoney(el.value); D.v = v > 0 ? moneyInput(r2(v * D.n)) : ''; $('#lp-v', body).value = D.v; return atual(); } if (['lp-v', 'lp-n', 'lp-t', 'lp-quem'].includes(el.id)) { D[el.id.slice(3)] = el.id === 'lp-n' ? Math.max(2, Math.min(120, parseInt(el.value, 10) || 2)) : el.value; if (el.id === 'lp-n') $$('[data-n]', body).forEach(b => b.classList.toggle('on', +b.dataset.n === D.n)); atual(); } };
      des();
      // garante que o item (e a pessoa, se houver) existe no projeto; devolve como desfazer
      const prender = async () => {
        const v = r2(parseMoney(D.v)), quem = D.quem.trim(), antes = D.it ? JSON.parse(JSON.stringify(itemDe(D.it))) : null, id = D.it || uuid().slice(0, 8), pid = uuid().slice(0, 8); let criou = false;
        const ok = await pjEditar(p.id, q => {
          let y = pjItens(q).find(z => z.id === id); if (D.it && !y) throw new Error('esse item não existe mais');
          if (!y) { y = { id, t: D.t.trim(), v: v > 0 ? v : 0, parte: D.et, n: '', k: false, tp: D.tp, q: '' }; q.itens = [...pjItens(q), y]; }
          y.k = false; if (!L.pe && !(+y.v > 0) && v > 0) y.v = v;
          if (orc) y.f = orc.id;
          else if (L.pe && quem && !(y.orcs || []).some(o => o.id === y.f)) { q.pessoas = q.pessoas || []; let z = q.pessoas.find(w => semAcento(w.n) === semAcento(quem)); if (!z) { q.pessoas.push(z = { id: pid, n: quem, tp: itTipo(y) === 's' ? 'p' : 'f', o: '', tel: '' }); criou = true; }
            let o = (y.orcs || []).find(w => w.p === z.id); if (!o) y.orcs = [...(y.orcs || []), o = { id: uuid().slice(0, 8), p: z.id, v }]; y.f = o.id; }
        });
        if (!ok) throw new Error('o projeto não foi salvo');
        return { id, voltar: () => pjEditar(p.id, q => { q.itens = antes ? pjItens(q).map(z => z.id === id ? antes : z) : pjItens(q).filter(z => z.id !== id); if (criou) q.pessoas = (q.pessoas || []).filter(z => z.id !== pid); }) };
      };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        ler();
        if (b.dataset.et !== undefined) { D.et = D.et === b.dataset.et ? '' : b.dataset.et; if (!D.novo) D.it = ''; return des(); }
        if (b.dataset.it) { comItem(itemDe(b.dataset.it)); des(); $('.sheet').scrollTop = 0; return; }
        if (a === 'trocar') { D.it = ''; D.quem = ''; if (!ctx.v) D.v = ''; return des(); }
        if (b.dataset.tp) { D.tp = b.dataset.tp; return des(); }
        if (b.dataset.quem) { D.quem = b.dataset.quem; if (b.dataset.v && !ctx.v) D.v = moneyInput(+b.dataset.v); return des(); }
        if (b.dataset.parc !== undefined) { D.parc = !!b.dataset.parc; return des(); }
        if (b.dataset.n) { D.n = +b.dataset.n; return des(); }
        if (a === 'novo') { D.novo = !D.novo; D.it = ''; des(); const el = $('#lp-t', body); if (el) el.focus(); return; }
        if (a === 'pago') { D.pago = !D.pago; return des(); }
        if (!['ok', 'so', 'ja'].includes(a)) return;
        if (!D.it && !D.t.trim()) { toast('Escreva o que foi'); return $('#lp-t', body).focus(); }
        const i0 = D.it && itemDe(D.it), x0 = i0 && itInfo(p, i0), travar = on => $$('button', body).forEach(y => { y.disabled = on; });
        if (a === 'so') { travar(true); if (await pjEditar(p.id, q => { const y = pjItens(q).find(z => z.id === i0.id); y.f = orc.id; y.k = false; }, 'Fechado')) closeSheet(); else travar(false); return; }
        if (a === 'ja') { travar(true); try { const r = await prender(); pjMarcarSheet(p, 'despesa', pjItens(pjPor(p.id)).find(z => z.id === r.id)); } catch (e) { toast('Não consegui: ' + (e.message || e)); travar(false); } return; }
        const v = r2(parseMoney(D.v)), c = cartao(); if (!(v > 0)) { toast('Digite o valor'); return $('#lp-v', body).focus(); }
        if (!D.d) return toast('Escolha o dia'); if (!D.onde) return toast('Cadastre uma conta em Mais, Contas');
        if (x0 && x0.orcs.length && !x0.orc && !orc && !D.quem.trim()) return toast('Escolha com quem fechou');
        travar(true); b.textContent = 'Salvando…'; const feitos = []; let preso = null; const semNet = netFora();
        if (semNet && D.file && !D.semFoto) { D.semFoto = true; travar(false); b.textContent = 'Lançar'; return toast('Sem internet, a nota não vai agora. Toque em Lançar de novo para guardar sem ela.'); }
        try {
          let foto = null; if (D.file && !semNet) { let f = D.file; if (f.type !== 'application/pdf') try { f = new File([await comprimirFoto(f, 1600)], 'nota.jpg', { type: 'image/jpeg' }); } catch (e) { f = D.file; } foto = await api.comprovante.upload(f); }
          // sem internet o projeto não pode ser mudado: item que já existe leva o gasto; o que for novo entra solto, para ligar depois
          if (!semNet) preso = await prender();
          const q = pjPor(p.id), i = semNet ? i0 || { id: '', t: D.t.trim(), parte: D.et } : pjItens(q).find(z => z.id === preso.id), x = semNet && !i0 ? {} : itInfo(q, i), z = x.orc && pesPor(q, x.orc.p), nome = `${i.t}${z ? ' · ' + z.n : ''}`, ds = datas(), vs = DIVIDE(v, ds.length), sg0 = sugerir(i.t, 'despesa'), sg = sg0 && !obraIds().has(sg0.categoria_id) ? sg0 : null; // gasto do projeto é seu, não do controle separado
          const cat = D.cat || (sg && sg.categoria_id) || (ultProj && ultProj.categoria_id) || S.cats.find(y => y.nome === 'A classificar' && !y.pai_id)?.id || null;
          const poe = o => semNet && api.net ? api.lanc.guardar(o, i0 && x0.ag.length && o.data === ds[ds.length - 1] && (c || o.pago) ? { p: p.id, i: i0.id } : null) : api.lanc.save(o);
          for (let k = 0; k < ds.length; k++) feitos.push(await poe({ tipo: 'despesa', valor: vs[k], data: ds[k], descricao: ds.length > 1 ? `${nome} (parcela ${k + 1}/${ds.length})` : nome, observacao: c ? `Compra em ${D.d.split('-').reverse().join('/')}` : null, conta_id: c ? c.conta_id : D.onde, conta_destino_id: null, categoria_id: cat,
            pago: !c && D.pago && ds[k] <= h, etiquetas: ['proj:' + p.id, ...(i.parte ? ['parte:' + i.parte] : []), ...(i.id ? ['item:' + i.id] : []), ...(c ? [c.etiqueta] : [])], comprovante_path: k === 0 ? foto : null }));
          if (!c) store.set('fin_last_conta', D.onde);
          closeSheet(); await refresh();
          const pagos = feitos.length && (c || (D.pago && ds[0] <= h)); if (pagos && x0 && x0.ag.length && !semNet) await itAbater(p.id, i.id);
          toast(feitos.some(l => l && l._fila) ? `Sem internet: gasto guardado neste aparelho.${i0 ? '' : ' Depois ligue a um item no projeto.'}` : c ? 'Lançado na fatura do cartão' : ds.length > 1 ? `${ds.length} parcelas lançadas` : pagos ? 'Gasto lançado' : 'Está em A pagar');
        } catch (e) {
          console.error(e); for (const l of feitos) if (l && l.id) await api.lanc.remove(l.id).catch(() => {}); // nada fica pela metade
          if (preso) await preso.voltar().catch(() => {});
          toast(ehRede(e) ? 'O sinal caiu. Toque em Lançar de novo para guardar neste aparelho.' : 'Não consegui lançar: ' + (e.message || e)); travar(false); b.textContent = orc ? 'Fechar e lançar' : 'Lançar';
        } };
    });
  }
  // gastos do projeto que ainda não dizem de qual material ou serviço são. Parcela de conta fixa e de plano já têm o seu lugar.
  const pjSolto = (p, l) => !!lig(p).it && l.tipo === 'despesa' && !pjTag(l, 'plano') && !(l.fixa_id && pjPlanos(p).some(q => q.fx === l.fixa_id)) && !pjItens(p).some(i => i.id === pjTag(l, 'item'));
  const pjSoltos = p => pjLancs(p).filter(l => pjSolto(p, l));
  // compra parcelada no cartão é uma compra só: uma linha com o total e uma nota
  function pjJunta(ls) {
    const g = new Map(), out = [];
    ls.forEach(l => { const n = tagCartao(l) && pjTag(l, 'item') && parcelaDe(l.descricao); if (!n) return out.push(l); const [k, de] = n.split('/').map(Number), ch = [pjTag(l, 'item'), tagCartao(l), l.observacao, l.descricao.replace(/\s*\(?parcela.*$/i, ''), de].join('|'), y = g.get(ch);
      if (!y) { const z = { l, k, v: +l.valor, i: out.length }; g.set(ch, z); out.push(z); } else { y.v += +l.valor; if (k < y.k) { y.k = k; y.l = l; } } });
    return out.map(z => z.l ? { ...z.l, valor: r2(z.v), descricao: z.l.descricao.replace(/\(?parcela \d+\/(\d+)\)?/i, '($1x)') } : z);
  }
  function gastoLinha(p, l) { // gasto do projeto dizendo de onde é: etapa › item
    const solto = pjSolto(p, l), i = pjItens(p).find(x => x.id === pjTag(l, 'item')), e = p.partes.find(x => x.id === pjParteDe(p, l)), c = tagCartao(l), d = c && compraDe(l) || l.data;
    if (l.tipo !== 'despesa') return itemLanc(l, { m: catMap(), cm: contaMap(), showDate: true });
    return `<button class="et-ln" data-action="${solto && !p.fim_em ? 'pj-soltar' : 'editar'}" data-id="${l.id}"><b>${esc(l.descricao || catLabel(l.categoria_id, catMap()))}</b><b class="num">${fmtP(l.valor)}</b><small>${plDia(d)}${c ? ' · cartão' : ''}${e || i ? ` · ${[e && e.n, i && i.t].filter(Boolean).map(esc).join(' › ')}` : ''}</small>${solto ? '<em class="at">solto, ligar</em>' : l.comprovante_path ? '<em class="ok">com nota</em>' : ''}</button>`;
  }
  function pjLigarSolto(p, l) {
    let et = pjParteDe(p, l) || '', it = '', novo = false, tp = 'm', t = l.descricao || '';
    openSheet('', body => {
      const des = () => { const its = itDaEtapa(p, et); body.innerHTML = `${shTit('De que foi este gasto?')}<div class="lp-que"><b>${esc(l.descricao || 'Gasto')}</b><small>${fmt(l.valor)} · ${plDia(l.data)}</small></div>
        ${p.partes.length ? `<div class="field-label">${pal(p).Et}</div><div class="chips wrap" style="padding-top:0">${etOrdem(p).map(e => `<button class="chip ${et === e.id ? 'on' : ''}" data-et="${e.id}">${esc(e.n)}</button>`).join('')}</div>` : ''}
        <div class="field-label">${pal(p).um.replace(/^./, c => c.toUpperCase())}</div><div class="chips wrap" style="padding-top:0">${its.map(y => `<button class="chip ${it === y.id ? 'on' : ''}" data-it="${y.id}">${esc(y.t)}</button>`).join('')}<button class="chip lp-novo ${novo ? 'on' : ''}" data-act="novo">+ Outro</button></div>
        ${novo ? `<div class="seg lp-tp"><button data-tp="s" class="${tp === 's' ? 'on' : ''}">${pal(p).s}</button><button data-tp="m" class="${tp === 'm' ? 'on' : ''}">${pal(p).m}</button></div><input class="input" id="ls-t" maxlength="80" aria-label="Nome" value="${esc(t)}">` : ''}
        <button class="btn bx-cheio" data-act="ok" ${it || novo ? '' : 'disabled'}>Ligar</button><button class="pb-mais" data-act="abrir">Abrir o lançamento</button>`; };
      des();
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const el = $('#ls-t', body); if (el) t = el.value;
        if (b.dataset.et) { et = et === b.dataset.et ? '' : b.dataset.et; it = ''; return des(); }
        if (b.dataset.it) { it = it === b.dataset.it ? '' : b.dataset.it; novo = false; return des(); }
        if (b.dataset.tp) { tp = b.dataset.tp; return des(); }
        if (b.dataset.act === 'novo') { novo = !novo; it = ''; return des(); }
        if (b.dataset.act === 'abrir') return editarPorId(l.id);
        if (b.dataset.act !== 'ok') return closeSheet();
        if (novo && !t.trim()) return toast('Escreva o que foi'); b.disabled = true; const id = it || uuid().slice(0, 8);
        try {
          if (novo && !(await pjEditar(p.id, q => { q.itens = [...pjItens(q), { id, t: t.trim(), v: +l.valor, parte: et, n: '', k: false, tp, q: '' }]; }))) { b.disabled = false; return; }
          await pjMarcar(l.id, p.id, et, id); closeSheet(); await refresh(); await itAbater(p.id, id);
          const falta = pjSoltos(pjPor(p.id)).length; toast(falta ? `Ligado. ${falta === 1 ? 'Falta 1 gasto solto.' : `Faltam ${falta} gastos soltos.`}` : 'Ligado');
        } catch (e) { toast('Não consegui ligar: ' + (e.message || e)); b.disabled = false; } };
    });
  }
  // orçamento: a pessoa pode já estar na lista ou nascer aqui
  function pjOrcSheet(p, i, o) {
    const tp = itTipo(i) === 's' ? 'p' : 'f', ps = (p.pessoas || []).filter(x => leve(p) || x.tp === tp), pes = o && pesPor(p, o.p), fechado = o && i.f === o.id;
    openSheet(`${shTit(o ? 'Orçamento' : 'Novo orçamento')}<label class="field-label" for="oc-p">${leve(p) ? 'De quem é o orçamento' : tp === 'p' ? 'Quem faz o serviço' : 'De qual loja ou fornecedor'}</label><input class="input" id="oc-p" maxlength="60" autocomplete="off" placeholder="${leve(p) ? `Ex.: ${pal(p).exDe}` : tp === 'p' ? 'Ex.: Antônio pedreiro' : 'Ex.: depósito do bairro'}" value="${esc(pes ? pes.n : '')}">
      ${ps.length ? `<div class="chips wrap" style="padding-top:8px">${ps.slice(-8).map(x => `<button class="chip" data-nome="${esc(x.n)}">${esc(x.n)}</button>`).join('')}</div>` : ''}
      <label class="field-label" for="oc-v">Quanto pediu</label><input class="input num" id="oc-v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${o ? moneyInput(o.v) : ''}">
      <label class="field-label" for="oc-t">Telefone (para ligar ou chamar no WhatsApp)</label><input class="input" id="oc-t" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="com DDD" value="${esc(pes && pes.tel || '')}">
      ${ctCampos(o, { tel: false })}
      ${fechado ? '<p class="faint bx-nota">Este é o orçamento fechado. Se mudar o valor, confira o que está em A pagar.</p>' : ''}
      <div class="btn-row">${o && !fechado ? '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>' : ''}<button class="btn" data-act="ok">Salvar</button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.nome) { $('#oc-p', body).value = b.dataset.nome; $('#oc-t', body).value = (ps.find(x => x.n === b.dataset.nome) || {}).tel || ''; return $('#oc-v', body).focus(); }
        const salvar = (fn, msg, desf) => pjEditar(p.id, q => { const y = pjItens(q).find(z => z.id === i.id); if (!y) throw new Error('esse item não existe mais'); fn(y, q); }, msg, desf);
        if (b.dataset.act === 'tirar') { b.disabled = true; if (await salvar(y => { y.orcs = (y.orcs || []).filter(z => z.id !== o.id); }, 'Orçamento tirado', () => salvar(y => { y.orcs = [...(y.orcs || []), o]; }))) closeSheet(); else b.disabled = false; return; }
        const nome = $('#oc-p', body).value.trim(), v = parseMoney($('#oc-v', body).value), tel = $('#oc-t', body).value.trim();
        if (!nome) return toast('Escreva o nome'); if (!(v > 0)) return toast('Digite o valor');
        const ct = lkLer(body); if (!ct) return;
        b.disabled = true;
        const ok = await salvar((y, q) => { q.pessoas = q.pessoas || []; let z = q.pessoas.find(w => semAcento(w.n) === semAcento(nome)); if (!z) q.pessoas.push(z = { id: uuid().slice(0, 8), n: nome, tp, o: '', tel: '' }); if (tel) z.tel = tel;
          const d = { id: o ? o.id : uuid().slice(0, 8), p: z.id, v: r2(v), ...ct }; y.orcs = o ? (y.orcs || []).map(w => w.id === o.id ? d : w) : [...(y.orcs || []), d]; }, 'Orçamento salvo');
        if (ok) closeSheet(); else b.disabled = false; };
    });
  }
  // ---------- pessoas ----------
  function pesInfo(p, z) {
    const its = pjItens(p).filter(i => (i.orcs || []).some(o => o.p === z.id)), meus = its.map(i => ({ i, x: itInfo(p, i) })).filter(y => y.x.orc && y.x.orc.p === z.id);
    return { its, meus, fe: r2(meus.reduce((t, y) => t + y.x.fe, 0)), pago: r2(meus.reduce((t, y) => t + y.x.pago, 0)), falta: r2(meus.reduce((t, y) => t + y.x.falta, 0)) };
  }
  // WhatsApp e ligação com um toque. O texto só vai pronto: quem envia é a pessoa.
  const telNum = z => String(z && z.tel || '').replace(/\D/g, '').replace(/^0+/, '');
  const zapLink = (z, txt = '') => { const n = telNum(z); return n.length < 10 ? '' : `https://wa.me/${n.length <= 11 ? '55' + n : n}${txt ? '?text=' + encodeURIComponent(txt) : ''}`; };
  const CT_ZAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.700 13.600L3 21l4.500-1.200A9 9 0 1 0 12 3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.700 7.800c.5-.4 1-.2 1.300.4l.6 1.300c.2.400 0 .8-.6 1.400.6 1.300 1.600 2.300 3 2.900.6-.7 1-.9 1.500-.6l1.300.7c.5.3.6.8.2 1.300-1 1.200-2.300 1.200-4 .4-2-.9-3.500-2.500-4.200-4.500-.4-1.400-.1-2.500.9-3.300Z" fill="currentColor"/></svg>';
  const CT_TEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3.500l1.700 4.300-2.200 1.500a12 12 0 0 0 6.200 6.200l1.500-2.200L20 15.500V19a1.500 1.500 0 0 1-1.600 1.500A15.500 15.500 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  function contato(z, txt = '') {
    if (!z) return ''; const n = telNum(z), w = zapLink(z, txt);
    return n.length < 8 ? `<button class="ct ct-mais" data-action="pj-pes" data-id="${z.id}">+ Telefone</button>` : `${w ? `<a class="ct zap" href="${esc(w)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(z.n)}">${CT_ZAP}</a>` : ''}<a class="ct" href="tel:${n.length > 11 ? '+' : ''}${n}" aria-label="Ligar para ${esc(z.n)}">${CT_TEL}</a>`;
  }
  // link, telefone e WhatsApp opcionais (v2.66): { ln, tel } em item, orçamento, contato, reserva, passeio, convidado e extra. Os campos ficam fechados até a pessoa pedir.
  const CT_LNK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.700 0l3.500-3.500a4 4 0 0 0-5.700-5.700L12 6.300M14 10a4 4 0 0 0-5.700 0l-3.500 3.500a4 4 0 0 0 5.700 5.700l1.500-1.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const CT_ENV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function lkUrl(t) { // aceita só endereço de site; se a pessoa colar um texto com link no meio, pega o link
    t = String(t || '').trim(); const m = t.match(/https?:\/\/\S+/i), x = m ? m[0] : t; if (!x || /\s/.test(x)) return '';
    if (!m && /^[a-z][a-z0-9+.-]*:/i.test(x) && !/^[^:/]+\.[^:/]+:\d/.test(x)) return '';
    try { const u = new URL(m ? x : 'https://' + x); return /^https?:$/.test(u.protocol) && /\.[a-z0-9-]{2,}$/i.test(u.hostname) ? u.href : ''; } catch (e) { return ''; }
  }
  const lkTexto = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  function ctCampos(o, { ln = true, tel = true } = {}) {
    o = o || {}; const abre = !!(ln && o.ln || tel && o.tel) || !!S.lkAbre, nome = ln && tel ? 'Link ou telefone' : ln ? 'Link' : 'Telefone'; S.lkAbre = false;
    return `<button type="button" class="chip lk-mais" data-lk ${abre ? 'hidden' : ''}>+ ${nome}</button><div class="lk-c" ${abre ? '' : 'hidden'}>${ln ? `<label class="field-label" for="lk-l">Link (se tiver)</label><input class="input" id="lk-l" type="url" inputmode="url" maxlength="600" autocomplete="off" autocapitalize="none" placeholder="cole aqui o endereço do site" value="${esc(o.ln || '')}">` : ''}${tel ? `<label class="field-label" for="lk-t">Telefone ou WhatsApp (se tiver)</label><input class="input" id="lk-t" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="com DDD" value="${esc(o.tel || '')}">` : ''}</div>`;
  }
  function lkLer(body) { // devolve { ln, tel } só com o que existe na janela, ou null se algo está errado
    const l = $('#lk-l', body), t = $('#lk-t', body), d = {};
    if (l) { const v = l.value.trim(); d.ln = lkUrl(v); if (v && !d.ln) { toast('Confira o link: parece incompleto'); l.focus(); return null; } }
    if (t) { d.tel = t.value.trim(); if (d.tel && telNum(d).length < 8) { toast('Confira o telefone: faltam números'); t.focus(); return null; } }
    return d;
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-lk]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const c = b.nextElementSibling; b.hidden = true; c.hidden = false; const i = $('input', c); if (i) i.focus(); }, true);
  const lkA = (o, nome) => lkUrl(o && o.ln) ? `<a class="ct" href="${esc(lkUrl(o.ln))}" target="_blank" rel="noopener" aria-label="Abrir o link de ${esc(nome)}">${CT_LNK}</a>` : '';
  // só os botões do que foi preenchido, para caber ao lado de uma linha da lista
  const ctIcones = (o, nome, txt = '') => { const x = lkA(o, nome) + (zapLink(o) ? `<a class="ct zap" href="${esc(zapLink(o, txt))}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome)}">${CT_ZAP}</a>` : telNum(o).length >= 8 ? `<a class="ct" href="tel:${telNum(o)}" aria-label="Ligar para ${esc(nome)}">${CT_TEL}</a>` : ''); return x ? `<span class="ps-ct">${x}</span>` : ''; };
  // a barra com nome em cada botão, para a tela do item e as janelas
  function ctBarra(o, nome, { txt = '', mandar = '', mais = '' } = {}) {
    const u = lkUrl(o && o.ln), n = telNum(o), w = n.length >= 8 && zapLink(o, txt), x = `${u ? `<a class="chip" href="${esc(u)}" target="_blank" rel="noopener">${CT_LNK} Abrir link</a>` : ''}${w ? `<a class="chip zap" href="${esc(w)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome)}">${CT_ZAP} WhatsApp</a>` : ''}${n.length >= 8 ? `<a class="chip" href="tel:${n.length > 11 ? '+' : ''}${n}" aria-label="Ligar para ${esc(nome)}">${CT_TEL} Ligar</a>` : ''}${!u && !n && mais ? mais : ''}${mandar ? `<a class="chip" href="https://wa.me/?text=${esc(encodeURIComponent(mandar))}" target="_blank" rel="noopener" aria-label="Mandar ${esc(nome)} pelo WhatsApp">${CT_ENV} Mandar</a>` : ''}`;
    return x ? `<div class="lk-b">${x}</div>` : '';
  }
  // o que vai na mensagem: nome, quando, onde e link. Valor e código da reserva ficam de fora.
  const mandarTxt = (t, o = {}) => [t, o.quando, o.onde && `Onde: ${o.onde}`, o.n, o.tel && `Telefone: ${o.tel}`, lkUrl(o.ln)].filter(Boolean).join('\n');
  const mandarItem = (p, i) => { const r = i.res || {}, [a1, b1] = resTipo(p, i); return mandarTxt(i.t + (i.q ? ` (${i.q})` : ''), { quando: [r.d && `${a1}: ${quandoH(r.d, r.h)}`, r.df && r.df !== r.d && `${b1}: ${quandoH(r.df, r.hf)}`].filter(Boolean).join('\n'), onde: r.end, ln: i.ln, tel: i.tel }); };
  const pedirPreco = (i, p) => `Olá! Pode me passar o preço de ${i.t}${i.q ? ` (${i.q})` : ''}${p && viaMod(p) && p.ini ? `, ${p.fim && p.fim !== p.ini ? `de ${fmtCurto(p.ini)} a ${fmtCurto(p.fim)}` : `para ${fmtCurto(p.ini)}`}` : ''}${p && evMod(p) ? `${p.ini ? `, para ${plDia(p.ini)}` : ''}${evDe(p).np ? `, ${evDe(p).np} pessoas` : ''}` : ''}?`;
  function viewPessoas(p) {
    const tp = S.pjPes === 'p' ? 'p' : 'f', v1 = leve(p), ps = (p.pessoas || []).filter(z => v1 || z.tp === tp);
    return `<div class="chips" ${v1 ? 'hidden' : ''} role="group" aria-label="Quem mostrar"><button class="chip ${tp === 'f' ? 'on' : ''}" data-action="pj-pes-tp" data-tp="f">Fornecedores</button><button class="chip ${tp === 'p' ? 'on' : ''}" data-action="pj-pes-tp" data-tp="p">Prestadores</button></div>
      <div class="list" style="margin-top:12px">${ps.map(z => { const c = pesInfo(p, z), n = c.its.length; return `<div class="ps-ln"><button class="et-ln" data-action="pj-pes" data-id="${z.id}"><b>${esc(z.n)}</b><b class="num">${c.fe ? fmtP(c.fe) : ''}</b><small>${esc(z.o || (v1 ? pal(p).ct : tp === 'f' ? 'fornecedor' : 'prestador'))}</small>${c.meus.length ? (c.falta ? `<em>falta ${fmtP(c.falta)}</em>` : '<em class="ok">pago</em>') : n ? `<em>${n} orçamento${n > 1 ? 's' : ''}</em>` : ''}</button><span class="ps-ct">${lkA(z, z.n)}${contato(z)}</span></div>`; }).join('') || `<div class="empty" style="padding:16px">${v1 ? pal(p).ctNada : tp === 'f' ? 'As lojas e depósitos aparecem aqui quando você anota um orçamento.' : 'Pedreiro, eletricista e outros aparecem aqui quando você anota um orçamento.'}</div>`}</div>
      ${p.fim_em ? '' : `<button class="btn ghost bx-cheio" data-action="pj-pes" data-id="">${v1 ? 'Novo contato' : tp === 'f' ? 'Novo fornecedor' : 'Novo prestador'}</button>`}`;
  }
  function pjPesSheet(p, z) {
    const novo = !z, c = z && pesInfo(p, z), num = telNum(z); let tp = z ? z.tp : S.pjPes === 'p' ? 'p' : 'f', tirar = false;
    openSheet(`${shTit(novo ? (leve(p) ? 'Novo contato' : tp === 'f' ? 'Novo fornecedor' : 'Novo prestador') : esc(z.n))}
      ${c && c.meus.length ? `<div class="bx-tri"><div><span class="g">Fechado</span><b class="num">${fmtP(c.fe)}</b></div><div><span class="s">Pago</span><b class="num">${fmtP(c.pago)}</b></div><div><span>Falta</span><b class="num">${fmtP(c.falta)}</b></div></div>` : ''}
      ${num && num.length >= 8 ? `<div class="btn-row">${zapLink(z) ? `<a class="btn verde ct-b" href="${esc(zapLink(z))}" target="_blank" rel="noopener">${CT_ZAP} WhatsApp</a>` : ''}<a class="btn ghost ct-b" href="tel:${num.length > 11 ? '+' : ''}${num}">${CT_TEL} Ligar</a></div>` : ''}${z ? ctBarra({ ln: z.ln }, z.n, { mandar: mandarTxt(z.n + (z.o ? ` (${z.o})` : ''), z) }) : ''}
      ${c && c.its.length ? `<div class="field-label">Orçamentos</div><div class="list">${c.its.map(i => `<button class="et-ln" data-i="${i.id}"><b>${esc(i.t)}</b><b class="num">${fmtP((i.orcs.find(o => o.p === z.id) || {}).v)}</b><small>${c.meus.some(y => y.i.id === i.id) ? 'fechado' : i.f ? 'fechei com outro' : 'a decidir'}</small></button>`).join('')}</div>` : ''}
      <label class="field-label" for="ps-n">Nome</label><input class="input" id="ps-n" maxlength="60" autocomplete="off" value="${esc(z ? z.n : '')}">
      <div class="grid2"><div><label class="field-label" for="ps-o">O que faz ou vende</label><input class="input" id="ps-o" maxlength="60" autocomplete="off" placeholder="${leve(p) ? `Ex.: ${pal(p).exOf}` : tp === 'f' ? 'Ex.: areia e cimento' : 'Ex.: pedreiro'}" value="${esc(z && z.o || '')}"></div><div><label class="field-label" for="ps-t">Telefone</label><input class="input" id="ps-t" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="com DDD" value="${esc(z && z.tel || '')}"></div></div>${ctCampos(z, { tel: false })}
      <div class="seg" style="margin-top:14px" ${leve(p) ? 'hidden' : ''}><button data-tp="f" class="${tp === 'f' ? 'on' : ''}">Fornecedor</button><button data-tp="p" class="${tp === 'p' ? 'on' : ''}">Prestador</button></div>
      <div class="btn-row">${z && !c.its.length ? '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>' : ''}<button class="btn" data-act="ok">Salvar</button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.i) { closeSheet(); return abrirItemPj(p, b.dataset.i); }
        if (b.dataset.tp) { tp = b.dataset.tp; $$('[data-tp]', body).forEach(y => y.classList.toggle('on', y === b)); return; }
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; } b.disabled = true; if (await pjEditar(p.id, q => { q.pessoas = (q.pessoas || []).filter(y => y.id !== z.id); }, 'Tirado da lista')) closeSheet(); else b.disabled = false; return; }
        const n = $('#ps-n', body).value.trim(); if (!n) return toast('Escreva o nome');
        if ((p.pessoas || []).some(y => (!z || y.id !== z.id) && semAcento(y.n) === semAcento(n))) return toast('Já existe alguém com esse nome');
        const ct = lkLer(body); if (!ct) return;
        b.disabled = true; const d = { ...ct, n, tp, o: $('#ps-o', body).value.trim(), tel: $('#ps-t', body).value.trim() };
        if (await pjEditar(p.id, q => { q.pessoas = q.pessoas || []; if (z) Object.assign(q.pessoas.find(y => y.id === z.id) || {}, d); else q.pessoas.push({ id: uuid().slice(0, 8), ...d }); }, 'Salvo')) { S.pjPes = tp; closeSheet(); render(); } else b.disabled = false; };
    });
  }
  function abrirItemPj(p, id) { const i = pjItens(p).find(x => x.id === id); if (!i) return; S.pjI = id; S.pjEt = i.parte || ''; go('proj-item'); }
  // ---------- viagem (v2.62): p.via = { para, vai, la }; reserva fica no item (i.res); p.rot = [{ id, t, d, h, n, i }] ----------
  const VAI = [['aviao', '✈️ Avião'], ['onibus', '🚌 Ônibus'], ['proprio', '🚗 Meu carro'], ['alugado', '🔑 Carro alugado']];
  const LA = [['alugado', '🔑 Carro alugado'], ['app', '🚕 Táxi ou aplicativo'], ['ape', '🚶 A pé e ônibus']];
  const viaDe = p => p.via || {}, difDias = (x, y) => Math.round((new Date(y + 'T12:00:00') - new Date(x + 'T12:00:00')) / 864e5), viaNome = (l, k) => ((l.find(x => x[0] === k) || [])[1] || '');
  const viaFalta = p => { const n = difDias(hoje(), p.ini); return n === 1 ? 'É amanhã!' : `Faltam ${n} dias`; };
  // extras antigos que já têm lugar próprio somem da tela, a não ser que tenham algo escrito
  const EX_LUGAR = { Roteiro: ['ro', viaMod], Fornecedores: ['pe', p => viaMod(p) || evMod(p)], Convidados: ['co', evMod], 'Preços': ['pe', coMod] };
  const exCoberto = (p, e, mesmoDesligado) => { const x = EX_LUGAR[e]; return !!x && x[1](p) && (!!lig(p)[x[0]] || !!mesmoDesligado) && !(p.ex.it[e] || []).length; };
  function cardViagem(p, k) {
    const v = viaDe(p), h = hoje(), dias = p.ini && p.fim ? difDias(p.ini, p.fim) + 1 : 0, quando = p.ini ? `${plDia(p.ini)}${p.fim && p.fim !== p.ini ? ` a ${plDia(p.fim)}` : ''}${dias > 1 ? ` · ${dias} dias` : ''}` : '', como = [viaNome(VAI, v.vai), v.la && ['aviao', 'onibus'].includes(v.vai) && `lá: ${viaNome(LA, v.la)}`].filter(Boolean).join(' · ');
    const falta = pjItens(p).reduce((t, i) => t + itInfo(p, i).falta, 0) + pjPlanos(p).reduce((t, q) => t + plInfo(p, q).falta, 0), livre = r2(k.total - k.sp - falta), rest = !dias || p.fim < h ? 0 : p.ini > h ? dias : difDias(h, p.fim) + 1, aDec = pjItens(p).filter(i => itInfo(p, i).aberto).length;
    if (!quando && !como && !v.para) return p.fim_em ? '' : '<button class="card bx-c vi-c" data-action="pj-via"><b>Quando e como você vai?</b><small class="muted">Data de ida, data de volta e transporte. Com isso eu monto a lista do que reservar.</small><em>Preencher ›</em></button>';
    return `<button class="card bx-c vi-c" ${p.fim_em ? 'disabled' : ''} data-action="pj-via"><b>${esc(v.para || p.nome)}</b><span>${quando || 'Sem data ainda'}</span>${como ? `<span>${como}</span>` : '<span class="muted">Falta dizer como vai</span>'}${lig(p).it && rest && livre > 0 ? `<small class="muted">Livre para gastar: <b class="num">${fmtP(livre)}</b>, ${fmtP(Math.floor(livre / rest))} por dia${aDec ? `, sem contar ${aDec} a decidir` : ''}.</small>` : ''}${p.fim_em ? '' : '<em>Mudar ›</em>'}</button>`;
  }
  function viaSheet(p) {
    const v = viaDe(p), D = { vai: v.vai || '', la: v.la || '' };
    openSheet(`${shTit('A viagem')}<label class="field-label" for="vi-p">Para onde</label><input class="input" id="vi-p" maxlength="60" autocomplete="off" placeholder="Ex.: Natal" value="${esc(v.para || '')}">
      <div class="grid2"><div><label class="field-label" for="vi-i">Ida</label><input class="input" type="date" id="vi-i" value="${esc(p.ini || '')}"></div><div><label class="field-label" for="vi-f">Volta</label><input class="input" type="date" id="vi-f" value="${esc(p.fim || '')}"></div></div>
      <div class="field-label">Como vai?</div><div class="chips wrap" style="padding-top:0">${VAI.map(([k, n]) => `<button class="chip" data-vai="${k}">${n}</button>`).join('')}</div>
      <div id="vi-la"><div class="field-label">E lá, como vai andar?</div><div class="chips wrap" style="padding-top:0">${LA.map(([k, n]) => `<button class="chip" data-la="${k}">${n}</button>`).join('')}</div></div>
      <button class="btn bx-cheio" data-act="ok" style="margin-top:16px">Salvar</button>`, body => {
      const des = () => { ['vai', 'la'].forEach(k => $$(`[data-${k}]`, body).forEach(b => { b.classList.toggle('on', b.dataset[k] === D[k]); b.setAttribute('aria-pressed', b.dataset[k] === D[k]); })); $('#vi-la', body).hidden = !['aviao', 'onibus'].includes(D.vai); }; des();
      $('#vi-i', body).onchange = ev => { const f = $('#vi-f', body); f.min = ev.target.value; };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        for (const k of ['vai', 'la']) if (b.dataset[k]) { D[k] = D[k] === b.dataset[k] ? '' : b.dataset[k]; return des(); }
        const ini = $('#vi-i', body).value || null, fim = $('#vi-f', body).value || null; if (ini && fim && fim < ini) return toast('A volta está antes da ida');
        if (fim && !ini) return toast('Falta a data de ida');
        b.disabled = true; if (await pjEditar(p.id, q => { q.ini = ini; q.fim = fim; q.via = { para: $('#vi-p', body).value.trim(), vai: D.vai, la: ['aviao', 'onibus'].includes(D.vai) ? D.la : '' }; }, 'Viagem salva')) closeSheet(); else b.disabled = false; };
    });
  }
  // o que costuma precisar, conforme o jeito de ir
  function viaLista(p) {
    const v = viaDe(p), carro = [['Transporte', 's', 'Aluguel do carro'], ['Transporte', 's', 'Seguro do carro'], ['Transporte', 'm', 'Combustível'], ['Transporte', 'm', 'Pedágio e estacionamento']];
    return [...(v.vai === 'aviao' ? [['Passagem', 's', 'Passagem de avião'], ['Transporte', 's', 'Ida e volta do aeroporto']] : v.vai === 'onibus' ? [['Passagem', 's', 'Passagem de ônibus']] : v.vai === 'alugado' ? carro : v.vai === 'proprio' ? [['Transporte', 's', 'Revisão do carro'], ...carro.slice(2)] : []),
      ...(v.vai === 'aviao' || v.vai === 'onibus' ? v.la === 'alugado' ? carro : v.la === 'app' ? [['Transporte', 'm', 'Táxi e aplicativo']] : [] : []), ['Hospedagem', 's', 'Hotel ou casa'], ['Comida', 'm', 'Restaurantes e mercado']];
  }
  const VIA_MAIS = [['Passagem', 'm', 'Bagagem'], ['Passagem', 's', 'Seguro viagem'], ['Hospedagem', 'm', 'Taxas do hotel'], ['Passeios', 's', 'Passeio de barco'], ['Passeios', 's', 'Guia'], ['Passeios', 's', 'Ingresso']];
  // festa, casamento e compra: [parte, tipo, nome, quantos meses antes vale fechar]
  const EV_KIT = { casamento: [['Espaço', 's', 'Espaço da festa', 12], ['Espaço', 's', 'Local da cerimônia', 12], ['Comida e bebida', 's', 'Buffet', 10], ['Foto e vídeo', 's', 'Fotógrafo', 10], ['Decoração', 's', 'Decoração e flores', 8], ['Música', 's', 'DJ ou banda', 8], ['Roupa e beleza', 's', 'Roupas dos noivos', 8], ['Comida e bebida', 's', 'Bolo e doces', 5], ['Papelada e convites', 'm', 'Convites', 5], ['Roupa e beleza', 's', 'Cabelo e maquiagem', 5], ['Roupa e beleza', 'm', 'Alianças', 4], ['Papelada e convites', 's', 'Cartório', 3], ['Comida e bebida', 'm', 'Bebidas', 2]],
    festa: [['Espaço', 's', 'Salão', 3], ['Decoração', 's', 'Decoração', 2], ['Música', 's', 'Som ou DJ', 2], ['Comida', 's', 'Bolo e doces', 1], ['Comida', 's', 'Salgados', 1], ['Bebida', 'm', 'Bebidas', 1]] };
  const EV_MAIS = { casamento: [['Espaço', 's', 'Cerimonialista'], ['Espaço', 's', 'Mesas e cadeiras'], ['Comida e bebida', 's', 'Garçons'], ['Foto e vídeo', 's', 'Filmagem'], ['Foto e vídeo', 'm', 'Álbum'], ['Decoração', 'm', 'Lembrancinhas'], ['Música', 's', 'Música da cerimônia'], ['Roupa e beleza', 's', 'Ajuste da roupa'], ['Papelada e convites', 's', 'Carro dos noivos'], ['Papelada e convites', 's', 'Lua de mel']],
    festa: [['Espaço', 's', 'Mesas e cadeiras'], ['Espaço', 's', 'Brinquedos'], ['Comida', 's', 'Churrasqueiro'], ['Comida', 'm', 'Copos e pratos'], ['Bebida', 'm', 'Gelo'], ['Bebida', 's', 'Garçom'], ['Decoração', 'm', 'Lembrancinhas'], ['Música', 's', 'Fotógrafo']],
    compra: [['Frete', 's', 'Entrega'], ['Documentos', 's', 'Transferência'], ['Documentos', 's', 'Seguro'], ['Documentos', 's', 'Garantia estendida'], ['Acessórios', 'm', 'Proteção']] };
  function kitLista(p) { // numa festa, só entra o que é das partes que a pessoa deixou
    if (viaMod(p)) return viaLista(p);
    if (coMod(p)) return p.partes.some(e => semAcento(e.n) === 'o item') ? [['O item', 'm', p.nome]] : [];
    const k = EV_KIT[p.mod] || [], tem = k.filter(x => p.partes.some(e => semAcento(e.n) === semAcento(x[0]))); return p.partes.length ? tem : k;
  }
  const viaIdeias = (p, e) => [...kitLista(p), ...(viaMod(p) ? VIA_MAIS : EV_MAIS[p.mod] || [])].filter(x => semAcento(x[0]) === semAcento(e.n)).map(x => [x[1], x[2]]);
  // no projeto simples, a promessa de montar a lista aparece logo depois das datas: um toque liga tudo e já traz os itens
  function viaConvite(p) {
    if (!(viaMod(p) || evMod(p)) || lig(p).it || p.fim_em || (viaMod(p) ? !viaDe(p).vai : !p.ini && !evDe(p).np && !evDe(p).loc)) return '';
    const xs = kitLista(p); if (!xs.length) return '';
    return `<div class="card bx-c"><b>${pal(p).kit}</b><p class="muted">${esc(xs.slice(0, 3).map(x => x[2]).join(', '))}${xs.length > 3 ? ` e mais ${xs.length - 3}` : ''}. Cada item tem lugar para orçamento, contato e ${viaMod(p) ? 'reserva' : 'contrato'}.</p><button class="btn bx-cheio" data-action="pj-via-kit" style="margin-top:6px">Montar a lista</button></div>`;
  }
  function viaKit(p) {
    if (!leve(p) || !lig(p).it || p.fim_em || pjItens(p).length) return '';
    const xs = kitLista(p); if (!viaMod(p) && !xs.length) return '';
    return !viaMod(p) || viaDe(p).vai ? `<div class="card bx-c"><b>${pal(p).kit}</b><p class="muted">${viaMod(p) ? 'Pelo jeito que você vai: ' : 'Já coloco: '}${xs.map(x => esc(coMod(p) ? x[2] : x[2].replace(/^(?!DJ)./, z => z.toLowerCase()))).join(', ')}. Depois você tira ou põe o que quiser.</p><button class="btn bx-cheio" data-action="pj-via-kit" style="margin-top:6px">Montar a lista</button></div>`
      : '<div class="card bx-c"><b>Como você vai?</b><p class="muted">Avião, ônibus ou carro. Com isso eu monto a lista do que reservar.</p><button class="btn bx-cheio" data-action="pj-via" style="margin-top:6px">Dizer como vou</button></div>';
  }
  const reservado = (p, i, x = itInfo(p, i)) => !!(i.res || i.k || x.orc || x.pago || x.ag.length);
  const viaReservas = p => { const rs = lig(p).it ? pjItens(p).filter(i => !viaMod(p) || itTipo(i) === 's') : []; return [rs.filter(i => reservado(p, i)).length, rs.length]; };
  function cardReservado(p) {
    const [n, t] = viaReservas(p), sp = pjGasto(p), prev = p.total; if (!t && !sp) return '';
    return `<div class="card bx-c an-c">${t ? `<div class="an-l"><span>${pal(p).feito}</span><b class="num">${n} de ${t}</b><div class="bx-pote" role="img" aria-label="${pal(p).feito}: ${n} de ${t}"><i class="g" style="width:${n / t * 100}%"></i></div></div>` : ''}${prev ? `${barraDe('Gasto', Math.round(sp / prev * 100), '')}<small class="muted">Gastei <b class="num">${fmtP(sp)}</b> de <b class="num">${fmtP(prev)}</b> previstos.</small>` : ''}</div>`;
  }
  // ---------- a reserva: código, horário, endereço e comprovante ----------
  const resTipo = (p, i) => { if (evMod(p)) return ['Começa', 'Termina']; const t = semAcento(`${i.t} ${(p.partes.find(e => e.id === i.parte) || {}).n || ''}`); return /passagem|aviao|voo|onibus/.test(semAcento(i.t)) ? ['Ida', 'Volta'] : /carro|locadora|aluguel do/.test(t) ? ['Pegar', 'Devolver'] : /hotel|hosped|pousada|casa|airbnb/.test(t) ? ['Entrada', 'Saída'] : ['Começa', 'Termina']; };
  const quandoH = (d, h) => `${plDia(d)}${h ? ` às ${h}` : ''}`;
  function cardReserva(p, i) {
    const r = i.res, R = pal(p).res, [a1, b1] = resTipo(p, i); if (!r) return itTipo(i) === 's' && !p.fim_em ? '<button class="btn ghost bx-cheio" data-action="pj-res">' + R.ic + ' ' + R.guardar + '</button>' : '';
    const ln = (n, v) => v ? `<div class="re-l"><span>${n}</span><b>${v}</b></div>` : '';
    return `<div class="card bx-c re-c"><div class="et-topo"><b>${R.ic} ${R.tit}</b>${p.fim_em ? '' : '<button data-action="pj-res">Mudar</button>'}</div>${ln(evMod(p) ? 'Número' : 'Código', r.cod && esc(r.cod))}${ln(a1, r.d && quandoH(r.d, r.h))}${ln(b1, r.df && quandoH(r.df, r.hf))}${r.end ? `<div class="re-l"><span>Onde</span><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.end)}" target="_blank" rel="noopener">${esc(r.end)}</a></div>` : ''}${ctBarra(r, i.t)}${r.f ? `<button class="btn ghost bx-cheio" data-action="pj-res-abrir" data-id="${i.id}">Abrir o ${R.arq}</button>` : ''}</div>`;
  }
  async function subirArquivo(file) { // foto diminui antes de subir; PDF vai como está
    const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name); if (!pdf && !/^image\//.test(file.type)) throw new Error('escolha uma foto ou um PDF');
    let f = file; if (!pdf) try { f = new File([await comprimirFoto(file, 1600)], 'reserva.jpg', { type: 'image/jpeg' }); } catch (e) { f = file; }
    return { path: await api.comprovante.upload(f), pdf };
  }
  function resSheet(p, i) {
    const R = pal(p).res, novo = !i.res, r = i.res || (/passei|guia|ingresso/.test(semAcento(`${i.t} ${(p.partes.find(e => e.id === i.parte) || {}).n || ''}`)) ? {} : { d: p.ini, df: p.fim }), [a1, b1] = resTipo(p, i); let file = null, tirar = false;
    openSheet(`${shTit(esc(i.t))}<label class="field-label" for="re-c">${R.cod}</label><input class="input" id="re-c" maxlength="60" autocomplete="off" autocapitalize="characters" placeholder="Ex.: ${R.exCod}" value="${esc(r.cod || '')}">
      ${[['', a1, r.d, r.h], ['f', b1, r.df, r.hf]].map(([k, n, d, h]) => `<div class="grid2"><div><label class="field-label" for="re-d${k}">${n}</label><input class="input" type="date" id="re-d${k}" value="${esc(d || '')}"></div><div><label class="field-label" for="re-h${k}">Hora</label><input class="input" type="time" id="re-h${k}" value="${esc(h || '')}"></div></div>`).join('')}
      <label class="field-label" for="re-e">Endereço ou local</label><input class="input" id="re-e" maxlength="160" autocomplete="off" value="${esc(r.end || '')}">
      ${ctCampos(r)}
      <div class="lp-foto"><label class="chip" style="cursor:pointer">${ICON.cam} <span id="re-n">${r.f ? `Trocar o ${R.arq}` : `Foto ou PDF do ${R.arq}`}</span><input type="file" id="re-f" accept="image/*,application/pdf" class="nt-f"></label></div>
      <div class="btn-row">${novo ? '' : '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>'}<button class="btn" data-act="ok">Guardar</button></div>`, body => {
      const val = x => $('#re-' + x, body).value.trim(); $('#re-f', body).onchange = ev => { file = ev.target.files[0] || null; $('#re-n', body).textContent = file ? '✓ Arquivo escolhido' : `Foto ou PDF do ${R.arq}`; };
      const apagar = f => { if (f) Promise.resolve(api.comprovante.remove(f)).catch(() => {}); }, por = res => q => { const y = pjItens(q).find(z => z.id === i.id); if (y) { if (res) y.res = res; else delete y.res; } };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; } b.disabled = true; if (await pjEditar(p.id, por(null), R.tirou)) { closeSheet(); apagar(r.f); } else b.disabled = false; return; }
        const n = { cod: val('c'), d: val('d') || null, h: val('h'), df: val('df') || null, hf: val('hf'), end: val('e'), f: r.f || null, pdf: !!r.pdf }, ct = lkLer(body); if (!ct) return; Object.assign(n, ct);
        if (n.d && n.df && n.df < n.d) return toast(`${b1} está antes de ${a1.toLowerCase()}`);
        if (!n.cod && !n.d && !n.end && !n.f && !n.ln && !n.tel && !file) return toast('Preencha pelo menos um campo');
        b.disabled = true; b.textContent = 'Guardando…';
        try { if (file) { const u = await subirArquivo(file); n.f = u.path; n.pdf = u.pdf; } } catch (er) { toast(`O ${R.arq} não subiu: ` + (er.message || er)); b.disabled = false; b.textContent = 'Guardar'; return; }
        if (await pjEditar(p.id, por(n), R.tit)) { closeSheet(); if (file) apagar(r.f); } else { if (file) apagar(n.f); b.disabled = false; b.textContent = 'Guardar'; } };
    });
  }
  function abrirReserva(p, id) {
    const i = pjItens(p).find(x => x.id === id); if (!i || !i.res || !i.res.f) return;
    openSheet(`${shTit(esc(i.t))}${i.res.cod ? `<p class="muted">${evMod(p) ? 'Número' : 'Código'} <b>${esc(i.res.cod)}</b></p>` : ''}<div id="nv" class="nt-ver">Abrindo…</div>`, body => {
      body.onclick = ev => { if (ev.target.closest('[data-act="fechar"]')) closeSheet(); };
      Promise.resolve(api.comprovante.url(i.res.f)).then(u => { const el = $('#nv', body); if (el) el.innerHTML = i.res.pdf ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Abrir o PDF</a>` : `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Comprovante de ${esc(i.t)}"></a>`; }).catch(() => { const el = $('#nv', body); if (el) el.textContent = 'Não consegui abrir agora.'; });
    });
  }
  const viaSemRes = p => pjItens(p).filter(i => itTipo(i) === 's' && !i.res && !i.k && reservado(p, i));
  function viewReservas(p) {
    const com = pjItens(p).filter(i => i.res).sort((x, y) => `${x.res.d || '9'}${x.res.h || ''}`.localeCompare(`${y.res.d || '9'}${y.res.h || ''}`)), sem = p.fim_em ? [] : viaSemRes(p), notas = pjPagos(p).filter(l => l.comprovante_path);
    return `${com.length ? `<div class="list">${com.map(i => `<button class="et-ln" data-action="pj-item-ver" data-id="${i.id}"><b>${esc(i.t)}</b><b>${i.res.cod ? esc(i.res.cod) : ''}</b><small>${[i.res.d && `${resTipo(p, i)[0].toLowerCase()} ${quandoH(i.res.d, i.res.h)}`, i.res.f && '📎 comprovante'].filter(Boolean).join(' · ')}</small></button>`).join('')}</div>` : sem.length ? '' : '<div class="card empty" style="padding:16px">Aqui ficam o código, o horário e o comprovante do voo, do hotel e do carro.</div>'}
      ${sem.length ? `<div class="section-title">Falta guardar</div><div class="list">${sem.map(i => `<button class="et-ln" data-action="pj-res" data-id="${i.id}"><b>${esc(i.t)}</b><em>guardar ›</em><small>Já está fechada, mas sem o código</small></button>`).join('')}</div>` : ''}
      ${notas.length ? `<div class="section-title">Notas de pagamento</div><div class="list">${notas.map(l => notaLinhaPj(p, l)).join('')}</div>` : ''}`;
  }
  // até quando vale fechar: a data da festa menos os meses da lista
  function evPrazo(p, i) { const k = p.ini && (EV_KIT[p.mod] || []).find(x => semAcento(x[2]) === semAcento(i.t)); if (!k) return ''; const d = new Date(p.ini + 'T12:00:00'), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - k[3]); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function viaResolver(p) {
    const L = lig(p), vi = viaMod(p), h = hoje(), falta = p.ini && p.ini > h ? difDias(h, p.ini) : 0, ab = L.it ? pjItens(p).filter(i => (!vi || itTipo(i) === 's') && !reservado(p, i)).map(i => ({ i, pz: evMod(p) ? evPrazo(p, i) : '' })) : [], dec = (vi ? ab : ab.map((x, n) => ({ ...x, n })).sort((x, y) => (x.pz || '9').localeCompare(y.pz || '9') || x.n - y.n)).slice(0, 3);
    const sem = vi && L.no ? viaSemRes(p).slice(0, 2) : [], sol = pjSoltos(p), nota = !vi && L.no ? pjPagos(p).filter(l => !l.comprovante_path) : []; if (!dec.length && !sem.length && !sol.length && !nota.length) return '';
    const quando = x => x.pz ? (x.pz <= h ? '<em class="at">já é hora</em>' : `<em>até ${plDia(x.pz)}</em>`) : falta && falta <= 30 ? '<em class="at">está perto</em>' : '';
    return `<div class="section-title">O que resolver agora</div><div class="list">${sol.length ? `<button class="et-ln" data-action="pj-soltar"><b>Ligar gasto solto</b><em class="at">${sol.length === 1 ? '1 solto' : `${sol.length} soltos`}</em><small>Dizer de qual ${pal(p).um} ele é</small></button>` : ''}${dec.map(x => `<button class="et-ln" data-action="pj-item-ver" data-id="${x.i.id}"><b>${pal(p).verbo}: ${esc(x.i.t)}</b>${quando(x)}<small>${(x.i.orcs || []).length ? `${x.i.orcs.length} ${x.i.orcs.length > 1 ? 'orçamentos anotados' : 'orçamento anotado'}` : 'sem orçamento ainda'}</small></button>`).join('')}${sem.map(i => `<button class="et-ln" data-action="pj-res" data-id="${i.id}"><b>Guardar a reserva: ${esc(i.t)}</b><small>Código, horário e comprovante</small></button>`).join('')}${nota.length ? `<button class="et-ln" data-action="pj-aba" data-a="notas"><b>Guardar a nota</b><em class="at">${nota.length} sem nota</em><small>${esc(nota[0].descricao || 'Pagamento')}${nota.length > 1 ? ' e outras' : ''}</small></button>` : ''}</div>`;
  }
  // ---------- festa e casamento (v2.63): p.ev = { loc, np, h }; p.conv = [{ id, n, q, s }], s = 's' vem, 'n' não vem ----------
  const evDe = p => p.ev || {}, convs = p => p.conv || [], convSoma = (p, s) => convs(p).filter(g => (g.s || '') === s).reduce((t, g) => t + (g.q || 1), 0);
  // quantas pessoas contam na conta: as confirmadas mais as que ainda não responderam; sem lista, o número previsto
  function evPessoas(p) { const l = lig(p).co ? convSoma(p, 's') + convSoma(p, '') : 0; return evDe(p).np || l; }
  function cardEvento(p, k) {
    const v = evDe(p), n = evPessoas(p);
    if (!p.ini && !v.loc && !v.np) return p.fim_em ? '' : `<button class="card bx-c vi-c" data-action="pj-ev"><b>Quando, onde e para quantos?</b><small class="muted">Com isso eu digo o que fechar primeiro e quanto custa cada convidado.</small><em>Preencher ›</em></button>`;
    return `<button class="card bx-c vi-c" ${p.fim_em ? 'disabled' : ''} data-action="pj-ev"><b>${p.ini ? `${plDia(p.ini)}${v.h ? ` às ${v.h}` : ''}` : 'Sem data ainda'}</b>${v.loc ? `<span>${esc(v.loc)}</span>` : ''}${n ? `<span>${n} ${n === 1 ? 'pessoa' : 'pessoas'}${k.total ? ` · <b class="num">${fmtP(Math.round(k.total / n))}</b> por pessoa` : ''}</span>` : '<span class="muted">Falta dizer para quantas pessoas</span>'}${p.fim_em ? '' : '<em>Mudar ›</em>'}</button>`;
  }
  function evSheet(p) {
    const v = evDe(p);
    openSheet(`${shTit(p.mod === 'casamento' ? 'O casamento' : 'A festa')}<div class="grid2"><div><label class="field-label" for="ev-d">Dia</label><input class="input" type="date" id="ev-d" value="${esc(p.ini || '')}"></div><div><label class="field-label" for="ev-h">Hora</label><input class="input" type="time" id="ev-h" value="${esc(v.h || '')}"></div></div>
      <label class="field-label" for="ev-l">Onde</label><input class="input" id="ev-l" maxlength="120" autocomplete="off" placeholder="Se já souber" value="${esc(v.loc || '')}">
      <label class="field-label" for="ev-n">Quantas pessoas, mais ou menos</label><input class="input num" id="ev-n" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="Ex.: 80" value="${v.np || ''}">
      <button class="btn bx-cheio" data-act="ok" style="margin-top:16px">Salvar</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet(); if (b.dataset.act !== 'ok') return;
        const ini = $('#ev-d', body).value || null, np = parseInt($('#ev-n', body).value.replace(/\D/g, ''), 10) || 0, dur = p.ini && p.fim && p.fim > p.ini ? difDias(p.ini, p.fim) : 0;
        b.disabled = true; if (await pjEditar(p.id, q => { q.ini = ini; q.fim = ini && addDays(ini, dur); q.ev = { loc: $('#ev-l', body).value.trim(), np, h: $('#ev-h', body).value }; }, 'Salvo')) closeSheet(); else b.disabled = false; };
    });
  }
  function viewConvidados(p) {
    const cs = [...convs(p)].sort((x, y) => x.n.localeCompare(y.n, 'pt-BR')), sim = convSoma(p, 's'), nao = convSoma(p, 'n'), sem = convSoma(p, ''), np = evDe(p).np, vem = sim + sem, vivo = !p.fim_em;
    return `${cs.length ? `<div class="card bx-c"><div class="bx-tri cv-t"><div><span>Vêm</span><b class="num ok">${sim}</b></div><div><span>Sem resposta</span><b class="num">${sem}</b></div><div><span>Não vêm</span><b class="num">${nao}</b></div></div>${np ? `<small class="${vem > np ? 'at' : 'muted'}">${vem > np ? `A lista pode passar das ${np} pessoas previstas em ${vem - np}.` : vem === np ? `Fecha certinho com as ${np} pessoas previstas.` : `Cabem mais ${np - vem} nas ${np} pessoas previstas.`}</small>` : ''}</div>` : ''}
      ${cs.length ? `<div class="list">${cs.map(g => `<div class="cv-l"><button class="cv-n" data-action="pj-conv" data-id="${g.id}"><b class="${g.s === 'n' ? 'feito' : ''}">${esc(g.n)}</b>${g.q > 1 ? `<small>${g.q} pessoas</small>` : ''}</button>${g.s ? '' : ctIcones(g, g.n, convite(p))}${g.s === 'n' ? '<em>não vem</em>' : `<button class="chip ${g.s === 's' ? 'on' : ''}" aria-pressed="${g.s === 's'}" aria-label="${esc(g.n)} vem" ${vivo ? '' : 'disabled'} data-action="pj-conv-vem" data-id="${g.id}">${g.s === 's' ? '✓ Vem' : 'Vem?'}</button>`}</div>`).join('')}</div>` : '<div class="card empty" style="padding:16px">Escreva um nome por linha, ou cole uma lista pronta.</div>'}
      ${vivo ? `<button class="btn ${cs.length ? 'ghost' : ''} bx-cheio" data-action="pj-conv" data-id="">Incluir convidados</button>` : ''}
      ${cs.length ? '<button class="btn ghost bx-cheio" data-action="pj-conv-lista">Mandar a lista</button>' : ''}`;
  }
  // "Tia Ana +2" vira Tia Ana com 3 pessoas
  // o número pode vir junto do nome: "João 31 99999-1111" ou "Tia Ana +2, (31) 99999-1111"
  const CV_TEL = /(?:\+?55[\s.-]*)?\(?\d{2}\)?[\s.-]*9?[\s.]?\d{4}[\s.-]*\d{4}(?!\d)|\b9?\d{4}[\s.-]?\d{4}(?!\d)/;
  const convLer = t => t.split(/[\n;]+/).map(x => { const f = x.match(CV_TEL), lp = y => y.replace(/\s{2,}/g, ' ').replace(/^[\s,:|–-]+|[\s,:|(–-]+$/g, ''), y = lp((f ? x.replace(f[0], ' ') : x).replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '')), m = y.match(/^(.+?)\s*\+\s*(\d{1,2})$/);
    return { n: lp(m ? m[1] : y).slice(0, 60), q: m ? 1 + +m[2] : 1, ...(f ? { tel: f[0].trim() } : {}) }; }).filter(x => x.n);
  // a lista inteira para a cerimonialista ou quem ajuda. Só sai do app quando a pessoa toca em Mandar ou Copiar.
  function convTexto(p, D) {
    const cs = convs(p).filter(g => D.quem === 't' ? g.s !== 'n' : g.s === 's').sort((x, y) => x.n.localeCompare(y.n, 'pt-BR')), t = cs.reduce((n, g) => n + (g.q || 1), 0);
    return { n: cs.length, txt: [`Convidados: ${p.nome}`, [p.ini && plDia(p.ini), evDe(p).loc].filter(Boolean).join(', '), `${t} ${t === 1 ? 'pessoa' : 'pessoas'}${D.quem === 't' ? '' : t === 1 ? ' confirmada' : ' confirmadas'}`, '', ...cs.map(g => [`${g.n}${g.q > 1 ? ` (${g.q} pessoas)` : ''}`, D.tel && g.tel, D.quem === 't' && g.s !== 's' && 'sem resposta'].filter(Boolean).join(' - '))].filter((x, i) => x || i === 3).join('\n') };
  }
  function convListaSheet(p) {
    const D = { quem: 't', tel: true }, nTel = convs(p).filter(g => g.tel).length;
    openSheet(`${shTit('Mandar a lista')}<div class="seg"><button data-q="t">Todos</button><button data-q="s">Só quem vem</button></div>
      ${nTel ? '<button class="pl-av" role="switch" data-act="tel"><span><b>Com os telefones</b><small>São números de outras pessoas. Mande só para quem precisa.</small></span><span class="switch"></span></button>' : ''}
      <pre class="cv-pre" id="cl-t" tabindex="0" aria-label="Como a lista vai"></pre><div class="btn-row"><button class="btn ghost" data-act="copiar">Copiar</button><button class="btn" data-act="mandar">Mandar</button></div>`, body => {
      let R; const des = () => { R = convTexto(p, D); $$('[data-q]', body).forEach(b => b.classList.toggle('on', b.dataset.q === D.quem)); const b = $('[data-act="tel"]', body); if (b) { b.setAttribute('aria-checked', D.tel); $('.switch', b).classList.toggle('on', D.tel); } $('#cl-t', body).textContent = R.n ? R.txt : 'Ninguém confirmou ainda.'; $$('[data-act="copiar"],[data-act="mandar"]', body).forEach(x => { x.disabled = !R.n; }); }; des();
      const copiar = async () => { try { await navigator.clipboard.writeText(R.txt); toast('Lista copiada. Agora é só colar.'); } catch (e) { toast('Não consegui copiar. Segure o dedo na lista para selecionar.'); } };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.q) { D.quem = b.dataset.q; return des(); }
        if (b.dataset.act === 'tel') { D.tel = !D.tel; return des(); }
        if (b.dataset.act === 'copiar') return copiar();
        if (b.dataset.act === 'mandar') { // a janela de compartilhar do celular aguenta lista grande; sem ela, abre o WhatsApp, ou copia se o texto não couber no endereço
          if (navigator.share) { try { await navigator.share({ text: R.txt }); } catch (e) { if (e.name !== 'AbortError') copiar(); } return; }
          const u = 'https://wa.me/?text=' + encodeURIComponent(R.txt); if (u.length > 6000) return copiar(); window.open(u, '_blank', 'noopener'); } };
    });
  }
  const convite = p => { const v = evDe(p); return `Oi! ${p.nome}${p.ini ? `: dia ${plDia(p.ini)}${v.h ? ` às ${v.h}` : ''}` : ''}${v.loc ? `, em ${v.loc}` : ''}. Você vem?`; };
  function convSheet(p, g) {
    let st = g ? g.s || '' : '', tirar = false;
    openSheet(g ? `${shTit(esc(g.n))}${ctBarra(g, g.n, { txt: convite(p) })}<label class="field-label" for="cv-n">Nome</label><input class="input" id="cv-n" maxlength="60" autocomplete="off" value="${esc(g.n)}"><label class="field-label" for="cv-q">Quantas pessoas, contando com ela</label><input class="input num" id="cv-q" inputmode="numeric" maxlength="2" autocomplete="off" value="${g.q || 1}">${ctCampos(g, { ln: false })}
      <div class="field-label">Vem?</div><div class="seg">${[['s', 'Vem'], ['', 'Sem resposta'], ['n', 'Não vem']].map(([k, n]) => `<button data-s="${k}" class="${st === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="btn-row" style="margin-top:16px"><button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button><button class="btn" data-act="ok">Salvar</button></div>`
      : `${shTit('Incluir convidados')}<label class="field-label" for="cv-t">Um nome por linha</label><textarea class="input" id="cv-t" style="height:190px" rows="7" maxlength="6000" placeholder="Tia Ana +2&#10;João 31 99999-1111&#10;Família Souza +4"></textarea><p class="faint bx-nota">"+2" quer dizer que vêm mais duas pessoas junto. O WhatsApp é opcional: escreva o número na mesma linha do nome.</p><button class="btn bx-cheio" data-act="ok">Incluir</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.s !== undefined) { st = b.dataset.s; $$('[data-s]', body).forEach(x => x.classList.toggle('on', x === b)); return; }
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; } b.disabled = true; if (await pjEditar(p.id, q => { q.conv = convs(q).filter(x => x.id !== g.id); }, 'Tirado da lista', () => pjEditar(p.id, q => { q.conv = [...convs(q), g]; }))) closeSheet(); else b.disabled = false; return; }
        if (b.dataset.act !== 'ok') return;
        if (g) { const n = $('#cv-n', body).value.trim(), q1 = Math.max(1, parseInt($('#cv-q', body).value, 10) || 1); if (!n) return toast('Escreva o nome'); const ct = lkLer(body); if (!ct) return; b.disabled = true; if (await pjEditar(p.id, q => { Object.assign(convs(q).find(x => x.id === g.id) || {}, { n, q: q1, s: st, ...ct }); }, 'Salvo')) closeSheet(); else b.disabled = false; return; }
        const lidos = convLer($('#cv-t', body).value), ja = new Set(convs(p).map(x => semAcento(x.n))), novos = lidos.filter(x => { const k = semAcento(x.n); if (ja.has(k)) return false; ja.add(k); return true; }); if (!lidos.length) return toast('Escreva pelo menos um nome'); const comTel = lidos.filter(x => x.tel && convs(p).some(y => !y.tel && semAcento(y.n) === semAcento(x.n))); if (!novos.length && !comTel.length) return toast('Esses nomes já estão na lista');
        b.disabled = true; const rep = lidos.length - novos.length; if (await pjEditar(p.id, q => { comTel.forEach(x => { const y = convs(q).find(z => semAcento(z.n) === semAcento(x.n)); if (y && !y.tel) y.tel = x.tel; }); q.conv = [...convs(q), ...novos.map(x => ({ id: uuid().slice(0, 8), ...x, s: '' }))]; }, comTel.length ? `${novos.length ? `${novos.length} ${novos.length === 1 ? 'nome incluído' : 'nomes incluídos'} e ` : ''}${comTel.length} ${comTel.length === 1 ? 'telefone guardado' : 'telefones guardados'}` : `${novos.length} ${novos.length === 1 ? 'nome incluído' : 'nomes incluídos'}${rep ? `, ${rep} já ${rep === 1 ? 'estava' : 'estavam'} na lista` : ''}`)) closeSheet(); else b.disabled = false; };
    });
  }
  // ---------- roteiro (v2.62, a dois desde a v2.67) ----------
  // Sozinho: p.rot = [{ id, t, d, h, pe, n, i, ln, tel, fz, re }] e p.rm = { 'r:<item>:a': { fz, re } } para as reservas.
  // A dois: os mesmos campos moram nas tabelas roteiro_* (S.rots, S.rtIt), e as reservas do dono entram como linhas com ref 'r:<item>:a|b'.
  const SEM_D = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], PE_D = ['Manhã', 'Tarde', 'Noite'], RT_COR = ['#ffb3c4', '#7ad3a8', '#9bc6ff', '#ffd23f', '#d9b8ff', '#ffc48a'];
  const rtDe = p => p && !p.de && !S.rotOff ? (S.rots || []).find(r => r.dono === r.eu && r.proj === p.id) : p && p.de ? (S.rots || []).find(r => r.id === p.de) : null;
  const rotHerdado = r => r.dono === r.eu && /^herdado-/.test(r.proj); // quem criou apagou a conta: a viagem ficou com quem continuou
  const rotDeOutro = () => (S.rots || []).filter(r => r.dono !== r.eu || rotHerdado(r));
  const rtPrim = n => String(n || '').trim().split(/\s+/)[0] || 'Alguém';
  const rtNome = (R, u) => { const m = R.membros.find(x => x.user_id === u); return m ? rtPrim(m.nome) : 'quem saiu'; };
  const rtOutros = R => R.membros.filter(m => m.user_id !== R.eu);
  const rtLista = ns => ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} e ${ns[ns.length - 1]}`;
  const rtAv = R => `<span class="rt-av" aria-hidden="true">${R.membros.map((m, i) => `<i style="--k:${RT_COR[i % 6]}">${esc(rtPrim(m.nome)[0].toUpperCase())}</i>`).join('')}</span>`;
  const rtFalso = R => ({ id: null, de: R.id, mod: 'viagem', nome: R.nome, ini: R.ini, fim: R.fim, partes: [], itens: [], pessoas: [], rot: [], ex: { on: [], it: {} }, lig: {}, via: { para: R.para } }); // a viagem vista por quem foi convidado
  const rtLinha = x => ({ id: x.id, t: x.t, d: x.d, h: (x.h || '').slice(0, 5), pe: x.pe, n: x.n, ln: x.ln, tel: x.tel, fz: x.fz, re: x.re, q: x.quer || [], ref: x.ref || '', i: /^i:/.test(x.ref || '') ? x.ref.slice(2) : '' });
  const rtCampos = r => ({ d: r.d || null, h: r.h || '', pe: r.pe == null ? null : r.pe, t: String(r.t).slice(0, 120), n: String(r.n || '').slice(0, 400), ln: String(r.ln || '').slice(0, 700), tel: String(r.tel || '').slice(0, 30), fz: !!r.fz, re: !!r.re });
  const rtPe = x => x.h ? (x.h < '12' ? 0 : x.h < '18' ? 1 : 2) : x.pe == null ? 3 : x.pe;
  const rtOrdem = (x, y) => rtPe(x) - rtPe(y) || (x.h || '99').localeCompare(y.h || '99');
  function resEventos(p) { // cada reserva guardada vira um ou dois pontos do roteiro
    if (!lig(p).it) return []; const lk = new Set(rotItens(p).filter(r => r.d && r.i).map(r => r.i)), out = [];
    pjItens(p).filter(i => i.res && !lk.has(i.id)).forEach(i => { const [a1, b1] = resTipo(p, i), x = i.res, fica = x.df && x.df !== x.d; if (x.d) out.push({ ref: `r:${i.id}:a`, d: x.d, h: x.h || '', t: fica || a1 !== 'Começa' ? `${a1}: ${i.t}` : i.t, n: x.end || '' }); if (fica) out.push({ ref: `r:${i.id}:b`, d: x.df, h: x.hf || '', t: `${b1}: ${i.t}`, n: '' }); });
    return out;
  }
  const rotItens = p => { const R = rtDe(p); return R ? ((S.rtIt || {})[R.id] || { its: [] }).its.filter(x => !/^r:/.test(x.ref)) : p.rot || []; };
  function rotPontos(p) { // tudo que aparece no roteiro, do mesmo jeito sozinho ou a dois
    const R = rtDe(p); if (!R) return [...(p.rot || []), ...resEventos(p).map(x => ({ ...x, id: x.ref, ...((p.rm || {})[x.ref] || {}) }))];
    const its = ((S.rtIt || {})[R.id] || { its: [] }).its; if (p.de) return its;
    const rs = Object.fromEntries(its.filter(x => /^r:/.test(x.ref)).map(x => [x.ref, x]));
    return [...rotItens(p), ...resEventos(p).map(x => ({ q: [], ...(rs[x.ref] || { id: x.ref }), ...x }))];
  }
  async function rtCarregar(R, calado) {
    const c = S.rtIt = S.rtIt || {}, k = c[R.id] = c[R.id] || { its: [] }, prim = !k.ok; if (k.em) return; k.em = true;
    try {
      let ls = await api.roteiro.itens(R.id); const p = R.dono === R.eu && pjPor(R.proj); k.its = ls.map(rtLinha); k.ts = Date.now(); k.ok = true; k.erro = '';
      if (p) { // o dono leva as reservas e o nome da viagem para o roteiro dos dois
        const v = viaDe(p).para || '', dd = { nome: p.nome.slice(0, 80), para: v.slice(0, 80), ini: p.ini || null, fim: p.fim || null };
        if (Object.keys(dd).some(x => (R[x] || null) !== (dd[x] || null))) { await api.roteiro.dados(R.id, dd); Object.assign(R, dd); }
        const quer = resEventos(p), tem = k.its.filter(x => /^r:/.test(x.ref)), sobra = tem.filter(x => !quer.some(y => y.ref === x.ref)), nv = quer.filter(x => !tem.some(y => y.ref === x.ref)), mud = quer.map(x => [x, tem.find(y => y.ref === x.ref)]).filter(([x, y]) => y && ['d', 'h', 't', 'n'].some(f => (x[f] || '') !== (y[f] || '')));
        if (sobra.length) await api.roteiro.tirar(sobra.map(x => x.id)); if (nv.length) await api.roteiro.incluir(R.id, nv.map(x => ({ ...rtCampos(x), ref: x.ref }))); for (const [x, y] of mud) await api.roteiro.mudar(y.id, { d: x.d, h: x.h, t: x.t.slice(0, 120), n: x.n.slice(0, 400) });
        if (sobra.length || nv.length || mud.length) k.its = (await api.roteiro.itens(R.id)).map(rtLinha);
      }
    } catch (e) { console.warn('roteiro', e); k.ts = Date.now(); k.erro = e.message || String(e); if (!calado && k.ok) toast('Não consegui atualizar o roteiro. Confira a internet.'); }
    k.em = false; if (rtAberto() === R.id && (prim || !$('.sheet.show'))) render();
  }
  const rtAberto = () => { const R = S.view === 'rot-junto' ? (S.rots || []).find(r => r.id === S.rjId) : S.view === 'projeto' && S.pjAba === 'roteiro' ? rtDe(pjPor(S.pjId)) : null; return R ? R.id : null; };
  // enquanto o roteiro está aberto, busca o que a outra pessoa mudou
  setInterval(() => { const id = rtAberto(), R = id && S.ready && document.visibilityState === 'visible' && !$('.sheet.show') && S.rots.find(r => r.id === id); if (R && Date.now() - (((S.rtIt || {})[id] || {}).ts || 0) > 19000) rtAtualizar(R); }, 5000);
  async function rtAtualizar(R) {
    try { const l = await api.roteiro.meus(); S.rots = l; const n = l.find(x => x.id === R.id); if (!n) { if (S.view === 'rot-junto') { S.rjId = null; toast('Este roteiro não está mais com você.'); } return render(); } R = n; } catch (e) { return; }
    rtCarregar(R, true);
  }
  // salva um ponto: sozinho no projeto, a dois na tabela
  async function rotGravar(p, r, novo, extra, msg) { // extra(q) = o que muda junto no projeto do dono (item a reservar)
    const R = rtDe(p); if (!R) return pjEditar(p.id, q => { if (extra) extra(q); q.rot = q.rot || []; const k = q.rot.findIndex(x => x.id === r.id); if (k >= 0) q.rot[k] = r; else q.rot.push(r); }, msg);
    if (extra && !(await pjEditar(p.id, extra))) return false;
    try { if (novo) await api.roteiro.incluir(R.id, [{ ...rtCampos(r), ref: r.i ? `i:${r.i}` : null }]); else await api.roteiro.mudar(r.id, rtCampos(r)); }
    catch (e) { console.error(e); toast('Não consegui salvar: ' + (e.message || e)); return false; }
    await rtJa(R); toast(msg); return true;
  }
  async function rtJa(R) { const k = (S.rtIt || {})[R.id]; for (let i = 0; k && k.em && i < 40; i++) await new Promise(z => setTimeout(z, 100)); await rtCarregar(R, true); render(); }
  async function rotTirar(p, r) {
    const R = rtDe(p); if (!R) return pjEditar(p.id, q => { q.rot = (q.rot || []).filter(x => x.id !== r.id); }, 'Tirado do roteiro', () => pjEditar(p.id, q => { q.rot = [...(q.rot || []), r]; }));
    try { await api.roteiro.tirar([r.id]); } catch (e) { toast('Não consegui tirar: ' + (e.message || e)); return false; }
    await rtJa(R); toast('Tirado do roteiro', 'Desfazer', async () => { try { await api.roteiro.incluir(R.id, [{ ...rtCampos(r), ref: r.ref || null }]); await rtJa(R); } catch (e) { toast('Não consegui desfazer: ' + (e.message || e)); } }); return true;
  }
  async function rotMarcar(p, x, m) { // fiz e recomendo
    const R = rtDe(p), res = /^r:/.test(x.ref || '');
    if (R) { try { let id = x.id; if (res && id === x.ref) { await rtJa(R); id = (S.rtIt[R.id].its.find(y => y.ref === x.ref) || {}).id; } if (!id) throw new Error('tente de novo'); await api.roteiro.mudar(id, m); await rtJa(R); return true; } catch (e) { toast('Não consegui salvar: ' + (e.message || e)); return false; } }
    return pjEditar(p.id, q => { if (res) q.rm = { ...(q.rm || {}), [x.ref]: m }; else Object.assign((q.rot || []).find(y => y.id === x.id) || {}, m); });
  }
  const rotVolta = p => { const k = p.id || p.de, f = (S.rotF || {})[k]; return f == null ? !!p.fim_em || !!(p.fim && p.fim < hoje()) : !!f; };
  const tgFez = x => !x.fz && !x.re ? ['Falta marcar', '#ffd23f'] : x.fz && x.re ? ['Fez e recomenda', '#7ad3a8'] : x.re ? ['Não fez, mas recomenda', '#9bc6ff'] : ['Fez, mas não recomenda', '#ffb3c4'];
  const tg = ([t, c]) => `<span class="tg" style="--k:${c}">${esc(t)}</span>`;
  function viewRoteiro(p) {
    const R = rtDe(p), volta = rotVolta(p), C = R && ((S.rtIt || {})[R.id] || {}), junto = R && R.membros.length > 1;
    if (R && !C.ts && !C.em) setTimeout(() => rtCarregar(R), 0);
    const fecho = !!p.fim_em, h = hoje(), its = lig(p).it ? pjItens(p) : [], pts = rotPontos(p), ev = pts.filter(x => x.d), ideias = pts.filter(x => !x.d);
    const n = p.ini ? difDias(p.ini, p.fim || p.ini) + 1 : 0, todos = n && n <= 60 ? Array.from({ length: n }, (_, k) => addDays(p.ini, k)) : [], dias = [...new Set([...todos, ...ev.map(x => x.d)])].sort();
    const ehRes = x => /^r:/.test(x.ref || ''), acao = x => ehRes(x) && !volta ? (p.de ? 'disabled' : `data-action="pj-item-ver" data-id="${x.ref.split(':')[1]}"`) : `data-action="${volta && x.d ? 'pj-rot-fez' : 'pj-rot'}" data-id="${esc(x.id)}"`;
    const nota = x => { const i = x.i && its.find(y => y.id === x.i), z = i && itInfo(p, i); return [x.n && esc(x.n), ehRes(x) && (p.de ? `🎫 reserva de ${esc(rtNome(R, R.dono))}` : '🎫 reserva guardada'), i && !volta && (z.feito ? '<span class="ok">pago</span>' : reservado(p, i, z) ? '<span class="ok">reservado</span>' : '<i class="ad">falta reservar</i>')].filter(Boolean).join(' · '); };
    const querem = x => { // a dois, antes de ir: ideia de um vira combinado quando todos querem
      if (!junto || volta || ehRes(x)) return ''; const q = x.q.filter(u => R.membros.some(m => m.user_id === u)), eu = q.includes(R.eu), ok = q.length >= R.membros.length, falta = R.membros.filter(m => !q.includes(m.user_id) && m.user_id !== R.eu).map(m => rtPrim(m.nome));
      return `<div class="ro-q">${ok ? tg(['Combinado', '#7ad3a8']) : tg([!q.length ? 'Ninguém quer ainda' : eu && q.length === 1 ? 'Ideia sua' : `Ideia de ${rtLista(q.filter(u => u !== R.eu).map(u => rtNome(R, u)))}`, '#ffd23f'])}${ok ? '' : eu ? `<small class="muted">esperando ${esc(rtLista(falta))}</small>` : `<button class="chip on" data-action="pj-rot-quero" data-id="${x.id}">${q.length ? 'Também quero' : 'Eu quero'}</button>`}</div>`; };
    const hora = x => x.h ? `<time>${x.h}</time>` : `<time class="pe">${x.pe == null ? '·' : PE_D[x.pe]}</time>`;
    const linha = x => { const b = `<button class="ro-l" ${acao(x)}>${hora(x)}<span><b>${esc(x.t)}</b>${nota(x) ? `<small>${nota(x)}</small>` : ''}${volta ? `<span class="tg-l">${tg(tgFez(x))}</span>` : ''}</span></button>`, c = ctIcones(x, x.t); return `<div class="ro-i">${c ? `<div class="ro-c">${b}${c}</div>` : b}${querem(x)}</div>`; };
    if (R && !C.ok) return C.erro ? `<div class="card empty" style="padding:18px">Não consegui abrir o roteiro. Confira a internet.<button class="btn ghost bx-cheio" data-action="pj-rt-de-novo">Tentar de novo</button></div>` : '<div class="card empty" style="padding:18px">Abrindo o roteiro…</div>';
    const espera = junto && !volta ? pts.filter(x => !ehRes(x) && !x.q.includes(R.eu)).length : 0;
    const gente = S.rotOff || fecho && !R ? '' : !R ? (volta ? '' : `<div class="card bx-c"><b>Vai com alguém?</b><p class="muted">Vocês dois montam o mesmo roteiro, cada um no seu celular.</p><button class="btn ghost bx-cheio" data-action="pj-rt-abrir">Montar com alguém</button></div>`)
      : `<div class="card bx-c rt-c">${rtAv(R)}<div><b>${junto ? `Você e ${esc(rtLista(rtOutros(R).map(m => rtPrim(m.nome))))}` : 'Falta a outra pessoa entrar'}</b><small>${junto ? (espera ? `${espera === 1 ? 'Uma ideia espera' : `${espera} ideias esperam`} a sua resposta.` : 'Os dois mexem no mesmo roteiro.'.replace('Os dois', R.membros.length > 2 ? 'Todos' : 'Os dois')) : 'Mande o convite pelo WhatsApp.'}</small></div><button class="chip" data-action="pj-rt-gente">${junto ? 'Ver' : 'Convidar'}</button></div>`;
    const semMarca = volta ? ev.filter(x => !x.fz && !x.re).length : 0;
    return `${n || ev.length ? `<div class="seg ro-f"><button data-action="pj-rot-fase" data-v="0" class="${volta ? '' : 'on'}" aria-pressed="${!volta}">Antes de ir</button><button data-action="pj-rot-fase" data-v="1" class="${volta ? 'on' : ''}" aria-pressed="${volta}">Depois que voltar</button></div>` : ''}${gente}
      ${volta && ev.length ? `<p class="muted" style="margin:10px 4px">${semMarca ? 'Toque em cada passeio e diga se fez e se recomenda.' : 'Tudo marcado.'}</p>` : ''}
      ${p.ini || p.de ? '' : '<div class="card bx-c"><b>Quando vai ser?</b><p class="muted">Com a ida e a volta eu abro um dia para cada passeio.</p><button class="btn bx-cheio" data-action="pj-via" style="margin-top:6px">Pôr as datas</button></div>'}
      ${dias.map(d => { const xs = ev.filter(x => x.d === d).sort(rtOrdem), k = p.ini ? difDias(p.ini, d) + 1 : 0; return `<section class="ro-d ${d === h ? 'hoje' : ''}"><div class="ro-t"><b>${SEM_D[new Date(d + 'T12:00:00').getDay()]}, ${fmtCurto(d)}</b><small>${d === h ? 'hoje' : k > 0 && k <= n ? `dia ${k}` : ''}</small>${fecho ? '' : `<button data-action="pj-rot" data-id="" data-d="${d}" aria-label="Incluir em ${fmtCurto(d)}">+ Incluir</button>`}</div>${xs.map(linha).join('')}</section>`; }).join('')}
      ${volta && !ideias.length ? '' : `<div class="section-title">${volta ? 'Ficou para a próxima' : 'Ideias sem dia'}${fecho || volta ? '' : '<button data-action="pj-rot" data-id="">+ Incluir</button>'}</div>
      ${ideias.length ? `<div class="list">${ideias.map(x => { const c = ctIcones(x, x.t), q = querem(x), b = `<button class="et-ln" data-action="pj-rot" data-id="${x.id}"><b>${esc(x.t)}</b><em>escolher o dia ›</em>${nota(x) ? `<small>${nota(x)}</small>` : ''}</button>`; return c || q ? `<div class="ps-ln ro-id">${b}${c}${q}</div>` : b; }).join('')}</div>` : '<div class="card empty" style="padding:16px">Viu um passeio ou restaurante bom? Anote aqui e escolha o dia depois.</div>'}`}
      ${volta && !p.de ? ctResumo(p) : ''}${p.de || S.lkOff || !ev.some(x => !ehRes(x)) ? '' : volta ? `<button class="btn ghost bx-cheio" data-action="pj-comp">${lkDo(p) ? 'Ver o link do roteiro' : 'Compartilhar o roteiro'}</button>` : `<button class="pl-link" data-action="pj-comp">${lkDo(p) ? 'Ver o link do roteiro' : 'Compartilhar o roteiro'} ›</button>`}`;
  }
  function rotSheet(p, r, d0) {
    const R = rtDe(p), junto = R && R.membros.length > 1, volta = rotVolta(p), novo = !r, i = r && r.i && pjItens(p).find(x => x.id === r.i), it = lig(p).it; let pagar = false, tirar = false, pe = r && r.pe != null ? r.pe : null;
    openSheet(`${shTit(novo ? (d0 ? `Dia ${fmtCurto(d0)}` : 'Nova ideia') : 'Mudar')}${novo ? '' : ctBarra(r, r.t, { mandar: mandarTxt(r.t, { quando: r.d && quandoH(r.d, r.h), n: r.n, ln: r.ln, tel: r.tel }) })}<label class="field-label" for="ro-t">O que fazer</label><input class="input" id="ro-t" maxlength="80" autocomplete="off" placeholder="Ex.: passeio de buggy" value="${esc(r ? r.t : '')}">
      <div class="field-label">Quando</div><div class="seg" role="group" aria-label="Parte do dia">${PE_D.map((x, k) => `<button data-pe="${k}">${x}</button>`).join('')}</div>
      <div class="grid2"><div><label class="field-label" for="ro-d">Dia (se já souber)</label><input class="input" type="date" id="ro-d" value="${esc(r ? r.d || '' : d0)}" ${p.ini ? `min="${p.ini}"` : ''} ${p.fim ? `max="${p.fim}"` : ''}></div><div><label class="field-label" for="ro-h">Hora</label><input class="input" type="time" id="ro-h" value="${esc(r && r.h || '')}"></div></div>
      <label class="field-label" for="ro-n">Anotação</label><textarea class="input" id="ro-n" maxlength="400" placeholder="Endereço, dica de quem já foi">${esc(r && r.n || '')}</textarea>${ctCampos(r)}
      ${i ? '<button class="btn ghost bx-cheio" data-act="item">Ver orçamento e reserva</button>' : it && !volta ? `<button class="pl-av" role="switch" aria-checked="false" data-act="pagar"><span><b>Precisa reservar ou pagar</b><small>Entra na lista, em Passeios.</small></span><span class="switch"></span></button><div id="ro-pv" hidden><label class="field-label" for="ro-v">Quanto deve custar (se souber)</label><input class="input num" id="ro-v" inputmode="decimal" autocomplete="off" placeholder="0,00"></div>` : ''}
      ${junto && !novo && !volta && r.q.includes(R.eu) ? '<button class="lk-mais chip" data-act="naoquero" style="margin-top:14px">Não quero mais</button>' : ''}
      <div class="btn-row">${novo ? '' : '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>'}<button class="btn" data-act="ok">${junto && novo && !volta ? 'Dar a ideia' : 'Salvar'}</button></div>${i ? '<p class="faint bx-nota">Tirar do roteiro não apaga a reserva nem os gastos.</p>' : junto && !novo ? '<p class="faint bx-nota">O que você mudar aqui muda para todos.</p>' : ''}`, body => {
      const desPe = () => $$('[data-pe]', body).forEach(b => { const on = +b.dataset.pe === ($('#ro-h', body).value ? rtPe({ h: $('#ro-h', body).value }) : pe) && (pe != null || !!$('#ro-h', body).value); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); desPe();
      $('#ro-h', body).oninput = desPe;
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const ac = b.dataset.act;
        if (ac === 'fechar') return closeSheet();
        if (b.dataset.pe) { const v = +b.dataset.pe; if ($('#ro-h', body).value && rtPe({ h: $('#ro-h', body).value }) !== v) $('#ro-h', body).value = ''; pe = pe === v ? null : v; return desPe(); }
        if (ac === 'item') { closeSheet(); return abrirItemPj(p, i.id); }
        if (ac === 'pagar') { pagar = !pagar; b.setAttribute('aria-checked', pagar); $('.switch', b).classList.toggle('on', pagar); $('#ro-pv', body).hidden = !pagar; return; }
        if (ac === 'naoquero') { b.disabled = true; if (await rotQuero(p, r.id, false)) closeSheet(); else b.disabled = false; return; }
        if (ac === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; } b.disabled = true; if (await rotTirar(p, r)) closeSheet(); else b.disabled = false; return; }
        const t = $('#ro-t', body).value.trim(); if (!t) return toast('Escreva o que fazer');
        const ct = lkLer(body); if (!ct) return;
        const v = pagar ? parseMoney($('#ro-v', body).value) : 0, n = { ...(r || {}), id: r ? r.id : uuid().slice(0, 8), t, d: $('#ro-d', body).value || null, h: $('#ro-h', body).value, pe, n: $('#ro-n', body).value.trim(), ...ct }; if (n.h) n.pe = rtPe(n); if (novo && volta) n.fz = true;
        b.disabled = true; const itId = pagar && uuid().slice(0, 8), criar = q => { let e = q.partes.find(x => /^passei/.test(semAcento(x.n))); if (!e) q.partes.push(e = { id: uuid().slice(0, 8), n: 'Passeios', v: 0 }); q.itens = [...pjItens(q), { id: itId, t, v: v > 0 ? r2(v) : 0, parte: e.id, n: '', k: false, tp: 's', q: '', ...ct }]; };
        if (pagar && !(R && !novo)) n.i = itId;
        if (await rotGravar(p, n, novo, pagar ? criar : null, n.d ? `No roteiro do dia ${fmtCurto(n.d)}` : 'Ideia guardada')) closeSheet(); else b.disabled = false; };
    });
  }
  async function rotQuero(p, id, sim) {
    const R = rtDe(p); if (!R) return false;
    try { await api.roteiro.quero(id, sim); await rtJa(R); const x = S.rtIt[R.id].its.find(y => y.id === id); toast(!sim ? 'Tudo bem, tirei o seu sim' : x && R.membros.every(m => x.q.includes(m.user_id)) ? 'Combinado!' : 'Anotado: você também quer'); return true; } catch (e) { toast('Não consegui salvar: ' + (e.message || e)); return false; }
  }
  function rotFezSheet(p, x) {
    const m = { fz: !!x.fz, re: !!x.re }, sw = (k, t, d) => `<button class="pl-av" role="switch" aria-checked="${m[k]}" data-k="${k}"><span><b>${t}</b><small>${d}</small></span><span class="switch ${m[k] ? 'on' : ''}"></span></button>`, res = /^r:/.test(x.ref || '');
    openSheet(`${shTit(esc(x.t))}${sw('fz', rtDe(p) ? 'Fizemos' : 'Fiz', 'Foi feito de verdade nessa viagem.')}${sw('re', 'Recomendo', 'Vale até para o que não deu tempo de fazer.')}<div class="btn-row">${res ? '' : '<button class="btn ghost" data-act="mudar" style="flex:0 0 36%">Mudar</button>'}<button class="btn" data-act="ok">Salvar</button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.k;
        if (k) { m[k] = !m[k]; b.setAttribute('aria-checked', m[k]); $('.switch', b).classList.toggle('on', m[k]); return; }
        if (b.dataset.act === 'mudar') { closeSheet(true); return rotSheet(p, x, ''); } if (b.dataset.act !== 'ok') return closeSheet();
        b.disabled = true; if (await rotMarcar(p, x, m)) { closeSheet(); render(); } else b.disabled = false; };
    });
  }
  // ---------- convite: quem monta junto ----------
  const meuNome = () => (S.user && S.user.user_metadata && S.user.user_metadata.nome) || (S.casa && S.casa.eu && S.casa.eu.nome) || (api.demo ? 'Vitor' : '');
  function rtAbrirSheet(p) {
    openSheet(`${shTit('Montar com alguém')}<p class="muted">A outra pessoa entra com a conta dela e mexe no mesmo roteiro.</p><div class="card bx-c"><b>O que ela vê</b><p class="muted">Dias, horas, passeios, anotações, links e o endereço das reservas.</p><b style="display:block;margin-top:10px">O que ela não vê</b><p class="muted">Valores, orçamentos, código de reserva, comprovantes, contas e saldo.</p></div><label class="field-label" for="rt-n">Seu nome, como ela vai ver</label><input class="input" id="rt-n" maxlength="40" autocomplete="off" value="${esc(meuNome())}"><button class="btn bx-cheio" data-act="ok">Criar o convite</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act !== 'ok') return closeSheet();
        const meu = $('#rt-n', body).value.trim(); if (!meu) return toast('Escreva o seu nome'); b.disabled = true; b.textContent = 'Um momento…'; let feito = null;
        try {
          const r = await api.roteiro.criar({ proj: p.id, nome: p.nome, para: viaDe(p).para || '', ini: p.ini || null, fim: p.fim || null, meu }); feito = r.id;
          if (!(await api.roteiro.itens(r.id)).length && (p.rot || []).length) await api.roteiro.incluir(r.id, p.rot.map(x => ({ ...rtCampos(x), ref: x.i ? `i:${x.i}` : null })));
          S.rots = await api.roteiro.meus(); const R = rtDe(p); await rtCarregar(R, true); render(); rtGenteSheet(p, R);
        } catch (e) { console.error(e); if (feito) try { await api.roteiro.apagar(feito); } catch (x) {} b.disabled = false; b.textContent = 'Criar o convite'; toast('Não consegui criar: ' + (e.message || e)); } };
    });
  }
  const rtConviteTxt = (R, cod) => `Vamos montar o roteiro de ${R.para || R.nome} juntos no Bichim?\n\nAbra: ${location.origin}${location.pathname}?viagem=${cod}\n\nSe pedir um código, é ${cod}. Ele vale para uma pessoa.`;
  function rtGenteSheet(p, R) {
    const dono = R.dono === R.eu, her = rotHerdado(R); let fim = false; const tiraQ = {};
    openSheet(`${shTit(dono ? 'Quem monta junto' : esc(R.nome))}<div class="list">${R.membros.map(m => `<div class="ps-ln"><div class="et-ln"><b>${esc(m.nome)}${m.user_id === R.eu ? ' (você)' : ''}</b>${m.user_id === R.dono ? '<em>criou a viagem</em>' : ''}</div>${dono && m.user_id !== R.eu ? `<span class="ps-ct"><button class="chip" data-tira="${m.user_id}">Tirar</button></span>` : ''}</div>`).join('')}</div>
      ${dono && R.membros.length < 6 ? `<div class="card bx-c"><b>Convidar</b><p class="muted">O código vale para uma pessoa. Depois que ela entra, nasce outro.</p><div class="rt-cod" id="rt-cod">…</div><div class="btn-row"><button class="btn ghost" data-act="copiar" disabled>Copiar</button><button class="btn verde" data-act="zap" disabled>WhatsApp</button></div></div>` : ''}
      <button class="btn ghost bx-cheio" data-act="fim">${her ? 'Apagar este roteiro' : dono ? 'Parar de montar junto' : 'Sair deste roteiro'}</button><p class="faint bx-nota">${her ? 'Quem criou saiu do Bichim, e o roteiro ficou com você. Apagar vale para todos que montam junto.' : dono ? 'O roteiro continua no seu projeto. Só a outra pessoa deixa de ver.' : 'O roteiro continua com quem criou.'}</p>`, body => {
      let cod = ''; if (dono && $('#rt-cod', body)) api.roteiro.codigo(R.id).then(c => { cod = c; const el = $('#rt-cod', body); if (el) { el.textContent = c; $$('[data-act="copiar"],[data-act="zap"]', body).forEach(b => { b.disabled = false; }); } }).catch(() => { const el = $('#rt-cod', body); if (el) el.textContent = 'sem internet'; });
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const ac = b.dataset.act;
        if (ac === 'fechar') return closeSheet();
        if (ac === 'copiar') { try { await navigator.clipboard.writeText(rtConviteTxt(R, cod)); toast('Convite copiado. Agora é só colar.'); } catch (e) { toast('Não consegui copiar. Segure o dedo no código.'); } if (api.roteiro.demoEntra) api.roteiro.demoEntra(R.id); return; }
        if (ac === 'zap') { window.open('https://wa.me/?text=' + encodeURIComponent(rtConviteTxt(R, cod)), '_blank', 'noopener'); if (api.roteiro.demoEntra) api.roteiro.demoEntra(R.id); return; }
        if (b.dataset.tira) { if (!tiraQ[b.dataset.tira]) { tiraQ[b.dataset.tira] = 1; b.textContent = 'Confirmar?'; return; } b.disabled = true; try { await api.roteiro.tirarPessoa(R.id, b.dataset.tira); S.rots = await api.roteiro.meus(); closeSheet(); toast('Pronto, saiu do roteiro'); render(); } catch (e) { b.disabled = false; toast('Não consegui: ' + (e.message || e)); } return; }
        if (ac === 'fim') { if (!fim) { fim = true; b.textContent = 'Toque para confirmar'; return; } b.disabled = true;
          try {
            if (her) await api.roteiro.apagar(R.id);
            else if (dono) { // traz tudo de volta para o projeto antes de apagar o roteiro dos dois
              const ls = (await api.roteiro.itens(R.id)).map(rtLinha), rm = {}, rot = []; ls.forEach(x => { if (/^r:/.test(x.ref)) { if (x.fz || x.re) rm[x.ref] = { fz: x.fz, re: x.re }; } else { const { q, ref, ...y } = x; rot.push({ ...y, id: y.id.slice(0, 8) }); } });
              if (!(await pjEditar(p.id, q => { q.rot = rot; q.rm = { ...(q.rm || {}), ...rm }; }))) throw new Error('o projeto não salvou'); await api.roteiro.apagar(R.id);
            } else await api.roteiro.tirarPessoa(R.id, R.eu);
            S.rots = await api.roteiro.meus(); closeSheet(); toast(her ? 'Roteiro apagado' : dono ? 'Agora o roteiro é só seu' : 'Você saiu do roteiro'); if (!dono || her) { S.rjId = null; go(jeitoNovo() ? 'projetos' : 'mais'); } else render();
          } catch (e) { b.disabled = false; toast('Não consegui: ' + (e.message || e)); } } };
    });
  }
  // quem recebeu o convite
  function rtEntrarSheet(cod = '') {
    openSheet(`${shTit('Entrar num roteiro')}<p class="muted">Alguém chamou você para montar uma viagem junto.</p><label class="field-label" for="re-cod">Código do convite</label><input class="input num" id="re-cod" maxlength="12" autocomplete="off" autocapitalize="characters" style="font-size:20px;letter-spacing:3px" value="${esc(cod)}"><label class="field-label" for="re-n">Seu nome, como a outra pessoa vai ver</label><input class="input" id="re-n" maxlength="40" autocomplete="off" value="${esc(meuNome())}"><button class="btn bx-cheio" data-act="ok">Entrar</button><p class="faint bx-nota">Vocês só dividem o roteiro. Seus gastos, contas e saldo continuam só seus.</p>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act !== 'ok') return closeSheet();
        const c = $('#re-cod', body).value.trim(), n = $('#re-n', body).value.trim(); if (!c) return toast('Digite o código'); if (!n) return toast('Escreva o seu nome'); b.disabled = true;
        try { const r = await api.roteiro.entrar(c, n); S.rots = await api.roteiro.meus(); closeSheet(); if (r.dono === (S.rots.find(x => x.id === r.id) || {}).eu) { toast('Este roteiro já é seu'); return go('projetos'); } S.rjId = r.id; go('rot-junto'); toast('Você entrou no roteiro'); }
        catch (e) { b.disabled = false; toast(/não encontrado/i.test(e.message || '') ? 'Código não encontrado. Ele vale para uma pessoa: peça outro.' : 'Não consegui entrar: ' + (e.message || e)); } };
    });
  }
  function rtConvite() { // abriu pelo link do convite
    const u = new URLSearchParams(location.search), c = (u.get('viagem') || '').replace(/[^a-z0-9]/gi, '').slice(0, 12); if (!c) return;
    u.delete('viagem'); history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : '') + location.hash);
    if (S.rotOff) return toast('Não consegui abrir o convite. Tente de novo mais tarde.'); rtEntrarSheet(c.toUpperCase());
  }
  const rotCartoes = () => rotDeOutro().map(r => `<button class="bx-pj" data-action="pj-rt-ver" data-id="${r.id}"><span class="bx-pj-c">${ART.scn.viagem().replace('xMidYMax', 'xMaxYMax')}</span><span class="bx-pj-m"><b>${esc(r.nome)}</b><small>Roteiro com ${esc(rtLista(rtOutros(r).map(m => rtPrim(m.nome))))}${r.ini ? `, ${plDia(r.ini)}` : ''}</small></span></button>`).join('');
  const rotEntrada = () => S.rotOff ? '' : '<button class="pl-link" data-action="pj-rt-entrar">Recebi um convite de viagem ›</button>';
  function viewRotJunto() {
    const volta = jeitoNovo() ? 'projetos' : 'mais', R = rotDeOutro().find(r => r.id === S.rjId);
    if (!R) return `${topbar('Viagem a dois', '', '', volta)}${rotDeOutro().length ? `<div class="bx-lista">${rotCartoes()}</div>` : '<div class="card bx-c"><b>Montar um roteiro com alguém</b><p class="muted">Cada um mexe no mesmo roteiro, do seu celular. Só o roteiro é dividido: gastos, contas e saldo continuam separados.</p></div>'}<button class="btn bx-cheio" data-action="pj-rt-entrar">Tenho um código</button>`;
    const p = rtFalso(R), n = p.ini && p.fim ? difDias(p.ini, p.fim) + 1 : 0;
    return `${topbar(esc(R.nome), p.ini ? `${plDia(p.ini)}${p.fim && p.fim !== p.ini ? ` a ${plDia(p.fim)} · ${n} dias` : ''}` : 'Sem data ainda', '', volta)}${viewRoteiro(p)}`;
  }
  async function rotAcao(k, a, p) {
    const fora = S.view === 'rot-junto' && rotDeOutro().find(r => r.id === S.rjId); if (fora) p = rtFalso(fora); const ponto = () => rotPontos(p).find(r => String(r.id) === a.dataset.id);
    switch (k) {
      case 'pj-rot': return rotSheet(p, a.dataset.id ? ponto() : null, a.dataset.d || '');
      case 'pj-rot-fez': { const x = ponto(); return x && rotFezSheet(p, x); }
      case 'pj-rot-quero': a.disabled = true; if (!(await rotQuero(p, a.dataset.id, true))) a.disabled = false; return;
      case 'pj-rot-fase': S.rotF = { ...(S.rotF || {}), [p.id || p.de]: +a.dataset.v }; return render();
      case 'pj-rt-abrir': return rtAbrirSheet(p);
      case 'pj-rt-gente': return rtGenteSheet(p, rtDe(p));
      case 'pj-rt-entrar': return rtEntrarSheet();
      case 'pj-rt-ver': S.rjId = a.dataset.id; return go('rot-junto');
      case 'pj-rt-de-novo': { const R = rtDe(p); S.rtIt[R.id] = { its: [] }; return render(); }
      case 'pj-ct': S.ctD = null; return go('proj-contar');
      case 'pj-ct-op': { const D = ctRasc(p), f = a.dataset.f, v = +a.dataset.v; if (f === 'forn') D.forn = { ...D.forn, [a.dataset.id]: D.forn[a.dataset.id] === v ? null : v }; else D[f] = D[f] === v ? null : v; return render(); }
      case 'pj-ct-foto': return ctFotoSheet(p, a.dataset.id);
      case 'pj-ct-ok': a.disabled = true; if (await ctSalvar(p, 'Guardado')) { S.ctD = null; S.pjAba = 'roteiro'; go('projeto'); } else a.disabled = false; return;
    }
  }
  // ---------- contar como foi (v2.67): p.conta = { mes, ano, clima, mov, volta, opi, nota, priv, forn: { pessoa: 0|1|2 }, fotos: [{ f, t }] } ----------
  const CT_FORN = ['De novo', 'Com ressalva', 'Nunca mais'], CT_CLIMA = ['Só sol', 'Sol e pancadas de chuva', 'Choveu muito', 'Frio'], CT_MOV = ['Vazio', 'Normal', 'Lotado'], CT_VOLTA = [['Voltaria', '#7ad3a8'], ['Voltaria com ressalva', '#ffd23f'], ['Não voltaria', '#ffb3c4']];
  const ctFotos = p => S.ctD && S.ctD.p === p.id ? S.ctD.fotos : (p.conta || {}).fotos || [];
  function ctRasc(p) { // rascunho: o que a pessoa digita não se perde quando a tela redesenha
    if (S.ctD && S.ctD.p === p.id) return S.ctD; const c = p.conta || {}, i = p.ini || hoje();
    return S.ctD = { p: p.id, mes: +i.slice(5, 7), ano: +i.slice(0, 4), clima: null, mov: null, volta: null, opi: '', nota: '', priv: '', forn: {}, ...JSON.parse(JSON.stringify(c)), fotos: [...(c.fotos || [])] };
  }
  const ctSalvar = (p, msg) => { const { p: _, ...c } = ctRasc(p); return pjEditar(p.id, q => { q.conta = JSON.parse(JSON.stringify(c)); }, msg); };
  function ctResumo(p) {
    const c = p.conta; if (!c) return `<div class="card bx-c" style="margin-top:16px"><b>Conte como foi</b><p class="muted">Época, tempo, fotos, opinião e quem você contrataria de novo.</p><button class="btn bx-cheio" data-action="pj-ct">Contar como foi</button></div>`;
    const nf = (c.fotos || []).length; return `<button class="card bx-c vi-c" data-action="pj-ct" style="margin-top:16px"><b>Como foi</b><span>${MESES[c.mes - 1]} de ${c.ano}${c.clima != null ? ` · ${CT_CLIMA[c.clima]}` : ''}</span>${c.volta != null ? `<span>${tg(CT_VOLTA[c.volta])}</span>` : ''}${c.opi ? `<span class="muted">${esc(c.opi.slice(0, 120))}${c.opi.length > 120 ? '…' : ''}</span>` : ''}${nf ? `<small class="muted">${nf} ${nf === 1 ? 'foto' : 'fotos'}</small>` : ''}<em>Mudar ›</em></button>`;
  }
  function viewContar() {
    const p = pjPor(S.pjId); if (!p) return viewProjetos(); const D = ctRasc(p), u = S.pjUrl || {}, Y = +hoje().slice(0, 4), anos = [...new Set([...Array.from({ length: 12 }, (_, k) => Y + 1 - k), D.ano])].sort((x, y) => y - x);
    const op = (f, l, id = '') => `<div class="chips wrap" style="padding-top:4px">${l.map((x, i) => { const on = (f === 'forn' ? D.forn[id] : D[f]) === i; return `<button class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-action="pj-ct-op" data-f="${f}" data-id="${id}" data-v="${i}">${x}</button>`; }).join('')}</div>`, vs = CT_VOLTA.map(x => x[0]), ps = p.pessoas || [];
    return `${topbar('Contar como foi', '', '', 'projeto')}
      <div class="card bx-c"><b>Quando você foi?</b><div class="grid2" style="margin-top:8px"><select class="input" data-ctf="mes" aria-label="Mês">${MESES.map((m, i) => `<option value="${i + 1}" ${D.mes === i + 1 ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select><select class="input" data-ctf="ano" aria-label="Ano">${anos.map(y => `<option ${y === D.ano ? 'selected' : ''}>${y}</option>`).join('')}</select></div><p class="muted">Preço e clima mudam com a época e com os anos.</p>
        <div class="field-label">Como estava o tempo?</div>${op('clima', CT_CLIMA)}<div class="field-label">E o lugar?</div>${op('mov', CT_MOV)}</div>
      <div class="card bx-c"><b>Fotos</b><div class="ct-g">${D.fotos.map((f, i) => `<button data-action="pj-ct-foto" data-id="${i}" aria-label="${esc(f.t || `Foto ${i + 1}`)}">${u[f.f] ? `<img src="${esc(u[f.f])}" alt="">` : 'abrindo…'}</button>`).join('')}${D.fotos.length < 12 ? `<label>${S.ctSobe ? 'Guardando…' : '+ Pôr fotos'}<input type="file" accept="image/*" multiple data-ctfoto class="nt-f" ${S.ctSobe ? 'disabled' : ''}></label>` : ''}</div><p class="muted">${D.fotos.length} de 12.</p></div>
      <div class="card bx-c"><b>Quem você contratou</b>${ps.map(z => `<div class="ct-fo"><b>${esc(z.n)}</b>${z.o ? ` <small>${esc(z.o)}</small>` : ''}${op('forn', CT_FORN, z.id)}</div>`).join('') || '<p class="muted">Hotel, guia, locadora. Eles vêm dos seus contatos.</p>'}<button class="btn ghost bx-cheio" data-action="pj-pes" data-id="">Incluir alguém</button></div>
      <div class="card bx-c"><b>Sua opinião</b>${op('volta', vs)}<textarea class="input" data-ctf="opi" maxlength="600" aria-label="Sua opinião" placeholder="O que valeu e o que não valeu" style="margin-top:10px">${esc(D.opi)}</textarea></div>
      <div class="card bx-c"><label for="ct-nota"><b>Anotações para quem vai</b></label><textarea class="input" id="ct-nota" data-ctf="nota" maxlength="800" placeholder="Leve dinheiro, chegue cedo…" style="margin-top:8px">${esc(D.nota)}</textarea></div>
      <div class="card bx-c"><label for="ct-priv"><b>Anotações só para mim</b></label><p class="muted">Ficam sempre só com você.</p><textarea class="input" id="ct-priv" data-ctf="priv" maxlength="800">${esc(D.priv)}</textarea></div>
      <button class="btn bx-cheio" data-action="pj-ct-ok">Guardar</button>`;
  }
  const ctDigita = e => { const f = e.target.dataset && e.target.dataset.ctf; if (!f || !S.ctD) return; S.ctD[f] = f === 'mes' || f === 'ano' ? +e.target.value : e.target.value; };
  document.addEventListener('input', ctDigita); document.addEventListener('change', ctDigita);
  document.addEventListener('change', async ev => {
    if (!ev.target.dataset || !('ctfoto' in ev.target.dataset)) return; const p = pjPor(S.pjId), D = ctRasc(p), fs = [...ev.target.files].slice(0, 12 - D.fotos.length); if (!fs.length) return; S.ctSobe = true; render(); let ruins = 0;
    for (const f of fs) { try { const b = await comprimirFoto(f, 1400); if (!b) throw new Error('formato'); D.fotos.push({ f: await api.figurinha.upload(b, 'projetos'), t: '' }); } catch (e) { console.warn('foto', e); ruins++; } }
    S.ctSobe = false; const ok = await ctSalvar(p); if (!ok) return; toast(ruins ? `${ruins} ${ruins === 1 ? 'foto não subiu' : 'fotos não subiram'}` : 'Fotos guardadas');
  });
  function ctFotoSheet(p, i) {
    const D = ctRasc(p), f = D.fotos[+i]; if (!f) return; let tirar = false;
    openSheet(`${shTit('Foto')}<div class="nt-ver"><img src="${esc((S.pjUrl || {})[f.f] || '')}" alt=""></div><label class="field-label" for="cf-t">Onde foi</label><input class="input" id="cf-t" maxlength="60" autocomplete="off" value="${esc(f.t || '')}"><div class="btn-row"><button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button><button class="btn" data-act="ok">Salvar</button></div>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const ac = b.dataset.act; if (ac !== 'ok' && ac !== 'tirar') return closeSheet();
        if (ac === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; } D.fotos = D.fotos.filter(x => x !== f); } else f.t = $('#cf-t', body).value.trim();
        b.disabled = true; if (await ctSalvar(p, ac === 'tirar' ? 'Foto tirada' : 'Salvo')) { closeSheet(); if (ac === 'tirar') api.figurinha.remove(f.f).catch(() => {}); } else b.disabled = false; };
    });
  }
  // ---------- compartilhar o roteiro (v2.68): p.comp = { nome, por, val, opi, sf: [fotos fora], si: [passeios fora], forn: { pessoa: true } } ----------
  // O link guarda uma cópia do que foi escolhido (supabase/007_compartilhar.sql). Nunca entram: dia exato, reservas, valores sem autorização, anotação só da pessoa.
  const lkDo = p => (S.links || []).find(l => l.proj === p.id);
  const lkEnd = slug => `${location.origin}${location.pathname}?r=${slug}`;
  const compDe = p => ({ nome: viaDe(p).para || p.nome, por: rtPrim(meuNome() === '' ? '' : meuNome()), val: false, opi: true, sf: [], si: [], forn: {}, ...(p.comp || {}) });
  function compLugares(p) { // o que dá para mostrar: passeios com dia, sem as reservas. Depois da volta, só o que foi marcado (se houver marca)
    const xs = rotPontos(p).filter(x => x.d && !/^r:/.test(x.ref || '')).sort((x, y) => x.d.localeCompare(y.d) || rtOrdem(x, y)), mk = compFoi(p) && xs.some(x => x.fz || x.re) ? xs.filter(x => x.fz || x.re) : xs, dias = [...new Set(xs.map(x => x.d))];
    return mk.map(x => ({ id: x.id, k: p.ini ? difDias(p.ini, x.d) + 1 : dias.indexOf(x.d) + 1, pe: rtPe(x), t: x.t, n: x.n || '', ln: lkUrl(x.ln) || '', fz: !!x.fz, re: !!x.re }));
  }
  const compFoi = p => !!p.fim_em || !!(p.fim && p.fim < hoje()) || !!p.conta;
  function compMonta(p) { // { amostra, cheio }: exatamente o que sai do app
    const c = compDe(p), t = p.conta || {}, foi = compFoi(p), lg = compLugares(p).filter(x => !c.si.includes(x.id)).map(({ id, ...x }) => x), n = p.ini && p.fim ? difDias(p.ini, p.fim) + 1 : Math.max(0, ...lg.map(x => x.k)), i = p.ini || hoje(), cl = (s, m) => String(s || '').trim().slice(0, m);
    const melhores = [...lg.filter(x => x.re), ...lg.filter(x => !x.re && !x.fz), ...lg.filter(x => x.fz && !x.re)].slice(0, 3).map(x => cl(x.t, 120));
    const amostra = { nome: cl(c.nome, 80), por: cl(c.por, 40), dias: n, foi, lugares: melhores, nl: lg.length, ...(foi ? { mes: t.mes || +i.slice(5, 7), ano: t.ano || +i.slice(0, 4), clima: t.clima ?? null, mov: t.mov ?? null, volta: t.volta ?? null } : {}) };
    const partes = c.val ? [...p.partes.map(e => [e.n, pjGasto(p, e.id)]), ['Outros', r2(pjGasto(p) - p.partes.reduce((s, e) => s + pjGasto(p, e.id), 0))]].filter(x => x[1] > 0) : [];
    return { amostra, cheio: { lugares: lg, opi: c.opi ? cl(t.opi, 600) : '', nota: c.opi ? cl(t.nota, 800) : '', fotos: (t.fotos || []).filter(f => !c.sf.includes(f.f)).map(f => ({ f: f.f, t: cl(f.t, 60) })), forn: (p.pessoas || []).filter(z => c.forn[z.id]).map(z => ({ n: cl(z.n, 60), o: cl(z.o, 60), tel: cl(z.tel, 30), ln: lkUrl(z.ln) || '', v: (t.forn || {})[z.id] ?? null })), gastos: partes.length ? { total: r2(partes.reduce((s, x) => s + x[1], 0)), partes } : null } };
  }
  const compOrd = v => Array.isArray(v) ? v.map(compOrd) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, compOrd(v[k])])) : v; // o banco devolve as chaves em outra ordem
  const compIgual = (l, m) => JSON.stringify(compOrd([l.amostra, l.cheio])) === JSON.stringify(compOrd([m.amostra, m.cheio]));
  const compSw = (k, on, t, d, id = '') => `<button class="pl-av" role="switch" aria-checked="${!!on}" data-action="pj-comp-sw" data-k="${k}" data-id="${esc(id)}"><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><span class="switch ${on ? 'on' : ''}"></span></button>`;
  function viewCompartilhar() {
    const p = pjPor(S.pjId); if (!p) return viewProjetos(); const c = compDe(p), l = lkDo(p), t = p.conta || {}, foi = compFoi(p), lg = compLugares(p), ft = t.fotos || [], u = S.pjUrl || {}, ps = p.pessoas || [], R = rtDe(p);
    if (R && !((S.rtIt || {})[R.id] || {}).ts) setTimeout(() => rtCarregar(R).then(render), 0);
    const nl = lg.filter(x => !c.si.includes(x.id)).length;
    return `${topbar('Compartilhar', '', '', 'projeto')}
      ${l ? `<div class="card bx-c"><b>O seu link está no ar</b><p class="muted">${compIgual(l, compMonta(p)) ? 'Quem abre vê o roteiro como está aqui.' : 'Você mudou coisas depois de criar o link. Quem abre ainda vê como estava.'}</p>${compIgual(l, compMonta(p)) ? '' : '<button class="btn bx-cheio" data-action="pj-comp-ver">Ver e atualizar</button>'}<div class="btn-row"><button class="btn ghost" data-action="pj-comp-copiar">Copiar o link</button><button class="btn verde" data-action="pj-comp-zap">WhatsApp</button></div><button class="btn ghost bx-cheio" data-action="pj-comp-parar">Parar de compartilhar</button></div>` : bxMini('maroto', '', 'foto', 'Você escolhe o que sai daqui.', 'Eu tomo conta do resto. Antes de criar o link, você vê como fica.')}
      <div class="card bx-c"><label class="field-label" for="co-n" style="margin-top:0">Nome do roteiro</label><input class="input" id="co-n" data-cof="nome" maxlength="80" autocomplete="off" value="${esc(c.nome)}"><label class="field-label" for="co-p">Seu nome ou apelido</label><input class="input" id="co-p" data-cof="por" maxlength="40" autocomplete="off" value="${esc(c.por)}"></div>
      <div class="card bx-c"><b>O que mostrar</b>${compSw('val', c.val, 'Quanto gastei', c.val ? (pjGasto(p) > 0 ? 'Vai o total e cada parte da viagem.' : 'Ainda não há gasto neste projeto.') : 'Ninguém vê preço nenhum.')}${t.opi || t.nota ? compSw('opi', c.opi, 'Opinião e anotações', 'O que você escreveu para quem vai.') : ''}
        ${lg.length ? `<details class="co-d"><summary>Passeios: ${nl} de ${lg.length}</summary>${lg.map(x => compSw('item', !c.si.includes(x.id), esc(x.t), `dia ${x.k}${x.n ? ` · ${esc(x.n)}` : ''}`, x.id)).join('')}</details>` : '<p class="muted">Ainda não há passeio com dia no roteiro.</p>'}</div>
      ${ft.length ? `<div class="card bx-c"><b>Fotos</b><p class="muted">Toque para tirar ou pôr.</p><div class="ct-g">${ft.map((f, i) => { const on = !c.sf.includes(f.f); return `<button class="${on ? '' : 'fora'}" aria-pressed="${on}" data-action="pj-comp-sw" data-k="foto" data-id="${esc(f.f)}" aria-label="${esc(f.t || `Foto ${i + 1}`)}">${u[f.f] ? `<img src="${esc(u[f.f])}" alt="">` : 'abrindo…'}<i>${on ? 'vai' : 'não vai'}</i></button>`; }).join('')}</div></div>` : ''}
      ${ps.length ? `<div class="card bx-c"><b>Contatos</b><p class="muted">Vão nome, telefone e link. Libere só quem autorizou.</p>${ps.map(z => compSw('forn', c.forn[z.id], esc(z.n), esc([z.o, z.tel].filter(Boolean).join(' · ')), z.id)).join('')}</div>` : ''}
      <div class="card bx-c"><b>Nunca vai</b><p class="muted">Saldo, contas, cartões, comprovantes, reservas, o dia em que você viaja e as anotações só para você.${foi ? '' : ' Como a viagem ainda não aconteceu, o mês também não vai.'}</p></div>
      <button class="btn bx-cheio" data-action="pj-comp-ver" ${nl ? '' : 'disabled'}>Ver como fica</button>`;
  }
  function viewCompVer() { // prévia, antes de qualquer coisa sair do app
    const p = pjPor(S.pjId); if (!p) return viewProjetos(); const m = compMonta(p), l = lkDo(p), com = !!S.coCom;
    return `${topbar('Como fica', '', '', 'proj-comp')}<div class="seg ro-f"><button data-action="pj-comp-modo" data-v="0" class="${com ? '' : 'on'}" aria-pressed="${!com}">Quem não tem o app</button><button data-action="pj-comp-modo" data-v="1" class="${com ? 'on' : ''}" aria-pressed="${com}">Quem tem</button></div>
      <div class="rb">${rbHtml(m.amostra, com ? m.cheio : null, S.pjUrl || {})}</div><button class="btn bx-cheio" data-action="pj-comp-ok">${l ? 'Atualizar o link' : 'Criar o link'}</button>`;
  }
  // a página de quem recebe. Os valores são de quem compartilhou, por isso não obedecem ao olho (data-ver)
  const rbDias = n => n ? `${n} ${n === 1 ? 'dia' : 'dias'}` : '';
  function rbHtml(A, C, u) {
    const N = x => typeof x === 'number' && isFinite(x) ? x : null, tira = (l, v) => N(v) != null && l[v] ? l[v] : '', lug = (C && C.lugares || []).filter(x => x && x.t), nome = esc(A.nome || 'Roteiro'), quem = esc(A.por || 'Alguém'), mes = N(A.mes) && MESES[A.mes - 1] ? `${MESES[A.mes - 1]} de ${N(A.ano) || ''}` : '', clima = [tira(CT_CLIMA, A.clima), tira(CT_MOV, A.mov) && `lugar ${tira(CT_MOV, A.mov).toLowerCase()}`].filter(Boolean).join(', '), v = N(A.volta) != null && CT_VOLTA[A.volta];
    const dias = [...new Set(lug.map(x => N(x.k) || 1))].sort((x, y) => x - y), velho = N(A.ano) && +hoje().slice(0, 4) - A.ano >= 2;
    return `<div class="rb-c" aria-hidden="true">${ART.scn.viagem()}${ART.bich('oculos', 'chapeu', 'foto')}</div>
      <h2 class="rb-t">${nome}</h2><p class="muted rb-p">Roteiro de ${quem}, feito com o Bichim</p>
      <div class="card bx-c"><b>${[rbDias(N(A.dias)), `${N(A.nl) || lug.length} ${(N(A.nl) || lug.length) === 1 ? 'passeio' : 'passeios'}`].filter(Boolean).join(' · ')}</b><p class="muted">${A.foi ? [mes && `Foi em ${mes}`, clima].filter(Boolean).join('. ') + '.' : 'Viagem planejada, ainda não aconteceu.'}</p>${v ? tg(v) : ''}</div>
      ${C ? `${C.opi ? `<div class="card bx-c"><b>O que ${quem} achou</b><p class="rb-x">${esc(C.opi)}</p></div>` : ''}
        ${(C.fotos || []).length ? `<div class="card bx-c"><b>Fotos</b><div class="rb-f" tabindex="0" role="region" aria-label="Fotos, deslize para o lado">${C.fotos.map(f => u[f.f] ? `<figure><img src="${esc(u[f.f])}" alt="${esc(f.t || 'Foto da viagem')}">${f.t ? `<figcaption>${esc(f.t)}</figcaption>` : ''}</figure>` : '').join('') || '<p class="muted">Abrindo as fotos…</p>'}</div></div>` : ''}
        ${dias.map(d => `<section class="ro-d"><div class="ro-t"><b>Dia ${d}</b></div>${lug.filter(x => (N(x.k) || 1) === d).map(x => { const ln = lkUrl(x.ln); return `<div class="ro-l"><time class="pe">${PE_D[x.pe] || '·'}</time><span><b>${esc(x.t)}</b>${x.n ? `<small>${esc(x.n)}</small>` : ''}${x.fz || x.re ? `<span class="tg-l">${tg(tgFez(x))}</span>` : ''}${ln ? `<a class="rb-ln" href="${esc(ln)}" target="_blank" rel="noopener noreferrer">Abrir o link</a>` : ''}</span></div>`; }).join('')}</section>`).join('')}
        ${C.gastos && C.gastos.partes ? `<div class="card bx-c" data-ver><b>Quanto custou</b>${velho ? `<p class="muted">Preços de ${N(A.ano)}. Hoje podem estar mais altos.</p>` : ''}${C.gastos.partes.map(x => `<div class="rb-g"><span>${esc(x[0])}</span><span class="num">${fmtP(+x[1] || 0)}</span></div>`).join('')}<div class="rb-g"><b>Total</b><b class="num">${fmtP(+C.gastos.total || 0)}</b></div></div>` : ''}
        ${(C.forn || []).length ? `<div class="card bx-c"><b>Contatos</b>${C.forn.map(z => `<div class="rb-z"><span><b>${esc(z.n)}</b>${z.o ? `<small>${esc(z.o)}</small>` : ''}${tira(CT_FORN, z.v) ? tg([CT_FORN[z.v], CT_VOLTA[z.v][1]]) : ''}</span>${ctIcones(z, z.n)}</div>`).join('')}</div>` : ''}
        ${C.nota ? `<div class="card bx-c"><b>Anotações de ${quem}</b><p class="rb-x">${esc(C.nota)}</p></div>` : ''}`
      : `${(A.lugares || []).length ? `<div class="card bx-c"><b>${A.lugares.length === 1 ? 'Um passeio' : `${A.lugares.length} passeios`} deste roteiro</b><ul class="rb-l">${A.lugares.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${bxMini('maroto', '', 'cadeado', 'Daqui para baixo eu tranquei.', 'Com o app abrem os dias completos, as fotos, os contatos e as dicas.')}`}`;
  }
  // quem abriu o link sem estar logado
  const rbSlug = () => (new URLSearchParams(location.search).get('r') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
  async function renderPublico(slug) {
    $('#nav').classList.add('hidden'); closeSheet(true); document.title = 'Roteiro no Bichim'; const el = $('#app'); let A;
    try { A = await api.link.amostra(slug); } catch (e) { console.warn('roteiro', e); el.innerHTML = '<div class="login"><div class="box"><h1>Não consegui abrir</h1><p>Confira a internet e tente de novo.</p><button class="btn" onclick="location.reload()">Tentar de novo</button></div></div>'; return; }
    el.innerHTML = !A ? '<div class="login"><div class="box"><h1>Este roteiro não está mais aqui</h1><p>Quem criou parou de compartilhar, ou o link veio incompleto. Peça o link de novo.</p></div></div>'
      : `<div class="rb rb-fora">${rbHtml(A, null, {})}<button class="btn bx-cheio" id="rb-q">Quero copiar este roteiro</button><button class="btn ghost bx-cheio" id="rb-e">Já tenho o app</button></div>`;
    if (!A) return; $('#rb-e').onclick = renderLogin;
    $('#rb-q').onclick = () => openSheet(`<h2><span>Quero copiar</span><button class="icon-btn" data-act="fechar" aria-label="Fechar" style="width:34px;height:34px">${ICON.x}</button></h2><p>O Bichim ainda não abriu para todo mundo. Por enquanto, só copia quem já tem conta.</p><button class="btn bx-cheio" data-act="tenho">Já tenho conta</button>`, body => { body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act === 'tenho') return renderLogin(); closeSheet(); }; });
  }
  function rbAbrir() { // logado, com ?r= no endereço
    const s = rbSlug(); if (!s) return false; const u = new URLSearchParams(location.search); u.delete('r'); history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : '')); S.rb = { s }; go('rot-recebido'); return true;
  }
  async function rbCarregar(B) {
    B.em = true; try { const r = await api.link.cheio(B.s); B.r = r || null; B.u = {}; if (r) { const f = (r.cheio.fotos || []).map(x => x.f); if (f.length) (await api.figurinha.urls(f)).forEach((x, i) => { B.u[f[i]] = x.signedUrl || ''; }); } } catch (e) { console.warn('roteiro recebido', e); if (B.r === undefined) B.erro = true; }
    B.em = false; if (S.view === 'rot-recebido') render();
  }
  function viewRecebido() {
    const B = S.rb, v = jeitoNovo() ? 'projetos' : 'mais'; if (B && B.r === undefined && !B.em && !B.erro) setTimeout(() => rbCarregar(B), 0);
    const T = topbar('Roteiro recebido', '', '', v), cx = t => `${T}<div class="card empty" style="padding:18px">${t}</div>`;
    if (!B) return cx('Abra o link que você recebeu.'); if (B.erro) return cx('Não consegui abrir. Confira a internet.<button class="btn ghost bx-cheio" data-action="pj-rb-de-novo">Tentar de novo</button>'); if (B.r === undefined) return cx('Abrindo o roteiro…');
    if (!B.r) return cx('Este roteiro não está mais aqui. Quem criou parou de compartilhar.');
    return `${T}<div class="rb">${rbHtml(B.r.amostra, B.r.cheio, B.u)}</div><button class="btn bx-cheio" data-action="pj-rb-copiar">Copiar para uma viagem minha</button>`;
  }
  function rbCopiarSheet() {
    const { amostra: A, cheio: C } = S.rb.r, todos = C.lugares || [], xs = todos.filter(x => !(x.fz && !x.re)), n = Math.max(+A.dias || 1, ...xs.map(x => +x.k || 1));
    openSheet(`${shTit('Copiar o roteiro')}<p class="muted">${xs.length === todos.length ? `Vêm os ${xs.length} passeios.` : `Vêm ${xs.length} passeios. Os que ${esc(A.por || 'a pessoa')} não recomenda ficam de fora.`} Depois é seu, e você muda o que quiser.</p><label class="field-label" for="cp-n">Nome da viagem</label><input class="input" id="cp-n" maxlength="60" autocomplete="off" value="${esc(A.nome || 'Viagem')}"><label class="field-label" for="cp-v">Quanto quer gastar no total</label><input class="input num" id="cp-v" inputmode="decimal" autocomplete="off" placeholder="0,00"><label class="field-label" for="cp-d">Dia da ida (se já souber)</label><input class="input" type="date" id="cp-d"><button class="btn bx-cheio" data-act="ok">Copiar</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act !== 'ok') return closeSheet();
        const nome = $('#cp-n', body).value.trim(), total = r2(parseMoney($('#cp-v', body).value)), ini = $('#cp-d', body).value || null; if (!nome) return toast('Dê um nome para a viagem'); if (!(total > 0)) return toast('Digite quanto quer gastar no total');
        const nid = () => uuid().slice(0, 8), id = nid(), h = { id, mod: 'viagem', criado: hoje(), guardado: [], ex: { on: [], it: {} }, itens: [], nome, total, partes: ART.MD.viagem.c.map(x => ({ id: nid(), n: x, v: 0 })), ini, fim: ini ? addDays(ini, n - 1) : null, via: { para: String(A.nome || '').slice(0, 80) }, lig: { et: true, it: true, pe: true, no: true, ro: true },
          rot: xs.map(x => ({ id: nid(), t: String(x.t).slice(0, 120), d: ini ? addDays(ini, (+x.k || 1) - 1) : null, h: '', pe: x.pe >= 0 && x.pe <= 2 ? x.pe : null, n: [ini ? '' : `Dia ${+x.k || 1}`, String(x.n || '')].filter(Boolean).join('. ').slice(0, 400), ln: lkUrl(x.ln) || '', tel: '' })), pessoas: (C.forn || []).map(z => ({ id: nid(), n: String(z.n), tp: 'f', o: String(z.o || ''), tel: String(z.tel || ''), ln: lkUrl(z.ln) || '' })) };
        b.disabled = true; if (!(await pjMudar(l => [h, ...l]))) { b.disabled = false; return; } closeSheet(); S.pjId = id; S.pjAba = 'roteiro'; go('projeto'); toast('Copiado. Agora é seu.'); };
    });
  }
  const compTxt = (p, l) => `Olha o roteiro de ${l.amostra.nome} que eu fiz no Bichim:\n${lkEnd(l.slug)}`;
  async function compAcao(k, a, p) {
    const l = p && lkDo(p);
    switch (k) {
      case 'pj-comp': return go('proj-comp');
      case 'pj-comp-ver': S.coCom = false; return go('proj-comp-ver');
      case 'pj-comp-modo': S.coCom = a.dataset.v === '1'; return render();
      case 'pj-comp-sw': { const t = a.dataset.k, id = a.dataset.id, c = compDe(p), vira = xs => xs.includes(id) ? xs.filter(x => x !== id) : [...xs, id]; if (t === 'val' || t === 'opi') c[t] = !c[t]; else if (t === 'foto') c.sf = vira(c.sf); else if (t === 'item') c.si = vira(c.si); else c.forn = { ...c.forn, [id]: !c.forn[id] }; const ab = !!$('.co-d[open]'); await pjEditar(p.id, q => { q.comp = c; }); if (ab && $('.co-d')) $('.co-d').open = true; return; }
      case 'pj-comp-ok': { a.disabled = true; const m = compMonta(p); try { await api.link.publicar(p.id, m.amostra, m.cheio); S.links = await api.link.meus(); } catch (e) { console.error(e); a.disabled = false; return toast('Não consegui criar o link: ' + (e.message || e)); } go('proj-comp'); return toast(l ? 'Link atualizado' : 'Link criado. Agora é só mandar.'); }
      case 'pj-comp-copiar': try { await navigator.clipboard.writeText(lkEnd(l.slug)); toast('Link copiado'); } catch (e) { toast('Não consegui copiar. Mande pelo WhatsApp.'); } return;
      case 'pj-comp-zap': window.open('https://wa.me/?text=' + encodeURIComponent(compTxt(p, l)), '_blank', 'noopener'); return;
      case 'pj-comp-parar': if (!a.dataset.ok) { a.dataset.ok = 1; a.textContent = 'Toque para confirmar'; return; } a.disabled = true; try { await api.link.parar(l.slug); S.links = await api.link.meus(); } catch (e) { a.disabled = false; return toast('Não consegui parar: ' + (e.message || e)); } render(); return toast('Pronto. O link não abre mais.');
      case 'pj-rb-copiar': return rbCopiarSheet();
      case 'pj-rb-de-novo': S.rb = { s: S.rb.s }; return render();
    }
  }
  document.addEventListener('change', e => { const f = e.target.dataset && e.target.dataset.cof, p = f && pjPor(S.pjId); if (!p) return; const v = e.target.value.trim(), c = compDe(p); if (!v) { e.target.value = c[f]; return toast('Este campo não pode ficar vazio'); } c[f] = v; pjEditar(p.id, q => { q.comp = c; }); });
  // ---------- notas: o comprovante do próprio lançamento ----------
  const pjPagos = p => pjJunta(pjLancs(p).filter(l => l.tipo === 'despesa' && (l.pago || tagCartao(l))));
  const papelNota = ok => `<svg viewBox="0 0 44 50" aria-hidden="true"><path d="M6 3h32v44l-5-4-6 4-5-4-6 4-5-4-5 4Z" fill="${ok ? '#fff' : 'none'}" stroke="${ok ? '#141414' : 'currentColor'}" stroke-width="2.5" stroke-linejoin="round" ${ok ? '' : 'stroke-dasharray="4 4"'}/>${ok ? '<path d="M12 12h20M12 19h20M12 26h12" stroke="#9aa7b5" stroke-width="2.5"/><path d="m24 34 4 4 8-9" fill="none" stroke="#1c7a3b" stroke-width="3.5"/>' : '<path d="M22 17v14M15 24h14" stroke="currentColor" stroke-width="3"/>'}</svg>`;
  function notaLinhaPj(p, l) {
    const d = tagCartao(l) && compraDe(l) || l.data, dentro = `${papelNota(!!l.comprovante_path)}<span><b>${esc(l.descricao || catLabel(l.categoria_id, catMap()))}</b><small>${plDia(d)}${l.comprovante_path ? '' : S.pjNotaEnv === l.id ? ' · guardando…' : ' · guardar a nota'}</small></span><b class="num">${fmtP(l.valor)}</b>`;
    return l.comprovante_path ? `<button class="nt-ln" data-action="pj-nota" data-id="${l.id}">${dentro}</button>` : `<label class="nt-ln falta">${dentro}<input type="file" data-pjnota="${l.id}" accept="image/*,application/pdf" class="nt-f"></label>`;
  }
  function viewNotas(p) {
    if (viaMod(p)) return viewReservas(p);
    const ls = pjPagos(p), sem = ls.filter(l => !l.comprovante_path), com = ls.filter(l => l.comprovante_path), gs = lig(p).et ? [...etOrdem(p).map(e => [e.n, com.filter(l => pjParteDe(p, l) === e.id)]), [`Sem ${pal(p).et}`, com.filter(l => !pjParteDe(p, l))]] : [['Guardadas', com]];
    const ct = evMod(p) ? pjItens(p).filter(i => i.res) : [], semCt = evMod(p) && !p.fim_em ? pjItens(p).filter(i => itTipo(i) === 's' && !i.res && !i.k && itInfo(p, i).orc) : [];
    return `${ct.length || semCt.length ? `<div class="section-title">Contratos</div><div class="list">${ct.map(i => `<button class="et-ln" data-action="pj-item-ver" data-id="${i.id}"><b>${esc(i.t)}</b><em class="ok">✓ guardado</em>${i.res.cod ? `<small>${esc(i.res.cod)}</small>` : ''}</button>`).join('')}${semCt.map(i => `<button class="et-ln" data-action="pj-res" data-id="${i.id}"><b>${esc(i.t)}</b><em>guardar ›</em><small>Já está fechado, mas sem o contrato</small></button>`).join('')}</div>` : ''}${sem.length ? `<div class="section-title">Falta a nota (${sem.length})</div><div class="list">${sem.map(l => notaLinhaPj(p, l)).join('')}</div><p class="faint bx-nota">Toque para tirar a foto ou escolher o PDF.</p>` : com.length ? bxMini('oculos', '', '', 'Tudo com nota. Nem eu consegui sumir com uma.') : '<div class="card empty" style="padding:16px">Cada pagamento do projeto aparece aqui, para você guardar a nota dele.</div>'}
      ${gs.filter(g => g[1].length).map(g => `<div class="section-title">${esc(g[0])}</div><div class="list">${g[1].map(l => notaLinhaPj(p, l)).join('')}</div>`).join('')}
      ${p.fim_em ? '' : '<button class="btn ghost bx-cheio" data-action="pj-gastar">Lançar um gasto com a nota</button>'}`;
  }
  async function pjNotaGuardar(id, file) {
    if (!file) return; const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!pdf && !/^image\//.test(file.type)) return toast('Escolha uma foto ou um PDF');
    S.pjNotaEnv = id; render();
    try {
      let f = file; if (!pdf) try { f = new File([await comprimirFoto(file, 1600)], 'nota.jpg', { type: 'image/jpeg' }); } catch (e) { f = file; } // se o aparelho não ler o formato, sobe a foto como está
      const path = await api.comprovante.upload(f); await api.lanc.save({ id, comprovante_path: path }); S.pjNotaEnv = null; await refresh(); toast('Nota guardada');
    } catch (e) { console.error(e); S.pjNotaEnv = null; render(); toast('A nota não subiu: ' + (e.message || e)); }
  }
  function pjNotaVer(l) {
    openSheet(`${shTit(esc(l.descricao || 'Nota'))}<p class="muted">${fmt(l.valor)} · ${plDia(l.data)}</p><div id="nv" class="nt-ver">Abrindo…</div><div class="btn-row"><label class="btn ghost" style="cursor:pointer">Trocar<input type="file" data-pjnota="${l.id}" accept="image/*,application/pdf" class="nt-f"></label><button class="btn ghost" data-act="lanc">Ver o gasto</button></div>`, body => {
      body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act === 'lanc') return editarPorId(l.id); closeSheet(); };
      api.comprovante.url(l.comprovante_path).then(u => { const el = $('#nv', body); if (!el) return; el.innerHTML = /\.pdf$/i.test(l.comprovante_path) ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Abrir o PDF</a>` : `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Nota de ${esc(l.descricao || 'pagamento')}"></a>`; }).catch(() => { const el = $('#nv', body); if (el) el.textContent = 'Não consegui abrir a nota agora.'; });
    });
  }
  document.addEventListener('change', ev => { const id = ev.target.dataset && ev.target.dataset.pjnota; if (!id) return; const f = ev.target.files[0]; if (f && ev.target.closest('#sheet-root')) closeSheet(); pjNotaGuardar(id, f); });
  // ---------- resumo do projeto completo ----------
  function pjResolver(p) {
    if (p.fim_em) return ''; if (leve(p)) return viaResolver(p); const L = lig(p), h = hoje(), lim = addDays(h, 45);
    const dec = !L.it ? [] : etOrdem(p).filter(e => !e.ok && e.ini && e.ini <= lim).flatMap(e => itDaEtapa(p, e.id).map(i => ({ e, i, x: itInfo(p, i) }))).filter(z => z.x.aberto).slice(0, 3);
    const sem = L.no ? pjPagos(p).filter(l => !l.comprovante_path) : []; const sol = pjSoltos(p); if (!dec.length && !sem.length && !sol.length) return '';
    return `<div class="section-title">O que resolver agora</div><div class="list">${sol.length ? `<button class="et-ln" data-action="pj-soltar"><b>Ligar gasto solto</b><em class="at">${sol.length === 1 ? '1 solto' : `${sol.length} soltos`}</em><small>Dizer de qual ${pal(p).um} ele é</small></button>` : ''}${dec.map(z => `<button class="et-ln" data-action="pj-item-ver" data-id="${z.i.id}"><b>${!L.pe ? 'Pôr o valor' : z.x.orcs.length ? 'Escolher o orçamento' : 'Pedir preço'}: ${esc(z.i.t)}</b><em class="${z.e.ini <= h ? 'at' : ''}">${z.e.ini <= h ? 'já começou' : `começa ${fmtCurto(z.e.ini)}`}</em><small>${esc(z.e.n)}</small></button>`).join('')}${sem.length ? `<button class="et-ln" data-action="pj-aba" data-a="notas"><b>Guardar a nota</b><em class="at">${sem.length} sem nota</em><small>${esc(sem[0].descricao || 'Pagamento')}${sem.length > 1 ? ' e outras' : ''}</small></button>` : ''}</div>`;
  }
  function linhaAndamento(p) {
    if (leve(p)) { const [n, t] = viaReservas(p), vi = viaMod(p); return t && !p.fim_em ? `<button class="ln-link an-r" data-action="pj-aba" data-a="${vi && lig(p).no ? 'notas' : 'etapas'}"><span>${vi ? '🎫' : '✅'} <b>${n} de ${t}</b> ${vi ? (t === 1 ? 'reservada' : 'reservadas') : t === 1 ? 'resolvido' : 'resolvidos'}</span><em>ver ›</em></button>` : ''; }
    const A = lig(p).et && !p.fim_em ? pjAndamento(p) : null; if (!A || !A.tem) return '';
    return `<button class="ln-link an-r" data-action="pj-aba" data-a="etapas"><span>📐 <b>${A.pronto}% pronto</b>${A.gasto === null ? '' : ` · ${A.gasto}% gasto`}</span><em>etapas ›</em></button>`;
  }
  function pjCompleto(p, k, placa) { // previsto, fechado e gasto, com tudo que ainda falta sair
    const falta = r2(pjItens(p).reduce((t, i) => t + itInfo(p, i).falta, 0) + pjPlanos(p).reduce((t, q) => t + plInfo(p, q).falta, 0)), fe = r2(k.sp + falta), passa = r2(fe - k.total);
    return `<div class="card bx-c"><div class="pj-cab"><span>Falta pagar do que fechei</span><em>${placa}</em></div><div class="bx-big num">${fmtP(falta)}</div>${barra3(k.sp, fe, k.total)}${tri3(k.total, fe, k.sp)}
      ${passa > 0.004 ? `<small class="at">O que você fechou passa ${fmtP(passa)} do previsto.</small>` : `<small class="muted">Livre do previsto: ${fmtP(-passa)}.</small>`}${k.junto ? `<small class="muted">${k.ent ? 'Entrou' : 'Guardei'} ${fmtP(k.junto)}${k.junto >= k.sp ? `, sobram ${fmtP(r2(k.junto - k.sp))}` : `, faltaram ${fmtP(r2(k.sp - k.junto))} para o que já paguei`}.</small>` : ''}</div>`;
  }
  async function pjLigar(p, k) { // orçamento precisa da lista, e a lista precisa das etapas
    const o = ['et', 'it', 'pe'], n = o.indexOf(k), L = { ...lig(p) }; L[k] = !L[k]; if (n >= 0) o.forEach((x, j) => { if (L[k] ? j < n : j > n) L[x] = L[k]; });
    return pjEditar(p.id, q => { q.lig = L; });
  }
  async function pjCresceAcao(k, a, p) {
    const i = p && pjItens(p).find(x => x.id === (['pj-item-ver'].includes(k) ? a.dataset.id : S.pjI));
    switch (k) {
      case 'pj-lig': return pjLigar(p, a.dataset.k);
      case 'pj-lig-tudo': { const on = a.dataset.v === '1'; return pjEditar(p.id, q => { q.lig = { et: on, it: on, pe: on, no: on, ...(viaMod(q) ? { ro: on } : {}), ...(evMod(q) ? { co: on } : {}) }; }, on ? 'Tudo ligado' : 'Voltou ao simples'); }
      case 'pj-et': S.pjEt = a.dataset.id; return go('proj-etapa');
      case 'pj-via': return viaSheet(p);
      case 'pj-ev': return evSheet(p);
      case 'pj-conv': return convSheet(p, convs(p).find(g => g.id === a.dataset.id));
      case 'pj-conv-lista': return convListaSheet(p);
      case 'pj-conv-vem': a.disabled = true; return pjEditar(p.id, q => { const g = convs(q).find(x => x.id === a.dataset.id); if (g) g.s = g.s === 's' ? '' : 's'; });
      case 'pj-via-kit': { const novos = kitLista(p).filter(([, , n]) => !pjItens(p).some(y => semAcento(n).startsWith(semAcento(y.t)))), antes = JSON.parse(JSON.stringify({ it: p.itens || null, pa: p.partes, li: p.lig || null })), liga = !lig(p).it;
        if (liga) S.pjAba = 'etapas'; a.disabled = true;
        const ok = await pjEditar(p.id, q => { if (liga) { q.lig = { et: true, it: true, pe: true, no: true, ...(viaMod(q) ? { ro: true } : {}), ...(evMod(q) ? { co: true } : {}) }; itParaLista(q); } q.itens = pjItens(q); novos.forEach(([et, tp, n]) => { let e = q.partes.find(y => semAcento(y.n) === semAcento(et)); if (!e) q.partes.push(e = { id: uuid().slice(0, 8), n: et, v: 0 }); q.itens.push({ id: uuid().slice(0, 8), t: n, v: 0, parte: e.id, n: '', k: false, tp, q: '' }); }); }, 'Lista pronta. Toque em cada parte para ver.', () => pjEditar(p.id, q => { q.itens = antes.it; q.partes = antes.pa; q.lig = antes.li; }));
        if (ok) { if (liga) await carregarProjLanc([p.id]); render(); scrollTo(0, 0); } else a.disabled = false; return; }
      case 'pj-res': { const y = pjItens(p).find(z => z.id === (a.dataset.id || S.pjI)); return y && resSheet(p, y); }
      case 'pj-res-abrir': return abrirReserva(p, a.dataset.id);
      case 'pj-et-nova': return pjEtSheet(p, null);
      case 'pj-et-mudar': { const e = p.partes.find(x => x.id === S.pjEt); return e && pjEtSheet(p, e); }
      case 'pj-et-and': { const e = p.partes.find(x => x.id === S.pjEt), v = +a.dataset.v; if (!e || etPronto(e) === v) return; const antes = { ok: !!e.ok, and: +e.and || 0 }, por = d => q => { Object.assign(q.partes.find(x => x.id === e.id) || {}, d); };
        return pjEditar(p.id, por({ ok: v === 100, and: v === 100 ? 0 : v }), v === 100 ? 'Etapa terminada' : `${v}% pronta`, () => pjEditar(p.id, por(antes))); }
      case 'pj-et-total': { const antes = p.total, soma = r2(p.partes.reduce((t, e) => t + (+e.v || 0), 0)); return pjEditar(p.id, q => { q.total = soma; }, `Total do projeto: ${fmtP(soma)}`, () => pjEditar(p.id, q => { q.total = antes; })); }
      case 'pj-et-kit': { const antes = p.partes, usada = e => e.v || e.ini || e.ok || pjItens(p).some(x => x.parte === e.id) || pjPlanos(p).some(x => x.parte === e.id) || pjLancs(p).some(l => pjTag(l, 'parte') === e.id);
        return pjEditar(p.id, q => { q.partes = [...ET_OBRA.map(([n]) => ({ id: uuid().slice(0, 8), n, v: 0 })), ...q.partes.filter(usada)]; }, 'Etapas prontas. Toque em cada uma para pôr a data e o valor.', () => pjEditar(p.id, q => { q.partes = antes; })); }
      case 'pj-mat-novo': return pjMatSheet(p, null, { parte: S.pjEt });
      case 'pj-mat-sug': a.disabled = true; return pjEditar(p.id, q => { q.itens = [...pjItens(q), { id: uuid().slice(0, 8), t: a.dataset.t, v: 0, parte: S.pjEt, n: '', k: false, tp: a.dataset.tp, q: '' }]; });
      case 'pj-item-ver': return i && abrirItemPj(p, i.id);
      case 'pj-mat-mudar': return i && pjMatSheet(p, i);
      case 'pj-mat-link': S.lkAbre = true; if (i) pjMatSheet(p, i); S.lkAbre = false; return;
      case 'pj-pagar': return i && pjLancarSheet(p, { item: i });
      case 'pj-lancar': return pjLancarSheet(p, a.dataset.et !== undefined ? { et: S.pjEt } : {});
      case 'pj-soltar': { const l = a.dataset.id ? pjLancs(p).find(x => x.id === a.dataset.id) : pjSoltos(p)[0]; return l && pjLigarSolto(p, l); }
      case 'pj-ag-pagar': a.disabled = true; return pjAgPagar(a.dataset.id);
      case 'pj-orc': return i && (!p.fim_em || a.dataset.id) && pjOrcSheet(p, i, (i.orcs || []).find(o => o.id === a.dataset.id));
      case 'pj-fechar': { const o = i && (i.orcs || []).find(x => x.id === a.dataset.id); return o && pjLancarSheet(p, { item: i, orc: o }); }
      case 'pj-reabrir': { if (!i) return; const x = itInfo(p, i);
        if (!a.dataset.c) { a.dataset.c = '1'; a.textContent = x.ag.length ? `Confirmar? ${x.ag.length === 1 ? 'A conta sai' : `As ${x.ag.length} contas saem`} de A pagar` : 'Confirmar?'; return; }
        a.disabled = true; try { await itLimparAg(x.ag); } catch (e) { toast('Não consegui tirar de A pagar: ' + (e.message || e)); return refresh(); }
        await pjEditar(p.id, q => { const y = pjItens(q).find(z => z.id === i.id); if (y) y.f = null; }, 'Reaberto'); if (x.ag.length) await refresh(); return; }
      case 'pj-pes-tp': S.pjPes = a.dataset.tp; return render();
      case 'pj-pes': return pjPesSheet(p, (p.pessoas || []).find(z => z.id === a.dataset.id));
      case 'pj-nota': { const l = pjLancs(p).find(x => x.id === a.dataset.id); return l && pjNotaVer(l); }
    }
  }

  // ---------- parcelas planejadas (v2.57). projetos[].planos = { id, t, v, n, pagas, ini, parte, fx, desde }.
  // Com fx, as parcelas SÃO as da conta fixa: valor, datas e pagamento vêm dela, então não contam duas vezes em A pagar nem na previsão.
  // Sem fx, é só plano do projeto: cada parcela paga vira um lançamento com a etiqueta plano:<id>. ----------
  const pjPlanos = p => p.planos || [];
  const plFixa = q => q.fx ? (S.fixas || []).find(f => f.id === q.fx) || null : null;
  const plMeses = (x, y) => (+y.slice(0, 4) - +x.slice(0, 4)) * 12 + (+y.slice(5, 7) - +x.slice(5, 7)) + 1;
  function plInfo(p, q) {
    const f = plFixa(q); let datas = [], n = Math.max(1, +q.n || 1), pagas;
    if (f) {
      const ls = ((S.pjFx || {})[f.id] || []).filter(l => l.tipo === 'despesa');
      datas = ls.filter(l => !l.pago).map(l => ({ d: l.data, v: +l.valor }));
      const max = f.fim ? 600 : Math.max(0, n - (+q.pagas || 0) - ls.filter(l => l.pago && (l.competencia || l.data).slice(0, 7) >= (q.desde || '')).length);
      if (f.ativa) for (let m = f.gerada_ate ? addMeses(mesDe(f.gerada_ate), 1) : mesDe(f.inicio); datas.length < max; m = addMeses(m, 1)) { const d = diaNoMes(m, f.dia_vencimento); if (f.fim && d > f.fim) break; if (d >= f.inicio) datas.push({ d, v: +f.valor }); }
      datas.sort((x, y) => x.d.localeCompare(y.d)); if (!f.fim) datas = datas.slice(0, max);
      n = Math.max(n, datas.length); pagas = n - datas.length;
    } else {
      const feitas = pjLancs(p).filter(l => pjTag(l, 'plano') === q.id).length; pagas = Math.min(n, (+q.pagas || 0) + feitas);
      for (let i = 0; i < n - pagas; i++) datas.push({ d: somaMeses(q.ini || hoje(), feitas + i), v: +q.v });
    }
    return { f, n, pagas, datas, prox: datas[0] || null, falta: r2(datas.reduce((t, x) => t + x.v, 0)), v: f ? +f.valor : +q.v };
  }
  function plResumo(p) {
    const xs = pjPlanos(p).map(q => plInfo(p, q)).filter(i => i.prox); if (!xs.length || p.fim_em) return '';
    const prox = xs.map(i => i.prox).sort((x, y) => x.d.localeCompare(y.d))[0], qt = xs.reduce((t, i) => t + i.datas.length, 0);
    return `<button class="pl-res" data-action="pj-aba" data-a="itens"><span>Ainda vai sair em parcelas</span><b class="num">${fmtP(r2(xs.reduce((t, i) => t + i.falta, 0)))}</b><small>${qt === 1 ? 'falta 1 parcela' : `faltam ${qt} parcelas`} · próxima ${plDia(prox.d)}, ${fmt(prox.v)}</small></button>`;
  }
  const plDia = d => d.slice(0, 4) === hoje().slice(0, 4) ? fmtCurto(d) : `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  function plLista(p) {
    const qs = pjPlanos(p); if (!qs.length) return '';
    return `<div class="section-title">Em parcelas</div><div class="list">${qs.map(q => { const i = plInfo(p, q); return `<button class="pl-ln" data-action="pl-abrir" data-id="${q.id}"><b>${esc(q.t)}</b><span class="num">${i.prox ? fmt(i.v) + '/mês' : 'quitado'}</span><i class="bx-pote"><i style="width:${i.pagas / i.n * 100}%"></i></i><small>${i.pagas} de ${i.n} pagas${i.prox ? ` · próxima ${plDia(i.prox.d)}` : ''}</small></button>`; }).join('')}</div>`;
  }
  function plSheet(p, q) {
    const i = plInfo(p, q), pt = p.partes.find(x => x.id === q.parte); let todas = false, tirar = false;
    const html = () => { let ano = ''; const xs = todas ? i.datas : i.datas.slice(0, 6);
      return `${shTit(esc(q.t))}<div class="bx-tri pl-tri"><div><span class="s">Pagas</span><b class="num">${i.pagas} de ${i.n}</b></div><div><span>Falta pagar</span><b class="num">${fmt(i.falta)}</b></div></div>
      ${pt ? `<p class="faint bx-nota">Parte: ${esc(pt.n)}</p>` : ''}
      <p class="muted pl-exp">${i.f ? `Vem da conta fixa <b>${esc(i.f.descricao)}</b>. Ela já aparece em A pagar, então não conta duas vezes. Quando você marcar a parcela como paga lá, ela conta aqui.` : 'Fica só no projeto: não aparece em A pagar nem na previsão. Ao pagar, toque em Paguei e o gasto é lançado.'}</p>
      ${!i.f && i.prox && !p.fim_em ? `<button class="btn bx-cheio" data-act="pagar">Paguei a parcela ${i.pagas + 1}</button>` : ''}
      ${xs.length ? `<div class="field-label">Próximas parcelas</div><div class="list">${xs.map((x, k) => { const a = x.d.slice(0, 4), cab = a !== ano ? `<div class="pl-ano">${a}</div>` : ''; ano = a; return `${cab}<div class="pl-pc"><span>${i.pagas + k + 1}ª</span><span>${fmtCurto(x.d)}</span><b class="num">${fmt(x.v)}</b></div>`; }).join('')}</div>${i.datas.length > 6 ? `<button class="pb-mais" data-act="todas">${todas ? 'Mostrar menos' : `Mostrar as ${i.datas.length} parcelas`}</button>` : ''}` : '<div class="card empty" style="padding:16px">Tudo pago.</div>'}
      <div class="btn-row"><button class="btn danger" data-act="tirar" style="flex:0 0 42%">${tirar ? 'Confirmar?' : 'Tirar'}</button><button class="btn ghost" data-act="mudar">Mudar</button></div>
      ${i.f ? '<p class="faint bx-nota">Tirar daqui não mexe na conta fixa.</p>' : ''}`; };
    openSheet(html(), body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        switch (b.dataset.act) {
          case 'fechar': return closeSheet();
          case 'todas': todas = !todas; body.innerHTML = html(); return;
          case 'pagar': return abrirLancamento(null, { proj: p.id, plano: { id: q.id, t: `${q.t} (parcela ${i.pagas + 1}/${i.n})`, v: q.v, parte: q.parte } });
          case 'mudar': return plForm(p, q);
          case 'tirar': if (!tirar) { tirar = true; body.innerHTML = html(); return; }
            b.disabled = true; if (await pjEditar(p.id, y => { y.planos = pjPlanos(y).filter(x => x.id !== q.id); }, 'Parcelas tiradas do projeto', () => pjEditar(p.id, y => { y.planos = [...pjPlanos(y), q]; }).then(plRecarregar))) { closeSheet(); await plRecarregar(p.id); } else b.disabled = false;
        } };
    });
  }
  const plRecarregar = async () => { await carregarProjLanc([S.pjId]); render(); };
  // contas fixas que ainda não estão em nenhum projeto; as que têm data para acabar (consórcio, financiamento) vêm primeiro
  const plLivres = menos => { const usadas = new Set((S.projetos || []).flatMap(pjPlanos).filter(x => x.id !== menos).map(x => x.fx).filter(Boolean)), tem = f => f.fim || /cons[oó]rcio|financ|empr[eé]st/i.test(f.descricao || '') ? 0 : 1;
    return (S.fixas || []).filter(f => f.ativa && f.tipo === 'despesa' && !usadas.has(f.id) && !contaObra(f.conta_id)).sort((x, y) => tem(x) - tem(y) || x.descricao.localeCompare(y.descricao)); };
  function plTotalFixa(f) { const c = consInfo(); return c && c.f.id === f.id && c.total ? c.total : f.fim ? plMeses(f.inicio, f.fim) : 0; }
  function plForm(p, q, pre) {
    const novo = !q, ii = novo ? null : plInfo(p, q), livres = plLivres(q && q.id), h = hoje();
    const contas = S.contas.filter(c => c.ativa && !contaObra(c.id) && !contaBenef(c));
    let D = novo ? { t: '', v: '', n: '', pagas: '', prox: diaNoMes(addMeses(mesDe(h), 1), +h.slice(8)), parte: '', fx: '', aviso: false, conta: (contas.find(c => c.id === store.get('fin_last_conta', null)) || contas[0] || {}).id, ...pre }
      : { t: q.t, v: moneyInput(ii.v), n: ii.n, pagas: ii.pagas, prox: ii.prox ? ii.prox.d : q.ini, parte: q.parte || '', fx: ii.f ? q.fx : '', aviso: false, conta: (contas[0] || {}).id }, igual = null;
    openSheet('', body => {
      const ler = () => { ['t', 'v', 'n', 'pagas', 'prox', 'conta', 'fx'].forEach(k => { const el = $('#pl-' + k, body); if (el) D[k] = el.value; }); };
      const ligar = f => { const n = plTotalFixa(f), x = plInfo(p, { fx: f.id, n: n || 600, pagas: 0, desde: mesDe(h) }); D.fx = f.id; D.t = D.t || f.descricao; D.v = moneyInput(f.valor); if (n) { D.n = n; D.pagas = f.fim ? Math.max(0, n - x.datas.length) : ''; } };
      const des = () => { const f = D.fx && S.fixas.find(x => x.id === D.fx);
        body.innerHTML = `${shTit(novo ? 'Despesa em parcelas' : 'Mudar as parcelas')}
          ${livres.length ? `<label class="field-label" for="pl-fx">Já está nas suas contas fixas?</label><select class="input" id="pl-fx"><option value="">Não, é uma despesa nova</option>${livres.map(x => `<option value="${x.id}" ${x.id === D.fx ? 'selected' : ''}>${esc(x.descricao)} · ${fmt(x.valor)}</option>`).join('')}</select>` : ''}
          <label class="field-label" for="pl-t">O que é</label><input class="input" id="pl-t" maxlength="80" autocomplete="off" placeholder="Ex.: consórcio do carro" value="${esc(D.t)}">
          ${f ? `<p class="muted pl-exp">${fmt(f.valor)} todo dia ${f.dia_vencimento}. Valor, datas e pagamento vêm da conta fixa, para não contar duas vezes.</p>` : ''}
          <div class="grid2">${f ? '' : `<div><label class="field-label" for="pl-v">Valor de cada uma</label><input class="input num" id="pl-v" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(D.v)}"></div>`}
            <div><label class="field-label" for="pl-n">Quantas parcelas</label><input class="input num" id="pl-n" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="Ex.: 12" value="${esc(D.n)}"></div>
            ${f && f.fim ? '' : `<div><label class="field-label" for="pl-pagas">Já paguei</label><input class="input num" id="pl-pagas" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="0" value="${esc(D.pagas)}"></div>`}
            ${f ? '' : `<div><label class="field-label" for="pl-prox">Próxima vence</label><input class="input" type="date" id="pl-prox" value="${esc(D.prox)}"></div>`}</div>
          ${p.partes.length ? `<div class="field-label">Em qual parte?</div><div class="chips wrap" style="padding-top:0">${p.partes.map(x => `<button class="chip ${x.id === D.parte ? 'on' : ''}" aria-pressed="${x.id === D.parte}" data-p="${x.id}">${esc(x.n)}</button>`).join('')}</div>` : ''}
          ${f || !contas.length ? '' : `<button class="pl-av" role="switch" aria-checked="${D.aviso}" data-act="aviso"><span><b>Mostrar também em A pagar</b><small>Cria uma conta fixa que termina na última parcela.</small></span><span class="switch ${D.aviso ? 'on' : ''}"></span></button>${D.aviso ? `<label class="field-label" for="pl-conta">Sai de qual conta?</label><select class="input" id="pl-conta">${contas.map(c => `<option value="${c.id}" ${c.id === D.conta ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>` : ''}`}
          ${igual ? `<div class="card bx-c"><b>Já existe uma conta fixa com esse valor</b><p class="muted">${esc(igual.descricao)}, ${fmt(igual.valor)} todo dia ${igual.dia_vencimento}. É a mesma despesa?</p><div class="btn-row"><button class="btn" data-act="mesma">É a mesma</button><button class="btn ghost" data-act="outra">É outra</button></div></div>` : '<button class="btn bx-cheio" data-act="ok">Salvar</button>'}`;
        const s = $('#pl-fx', body); if (s) s.onchange = () => { const v = s.value; ler(); igual = null; const x = S.fixas.find(y => y.id === v); if (x) carregarFx(v).then(() => { ligar(x); des(); }); else { D.fx = ''; des(); } }; };
      const carregarFx = async id => { try { S.pjFx = { ...(S.pjFx || {}), [id]: await api.lanc.porFixa(id) }; } catch (e) { toast('Não consegui ler as parcelas dessa conta fixa: ' + (e.message || e)); } };
      let certo = false; des();
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        ler();
        if (b.dataset.p) { D.parte = D.parte === b.dataset.p ? '' : b.dataset.p; return des(); }
        if (b.dataset.act === 'aviso') { D.aviso = !D.aviso; return des(); }
        if (b.dataset.act === 'mesma') { const x = igual; igual = null; await carregarFx(x.id); ligar(x); return des(); }
        if (b.dataset.act === 'outra') { igual = null; certo = true; des(); b.dataset.act = 'ok'; }
        if (b.dataset.act !== 'ok') return;
        const f = D.fx && S.fixas.find(x => x.id === D.fx), t = D.t.trim(), n = parseInt(D.n, 10), v = f ? +f.valor : r2(parseMoney(D.v)), atual = f && plInfo(p, { fx: f.id, n, pagas: 0, desde: mesDe(h) }), pagas = f && f.fim ? Math.max(0, n - atual.datas.length) : Math.max(0, parseInt(D.pagas, 10) || 0);
        if (!t) return toast('Escreva o que é');
        if (!(v > 0)) return toast('Digite o valor de cada parcela');
        if (!(n >= 1 && n <= 600)) return toast('Digite quantas parcelas são ao todo');
        if (pagas > n) return toast('As já pagas não podem passar do total');
        if (!f && !D.prox) return toast('Diga quando vence a próxima');
        if (!f && !certo) { igual = livres.find(x => Math.abs(x.valor - v) < 0.01) || null; if (igual) return des(); }
        const bt = $('[data-act="ok"]', body) || b; bt.disabled = true; bt.textContent = 'Salvando…';
        const feitas = novo ? 0 : pjLancs(p).filter(l => pjTag(l, 'plano') === q.id).length;
        const dados = { t, v, n, parte: D.parte, fx: f ? f.id : null, ini: f ? (atual.prox ? atual.prox.d : h) : !novo && ii.prox && D.prox === ii.prox.d && q.ini ? q.ini : somaMeses(D.prox, -feitas), pagas: f ? pagas : Math.max(0, pagas - feitas), desde: f ? (!novo && q.fx === f.id && q.pagas === pagas ? q.desde : mesDe(h)) : null };
        if (f && !f.fim) { const jaMes = ((S.pjFx || {})[f.id] || []).some(l => l.pago && (l.competencia || l.data).slice(0, 7) >= dados.desde); if (jaMes && dados.desde === mesDe(h)) dados.desde = addMeses(mesDe(h), 1); }
        let criada = null;
        try {
          if (!f && D.aviso && n > pagas) {
            const fim = mesRange(mesDe(somaMeses(D.prox, n - pagas - 1))).fim;
            criada = await api.fixas.save({ descricao: t, tipo: 'despesa', valor: v, dia_vencimento: +D.prox.slice(8), categoria_id: null, conta_id: D.conta, inicio: D.prox, fim, debito_auto: false, ativa: true });
            Object.assign(dados, { fx: criada.id, desde: mesDe(D.prox) }); S.fixas.push(criada); // a tela do projeto já procura por ela
          }
          const id = novo ? uuid().slice(0, 8) : q.id;
          if (!(await pjEditar(p.id, y => { y.planos = novo ? [...pjPlanos(y), { id, ...dados }] : pjPlanos(y).map(x => x.id === id ? { ...x, ...dados } : x); }, criada ? 'Parcelas no projeto e em A pagar' : 'Parcelas salvas'))) throw new Error('o projeto não foi salvo');
          if (novo) S.pjIt = null;
          closeSheet();
          if (criada) { await api.gerarFixas(mesRange(addMeses(mesDe(h), 1)).fim); await refresh(); } else await plRecarregar();
        } catch (e) {
          if (criada && !pjPlanos(pjPor(p.id) || {}).some(x => x.fx === criada.id)) await api.fixas.remove(criada.id).catch(() => {});
          console.error(e); toast('Não consegui salvar: ' + (e.message || e)); bt.disabled = false; bt.textContent = 'Salvar';
        }
      };
    });
  }

  // ---------- o Bichim se apresenta (uma vez por pessoa, meta "apresentado"; dá para rever em Mais e nos Troféus) ----------
  function viewOi() {
    const n = S.oiP || 0, P = [
      { c: ART.scn.goiabal(), f: `<div class="oi-dois"><div>${ART.eu.educado()}</div><i></i><div>${ART.eu.travesso()}</div></div>`, t: 'Prazer, eu sou o Bichim. Na verdade, eu sou você!', p: 'Sou o seu alter ego. Tem dia que sou educado e disciplinado, tem dia que sou bem travesso. Rs' },
      { c: ART.scn.goiabal(), f: `<div class="oi-um"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#bx-g-maroto"/></svg></div>`, t: 'Aqui, dinheiro se chama goiaba.', p: 'Se você descuida, eu entro e faço a festa. Mas também posso ajudar você a economizar umas goiabas.' },
      { c: ART.scn.casa(), f: `<div class="oi-um b">${ART.bich('come', '', 'moedas')}</div>`, t: 'Entrou goiaba? Separa a sua primeiro.', p: 'É muito mais fácil guardar um pouco no começo do que esperar sobrar no fim do mês. É assim que nasce o colchão, a reserva para imprevisto.' },
      { c: ART.scn.goiabal(true), f: `<div class="oi-um b">${ART.bich('oculos', 'chapeu', 'goiaba')}</div>`, t: 'Goiaba bem cuidada não dá bichim, e o goiabal cresce.', p: 'Bora prosperar?' }
    ], s = P[n], fim = n === P.length - 1;
    return `<div class="oi"><div class="oi-topo"><div class="oi-pts" aria-label="Parte ${n + 1} de ${P.length}">${P.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>${fim ? '' : '<button data-action="bx-oi-fim">Pular</button>'}</div>
      <div class="oi-cena">${s.c}${s.f}</div>
      <div class="oi-txt"><h1>${s.t}</h1><p>${s.p}</p></div>
      <div class="btn-row">${n ? '<button class="btn ghost" data-action="bx-oi" data-n="-1" style="flex:0 0 34%">Voltar</button>' : ''}<button class="btn" data-action="${fim ? 'bx-oi-fim' : 'bx-oi'}" data-n="1">${['Prazer, Bichim', 'Entendi', 'Combinado', 'Bora!'][n]}</button></div></div>`;
  }
  function oiFim() {
    const volta = S.oiVolta || 'painel', ja = S.oiVisto; S.oiVisto = true; S.oiVolta = null; go(volta);
    if (!ja) api.meta.set('apresentado', hoje()).catch(e => console.warn('apresentação', e)); // se não gravar, ele só se apresenta de novo outro dia
  }

  // ---------- goiabal (meta "goiabal" = { 'AAAA-MM': [troféus] }): cada troféu do mês é uma goiaba no pé daquele mês ----------
  // O mês corrente acompanha os troféus de agora; quando o mês vira, fica como estava na última vez que a pessoa abriu.
  const GOI_UNICO = ['Backup feito', 'Meta batida']; // não são do mês: contam uma vez só
  function goiabalMes(J) {
    const mm = mesDe(hoje()), G = S.goiabal || {}, antes = Object.keys(G).filter(k => k < mm).flatMap(k => G[k]);
    return J.trofeus.filter(t => t.ok && !(GOI_UNICO.includes(t.n) && antes.includes(t.n))).map(t => t.n);
  }
  async function goiabalGuardar() {
    if (!jeitoNovo() || !S.goiabal || S._goi) return; const mm = mesDe(hoje());
    let v; try { v = goiabalMes(jogo()); } catch (e) { return; }
    if (JSON.stringify(S.goiabal[mm] || null) === JSON.stringify(v)) return;
    S._goi = true;
    try { const G = (await api.meta.get('goiabal')) || {}; G[mm] = v; await api.meta.set('goiabal', G); S.goiabal = G; } catch (e) { console.warn('goiabal', e); } finally { S._goi = false; }
  }
  function goiabalHtml(J) {
    const mm = mesDe(hoje()), G = { ...(S.goiabal || {}), [mm]: goiabalMes(J) }, ms = Object.keys(G).filter(k => k <= mm).sort(), tot = ms.reduce((t, k) => t + G[k].length, 0), n = G[mm].length, ant = G[addMeses(mm, -1)];
    const ini = ms.length > 6 ? ms.slice(-6)[0] : ms[0], pes = [...Array(6)].map((_, i) => { const k = addMeses(ini, i); return { k, n: k > mm ? null : (G[k] || []).length }; });
    const frase = !ant ? 'Seu goiabal começou agora. Cada troféu do mês é uma goiaba no pé.' : n > ant.length ? `Você está evoluindo: ${n} ${n === 1 ? 'goiaba' : 'goiabas'} este mês, contra ${ant.length} no mês passado.` : n === ant.length ? `Igual ao mês passado, com ${n}. Mais um troféu e você passa.` : `Mês passado foram ${ant.length}. Este mês ainda dá tempo de colher mais.`;
    return `<div class="section-title">Meu goiabal</div><div class="go-card"><div class="go-cena" role="img" aria-label="${pes.filter(x => x.n !== null).map(x => `${nomeMes(x.k)}: ${x.n}`).join(', ')}">${ART.pomar(pes.map(x => x.n))}</div><div class="go-meses" aria-hidden="true">${pes.map(x => `<span class="${x.k === mm ? 'on' : ''}">${nomeMes(x.k).slice(0, 3)}</span>`).join('')}</div><div class="go-txt"><b class="num">${tot}</b><span><strong>${tot === 1 ? 'goiaba colhida' : 'goiabas colhidas'}</strong>${frase}</span></div></div>`;
  }

  // ---------- Nota do Bichim (0 a 1000): constância 40% (últimas 12 semanas, mínimo de 4), saldo no fim do mês 40%, no geral 20% ----------
  // Pedido do Vitor (24/12): vale a constância e como o mês termina; não precisa ir bem em tudo. Não usa renda nem compara com ninguém, e não é nota de crédito.
  const FAIXAS = [[850, 'Bichim domado', 'come', 'coroa'], [700, 'Bem segurado', 'oculos', 'gravata'], [500, 'Segurando', 'maroto', ''], [300, 'Rondando', 'maroto', 'mascara'], [0, 'Bichim solto', 'travesso', 'chifre']];
  const COMECO = [0, 'Sua goiaba está brotando', 'maroto', '']; // nas 4 primeiras semanas não há nota nem bronca
  const contaNova = () => { try { return jeitoNovo() && notaBichim(jogo()).nova; } catch (e) { return false; } };
  const GERAL_CHEIA = 4; // dos troféus que se renovam todo mês, 4 já valem a parte "no geral" inteira
  function notaBichim(J) {
    const h = hoje(), mm = mesDe(h), hist = jogoHist(), m1 = addMeses(mm, -1);
    const uso = [...new Set(hist.filter(l => l.origem !== 'fixa').map(l => diaLocal(l.criado_em || l.created_at)).filter(Boolean))].sort(), inicio = uso[0] || h;
    const contas = S.contas.filter(c => noTotal(c) && !contaObra(c.id)), agora = contas.reduce((t, c) => t + (S.saldos[c.id] || 0), 0);
    const G = { ...(S.goiabal || {}), [mm]: goiabalMes(J) };
    // saldo no último dia do mês = saldo de hoje menos o que entrou e saiu depois; só vale se todas as contas já existiam no app
    const saldoFim = k => { const fim = mesRange(k).fim; if (fim < inicio || !contas.length || contas.some(c => c.data_saldo_inicial && c.data_saldo_inicial > fim)) return null;
      return r2(agora - hist.filter(l => l.pago && l.data > fim && l.data <= h).reduce((t, l) => t + contas.reduce((x, c) => x + deltaConta(l, c.id), 0), 0)); };
    const calc = (ate, meses) => { // meses: do mais novo para o mais antigo
      let feitas = 0, n = 0; for (let f = ate; n < 12 && f >= inicio; f = addDays(f, -7)) { n++; const i = addDays(f, -6); if (uso.some(d => d >= i && d <= f)) feitas++; }
      const fins = meses.map(k => k === mm ? J.P.previsao : saldoFim(k)).filter(v => v !== null), azuis = fins.filter(v => v > -0.005).length;
      const ger = meses.filter(k => G[k]).map(k => G[k].filter(x => !GOI_UNICO.includes(x)).length);
      const p = [n && [40, feitas / Math.max(n, 4)], fins.length && [40, azuis / fins.length], ger.length && [20, ger.reduce((t, x) => t + Math.min(1, x / GERAL_CHEIA), 0) / ger.length]].filter(Boolean), w = p.reduce((t, x) => t + x[0], 0);
      return { v: w ? Math.round(p.reduce((t, x) => t + x[0] * x[1], 0) / w * 1000) : 0, feitas, n, fins: fins.length, azuis, ger: ger[0] || 0, gerMedia: ger.length ? ger.reduce((t, x) => t + Math.min(1, x / GERAL_CHEIA), 0) / ger.length : 0 };
    };
    const ms = i0 => [...Array(6)].map((_, i) => addMeses(mm, i0 - i)).filter(k => mesRange(k).fim >= inicio);
    const at = calc(h, ms(0)), fimAnt = mesRange(m1).fim, ant = addDays(inicio, 13) <= fimAnt ? calc(fimAnt, ms(-1)) : null; // mês passado só com pelo menos 2 semanas de uso
    return { ...at, faixa: at.n < 4 ? COMECO : FAIXAS.find(f => at.v >= f[0]), ant: ant && ant.v, nova: at.n < 4, carregando: !S.estHist };
  }
  function notaHtml(J) {
    const N = notaBichim(J); if (N.carregando) return '<div class="no-card"><div class="empty" style="padding:30px">Fazendo as contas da sua nota…</div></div>';
    if (N.nova) return `<div class="no-card"><h2>Nota do Bichim</h2><div class="no-novo">${ART.bich(COMECO[2], '')}<div><b>${COMECO[1]}</b><p>A nota aparece depois de 4 semanas de uso. Até lá, eu só estou te conhecendo.</p></div></div>
      <div class="no-sem" role="img" aria-label="${N.feitas} de 4 semanas">${[1, 2, 3, 4].map(i => `<i class="${i <= N.feitas ? 'on' : ''}"></i>`).join('')}</div><p>${N.feitas} de 4 semanas com algum gasto lançado.</p><small class="no-pe">Só você vê. Não olha quanto você ganha e não é nota de crédito.</small></div>`;
    const arco = (de, ate, cor) => { const xy = v => { const g = Math.PI * (1 - v / 1000); return `${(130 + 104 * Math.cos(g)).toFixed(1)} ${(126 - 104 * Math.sin(g)).toFixed(1)}`; }; return `<path d="M${xy(de)}A104 104 0 0 1 ${xy(ate)}" fill="none" stroke="${cor}" stroke-width="24"/>`; };
    const g = Math.PI * (1 - N.v / 1000), px = 130 + 104 * Math.cos(g), py = 126 - 104 * Math.sin(g), dif = N.ant === null ? null : N.v - N.ant;
    const evo = dif === null ? 'No mês que vem eu mostro a sua evolução.' : dif > 0 ? `Subiu ${dif} pontos desde o mês passado (${N.ant}).` : dif < 0 ? `Estava em ${N.ant} no mês passado. Dá para recuperar.` : `Igual ao mês passado (${N.ant}). Constância é isso.`;
    const L = [['Constância', N.n ? N.feitas / Math.max(N.n, 4) : 0, `Você usou o app em ${N.feitas} de ${N.n} ${N.n === 1 ? 'semana' : 'semanas'}${N.n < 4 ? '. Com 4 semanas fica cheia' : ''}`, 'Lance qualquer coisa toda semana. Um gasto por semana já conta.'],
      ['Fim do mês', N.fins ? N.azuis / N.fins : 0, `${N.azuis} de ${N.fins} ${N.fins === 1 ? 'mês' : 'meses'} no azul, contando a previsão deste`, 'O que vale é terminar o mês com saldo. Veja a previsão e adie o que puder.'],
      ['No geral', N.gerMedia, `${N.ger} de ${GERAL_CHEIA} troféus este mês. Não precisa ganhar todos`, 'Escolha um troféu fácil da estante e vá nele.']], pior = L.slice().sort((x, y) => x[1] - y[1])[0];
    return `<div class="no-card"><h2>Nota do Bichim</h2><div class="no-arco"><svg viewBox="0 0 260 142" role="img" aria-label="Nota ${N.v} de 1000: ${N.faixa[1]}"><path d="M26 126A104 104 0 0 1 234 126" fill="none" stroke="#141414" stroke-width="30"/>${arco(0, 300, '#ef5b7d')}${arco(300, 500, '#ff9f5c')}${arco(500, 700, '#ffd23f')}${arco(700, 850, '#a5dc6e')}${arco(850, 1000, '#4cb563')}<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="15" fill="#fff" stroke="#141414" stroke-width="4"/></svg><div class="no-bi">${ART.bich(N.faixa[2], N.faixa[3])}</div></div>
      <div class="no-v"><b class="num">${N.v}</b><span>${N.faixa[1]}</span></div><p>${evo}</p>
      <div class="no-l">${L.map(([n, v, t]) => `<div><b>${n}</b><span class="jg-bar"><i style="width:${Math.round(v * 100)}%"></i></span><small>${t}</small></div>`).join('')}</div>
      ${pior[1] < 1 ? `<p class="no-dica"><b>Para subir:</b> ${pior[3]}</p>` : ''}<small class="no-pe">Só você vê. Não olha quanto você ganha e não é nota de crédito.</small></div>`;
  }
  function notaLinha() { // linha do Início, leva aos Troféus
    let N; try { N = notaBichim(jogo()); } catch (e) { return ''; } if (N.carregando) return '';
    return `<button class="no-lin" data-action="bx-nota">${ART.bich(N.faixa[2], N.faixa[3])}<span><b>Nota do Bichim</b><small>${N.faixa[1]}</small></span><strong class="num">${N.nova ? `<small>semana ${N.n} de 4</small>` : N.v}</strong></button>`;
  }

  // ---------- troféus do jeito novo: a estante (lado disciplinado) e os procurados (lado travesso) ----------
  function viewTrofeus(J) {
    const T = J.trofeus.map((t, i) => ({ t, i })), g = T.filter(x => x.t.ok).length, n = T.length, A = J.arte, r = A.filter(t => t.ok).length, a = g / n, b = r / A.length, pos = a + b ? b / (a + b) : 0.5;
    const pi = T.filter(x => !x.t.ok).sort((x, y) => y.t.pr - x.t.pr)[0], aperto = J.P.previsao < -0.004 || (J.P.atrasadas || []).length > 0;
    const [q, d] = aperto ? ['Vamos com calma, uma coisa de cada vez.', 'Comece pela conta atrasada ou pela previsão do mês. O resto se ajeita depois.'] : pos < 0.35 ? ['Olha a gente de gravata! Nem me reconheci.', 'Mês disciplinado. Bom momento para guardar um pouco em um projeto.'] : pos < 0.6 ? ['Um pé na linha, outro na goiaba.', 'Está empatado. Não precisa ir bem em tudo: o que conta é a constância e fechar o mês no azul.'] : ['Fui eu. Mas quem abriu a porta foi você.', 'Toque num cartaz de procurado e veja como me segurar.'];
    const pct = t => Math.min(99, Math.round(t.pr * 100));
    const nova = contaNova(); // quem acabou de entrar vê só o que pode ganhar; o lado travesso entra depois
    return `${notaHtml(J)}${goiabalHtml(J)}${nova ? '' : `<div class="section-title">Quem está ganhando</div><div class="tr-eu"><div class="tr-dupla"><div class="${pos > 0.6 ? 'men' : ''}">${ART.eu.educado()}<b>Disciplinado</b><small>${g} de ${n} troféus</small></div><span>x</span><div class="${pos < 0.4 ? 'men' : ''}">${ART.eu.travesso()}<b>Travesso</b><small>${r} de ${A.length} travessuras</small></div></div>
        <div class="tr-cabo" role="img" aria-label="Este mês: ${g} de ${n} troféus e ${r} de ${A.length} travessuras"><i style="width:${Math.round((1 - pos) * 100)}%"></i><em style="left:${Math.round((1 - pos) * 100)}%"></em></div>
        <q>${q}</q><p>${d}</p><button data-action="bx-oi-rever" data-v="jogo">Quem é o Bichim?</button></div>`}
      ${pi ? `<button class="tr-prox" data-action="jg-trofeu" data-i="${pi.i}">${ART.trofeu(pi.i, true)}<span><small>Mais perto de ganhar</small><b>${pi.t.n}</b><span class="jg-bar big"><i style="width:${pct(pi.t)}%"></i></span><small>${pi.t.st}</small></span></button>` : bxMini('oculos', 'coroa', '', 'Estante cheia. Hoje eu passo fome com orgulho.')}
      <div class="section-title">Nossa estante</div>
      <div class="tr-est">${T.map(({ t, i }) => `<button class="tr-t ${t.ok ? 'ok' : 'off'}" data-action="jg-trofeu" data-i="${i}">${ART.trofeu(i, t.ok)}<i class="tr-tab"></i><b>${t.n}</b>${t.ok ? '<em>Conquistado</em>' : `<span class="jg-bar"><i style="width:${pct(t)}%"></i></span><em>${pct(t)}%</em>`}</button>`).join('')}</div>
      ${nova ? '' : `<div class="section-title">Procurados</div><p class="muted tr-sub">As travessuras do mês. Quando você me segura, o cartaz apaga.</p>
      <div class="tr-mural">${A.map((t, i) => `<button class="tr-proc ${t.ok ? 'solto' : 'preso'}" data-action="jg-arte" data-i="${i}"><strong>${t.ok ? 'Procurado' : 'Sossegado'}</strong><span class="tr-fot">${ART.procurado(i)}</span><b>${t.n}</b><small>${t.st}</small></button>`).join('')}</div>`}`;
  }
  // ---------- extras: a pessoa liga só o que usa; desligar esconde, não apaga ----------
  function pjExtra(p, e) {
    const x = pjModelo(p).x.find(y => y[0] === e), its = p.ex.it[e] || [], C = ART.CAMPOS[e] || 'n', url = S.pjUrl || {}; if (!x) return '';
    const soma = C.includes('v') ? its.reduce((t, i) => t + (+i.v || 0), 0) : 0;
    return `<div class="section-title">${esc(e)}${soma ? ` <small class="num muted">${fmtP(soma)}</small>` : ''}<button data-action="pj-item" data-e="${esc(e)}" data-i="">+ Incluir</button></div>
      ${its.length ? `<div class="${C.includes('f') ? 'bx-fotos' : 'list'}">${its.map((i, n) => C.includes('f')
        ? `<button class="bx-foto" data-action="pj-item" data-e="${esc(e)}" data-i="${n}">${i.f ? (url[i.f] ? `<img src="${esc(url[i.f])}" alt="">` : '<span class="bx-sf">carregando…</span>') : '<span class="bx-sf">sem foto</span>'}<b>${esc(i.t)}</b>${i.v ? `<span class="num">${fmtP(i.v)}</span>` : ''}${i.n ? `<small>${esc(i.n)}</small>` : ''}</button>`
        : `<div class="bx-it">${C.includes('k') ? `<button class="bx-ok ${i.k ? 'on' : ''}" role="checkbox" aria-checked="${!!i.k}" aria-label="${esc(i.t)}" data-action="pj-feito" data-e="${esc(e)}" data-i="${n}">${i.k ? '✓' : ''}</button>` : ''}<button class="bx-itm" data-action="pj-item" data-e="${esc(e)}" data-i="${n}"><b class="${i.k ? 'feito' : ''}">${esc(i.t)}</b>${i.v ? `<span class="num">${fmtP(i.v)}</span>` : ''}${i.n || i.p ? `<small>${esc(i.n || '')}${i.p ? `${i.n ? ' · ' : ''}paguei ${fmtP(i.p)}${i.v > i.p ? `, falta ${fmtP(i.v - i.p)}` : ''}` : ''}</small>` : ''}</button>${ctIcones(i, i.t)}</div>`).join('')}</div>`
        : `<div class="card empty" style="padding:14px">${esc(x[1])}. Exemplo: ${esc(x[2][0].toLowerCase())}.</div>`}`;
  }
  function viewProjExtras() {
    const p = pjPor(S.pjId); if (!p) return viewProjetos();
    const L = lig(p), tudo = ligas(p).every(x => L[x[0]]), xs = pjModelo(p).x.filter(x => !(obraMod(p) && ['Etapas', 'Fornecedores'].includes(x[0])) && !exCoberto(p, x[0], true) || p.ex.on.includes(x[0]) || (p.ex.it[x[0]] || []).length);
    return `${topbar('Partes do projeto', esc(p.nome), '', 'projeto')}${bxMini('maroto', '', '', 'Quer simples? Deixa tudo desligado. Eu também adoro não fazer nada.', 'Ligue só o que for usar. Desligar esconde, mas o que você escreveu fica guardado.')}
      <div class="list lig-l">${ligas(p).map(x => `<div class="item" role="switch" tabindex="0" aria-checked="${!!L[x[0]]}" data-action="pj-lig" data-k="${x[0]}"><div class="main"><div class="title">${x[1]}</div><div class="meta">${x[2]}</div></div><div class="right" style="flex:none"><span class="switch ${L[x[0]] ? 'on' : ''}"></span></div></div>`).join('')}</div>
      <button class="btn ghost bx-cheio" data-action="pj-lig-tudo" data-v="${tudo ? 0 : 1}">${tudo ? 'Voltar ao simples' : pal(p).tudo}</button>
      ${xs.length ? '<div class="section-title">Outros extras</div>' : ''}<div class="list">${xs.map(x => `<div class="item" role="switch" tabindex="0" aria-checked="${p.ex.on.includes(x[0])}" data-action="pj-extra" data-e="${esc(x[0])}"><div class="main"><div class="title">${esc(x[0])}</div><div class="meta">${esc(x[1])}</div></div><div class="right" style="flex:none"><span class="switch ${p.ex.on.includes(x[0]) ? 'on' : ''}"></span></div></div>`).join('')}</div>
      <button class="btn bx-cheio" data-go="projeto">Ver como ficou</button>`;
  }
  async function carregarPjFotos(p) {
    if (S.pjUrlEm && Date.now() - S.pjUrlEm > 45 * 6e4) S.pjUrl = {};
    const u = S.pjUrl = S.pjUrl || {}, faltam = [...p.ex.on.flatMap(e => p.ex.it[e] || []), ...ctFotos(p)].map(i => i.f).filter(f => f && !(f in u)); if (!faltam.length) return;
    faltam.forEach(f => { u[f] = ''; }); // não pede duas vezes
    try { (await api.figurinha.urls(faltam)).forEach((r, i) => { u[r.path || faltam[i]] = r.signedUrl || ''; }); S.pjUrlEm = Date.now(); if (S.view === 'projeto' || /^proj-(contar|comp)/.test(S.view)) render(); } catch (e) { faltam.forEach(f => { delete u[f]; }); console.warn('fotos do projeto', e); }
  }
  const shTit = t => `<h2><span>${t}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" aria-label="Fechar" style="width:34px;height:34px">${ICON.x}</button></h2>`;
  function pjItemSheet(p, e, idx) {
    const C = ART.CAMPOS[e] || 'n', novo = idx === '', i = novo ? {} : (p.ex.it[e] || [])[+idx] || {}, x = pjModelo(p).x.find(y => y[0] === e); let file = null, tirar = false;
    openSheet(`${shTit(esc(e))}${novo ? '' : ctBarra(i, i.t, { mandar: mandarTxt(i.t, i) })}<label class="field-label" for="pi-t">O que é</label><input class="input" id="pi-t" maxlength="80" placeholder="${esc(x[2][0])}" value="${esc(i.t || '')}">
      ${C.includes('n') ? `<label class="field-label" for="pi-n">Anotação</label><textarea class="input" id="pi-n" maxlength="400">${esc(i.n || '')}</textarea>` : ''}
      ${C.includes('v') ? `<label class="field-label" for="pi-v">${C.includes('p') ? 'Valor combinado' : 'Quanto custa'}</label><input class="input num" id="pi-v" inputmode="decimal" placeholder="0,00" value="${i.v ? moneyInput(i.v) : ''}">` : ''}
      ${C.includes('p') ? `<label class="field-label" for="pi-p">Já paguei</label><input class="input num" id="pi-p" inputmode="decimal" placeholder="0,00" value="${i.p ? moneyInput(i.p) : ''}"><p class="faint bx-nota">É só o combinado. Para contar no projeto, lance o pagamento em Gastei.</p>` : ''}
      ${C.includes('f') ? `<div class="bx-ff"><label class="chip" style="cursor:pointer">${ICON.cam} ${i.f ? 'Trocar foto' : 'Escolher foto'}<input type="file" id="pi-f" accept="image/*" hidden></label><span id="pi-fn" class="muted">${i.f ? 'Tem foto' : ''}</span></div>` : ''}
      ${ctCampos(i)}
      <div class="btn-row">${novo ? '' : '<button class="btn danger" data-act="tirar" style="flex:0 0 36%">Tirar</button>'}<button class="btn" data-act="ok">Salvar</button></div>`, body => {
      const fi = $('#pi-f', body); if (fi) fi.onchange = () => { file = fi.files[0] || null; $('#pi-fn', body).textContent = file ? 'Foto escolhida' : ''; };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'tirar') { if (!tirar) { tirar = true; b.textContent = 'Confirmar?'; return; }
          b.disabled = true; if (await pjEditar(p.id, q => { q.ex.it[e] = (q.ex.it[e] || []).filter(y => y.id !== i.id); }, 'Tirado do projeto')) { closeSheet(); if (i.f) api.figurinha.remove(i.f).catch?.(() => {}); } else b.disabled = false; return; }
        const val = s => { const el = $(s, body); return el ? el.value.trim() : ''; }, din = s => { const v = parseMoney(val(s)); return v > 0 ? r2(v) : 0; };
        const n = { ...i, id: i.id || uuid().slice(0, 8), t: val('#pi-t'), n: val('#pi-n'), v: din('#pi-v'), p: din('#pi-p') };
        if (!n.t) return toast('Escreva o que é');
        const ct = lkLer(body); if (!ct) return; Object.assign(n, ct);
        b.disabled = true; b.textContent = 'Salvando…';
        try { if (file) n.f = await api.figurinha.upload(await comprimirFoto(file, 1200), 'projetos'); } catch (er) { toast('A foto não subiu: ' + (er.message || er)); b.disabled = false; b.textContent = 'Salvar'; return; }
        const ok = await pjEditar(p.id, q => { const l = q.ex.it[e] = q.ex.it[e] || [], k = l.findIndex(y => y.id === n.id); if (k >= 0) l[k] = n; else l.push(n); }, 'Salvo no projeto');
        if (ok) { closeSheet(); if (file && i.f) api.figurinha.remove(i.f).catch?.(() => {}); } else { b.disabled = false; b.textContent = 'Salvar'; }
      };
    });
  }

  // ---------- guardar e gastar ----------
  function pjGuardarSheet(p) {
    const gs = (p.guardado || []).slice().reverse();
    openSheet(`${shTit('Guardei para o projeto')}<label class="field-label" for="pg-v">Quanto você guardou?</label><input class="input num bx-in" id="pg-v" inputmode="decimal" autocomplete="off" placeholder="0">
      <p class="faint bx-nota">Aqui é só a anotação. O dinheiro continua na sua conta e nenhum saldo muda.</p><button class="btn bx-cheio" data-act="ok">Anotar</button>
      ${gs.length ? `<div class="field-label">Já anotado</div><div class="list">${gs.map(g => `<div class="bx-it"><span class="bx-itm"><b>${fmtCurto(g.data)}</b><span class="num pos">+ ${fmtP(g.v)}</span></span><button class="chip" data-act="tirar" data-id="${g.id}">Tirar</button></div>`).join('')}</div>` : ''}`, body => {
      $('#pg-v', body).focus();
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'tirar') { const g = p.guardado.find(y => y.id === b.dataset.id); b.disabled = true; if (await pjEditar(p.id, q => { q.guardado = q.guardado.filter(y => y.id !== g.id); }, `Tirei ${fmtP(g.v)} do guardado`, () => pjEditar(p.id, q => { q.guardado.push(g); }))) closeSheet(); return; }
        const v = r2(parseMoney($('#pg-v', body).value)); if (!(v > 0)) return toast('Digite um valor maior que zero');
        b.disabled = true; const antes = pjConta(p).falta;
        S.bxLn = 0; S.bxMsg = { id: p.id, m: 'come', a: pjModelo(p).a, t: pjModelo(p).t, q: `Mais ${fmtP(v)}! Eu vi passar e nem mordi.`, d: 'Deixe esse dinheiro separado da conta do dia a dia. Fica mais difícil gastar sem querer.' };
        if (await pjEditar(p.id, q => { q.guardado = [...(q.guardado || []), { id: uuid().slice(0, 8), v, data: hoje() }]; })) { closeSheet(); if (antes > 0 && !pjConta(pjPor(p.id)).falta) festa(); } else b.disabled = false; };
    });
  }
  function pjEntrarSheet(p) {
    openSheet(`${shTit('Entrou dinheiro no projeto')}<div class="bx-lista"><button class="bx-esc" data-act="novo"><b>Recebi dinheiro novo</b><small>Alguém mandou, vendi algo ou entrou capital. Lança a receita na sua conta.</small></button><button class="bx-esc" data-act="marcar"><b>Já está no app</b><small>Marcar uma entrada que veio do banco ou que você já lançou.</small></button><button class="bx-esc" data-act="guardar"><b>Separei do que eu já tinha</b><small>Só anota no projeto. Nenhum saldo muda.</small></button></div>`, body => {
      body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.act; if (k === 'novo') abrirLancamento(null, { proj: p.id, tipo: 'receita' }); else if (k === 'marcar') pjMarcarSheet(p, 'receita'); else if (k === 'guardar') pjGuardarSheet(p); else closeSheet(); };
    });
  }
  function pjGastarSheet(p) {
    openSheet(`${shTit('Gastei no projeto')}<div class="bx-lista"><button class="bx-esc" data-act="novo"><b>Lançar um gasto novo</b><small>Entra nos seus lançamentos e já conta no projeto.</small></button><button class="bx-esc" data-act="marcar"><b>Já está no app</b><small>Marcar um gasto que veio do banco ou que você já lançou.</small></button></div>`, body => {
      body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act === 'novo') abrirLancamento(null, { proj: p.id }); else if (b.dataset.act === 'marcar') pjMarcarSheet(p); else closeSheet(); };
    });
  }
  async function pjMarcar(id, proj, parte, item) { // troca só as etiquetas do projeto; o resto do lançamento fica como está
    const l = await api.lanc.get(id), pl = proj && pjTag(l, 'proj') === proj && pjTag(l, 'plano'), it = item !== undefined ? item : proj && pjTag(l, 'proj') === proj && pjTag(l, 'item'), et = [...semTagProj(l.etiquetas), ...(proj ? ['proj:' + proj] : []), ...(pl ? ['plano:' + pl] : []), ...(it ? ['item:' + it] : []), ...(proj && parte ? ['parte:' + parte] : [])];
    await api.lanc.save({ id, etiquetas: et });
    [S.hist, S.atual, S.pend, S.lancMes, S.cartAbertos, S.buscaRes].forEach(xs => (xs || []).forEach(x => { if (x.id === id) x.etiquetas = et; }));
  }
  function pjMarcarSheet(p, tipo = 'despesa', item = null) { // item: o gasto escolhido vira o pagamento dele
    const ent = tipo === 'receita', partes = ent || item ? [] : p.partes, fxs = new Set(pjPlanos(p).map(q => q.fx).filter(Boolean));
    const h = hoje(), idsN = new Map(); [...(S.cartAbertos || []), ...(S.hist || []), ...(S.atual || [])].forEach(l => idsN.set(l.id, l));
    const compra = l => { const d = tagCartao(l) && compraDe(l); return d || l.data; };
    const todos = [...idsN.values()].filter(l => l.tipo === tipo && !(l.fixa_id && fxs.has(l.fixa_id)) && !isAjuste(l) && !(l.etiquetas || []).includes('fatura-paga') && !pjAg(p, l) && compra(l) <= h).sort((a, b) => compra(b).localeCompare(compra(a)));
    let parte = item ? item.parte || null : partes[0] ? partes[0].id : null, q = '', mudou = false; const m = catMap(), cm = contaMap();
    openSheet(`${shTit(item ? 'Qual gasto pagou isso?' : ent ? 'Marcar entradas' : 'Marcar gastos')}${ent || item ? '' : '<div class="field-label">Em qual parte?</div><div class="chips wrap" id="pm-p" style="padding-top:0"></div>'}<input class="input" id="pm-q" placeholder="Procurar pelo nome" aria-label="Procurar" autocomplete="off" style="margin:10px 0"><div class="list" id="pm-l"></div><div class="btn-row"><button class="btn" data-act="fechar">Pronto</button></div>`, body => {
      const des = () => {
        if (!ent && !item) $('#pm-p', body).innerHTML = [...p.partes, { id: '', n: 'Sem parte' }].map(x => `<button class="chip ${(parte || '') === x.id ? 'on' : ''}" data-p="${x.id}">${esc(x.n)}</button>`).join('');
        const xs = todos.filter(l => { const o = pjTag(l, 'proj'); return (!o || o === p.id || !pjPor(o)) && (!q || semAcento(`${l.descricao || ''} ${catLabel(l.categoria_id, m)}`).includes(q)); }).slice(0, 40);
        $('#pm-l', body).innerHTML = xs.map(l => { const on = pjTag(l, 'proj') === p.id && (!item || pjTag(l, 'item') === item.id), pt = on && p.partes.find(x => x.id === pjTag(l, 'parte')); return `<button class="bx-ln av ${on ? 'on' : ''}" aria-pressed="${on}" data-l="${l.id}">${avLanc(l, m, cm)}<b>${esc(l.descricao || catLabel(l.categoria_id, m))}</b><span class="num">${fmt(l.valor)}</span><small>${fmtCurto(compra(l))}${on ? ` · ✓ ${esc(pt ? pt.n : 'no projeto')}` : ''}</small></button>`; }).join('') || '<div class="empty" style="padding:16px">Nada encontrado nos últimos 4 meses.</div>';
      };
      des(); $('#pm-q', body).oninput = ev => { q = semAcento(ev.target.value.trim()); des(); };
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act) return closeSheet();
        if (b.dataset.p !== undefined) { parte = b.dataset.p || null; return des(); }
        const l = todos.find(x => x.id === b.dataset.l); if (!l) return; b.disabled = true;
        const on = pjTag(l, 'proj') === p.id && (pjTag(l, 'parte') || '') === (parte || '');
        if (item) { try { const era = pjTag(l, 'proj') === p.id && pjTag(l, 'item') === item.id; await pjMarcar(l.id, p.id, parte, era ? null : item.id); closeSheet(); await refresh(); if (!era) await itAbater(p.id, item.id); toast(era ? 'Não é mais o pagamento deste item' : 'Pagamento marcado'); } catch (e) { toast('Não consegui marcar: ' + (e.message || e)); b.disabled = false; } return; }
        try { await pjMarcar(l.id, on ? null : p.id, parte); const it = pjTag(l, 'proj') === p.id && pjTag(l, 'item'); l.etiquetas = [...semTagProj(l.etiquetas), ...(on ? [] : ['proj:' + p.id, ...(it ? ['item:' + it] : []), ...(parte ? ['parte:' + parte] : [])])]; mudou = true; des(); } catch (e) { toast('Não consegui marcar: ' + (e.message || e)); b.disabled = false; } };
    }, () => { if (mudou) carregarProjLanc([p.id]).then(() => { S.bxLn = 0; render(); }); });
  }
  function pjParteSheet(p, pid) {
    const c = p.partes.find(x => x.id === pid), ls = pjLancs(p).filter(l => { const t = pjTag(l, 'parte'); return l.tipo !== 'despesa' ? false : c ? t === pid : !p.partes.some(x => x.id === t); }), m = catMap(), cm = contaMap();
    openSheet(`${shTit(c ? esc(c.n) : 'Sem parte')}${c ? `<label class="field-label" for="pp-v">Quanto quero gastar com isso (se quiser)</label><div class="bx-add"><input class="input num" id="pp-v" inputmode="decimal" placeholder="0,00" value="${c.v ? moneyInput(c.v) : ''}"><button class="btn" data-act="ok">Salvar</button></div>` : '<p class="faint bx-nota">Toque num gasto para escolher a parte dele.</p>'}
      <div class="field-label">Gastos</div><div class="list">${ls.map(l => itemLanc(l, { m, cm, showDate: true })).join('') || '<div class="empty" style="padding:16px">Nenhum gasto ainda.</div>'}</div>`, body => {
      body.onclick = async ev => { const it = ev.target.closest('.item'); if (it) return editarPorId(it.dataset.id); const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        const v = parseMoney($('#pp-v', body).value); b.disabled = true;
        if (await pjEditar(p.id, q => { const y = q.partes.find(x => x.id === pid); if (y) y.v = v > 0 ? r2(v) : 0; }, 'Valor salvo')) closeSheet(); else b.disabled = false; };
    });
  }
  // linha "É de um projeto?" no lançamento
  function projLancHtml() {
    if (F.tipo === 'transferencia') return ''; const ps = (S.projetos || []).filter(p => !p.fim_em || p.id === F.proj); if (!ps.length) return '';
    const p = ps.find(x => x.id === F.proj);
    return `<div class="field-label"><span>É de um projeto?</span></div><div class="chips" style="padding-top:0">${ps.map(x => `<button class="chip ${x === p ? 'on' : ''}" data-proj="${x.id}">${esc(x.nome)}</button>`).join('')}</div>${p && p.partes.length && F.tipo === 'despesa' ? `<div class="chips" style="padding-top:6px">${p.partes.map(x => `<button class="chip ${x.id === F.parte ? 'on' : ''}" data-parte="${x.id}">${esc(x.n)}</button>`).join('')}</div>` : ''}`;
  }

  // ---------- ligar e desligar o jeito novo ----------
  async function trocarJeito() {
    const novo = S.jeito !== 'novo' || !BICHIM;
    try { await api.meta.set('jeito', novo ? 'novo' : 'atual'); } catch (e) { return toast('Não consegui trocar: ' + (e.message || e)); }
    S.jeito = novo ? 'novo' : 'atual'; S.pbAberto = null; S.bxLn = 0;
    if (novo && !BICHIM) { store.set('fin_marca', 'bichim'); location.hash = 'painel'; location.reload(); return; }
    go('painel'); if (S.view === 'oi') return; // a apresentação já explica; o aviso cobriria o botão
    toast(novo ? 'Jeito novo ligado. Para voltar: Mais, em Configurações.' : 'Voltei para o jeito de antes. Seus projetos continuam em Mais.');
  }
  function navJeito() {
    if (!MER) return; const nv = jeitoNovo(), b = $('#nav [data-go="jogo"], #nav [data-go="projetos"]'), pn = $('#nav [data-go="painel"]'); if (!b || !pn) return;
    if (!S._navMapa) S._navMapa = b.innerHTML;
    const alvo = nv ? 'projetos' : 'jogo'; if (b.dataset.go === alvo) return;
    b.dataset.go = alvo; b.innerHTML = nv ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="2.5"/><path d="M9 8V5.500a1.500 1.500 0 0 1 1.500-1.500h3a1.500 1.500 0 0 1 1.500 1.500V8M3 13h18"/></svg>Projetos' : S._navMapa;
    pn.lastChild.textContent = nv ? 'Início' : 'Painel';
  }
  async function pjAcao(a) {
    const k = a.dataset.action, p = pjPor(S.pjId), D = S.pjD;
    switch (k) {
      case 'jeito': return trocarJeito();
      case 'bx-mais': S.bxLn = (S.bxLn || 0) + 1; return render();
      case 'pj-abrir': S.pjId = a.dataset.id; S.pjAba = 'resumo'; S.bxLn = 0; S.bxMsg = null; S.pjTodos = false; go('projeto'); if (!(S.pjLanc || {})[S.pjId]) { await carregarProjLanc([S.pjId]); render(); } return;
      case 'pj-modelo': { const M = ART.MD[a.dataset.k]; S.pjD = { mod: a.dataset.k, nome: M.nm, total: pjNum(M.v), partes: M.c.map(n => ({ id: uuid().slice(0, 8), n, v: 0 })), ini: '', fim: '', nova: '' }; return go('proj-montar'); }
      case 'pj-mudar': S.pjApagar = false; S.pjD = { id: p.id, mod: p.mod, nome: p.nome, total: pjNum(p.total), partes: p.partes.map(x => ({ ...x })), ini: p.ini || '', fim: p.fim || '', nova: '' }; return go('proj-montar');
      case 'pj-passo': { const v = parseMoney(D.total) || 0; D.total = pjNum(Math.max(0, v + +a.dataset.n * pjPasso(v))); return render(); }
      case 'pj-parte-on': { const x = D.partes[+a.dataset.i]; x.off = !x.off; return render(); }
      case 'pj-parte-nova': { const n = (D.nova || '').trim(); if (!n) return toast('Escreva o nome da parte'); if (D.partes.some(x => semAcento(x.n) === semAcento(n))) return toast('Essa parte já existe'); D.partes.push({ id: uuid().slice(0, 8), n, v: 0 }); D.nova = ''; return render(); }
      case 'pj-criar': return pjCriar(a);
      case 'pj-aba': S.pjAba = a.dataset.a; return render();
      case 'pj-it-parte': S.pjIt.parte = S.pjIt.parte === a.dataset.id ? '' : a.dataset.id; return render();
      case 'pj-it-add': a.disabled = true; await pjItAdd(p, S.pjIt.t, S.pjIt.v); a.disabled = false; return;
      case 'pj-it-sug': a.disabled = true; await pjItAdd(p, a.dataset.t, ''); a.disabled = false; return;
      case 'pj-it-ok': case 'pj-it-abrir': { const i = pjItens(p).find(x => x.id === a.dataset.id); return i && (k === 'pj-it-ok' ? pjItOk(p, i) : pjItSheet(p, i)); }
      case 'bx-oi': S.oiP = Math.max(0, (S.oiP || 0) + +a.dataset.n); render(); return window.scrollTo(0, 0);
      case 'bx-oi-fim': return oiFim();
      case 'bx-nota': S.jgAba = 'trof'; return go('jogo');
      case 'bx-oi-rever': S.oiP = 0; S.oiVolta = a.dataset.v; return go('oi');
      case 'pj-encerrar': { const enc = !p.fim_em; if (await pjEditar(p.id, q => { q.fim_em = enc ? hoje() : null; }, enc ? 'Projeto encerrado' : 'Projeto reaberto')) { S.pjD = null; go(enc ? 'projetos' : 'projeto'); } return; }
      case 'pj-apagar': { if (!S.pjApagar) { S.pjApagar = true; return render(); } S.pjApagar = false;
        if (await pjMudar(l => l.filter(x => x.id !== p.id), 'Projeto apagado', () => pjMudar(l => [p, ...l.filter(x => x.id !== p.id)], 'Projeto de volta'))) { S.pjD = null; go('projetos'); } return; }
      case 'pj-entrar': return pjEntrarSheet(p);
      case 'pl-novo': { const D = S.pjIt && S.pjIt.id === p.id && !lig(p).it ? S.pjIt : {}; return plForm(p, null, { t: D.t || '', v: D.v || '', parte: D.parte || '' }); }
      case 'pl-abrir': { const q = pjPlanos(p).find(x => x.id === a.dataset.id); return q && plSheet(p, q); }
      case 'pj-guardar': return pjGuardarSheet(p);
      case 'pj-gastar': return lig(p).it ? pjLancarSheet(p) : pjGastarSheet(p);
      case 'pj-parte': return pjParteSheet(p, a.dataset.id);
      case 'pj-todos': S.pjTodos = !S.pjTodos; return render();
      case 'pj-extra': return pjEditar(p.id, q => { const e = a.dataset.e; q.ex.on = q.ex.on.includes(e) ? q.ex.on.filter(x => x !== e) : pjModelo(q).x.map(x => x[0]).filter(x => x === e || q.ex.on.includes(x)); });
      case 'pj-item': return pjItemSheet(p, a.dataset.e, a.dataset.i);
      case 'pj-feito': return pjEditar(p.id, q => { const i = (q.ex.it[a.dataset.e] || [])[+a.dataset.i]; if (i) i.k = !i.k; });
      default: if (/^pj-(comp|rb)/.test(k)) return compAcao(k, a, p); if (/^pj-(rot|rt|ct)/.test(k)) return rotAcao(k, a, p); if (/^pj-/.test(k)) return pjCresceAcao(k, a, p);
    }
  }
  document.addEventListener('input', ev => { const f = ev.target.dataset && ev.target.dataset.pjf; if (f && S.pjD) S.pjD[f] = ev.target.value; const g = ev.target.dataset && ev.target.dataset.pji; if (g && S.pjIt) S.pjIt[g] = ev.target.value; });
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' || !ev.target.dataset || !ev.target.dataset.pji) return; ev.preventDefault(); if (ev.target.dataset.pji === 't' && !S.pjIt.v) return $('#it-v').focus(); const b = $('[data-action="pj-it-add"]'); if (b) b.click(); });

  // =====================================================================
  // METAS (meta "metas") e PATRIMÔNIO (contas + FGTS + consórcio − dívidas). Guardar numa meta não mexe nos lançamentos.
  // =====================================================================
  const mesesAte = prazo => { if (!prazo) return 0; const h = mesDe(hoje()); return Math.max(1, (+prazo.slice(0, 4) - +h.slice(0, 4)) * 12 + (+prazo.slice(5, 7) - +h.slice(5, 7))); };
  function metaLinha(x) {
    const g = +x.guardado || 0, a = +x.alvo || 0, pc = a ? Math.min(1, g / a) : 0, falta = Math.max(0, a - g), n = mesesAte(x.prazo);
    return `<button class="or-l" data-action="meta-abrir" data-id="${x.id}"><span class="pr-ic">${esc(x.icone || '🎯')}</span><span class="or-m"><span class="or-t"><b>${esc(x.nome)}</b><em class="num">${Math.round(pc * 100)}%</em></span>
      <span class="or-bar"><i class="ok" style="width:${pc * 100}%"></i></span>
      <small class="${pc >= 1 ? 'ok' : ''}">${pc >= 1 ? 'Meta batida! 🎉' : `${fmt(g)} de ${fmt(a)}${x.prazo ? ` · guarde ${fmt(falta / n)}/mês até ${nomeMes(x.prazo).replace(' de ', '/')}` : ` · faltam ${fmt(falta)}`}`}</small></span></button>`;
  }
  async function salvarMetas(lista, msg) { const antes = (S.metas || []).map(x => ({ ...x })); try { await api.meta.set('metas', lista); S.metas = lista; render(); toast(msg, 'Desfazer', async () => { await api.meta.set('metas', antes); S.metas = antes; render(); }); } catch (e) { toast('Erro: ' + e.message); } }
  function viewMetas() {
    const ms = S.metas || [];
    if (!S.orcMedia && !S.orcMediaLoad) { S.orcMediaLoad = true; mediaCategorias().then(() => { if (S.view === 'metas') render(); }); }
    const gasto = Object.values(S.orcMedia || {}).reduce((t, v) => t + v, 0);
    const top = topbar('Metas', 'Guardar dinheiro com um objetivo', `<button class="icon-btn" data-action="meta-nova" aria-label="Nova meta">${ICON.plus}</button>`, 'mais');
    const reserva = !ms.some(x => /reserva|emerg/i.test(x.nome)) ? `<div class="card or-intro"><div class="e">🛟</div><b>Comece pela reserva de emergência</b><br><span class="muted">É o dinheiro para imprevisto (doença, conserto, ficar sem renda). O normal é guardar 6 meses dos seus gastos${gasto ? `: uns <b>${fmt(Math.round(gasto * 6 / 100) * 100)}</b> (você gasta em média ${fmt(gasto)} por mês)` : ''}.</span>
      <button class="btn" data-action="meta-nova" data-p="reserva" style="margin-top:14px">Criar a reserva de emergência</button></div>` : '';
    return `${top}${reserva}
      ${ms.length ? `<div class="card or-lista">${ms.map(metaLinha).join('')}</div>` : ''}
      <button class="chip" data-action="meta-nova" style="margin:14px auto 0;display:block">＋ Nova meta</button>
      <button class="pl-link" data-go="patrimonio" style="margin-top:14px">💎 Ver o patrimônio (tudo o que você tem) ›</button>
      <div class="faint" style="font-size:11.5px;margin:12px 4px 0;line-height:1.5">Quando você guardar dinheiro (na poupança, num cofrinho do banco ou em investimento), toque na meta e em "Guardei". Isso só marca o progresso: não cria lançamento nem mexe no saldo das contas.</div>`;
  }
  function metaNova(preset) {
    const gasto = Object.values(S.orcMedia || {}).reduce((t, v) => t + v, 0);
    const P = { reserva: ['Reserva de emergência', '🛟', gasto ? Math.round(gasto * 6 / 100) * 100 : ''], viagem: ['Viagem', '✈️', ''], moto: ['Moto ou carro', '🏍️', ''], casa: ['Casa', '🏠', ''] };
    metaEditar({ id: null, nome: preset && P[preset] ? P[preset][0] : '', icone: preset && P[preset] ? P[preset][1] : '🎯', alvo: preset && P[preset] ? P[preset][2] : '', guardado: 0, prazo: '' }, !preset);
  }
  function metaEditar(x, mostrarModelos) {
    const ICS = ['🛟', '✈️', '🏍️', '🚗', '🏠', '🎓', '💍', '🎁', '⚽', '🎯'];
    openSheet(`<h2><span>${x.id ? 'Editar meta' : 'Nova meta'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      ${mostrarModelos ? `<div class="chips" style="margin-bottom:10px">${[['reserva', '🛟 Reserva'], ['viagem', '✈️ Viagem'], ['moto', '🏍️ Moto/carro'], ['casa', '🏠 Casa']].map(([k, n]) => `<button class="chip" data-act="modelo" data-p="${k}">${n}</button>`).join('')}</div>` : ''}
      <div class="field-label">Nome</div><input class="input" id="mt-n" value="${esc(x.nome || '')}" placeholder="ex.: Viagem de férias">
      <div class="chips mt-ics" style="margin:8px 0">${ICS.map(i => `<button class="chip ${i === x.icone ? 'on' : ''}" data-act="ic" data-i="${i}">${i}</button>`).join('')}</div>
      <div class="field-label">Quanto quer juntar</div><input class="input num" id="mt-a" inputmode="decimal" placeholder="0,00" value="${x.alvo ? moneyInput(x.alvo) : ''}">
      <div class="field-label" style="margin-top:8px">Já tem guardado</div><input class="input num" id="mt-g" inputmode="decimal" placeholder="0,00" value="${+x.guardado ? moneyInput(x.guardado) : ''}">
      <div class="field-label" style="margin-top:8px">Até quando (opcional)</div><input class="input" id="mt-p" type="month" value="${x.prazo || ''}">
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar</button>
      ${x.id ? `<button class="btn ghost" data-act="apagar" style="margin-top:8px">Apagar meta</button>` : ''}`, body => {
      let ic = x.icone || '🎯';
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (a === 'modelo') { closeSheet(); return metaNova(b.dataset.p); }
        if (a === 'ic') { ic = b.dataset.i; $$('.mt-ics .chip', body).forEach(c => c.classList.toggle('on', c === b)); return; }
        if (a === 'apagar') { closeSheet(); return salvarMetas((S.metas || []).filter(m => m.id !== x.id), `Meta "${x.nome}" apagada`); }
        if (a === 'salvar') { const nome = $('#mt-n', body).value.trim(), alvo = parseMoney($('#mt-a', body).value || ''), g = parseMoney($('#mt-g', body).value || '') || 0;
          if (!nome || !(alvo > 0)) { toast('Escreva o nome e quanto quer juntar'); return; }
          const novo = { ...x, id: x.id || uuid(), nome, icone: ic, alvo: Math.round(alvo * 100) / 100, guardado: Math.round(g * 100) / 100, prazo: $('#mt-p', body).value || '', hist: x.hist || (g ? [{ data: hoje(), v: g }] : []) };
          const l = (S.metas || []).filter(m => m.id !== novo.id).concat([novo]); if (x.id) l.sort((p, q) => (S.metas.findIndex(m => m.id === p.id) + 1 || 99) - (S.metas.findIndex(m => m.id === q.id) + 1 || 99));
          closeSheet(); return salvarMetas(l, x.id ? 'Meta atualizada' : `Meta "${nome}" criada`); }
      };
    });
  }
  function metaAbrir(id) {
    const x = (S.metas || []).find(m => m.id === id); if (!x) return;
    const hist = (x.hist || []).slice(-6).reverse();
    openSheet(`<h2><span>${esc(x.icone || '🎯')} ${esc(x.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="card or-lista" style="margin-bottom:12px">${metaLinha(x).replace('<button class="or-l"', '<div class="or-l"').replace(/<\/button>$/, '</div>')}</div>
      <div class="field-label">Quanto você guardou agora?</div><input class="input num" id="mt-v" inputmode="decimal" placeholder="0,00" style="font-size:20px">
      <div class="btn-row" style="margin-top:12px"><button class="btn ghost" data-act="tirar">Tirei</button><button class="btn" data-act="guardar">Guardei</button></div>
      ${hist.length ? `<div class="faint" style="font-size:12.5px;margin-top:14px;line-height:1.7">${hist.map(hh => `${fmtCurto(hh.data)}: ${hh.v >= 0 ? '+' : '−'} ${fmt(Math.abs(hh.v))}`).join('<br>')}</div>` : ''}
      <button class="chip" data-act="editar" style="margin:14px auto 0;display:block">✏️ Mudar a meta</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (a === 'editar') { closeSheet(); return metaEditar(x); }
        if (a === 'guardar' || a === 'tirar') { const v = parseMoney($('#mt-v', body).value || ''); if (!(v > 0)) { toast('Digite o valor'); return; }
          const d = a === 'guardar' ? v : -v, novo = { ...x, guardado: Math.max(0, Math.round(((+x.guardado || 0) + d) * 100) / 100), hist: (x.hist || []).concat([{ data: hoje(), v: d }]).slice(-60) };
          closeSheet(); return salvarMetas((S.metas || []).map(m => m.id === x.id ? novo : m), `${x.nome}: ${a === 'guardar' ? '+' : '−'} ${fmt(v)}${novo.guardado >= +x.alvo && a === 'guardar' ? ' · meta batida! 🎉' : ''}`); }
      };
    });
  }
  // =====================================================================
  // CASA DO CASAL (v2.44): cada um lança no próprio app; o que é "da casa" aparece aqui para os dois.
  // Só quem pagou o quê, sem "fulano deve". Saldo, contas, cartões e o resto dos gastos continuam de cada um.
  // =====================================================================
  const CASA_CORES = ['#ef5b7d', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6', '#06b6d4'];
  const casaAuto = catId => { if (!S.casa || !catId) return false; const c = catMap()[catId], cs = (S.casa.eu && S.casa.eu.cats) || []; return !!c && (cs.includes(c.id) || (!!c.pai_id && cs.includes(c.pai_id))); };
  // explícito: 'casa' = da casa; 'nao-casa' = tirar da casa (mesmo sendo de uma categoria que é sempre da casa)
  const ehDaCasa = l => { if (!S.casa || l.tipo !== 'despesa') return false; const t = l.etiquetas || []; if (t.includes('nao-casa')) return false; return t.includes('casa') || casaAuto(l.categoria_id); };
  const casaCor = uid => { const i = S.casa ? S.casa.membros.findIndex(m => m.user_id === uid) : 0; return CASA_CORES[Math.max(0, i) % CASA_CORES.length]; };
  async function carregarCasa(mes, forcar) {
    if (!S.casa) return;
    S.casaCache = S.casaCache || {};
    if (S.casaCache[mes] && !forcar) return;
    S.casaCache[mes] = { load: true, itens: [] };
    try { const { ini, fim } = mesRange(mes); S.casaCache[mes] = { itens: await api.casa.gastos(S.casa.id, ini, fim) }; }
    catch (e) { S.casaCache[mes] = { erro: e.message || String(e), itens: [] }; }
    if (S.view === 'casa') render();
  }
  function casaLinkConvite() {
    const app = location.origin + location.pathname;
    const msg = `Criei a nossa casa no Bichim 🏠\nAssim a gente vê quanto a casa custou no mês e quem pagou o quê. O resto continua separado: você só vê o que for da casa.\n\n1. Entre no app: ${app}\n2. Projetos (ou Mais) → Casa do casal → Tenho um código\n3. Código: ${S.casa.codigo}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }
  function viewCasa() {
    if (S.casaOff) return `${topbar('Casa do casal', '', '', jeitoNovo() ? 'projetos' : 'mais')}<div class="card or-intro"><div class="e">🏠</div><b>Ainda não está ligada</b><br><span class="muted">A Casa do casal precisa de uma atualização no banco de dados que ainda não foi feita. Quando ela entrar, este espaço aparece aqui.</span></div>`;
    if (!S.casa) return `${topbar('Casa do casal', 'Os custos da casa, juntos', '', jeitoNovo() ? 'projetos' : 'mais')}
      <div class="card or-intro"><div class="e">🏠</div><b>Uma casa para vocês dois</b><br><span class="muted">Cada um continua lançando no próprio app, do jeito de sempre. O que for da casa (condomínio, luz, mercado…) aparece aqui para os dois: quanto a casa custou no mês e quem pagou o quê.<br><br>🔒 Saldo, contas, cartões e o resto dos seus gastos continuam só seus.</span>
        <button class="btn" data-action="casa-criar" style="margin-top:14px">Criar a nossa casa</button>
        <button class="btn ghost" data-action="casa-entrar" style="margin-top:8px">Tenho um código</button></div>`;
    const c = S.casa, mes = S.casaMes || mesDe(hoje()), cache = S.casaCache && S.casaCache[mes];
    if (!cache) carregarCasa(mes);
    const itens = (cache && cache.itens) || [], tot = itens.reduce((t, x) => t + +x.valor, 0), pago = itens.filter(x => x.pago).reduce((t, x) => t + +x.valor, 0);
    const porQuem = c.membros.map(m => ({ m, v: itens.filter(x => x.user_id === m.user_id).reduce((t, x) => t + +x.valor, 0) }));
    const cats = {}; itens.forEach(x => { const k = x.categoria.split(' › ')[0]; cats[k] = cats[k] || { v: 0, ic: (S.cats.find(t => !t.pai_id && t.nome === k) || {}).icone || x.icone }; cats[k].v += +x.valor; });
    const catL = Object.entries(cats).sort((a, b) => b[1].v - a[1].v);
    const nav = `<div class="cs-mes"><button class="icon-btn" data-action="casa-mes" data-d="-1" aria-label="Mês anterior">‹</button><b>${nomeMes(mes)}</b><button class="icon-btn" data-action="casa-mes" data-d="1" aria-label="Próximo mês">›</button></div>`;
    const quem = tot ? `<div class="cs-barra">${porQuem.filter(p => p.v > 0).map(p => `<span style="width:${(p.v / tot * 100).toFixed(1)}%;background:${casaCor(p.m.user_id)}"></span>`).join('')}</div>
      ${porQuem.map(p => `<div class="cs-q"><i style="background:${casaCor(p.m.user_id)}"></i><span>${esc(p.m.nome)}${p.m.user_id === c.eu.user_id ? ' (você)' : ''}</span><b class="num">${fmt(p.v)}</b><em>${tot ? Math.round(p.v / tot * 100) : 0}%</em></div>`).join('')}` : '';
    const linha = x => `<div class="item"${x.meu ? ` role="button" tabindex="0" data-action="editar" data-id="${x.id}"` : ''}>
        <div class="avatar" style="background:var(--card-2)">${esc(x.icone || '🏷️')}</div>
        <div class="main"><div class="title">${esc(x.descricao || x.categoria)}</div><div class="meta"><span class="cs-tag" style="color:${casaCor(x.user_id)}">${esc(x.meu ? 'você' : x.quem.split(' ')[0])}</span> · ${fmtCurto(x.data)} · ${esc(x.categoria)}</div></div>
        <div class="right"><div class="amount num">${fmt(x.valor)}</div>${x.pago ? '' : '<span class="badge pend">a pagar</span>'}</div></div>`;
    const lista = itens.map(linha).join('');
    const aberta = S.casaCatAberta;
    const sozinho = c.membros.length < 2;
    return `${topbar(esc(c.nome), 'Casa do casal', `<button class="icon-btn" data-action="casa-config" aria-label="Ajustes da casa">⚙️</button>`, jeitoNovo() ? 'projetos' : 'mais')}
      ${sozinho ? `<div class="card cs-conv"><b>💌 Convide a outra pessoa</b><br><span class="muted">Ela entra no app com a conta dela, em Projetos (ou Mais) → Casa do casal → Tenho um código.</span><div class="cs-cod num">${esc(c.codigo)}</div><a class="btn" href="${casaLinkConvite()}" target="_blank" rel="noopener">Mandar convite no WhatsApp</a></div>` : ''}
      ${nav}
      <div class="card cs-top"><div class="muted">A casa custou</div><div class="cs-v num">${cache && cache.load ? '…' : fmt(tot)}</div>
        ${tot ? `<div class="muted" style="font-size:13px">✓ ${fmt(pago)} já pago${tot - pago > 0.004 ? ` · ${fmt(tot - pago)} a pagar` : ''}</div>` : ''}
        ${quem ? `<div class="cs-quem"><div class="field-label" style="margin-top:12px">Quem pagou</div>${quem}</div>` : ''}</div>
      ${cache && cache.erro ? `<div class="card" style="color:var(--red)">Não consegui carregar: ${esc(cache.erro)}</div>` : ''}
      ${catL.length ? `<div class="section-title">Por categoria</div>${catL.length > 1 ? `<div class="card gr" style="margin-bottom:12px">${rosca(catL.map(([k, o]) => ({ key: k, nome: k, icone: o.ic, cor: corCat(S.cats.find(t => !t.pai_id && t.nome === k)), tot: o.v })), 'cs', 'gastos da casa')}</div>` : ''}<div class="card cs-cats">${catL.map(([k, o]) => { const dentro = itens.filter(x => x.categoria.split(' › ')[0] === k), ab = aberta === k;
        const subs = {}; dentro.forEach(x => { const sb = x.categoria.split(' › ')[1] || k; subs[sb] = (subs[sb] || 0) + +x.valor; });
        const subL = Object.entries(subs).sort((a, b) => b[1] - a[1]);
        return `<button class="cs-c ${ab ? 'on' : ''}" data-action="casa-cat" data-k="${esc(k)}"><span>${esc(o.ic)} ${esc(k)} <em>${dentro.length}</em></span><b class="num">${fmt(o.v)}</b><i>${ab ? '▾' : '›'}</i></button>
          ${ab ? `<div class="cs-dentro">${subL.length > 1 ? `<div class="cs-subs">${subL.map(([n, v]) => `<span>${esc(n)} <b class="num">${fmt(v)}</b></span>`).join('')}</div>` : ''}<div class="list">${dentro.map(linha).join('')}</div></div>` : ''}`; }).join('')}</div>` : ''}
      <div class="section-title">Gastos da casa<small>${itens.length} no mês</small></div>
      ${itens.length ? `<div class="list">${lista}</div>` : `<div class="card muted" style="font-size:14px;line-height:1.5">${cache && cache.load ? 'Carregando…' : `Nada da casa em ${nomeMes(mes)} ainda.<br>Ao lançar um gasto, toque em <b>🏠 Da casa</b>. Ou, em ⚙️, escolha as categorias que são sempre da casa (condomínio, luz, mercado…).`}</div>`}
      <div class="faint" style="font-size:11.5px;margin:14px 4px 0;line-height:1.5">🔒 Aqui aparecem só os gastos marcados como da casa: data, valor, descrição, categoria e quem pagou. Saldo, contas, cartões e o resto dos gastos de cada um continuam privados. Se quiserem acertar alguma diferença, vocês combinam entre vocês.</div>`;
  }
  function casaCriarSheet(entrar) {
    openSheet(`<h2><span>${entrar ? 'Entrar na casa' : 'Criar a nossa casa'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      ${entrar ? `<div class="field-label">Código que você recebeu</div><input class="input num" id="cs-cod" placeholder="ex.: K7P2QX" autocapitalize="characters" maxlength="8" style="font-size:20px;letter-spacing:3px">` : `<div class="field-label">Nome da casa</div><input class="input" id="cs-nome" value="Nossa casa">`}
      <div class="field-label" style="margin-top:8px">Seu nome (como a outra pessoa vai ver)</div><input class="input" id="cs-meu" value="${esc((S.user && S.user.user_metadata && S.user.user_metadata.nome) || (window.FIN_CONFIG && window.FIN_CONFIG.NOME) || '')}" placeholder="ex.: Vitor">
      <button class="btn" data-act="ok" style="margin-top:14px">${entrar ? 'Entrar' : 'Criar'}</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act !== 'ok') return;
        const meu = $('#cs-meu', body).value.trim(); if (!meu) { toast('Escreva o seu nome'); return; }
        b.disabled = true; b.textContent = 'Um momento…';
        try {
          if (entrar) { const cod = $('#cs-cod', body).value.trim(); if (!cod) throw new Error('Digite o código'); await api.casa.entrar(cod, meu); }
          else await api.casa.criar($('#cs-nome', body).value.trim(), meu);
          S.casa = await api.casa.minha(); S.casaCache = {}; closeSheet(); toast(entrar ? `Você entrou em "${S.casa.nome}" 🏠` : 'Casa criada! Agora mande o convite.'); render();
        } catch (e) { b.disabled = false; b.textContent = entrar ? 'Entrar' : 'Criar'; toast(/não encontrado|not found/i.test(e.message || '') ? 'Código não encontrado. Confira as letras.' : 'Erro: ' + (e.message || e)); }
      };
    });
  }
  function casaConfig() {
    const c = S.casa; if (!c) return;
    let sel = new Set(c.eu.cats || []), confSair = false;
    const tops = S.cats.filter(x => !x.pai_id && x.ativa && x.tipo === 'despesa' && !obraIds().has(x.id));
    const html = () => `<h2><span>Ajustes da casa</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="field-label">Sempre da casa</div>
      <div class="muted" style="font-size:13px;line-height:1.45;margin-bottom:8px">Os seus gastos destas categorias entram na casa sozinhos. Num gasto específico, você ainda pode tirar no botão 🏠.</div>
      <div class="catlist">${tops.map(t => { const subs = S.cats.filter(x => x.pai_id === t.id && x.ativa); return `<div class="grp"><div class="grp-h">${esc(t.icone)} ${esc(t.nome)}</div><div class="subs">${subs.length ? `<button class="chip ${sel.has(t.id) ? 'on' : ''}" data-cat="${t.id}">Toda ${esc(t.nome)}</button>` : ''}${(subs.length ? subs : [t]).map(x => `<button class="chip ${sel.has(x.id) || sel.has(t.id) ? 'on' : ''}" data-cat="${x.id}"${sel.has(t.id) && x.id !== t.id ? ' disabled style="opacity:.55"' : ''}>${esc(x.nome)}</button>`).join('')}</div></div>`; }).join('')}</div>
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar</button>
      <div class="field-label" style="margin-top:18px">Quem está na casa</div>
      <div class="muted" style="font-size:14px;line-height:1.7">${c.membros.map(m => `<span style="color:${casaCor(m.user_id)}">●</span> ${esc(m.nome)}${m.user_id === c.eu.user_id ? ' (você)' : ''}`).join('<br>')}<br>Código do convite: <b class="num">${esc(c.codigo)}</b></div>
      <a class="btn ghost" href="${casaLinkConvite()}" target="_blank" rel="noopener" style="margin-top:8px">Mandar o código no WhatsApp</a>
      <button class="btn ghost" data-act="sair" style="margin-top:8px;color:var(--red)">${confSair ? 'Toque de novo para sair da casa' : 'Sair da casa'}</button>`;
    openSheet(html(), body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.cat) { const id = b.dataset.cat; sel.has(id) ? sel.delete(id) : sel.add(id); if (sel.has(id) && !catMap()[id].pai_id) S.cats.filter(x => x.pai_id === id).forEach(x => sel.delete(x.id)); body.innerHTML = html(); return; }
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'salvar') { try { await api.casa.salvarEu(c.id, { cats: [...sel] }); c.eu.cats = [...sel]; const me = c.membros.find(m => m.user_id === c.eu.user_id); if (me) me.cats = [...sel]; S.casaCache = {}; closeSheet(); toast('Pronto: categorias da casa salvas'); render(); } catch (e) { toast('Erro: ' + (e.message || e)); } return; }
        if (b.dataset.act === 'sair') { if (!confSair) { confSair = true; body.innerHTML = html(); return; } try { await api.casa.sair(c.id); S.casa = null; S.casaCache = {}; closeSheet(); toast('Você saiu da casa. Seus lançamentos continuam iguais.'); render(); } catch (e) { toast('Erro: ' + (e.message || e)); } }
      };
    });
  }

  function viewPatrimonio() {
    if (S.consLanc == null && typeof carregarConsorcio === 'function') carregarConsorcio().then(() => { if (S.view === 'patrimonio') render(); });
    const ids = obraIds(), cm = contaMap();
    const contas = S.contas.filter(c => c.ativa && !contaObra(c.id) && !/^cart[aã]o/i.test(c.nome) && !contaBenef(c));
    const benef = S.contas.filter(c => c.ativa && contaBenef(c));
    const ci = consInfo(), fg = typeof fgtsTotal === 'function' ? fgtsTotal() : 0;
    const tem = [...contas.map(c => ({ ic: logoConta(c, 30), n: c.nome, v: S.saldos[c.id] || 0, s: TIPOS_CONTA[c.tipo] || '' })),
      ...benef.map(c => ({ ic: logoConta(c, 30), n: c.nome, v: S.saldos[c.id] || 0, s: 'só para comida' })),
      ...(fg > 0.004 ? [{ ic: '🏦', n: 'FGTS', v: fg, s: 'guardado, só saca em casos específicos' }] : []),
      ...(ci && ci.pagoTot > 0.004 ? [{ ic: '🤝', n: 'Consórcio (já pago)', v: ci.pagoTot, s: `${ci.pagas} de ${ci.total} parcelas · carta ${fmt(ci.carta)}` }] : [])].filter(x => Math.abs(x.v) > 0.004);
    let cartoes = []; try { cartoes = listaCartoes().filter(c => !cartaoObra(c)).map(c => ({ c, r: resumoCartao(c) })).filter(x => x.r.usado > 0.004); } catch (e) {}
    const dv = typeof dividaObra === 'function' ? dividaObra() : 0;
    const deve = [...cartoes.map(x => ({ ic: '💳', n: `Cartão ${x.c.nome}`, v: x.r.usado, s: 'faturas em aberto' })), ...(dv > 0.009 ? [{ ic: '🏗️', n: 'Devolver à obra', v: dv, s: 'empréstimo do caixa da obra' }] : [])];
    const tT = tem.reduce((t, x) => t + x.v, 0), tD = deve.reduce((t, x) => t + x.v, 0), liq = tT - tD;
    const lin = x => `<div class="or-l"><span class="pr-ic">${x.ic}</span><span class="or-m"><span class="or-t"><b>${esc(x.n)}</b><em class="num">${fmt(x.v)}</em></span><small>${esc(x.s)}</small></span></div>`;
    const pT = tT > 0 ? Math.max(0, Math.min(1, tD / tT)) : 1;
    return `${topbar('Patrimônio', 'Tudo o que você tem, menos o que deve', '', 'mais')}
      <section class="hero or-hero"><div class="label">💎 Seu patrimônio hoje</div><div class="big num ${liq < 0 ? 'neg' : ''}">${liq < 0 ? '−' : ''}${fmt(Math.abs(liq))}</div>
        <span class="or-bar big"><i class="ok" style="width:${(1 - pT) * 100}%"></i><i class="bad" style="width:${pT * 100}%"></i></span>
        <div class="forecast" style="display:block"><span>Tem ${fmt(tT)} · deve ${fmt(tD)}</span></div></section>
      <div class="section-title">O que você tem</div><div class="card or-lista">${tem.map(lin).join('') || '<div class="faint" style="padding:12px 14px">Nada ainda.</div>'}</div>
      <div class="section-title">O que você deve</div><div class="card or-lista">${deve.map(lin).join('') || '<div class="faint" style="padding:12px 14px">Nenhuma dívida. 👏</div>'}</div>
      ${(S.metas || []).length ? `<div class="section-title">Metas</div><div class="card or-lista">${S.metas.map(metaLinha).join('')}</div>` : ''}
      <div class="faint" style="font-size:11.5px;margin:12px 4px 0;line-height:1.5">Não entra aqui o dinheiro da obra (Inter e Cartão Obra): ele não é seu. O consórcio conta pelo que você já pagou. Cartões contam pelas faturas que ainda vão vencer.</div>`;
  }

  // =====================================================================
  // COBRANÇA ESTRANHA: repetida no mesmo dia, assinatura/conta fixa que subiu, ou gasto bem acima do normal
  // =====================================================================
  const chaveEst = d => semAcento(d).replace(/\d+/g, ' ').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !/^(pix|compra|pag|pagto|pagamento|deb|debito|cartao|elo|visa|master|parcela|parc|enviado|para|com|ltda|www|com|br)$/.test(w)).slice(0, 2).join(' ');
  function estranhos() {
    if (!S.estHist) { if (!S.estLoad) { S.estLoad = true; api.lanc.range(addDays(hoje(), -150), hoje()).then(r => { S.estHist = r; S.estLoad = false; if (S.view === 'painel') render(); }).catch(() => { S.estHist = []; S.estLoad = false; }); } return []; }
    const h = hoje(), desde = addDays(h, -10), m = catMap(), ids = obraIds(), ok = new Set(S.estOk || []);
    const base = S.estHist.filter(l => l.tipo === 'despesa' && !isAjuste(l) && !isObra(l, ids) && !(l.etiquetas || []).includes('fatura-paga') && !/^DUPLICADO:/i.test(l.observacao || ''));
    const recentes = base.filter(l => l.data >= desde && l.data <= h), out = [], visto = new Set();
    const dias = (a, b2) => Math.abs((new Date(a + 'T12:00:00') - new Date(b2 + 'T12:00:00')) / 864e5);
    // 1) repetida: mesma descrição e valor, mesma conta, até 1 dia de diferença
    recentes.forEach(l => { const k = chaveEst(l.descricao || ''); if (!k) return;
      const dup = recentes.find(o => o.id !== l.id && o.conta_id === l.conta_id && Math.abs(+o.valor - +l.valor) < 0.005 && chaveEst(o.descricao || '') === k && dias(o.data, l.data) <= 1 && !(o.fixa_id && l.fixa_id && o.fixa_id === l.fixa_id && o.data !== l.data));
      const key = 'dup:' + [l.id, dup && dup.id].sort().join('|');
      if (dup && !visto.has(key) && !ok.has(key)) { visto.add(key); out.push({ key, tipo: 'dup', l, o: dup, txt: `${l.descricao || catLabel(l.categoria_id, m)}: cobrado 2 vezes`, det: `${fmt(+l.valor)} em ${fmtCurto(l.data)} e em ${fmtCurto(dup.data)}` }); } });
    // 2) subiu: mesma conta fixa (ou mesma descrição que se repete todo mês) mais cara que antes
    recentes.forEach(l => { const k = chaveEst(l.descricao || ''); const antes = base.filter(o => o.id !== l.id && o.data < l.data && o.data >= addDays(l.data, -100) && (l.fixa_id ? o.fixa_id === l.fixa_id : (k && chaveEst(o.descricao || '') === k && o.conta_id === l.conta_id)));
      if (!antes.length) return;
      const vs = antes.map(o => +o.valor).sort((a, b2) => a - b2), med = vs[Math.floor(vs.length / 2)], v = +l.valor;
      const rec = l.fixa_id || ehAssinatura({ descricao: l.descricao, categoria_id: l.categoria_id }, m);
      const key = 'alto:' + l.id; if (ok.has(key) || out.some(x => x.l.id === l.id)) return;
      if (rec && antes.length >= 1 && v > med * 1.05 && v - med >= 2) out.push({ key, tipo: 'sub', l, txt: `${l.descricao || catLabel(l.categoria_id, m)}: subiu de preço`, det: `${fmt(v)} agora, antes ${fmt(med)} (+${fmt(v - med)})` });
      else if (!rec && antes.length >= 3 && v > med * 1.8 && v - med >= 30) out.push({ key, tipo: 'alto', l, txt: `${l.descricao || catLabel(l.categoria_id, m)}: bem acima do normal`, det: `${fmt(v)} em ${fmtCurto(l.data)}; normalmente ${fmt(med)}` });
    });
    return out;
  }
  function avisoEstranho() {
    let e = []; try { e = estranhos(); } catch (x) { console.warn('estranhos', x); }
    if (!e.length) return '';
    return `<button class="pl-aviso" data-action="est-ver">🔎 ${esc(e[0].txt)}${e.length > 1 ? ` · +${e.length - 1}` : ''} ›</button>`;
  }
  function verEstranhos() {
    const e = estranhos(); if (!e.length) return;
    const ic = { dup: '👯', sub: '📈', alto: '💥' };
    openSheet(`<h2><span>🔎 Cobranças para conferir</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">O app achou estas cobranças diferentes do normal nos últimos 10 dias. Confira no banco: se estiver errado, apague ou corrija; se estiver certo, toque em "Está certo" e o aviso some.</div>
      ${e.map(x => `<div class="es-l"><span class="pr-ic">${ic[x.tipo]}</span><div class="es-m"><b>${esc(x.txt)}</b><small>${esc(x.det)} · ${esc((contaMap()[x.l.conta_id] || {}).nome || '')}</small>
        <div class="es-b"><button class="chip" data-act="ver" data-id="${x.l.id}">Ver o lançamento</button>${x.o ? `<button class="chip" data-act="ver" data-id="${x.o.id}">Ver o outro</button>` : ''}<button class="chip" data-act="ok" data-k="${esc(x.key)}">Está certo</button></div></div></div>`).join('')}`, body => {
      body.onclick = async ev => { const b2 = ev.target.closest('button'); if (!b2) return; const a = b2.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (a === 'ver') { closeSheet(); return editarPorId(b2.dataset.id); }
        if (a === 'ok') { const antes = (S.estOk || []).slice(), l = antes.concat([b2.dataset.k]).slice(-300);
          try { await api.meta.set('estranhos_ok', l); S.estOk = l; } catch (x) { toast('Erro: ' + x.message); return; }
          closeSheet(); render(); toast('Aviso tirado', 'Desfazer', async () => { await api.meta.set('estranhos_ok', antes); S.estOk = antes; render(); }); }
      };
    });
  }

  // =====================================================================
  // EXPORTAR TUDO: planilha .xlsx (feita aqui no celular, sem biblioteca) e cópia completa .json
  // =====================================================================
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    files.forEach(f => {
      const nm = enc.encode(f.name), dt = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(dt);
      const h = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, dt.length, 4], [22, dt.length, 4], [26, nm.length, 2], [28, 0, 2]].forEach(([o, v, n]) => n === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
      const c = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, dt.length, 4], [24, dt.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([o, v, n]) => n === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true));
      parts.push(new Uint8Array(h.buffer), nm, dt); cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + dt.length;
    });
    const tam = cen.reduce((t, x) => t + x.length, 0), e = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, tam, 4], [16, off, 4], [20, 0, 2]].forEach(([o, v, n]) => n === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true));
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const xEsc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const colL = i => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
  // cada célula: texto, número, { d: 'aaaa-mm-dd' } (data) ou { m: valor } (dinheiro)
  function xlsx(abas) {
    const serial = d => (Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
    const cel = (v, r, c, cab) => { const ref = colL(c) + (r + 1); if (v == null || v === '') return '';
      if (cab) return `<c r="${ref}" t="inlineStr" s="1"><is><t>${xEsc(v)}</t></is></c>`;
      if (typeof v === 'object' && v.d) return `<c r="${ref}" s="2"><v>${serial(v.d)}</v></c>`;
      if (typeof v === 'object' && 'm' in v) return `<c r="${ref}" s="3"><v>${Math.round(v.m * 100) / 100}</v></c>`;
      if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xEsc(v)}</t></is></c>`; };
    const sheet = a => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${a.larg.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${[a.cab, ...a.linhas].map((ln, r) => `<row r="${r + 1}">${ln.map((v, c) => cel(v, r, c, r === 0)).join('')}</row>`).join('')}</sheetData>${a.linhas.length ? `<autoFilter ref="A1:${colL(a.cab.length - 1)}${a.linhas.length + 1}"/>` : ''}</worksheet>`;
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${abas.map((a, i) => `<sheet name="${xEsc(a.nome.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${abas.map((a, i) => a.linhas.length ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xEsc(a.nome.slice(0, 31))}'!$A$1:$${colL(a.cab.length - 1)}$${a.linhas.length + 1}</definedName></definedNames>` : '').find(Boolean) || ''}</workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00;[Red]-#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/></cellXfs></styleSheet>` },
      ...abas.map((a, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheet(a) }))
    ];
    return zipStore(files);
  }
  async function baixar(blob, nome) {
    const file = new File([blob], nome, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iphone|ipad|android/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file], title: nome }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true;
  }
  const META_KEYS = ['metas', 'estranhos_ok', 'cartoes_meta', 'fechamentos', 'avisos', 'rateio', 'consorcio', 'fgts', 'painel', 'orcamento', 'regras', 'importacoes', 'banco_cartoes', 'logos', 'projetos', 'jeito', 'goiabal', 'essenciais'];
  async function juntarTudo() {
    const lanc = await api.lanc.todos(), meta = {};
    for (const k of META_KEYS) { try { const v = await api.meta.get(k); if (v != null) meta[k] = v; } catch (e) {} }
    let cartoes = []; try { cartoes = await api.cartoes.list(); } catch (e) {}
    return { app: 'Finanças', versao: VERSION, gerado_em: new Date().toISOString(), contas: S.contas, categorias: S.cats, fixas: S.fixas, cartoes, lancamentos: lanc, saldos: S.saldos, meta };
  }
  async function exportar(tipo, btn) {
    const txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'Juntando os dados…';
    try {
      const D = await juntarTudo(), dia = hoje(), m = catMap(), cm = contaMap(), ids = obraIds();
      let ok;
      if (tipo === 'json') ok = await baixar(new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' }), `financas-copia-${dia}.json`);
      else {
        const sinal = l => l.tipo === 'despesa' ? -l.valor : l.tipo === 'receita' ? +l.valor : +l.valor;
        const lado = l => l.tipo === 'transferencia' ? 'Transferência' : isObra(l, ids) ? 'Obra' : contaBenef(cm[l.conta_id]) ? 'iFood/benefício' : 'Pessoal';
        const L = D.lancamentos.slice().sort((a, b) => b.data.localeCompare(a.data)).map(l => { const c = m[l.categoria_id], t = c ? topCat(c, m) : null;
          return [{ d: l.data }, l.descricao || '', { despesa: 'Saída', receita: 'Entrada', transferencia: 'Transferência' }[l.tipo] || l.tipo, { m: sinal(l) }, t ? t.nome : (l.tipo === 'transferencia' ? '' : 'A classificar'), c && c.pai_id ? c.nome : '', (cm[l.conta_id] || {}).nome || '', (cm[l.conta_destino_id] || {}).nome || '', l.pago ? 'Pago' : 'A pagar', lado(l), (l.etiquetas || []).filter(t => !/^imp-/.test(t)).join(', '), l.observacao || '']; });
        // gasto pessoal pago por mês e categoria (mesma conta do Resumo do mês)
        const meses = [...new Set(D.lancamentos.map(l => l.data.slice(0, 7)))].filter(mm => mm <= mesDe(dia)).sort().slice(-12), P = {};
        meses.forEach(mm => { const R = resumoMes(D.lancamentos.filter(l => l.data.slice(0, 7) === mm && l.pago)); Object.entries(R.todo.cat.sai).forEach(([k, x]) => { (P[k] = P[k] || {})[mm] = x.v; }); });
        const PC = Object.entries(P).map(([k, x]) => [(m[k] || {}).nome || 'A classificar', ...meses.map(mm => x[mm] ? { m: x[mm] } : ''), { m: meses.reduce((t, mm) => t + (x[mm] || 0), 0) / meses.length }]).sort((a, b) => b[b.length - 1].m - a[a.length - 1].m);
        const abas = [
          { nome: 'Lançamentos', cab: ['Data', 'Descrição', 'Tipo', 'Valor', 'Categoria', 'Subcategoria', 'Conta', 'Para a conta', 'Situação', 'Lado', 'Etiquetas', 'Observação'], larg: [11, 34, 13, 13, 22, 20, 16, 16, 10, 14, 22, 30], linhas: L },
          { nome: 'Gastos por mês', cab: ['Categoria', ...meses.map(mm => nomeMes(mm).replace(/ de /, '/')), 'Média'], larg: [24, ...meses.map(() => 12), 12], linhas: PC },
          { nome: 'Contas', cab: ['Conta', 'Tipo', 'Banco', 'Saldo hoje', 'Entra no total', 'Ativa'], larg: [22, 16, 16, 13, 13, 8], linhas: D.contas.map(c => [c.nome, TIPOS_CONTA[c.tipo] || c.tipo || '', c.instituicao || '', { m: D.saldos[c.id] || 0 }, c.incluir_no_total ? 'Sim' : 'Não', c.ativa ? 'Sim' : 'Não']) },
          { nome: 'Contas fixas', cab: ['Descrição', 'Tipo', 'Valor', 'Dia', 'Categoria', 'Conta', 'Ativa'], larg: [30, 10, 12, 6, 22, 16, 8], linhas: D.fixas.map(f => [f.descricao || '', f.tipo === 'receita' ? 'Entrada' : 'Saída', { m: +f.valor }, f.dia_vencimento, (m[f.categoria_id] || {}).nome || '', (cm[f.conta_id] || {}).nome || '', f.ativa ? 'Sim' : 'Não']) },
          { nome: 'Categorias', cab: ['Categoria', 'Dentro de', 'Tipo', 'Ícone'], larg: [26, 22, 10, 7], linhas: D.categorias.map(c => [c.nome, c.pai_id ? (m[c.pai_id] || {}).nome || '' : '', { despesa: 'Saída', receita: 'Entrada', neutro: 'Neutro' }[c.tipo] || '', c.icone || '']) }
        ];
        ok = await baixar(xlsx(abas), `financas-${dia}.xlsx`);
      }
      if (ok) { store.set('fin_export', dia); toast(tipo === 'json' ? 'Cópia completa pronta' : 'Planilha pronta'); }
    } catch (e) { toast('Erro: ' + e.message); }
    btn.disabled = false; btn.innerHTML = txt; if (S.view === 'exportar') render();
  }
  function viewExportar() {
    const ult = store.get('fin_export', null), dias = ult ? Math.round((new Date(hoje()) - new Date(ult)) / 864e5) : null;
    return `${topbar('Exportar tudo', 'Seus dados com você', '', 'mais')}
      <div class="card ex-c"><span class="pr-ic">📊</span><div><b>Planilha do Excel</b><small>Abre no Excel, Google Planilhas e Numbers. Abas: Lançamentos, Gastos por mês, Contas, Contas fixas e Categorias.</small></div></div>
      <button class="btn" data-action="exportar" data-t="xlsx">Baixar a planilha (.xlsx)</button>
      <div class="card ex-c" style="margin-top:18px"><span class="pr-ic">💾</span><div><b>Cópia de segurança completa</b><small>Tudo do app num arquivo só (lançamentos, contas, cartões, orçamento, regras, FGTS, consórcio). Guarde no Drive ou no e-mail.</small></div></div>
      <button class="btn ghost" data-action="exportar" data-t="json">Baixar a cópia completa (.json)</button>
      <div class="faint" style="font-size:12px;margin:16px 4px 0;line-height:1.5">${ult ? `Última cópia neste celular: ${fmtCurto(ult)}${dias > 30 ? ' (faz mais de um mês: vale fazer outra)' : ''}.` : 'Você ainda não fez nenhuma cópia neste celular.'} Sugestão: uma vez por mês, no dia do Fechar mês. O arquivo é montado aqui no celular e não passa por nenhum outro lugar.</div>`;
  }

  // =====================================================================
  // IMPORTAR EXTRATO (OFX/CSV): mostra antes o que é novo, o que já existe e o previsto que vira pago
  // =====================================================================
  const regraDe = desc => { const t = ' ' + semAcento(desc) + ' '; const r = (S.regras || []).find(x => x.t && t.includes(semAcento(x.t))); return r && catMap()[r.c] ? r.c : null; };
  const numBR = x => { x = String(x || '').replace(/[R$\s]/g, ''); if (!x) return NaN; const neg = /^\(.*\)$/.test(x) || /-$/.test(x); x = x.replace(/[()]/g, '').replace(/-$/, ''); if (x.includes(',') && x.includes('.')) x = x.lastIndexOf(',') > x.lastIndexOf('.') ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, ''); else if (x.includes(',')) x = x.replace(',', '.'); const v = parseFloat(x); return neg ? -Math.abs(v) : v; };
  const dataBR = x => { x = String(x || '').trim(); let m = x.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(+m[2])}-${pad(+m[1])}`; } m = x.match(/^(\d{4})-?(\d{2})-?(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
  function lerOFX(t) {
    return t.split(/<STMTTRN>/i).slice(1).map(b => { b = b.split(/<\/STMTTRN>/i)[0];
      const g = tag => { const m = b.match(new RegExp('<' + tag + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
      return { data: dataBR(g('DTPOSTED')), valor: numBR(g('TRNAMT')), desc: (g('MEMO') || g('NAME') || '').replace(/\s+/g, ' ').trim() };
    }).filter(x => x.data && !isNaN(x.valor));
  }
  function lerCSV(t) {
    const ls = t.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim()), amostra = ls.slice(0, 8).join('\n');
    const sep = amostra.includes(';') ? ';' : amostra.includes('\t') ? '\t' : ',';
    const cel = l => { const o = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
    const rows = ls.map(cel); let hi = rows.findIndex(r => r.some(c => /^(data|date)/i.test(semAcento(c))));
    let iD = 0, iT = -1, iV = -1, iE = -1, iS = -1;
    if (hi >= 0) { const h = rows[hi].map(semAcento); iD = h.findIndex(c => /^(data|date)/.test(c)); iT = h.findIndex(c => /descri|hist|lancamento|memo|estabelec|title|nome|detalhe/.test(c)); iV = h.findIndex(c => /^(valor|amount|quantia)/.test(c)); iE = h.findIndex(c => /entrada|credito/.test(c)); iS = h.findIndex(c => /saida|debito/.test(c)); }
    return rows.slice(hi + 1).map(r => {
      const data = dataBR(r[iD]); if (!data) return null;
      let v = iV >= 0 ? numBR(r[iV]) : NaN; if (isNaN(v) && (iE >= 0 || iS >= 0)) { const e = numBR(r[iE]), sd = numBR(r[iS]); v = (isNaN(e) ? 0 : Math.abs(e)) - (isNaN(sd) ? 0 : Math.abs(sd)); }
      if (isNaN(v)) { const ns = r.map(numBR).map((x, i) => i !== iD && /\d,\d{2}$|\d\.\d{2}$/.test(r[i]) ? x : NaN).filter(x => !isNaN(x)); v = ns.length ? ns[0] : NaN; }
      const desc = iT >= 0 ? r[iT] : r.filter((c, i) => i !== iD && isNaN(numBR(c))).sort((a, b) => b.length - a.length)[0] || '';
      return isNaN(v) || Math.abs(v) < 0.005 ? null : { data, valor: v, desc: desc.replace(/\s+/g, ' ').trim() };
    }).filter(Boolean);
  }
  const ehSaldo = d => /^s\s?a\s?l\s?d\s?o|saldo (anterior|do dia|final|total|disponivel)|^sdo /i.test(semAcento(d));
  const ehFatura = d => /fatura|pagto cart|pag(amento)? cart|cartao de credito/i.test(semAcento(d));
  async function lerArquivoImp(file) {
    const buf = await file.arrayBuffer(); let t;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
    const ofx = /<OFX>|<STMTTRN>/i.test(t), lin = (ofx ? lerOFX(t) : lerCSV(t)).filter(x => !ehSaldo(x.desc));
    if (!lin.length) throw new Error('não achei lançamentos neste arquivo');
    return { lin, tipo: ofx ? 'OFX' : 'CSV' };
  }
  // Casa cada linha do banco/arquivo com o que já está no app (mesma conta, mesmo valor, até 3 dias):
  // 1 lançamento; ou as compras de um cartão no mesmo dia (= pagamento da fatura); ou 2 a 4 partes que somam o valor.
  async function casarImp(conta, lin) {
    if (!lin.length) return [];
    const ds = lin.map(x => x.data).sort(), ini = addDays(ds[0], -4), fim = addDays(ds[ds.length - 1], 4);
    const todos = (await api.lanc.range(ini, fim)).filter(l => Math.abs(deltaConta(l, conta)) > 0.004);
    const ex = todos.filter(l => !tagCartao(l)).map(l => ({ ls: [l], d: deltaConta(l, conta), data: l.data, pago: !!l.pago, usado: false }));
    const g = {}; todos.filter(tagCartao).forEach(l => { const k = tagCartao(l) + '|' + l.data; (g[k] = g[k] || []).push(l); });
    Object.entries(g).forEach(([k, ls]) => ex.push({ ls, d: ls.reduce((t, l) => t + deltaConta(l, conta), 0), data: ls[0].data, pago: ls.every(l => l.pago), usado: false, cartao: k.split('|')[0] }));
    const dias = (a, b) => Math.abs((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
    const igual = (a, b) => Math.abs(a - b) < 0.005;
    const obraCat = (ctrlCat() || {}).id || null, c0 = (contaMap()[conta] || {}).data_saldo_inicial || null, h = hoje();
    const rows = lin.slice().sort((a, b) => a.data.localeCompare(b.data)).map((x, i) => ({ i, ...x, tipo: x.valor < 0 ? 'despesa' : 'receita' }));
    const achou = (r, es) => { es.forEach(e => e.usado = true); r.ls = es.flatMap(e => e.ls); r.lanc = r.ls[0]; r.partes = r.ls.length; r.cartao = es.length === 1 && es[0].cartao; const pago = es.every(e => e.pago); r.st = pago ? 'ja' : 'prev'; r.ok = !pago;
      // agendado no banco: o dinheiro ainda não saiu, então nunca marca como pago antes da data
      if (!pago && r.data > h) { r.st = 'fora'; r.ok = false; r.motivo = `agendado no banco para ${fmtCurto(r.data)}: já está previsto no app e continua a pagar até o dia`; } };
    // 1) um para um
    rows.forEach(r => { const c = ex.filter(e => !e.usado && igual(e.d, r.valor) && dias(e.data, r.data) <= 3).sort((a, b) => (b.pago - a.pago) || dias(a.data, r.data) - dias(b.data, r.data))[0]; if (c) achou(r, [c]); });
    // 2) dividido em partes (2 a 4 lançamentos do mesmo lado que somam o valor)
    rows.filter(r => !r.st).forEach(r => {
      const cs = ex.filter(e => !e.usado && !e.cartao && Math.sign(e.d) === Math.sign(r.valor) && Math.abs(e.d) < Math.abs(r.valor) + 0.005 && dias(e.data, r.data) <= 3).sort((a, b) => dias(a.data, r.data) - dias(b.data, r.data)).slice(0, 18);
      let res = null; const busca = (k, ini, soma, acc) => { if (res) return; if (acc.length >= 2 && igual(soma, r.valor)) { res = acc.slice(); return; } if (acc.length === 4) return; for (let q = ini; q < cs.length && !res; q++) { const ns = soma + cs[q].d; if (Math.abs(ns) > Math.abs(r.valor) + 0.005) continue; acc.push(cs[q]); busca(k + 1, q + 1, ns, acc); acc.pop(); } };
      busca(0, 0, 0, []); if (res) achou(r, res);
    });
    // 3) o que sobrou
    const sobra = rows.filter(r => !r.st);
    sobra.forEach(r => { if (r.st) return; if (r.data > h) { r.st = 'fora'; r.motivo = 'agendado no banco para ' + fmtCurto(r.data); r.ok = false; return; }
      if (c0 && r.data < c0) { r.st = 'fora'; r.motivo = 'é de antes do início da conta no app (' + fmtCurto(c0) + ')'; r.ok = false; return; }
      const p = sobra.find(o => o !== r && !o.st && o.data === r.data && igual(o.valor, -r.valor));
      if (p) { r.st = p.st = 'fora'; r.motivo = p.motivo = 'entrou e saiu no mesmo dia (um anula o outro)'; r.ok = p.ok = false; return; } });
    sobra.filter(r => !r.st).forEach(r => { const sg = sugerir(r.desc, r.tipo), fat = r.tipo === 'despesa' && ehFatura(r.desc);
      Object.assign(r, { st: 'novo', fat, ok: !fat, cat: (sg && sg.categoria_id) || (contaObra(conta) && r.tipo === 'despesa' ? obraCat : null) }); });
    return rows;
  }
  async function montarImp(conta, lin, nome, tipo) {
    const rows = await casarImp(conta, lin);
    S.imp = { conta, nome, tipo, rows };
  }
  function viewImportar() {
    const cm = contaMap(), m = catMap(), I = S.imp;
    const top = topbar('Importar extrato', I ? `${esc(I.nome)} ${I.cartao ? '' : ` · ${esc(cm[I.conta]?.nome || '')}`}` : 'Arquivo do banco, sem duplicar', '', 'mais');
    if (!I) {
      const contas = S.contas.filter(c => c.ativa && !/^cart[aã]o/i.test(c.nome));
      const sel = S.impConta && contas.some(c => c.id === S.impConta) ? S.impConta : (contas.find(c => !contaObra(c.id)) || contas[0] || {}).id;
      const ult = (S.imports || []).slice(-5).reverse();
      return `${top}
        ${blocoBanco()}
        <div class="card im-passos">
          <div><span>1</span><p><b>Baixe o extrato no app do banco.</b> Procure Extrato → Exportar ou Compartilhar → escolha <b>OFX</b> (melhor) ou CSV.</p></div>
          <div><span>2</span><p><b>Escolha a conta</b> desse extrato:</p></div>
          <select class="input" id="imp-conta">${contas.map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.icone || '')} ${esc(c.nome)}</option>`).join('')}</select>
          <div><span>3</span><p><b>Escolha o arquivo.</b> Antes de salvar, você vê o que é novo e o que já estava no app.</p></div>
          <label class="btn im-file">📄 Escolher o arquivo<input type="file" id="imp-arq" accept=".ofx,.qfx,.csv,.txt,text/csv,application/x-ofx" hidden></label>
        </div>
        <div class="section-title">Regras de categoria</div>
        <div class="card or-lista">${(S.regras || []).map((r, k) => { const c = m[r.c] || {}; return `<div class="or-l"><span class="pr-ic" style="background:${(c.cor || '#64748b')}22">${c.icone || '🏷️'}</span><span class="or-m"><span class="or-t"><b>“${esc(r.t)}”</b></span><small>vira ${esc(c.nome || '?')}</small></span><button class="icon-btn" data-action="regra-tirar" data-k="${k}" aria-label="Tirar regra">✕</button></div>`; }).join('') || '<div class="faint" style="padding:12px 14px;font-size:13px">Nenhuma regra ainda. Ao importar, toque no 📌 de uma linha para o app lembrar a categoria daquela descrição.</div>'}
          <button class="or-l" data-action="regra-nova"><span class="pr-ic">＋</span><span class="or-m"><b>Nova regra</b><small>Quando a descrição tiver um texto, usar uma categoria</small></span></button></div>
        ${ult.length ? `<div class="section-title">Últimas importações</div><div class="card or-lista">${ult.map(u => `<div class="or-l"><span class="pr-ic">📥</span><span class="or-m"><span class="or-t"><b>${esc(u.cartao ? 'Cartão ' + u.cartao : cm[u.conta]?.nome || 'Conta')}</b><em>${fmtCurto(u.data)}</em></span><small>${u.n} novo${u.n !== 1 ? 's' : ''}${u.pagos && u.pagos.length ? ` · ${u.pagos.length} marcado${u.pagos.length > 1 ? 's' : ''} pago` : ''}</small></span>${u.desfeito ? '<small class="faint">desfeita</small>' : `<button class="chip" data-action="imp-desfazer" data-l="${u.lote}">Desfazer</button>`}</div>`).join('')}</div>` : ''}
        <div class="faint" style="font-size:11.5px;margin:12px 4px 0;line-height:1.5">O arquivo é lido aqui no celular. Nada vai para fora do app. Linhas de saldo são ignoradas. Um lançamento conta como "já está no app" quando tem o mesmo valor, na mesma conta, até 3 dias de diferença.</div>`;
    }
    const R = I.rows, nv = R.filter(r => r.st === 'novo'), pv = R.filter(r => r.st === 'prev'), ja = R.filter(r => r.st === 'ja'), fo = R.filter(r => r.st === 'fora');
    const noApp = r => r.partes > 1 ? (r.cartao ? `compras do cartão ${esc((NOMES_CARTAO[r.cartao.replace(/^cartao-/, '')] || r.cartao.replace(/^cartao-/, '')))} (${r.partes})` : `${r.partes} partes: ${r.ls.map(l => esc(l.descricao || catLabel(l.categoria_id, m))).join(' + ')}`) : `“${esc(r.lanc.descricao || catLabel(r.lanc.categoria_id, m))}”`;
    const nOk = nv.filter(r => r.ok).length, pOk = pv.filter(r => r.ok).length;
    const val = r => `<b class="num ${r.valor < 0 ? 'neg' : 'pos'}">${r.valor < 0 ? '−' : '+'}${fmt(Math.abs(r.valor))}</b>`;
    const linha = r => `<div class="im-l ${r.ok ? '' : 'off'}"><label class="im-ck"><input type="checkbox" data-ick="${r.i}" ${r.ok ? 'checked' : ''}></label>
      <div class="im-m"><div class="or-t"><b>${esc(r.desc || '(sem descrição)')}</b>${val(r)}</div>
        <small>${fmtCurto(r.data)}${r.fat ? ' · <span class="warn">parece pagamento de fatura: use Paguei em Cartões</span>' : ''}${r.st === 'prev' ? ` · estava previsto em ${fmtCurto(r.lanc.data)}: ${noApp(r)}` : ''}</small>
        ${r.st === 'novo' ? `<div class="im-cat"><select class="input" data-icat="${r.i}"><option value="">A classificar</option>${catOptions(r.cat, r.tipo)}</select><button class="icon-btn" data-action="imp-regra" data-i="${r.i}" title="Lembrar esta categoria" aria-label="Lembrar">📌</button></div>` : ''}</div></div>`;
    const avisoC = r => (r.par ? ` · <span class="warn">parece já estar no app: “${esc(r.par.descricao || catLabel(r.par.categoria_id, m))}” ${fmt(+r.par.valor)}, ${fmtCurto(r.par.data)}. Marque só se for outra compra</span>` : '')
      + ({ paga: ' · <span class="warn">esta fatura já está paga no app: se marcar, entra como paga e mexe no saldo da conta</span>', vencida: ' · <span class="warn">esta fatura já venceu: entra como atrasada</span>', fechada: ' · <span class="warn">esta fatura já está no app num valor só: vai contar duas vezes</span>' }[r.fat.st] || '')
      + (r.perto && r.fat.st === 'aberta' ? ' · <span class="warn">perto do fechamento: confira a fatura</span>' : '')
      + (r.ext ? ` · compra em dólar${r.txs.length > 1 ? ', já com o IOF' : ''}${r.aprox ? ' <span class="warn">(valor aproximado: toque em Buscar no banco agora para acertar)</span>' : ''}` : '') + (r.tipo === 'receita' ? ' · estorno: diminui a fatura' : '');
    const linhaC = r => `<div class="im-l ${r.ok ? '' : 'off'}"><label class="im-ck"><input type="checkbox" data-ick="${r.i}" ${r.ok ? 'checked' : ''}></label>
      <div class="im-m"><div class="or-t"><b>${esc(r.desc)}${r.parc ? ` <small class="muted">${r.parc}</small>` : ''}</b>${val(r)}</div>
        <small>${r.parc ? 'parcela' : 'compra'} de ${fmtCurto(r.data)}${avisoC(r)}</small>
        <div class="im-cat"><select class="input" data-icat="${r.i}" aria-label="Categoria"><option value="">A classificar</option>${catOptions(r.cat, r.tipo)}</select><button class="icon-btn" data-action="imp-regra" data-i="${r.i}" title="Lembrar esta categoria" aria-label="Lembrar">📌</button></div>
        <label class="im-fat">Fatura que vence em <select class="input" data-iven="${r.i}">${vencVizinhos(I.cartao, r.venc).map(v => `<option value="${v}" ${v === r.venc ? 'selected' : ''}>${fmtCurto(v)}</option>`).join('')}</select></label></div></div>`;
    if (I.cartao) {
      const somaOk = nv.filter(r => r.ok).reduce((t, r) => t - r.valor, 0), des = nv.length - nOk;
      return `${top}
      <section class="hero im-hero"><div class="label">💳 ${R.length} movimento${R.length !== 1 ? 's' : ''} do cartão no banco</div>
        <div class="im-res"><span><b>${nv.length}</b>${nv.length === 1 ? 'novo' : 'novos'}</span><span><b>${ja.length}</b>já no app</span><span><b>${fo.length}</b>não entra${fo.length !== 1 ? 'm' : ''}</span></div></section>
      ${nv.length ? `<div class="section-title">Novos na fatura<small>${nOk ? `${nOk} marcado${nOk > 1 ? 's' : ''} · ${fmt(somaOk)}` : 'nenhum marcado'}</small></div><div class="card or-lista">${nv.map(linhaC).join('')}</div>` : '<div class="card" style="text-align:center;padding:18px">✅ <b>Está tudo no app.</b><br><span class="muted">Nenhuma compra deste cartão está faltando.</span></div>'}
      ${ja.length ? `<details class="im-ja"><summary>${ja.length} já estava${ja.length > 1 ? 'm' : ''} no app (não muda nada)</summary><div class="card or-lista">${ja.map(r => `<div class="im-l off"><div class="im-m"><div class="or-t"><b>${esc(r.desc)}${r.parc ? ` <small class="muted">${r.parc}</small>` : ''}</b>${val(r)}</div><small>${fmtCurto(r.data)} · no app: ${noApp(r)}, fatura de ${fmtCurto(r.lanc.data)}</small></div></div>`).join('')}</div></details>` : ''}
      ${fo.length ? `<details class="im-ja"><summary>${fo.length} não entra${fo.length > 1 ? 'm' : ''} (pagamento ou fatura já lançada)</summary><div class="card or-lista">${fo.map(r => `<div class="im-l off"><div class="im-m"><div class="or-t"><b>${esc(r.desc)}</b>${val(r)}</div><small>${fmtCurto(r.data)} · ${esc(r.motivo)}</small></div></div>`).join('')}</div></details>` : ''}
      ${des ? `<div class="faint im-nota">${des} desmarcado${des > 1 ? 's' : ''}: não entra${des > 1 ? 'm' : ''} e não aparece${des > 1 ? 'm' : ''} mais aqui. Para trazer de volta, use Desfazer em Últimas importações.</div>` : ''}
      <div class="btn-row im-acoes"><button class="btn ghost" data-action="imp-cancelar">Voltar</button>${nv.length ? `<button class="btn" data-action="imp-salvar">${nOk ? `Importar ${nOk}` : 'Não importar'}</button>` : ''}</div>`;
    }
    return `${top}
      <section class="hero im-hero"><div class="label">${I.banco ? `🔗 ${R.length} movimento${R.length !== 1 ? 's' : ''} vindo${R.length !== 1 ? 's' : ''} do banco` : `📄 ${R.length} linha${R.length !== 1 ? 's' : ''} no arquivo ${esc(I.tipo)}`}</div>
        <div class="im-res"><span><b>${nv.length}</b>novos</span><span><b>${pv.length}</b>previstos</span><span><b>${ja.length}</b>já no app</span></div></section>
      ${!nv.length && !pv.length ? '<div class="card" style="text-align:center;padding:18px">✅ <b>Está tudo no app.</b><br><span class="muted">Nada para importar desta conta.</span></div>' : ''}
      ${nv.length ? `<div class="section-title">Novos (vão entrar como pagos)</div><div class="card or-lista">${nv.map(linha).join('')}</div>` : ''}
      ${pv.length ? `<div class="section-title">Estavam previstos (vão ser marcados como pagos)</div><div class="card or-lista">${pv.map(linha).join('')}</div>` : ''}
      ${ja.length ? `<details class="im-ja"><summary>${ja.length} já estava${ja.length > 1 ? 'm' : ''} no app (não muda nada)</summary><div class="card or-lista">${ja.map(r => `<div class="im-l off"><div class="im-m"><div class="or-t"><b>${esc(r.desc)}</b>${val(r)}</div><small>${fmtCurto(r.data)} · no app: ${noApp(r)}</small></div></div>`).join('')}</div></details>` : ''}
      ${fo.length ? `<details class="im-ja"><summary>${fo.length} não entra${fo.length > 1 ? 'm' : ''} (agendado, antes do início ou que se anula)</summary><div class="card or-lista">${fo.map(r => `<div class="im-l off"><div class="im-m"><div class="or-t"><b>${esc(r.desc)}</b>${val(r)}</div><small>${fmtCurto(r.data)} · ${esc(r.motivo)}</small></div></div>`).join('')}</div></details>` : ''}
      <div class="btn-row im-acoes"><button class="btn ghost" data-action="imp-cancelar">Cancelar</button><button class="btn" data-action="imp-salvar" ${nOk + pOk ? '' : 'disabled'}>Importar ${nOk}${pOk ? ` + ${pOk} pago${pOk > 1 ? 's' : ''}` : ''}</button></div>`;
  }
  // =====================================================================
  // v2.39 DIRETO DO BANCO (Open Finance pelo Pluggy, uso pessoal). O que vem do banco fica
  // guardado à parte (banco_mov) e só vira lançamento quando a pessoa confere e toca em Importar.
  // =====================================================================
  // O Pluggy pessoal chama todo banco de "MeuPluggy": o nome de verdade vem da conta corrente da mesma conexão
  const bcNomeBanco = t => { const x = semAcento(t || ''); return /itau|passai/.test(x) ? 'Itaú' : /inter\b/.test(x) ? 'Inter' : /mercado ?pago/.test(x) ? 'Mercado Pago' : /nubank|nu pag/.test(x) ? 'Nubank' : /bradesco/.test(x) ? 'Bradesco' : /santander/.test(x) ? 'Santander' : /caixa/.test(x) ? 'Caixa' : /brasil|\bbb\b/.test(x) ? 'Banco do Brasil' : /c6/.test(x) ? 'C6' : /picpay/.test(x) ? 'PicPay' : null; };
  const bcBanco = b => { if (b.banco && !/meu ?pluggy/i.test(b.banco)) return b.banco; const irm = ((S.bco && S.bco.contas) || []).filter(x => x.item_id === b.item_id); const base = irm.find(x => x.tipo !== 'CREDIT') || b; return bcNomeBanco(base.nome) || bcNomeBanco(b.nome) || base.nome || 'Banco'; };
  const bcConta = b => b.conta_id && contaMap()[b.conta_id] ? b.conta_id : (S.contas.find(c => c.ativa && !/^cart/i.test(semAcento(c.nome)) && (semAcento(bcBanco(b)).includes(semAcento(c.nome)) || semAcento(c.nome).includes(semAcento(bcBanco(b))))) || {}).id || null;
  async function carregarBanco(sync = false) {
    if (!api.banco) return;
    S.bco = Object.assign(S.bco || {}, { busy: true }); if (sync) render();
    try {
      if (S.bco.pode == null) S.bco.pode = await api.banco.pode();
      if (!S.bco.pode) { S.bco.busy = false; return; }
      if (sync) { const r = await api.banco.sync({}); S.bco.ult = r;
        const msg = { sem_chaves: 'Ainda faltam as chaves do Pluggy no Supabase', chaves_erradas: 'O Pluggy não aceitou as chaves. Confira se copiou certinho', sem_itens: 'Não achei os bancos. No Pluggy, ligue o Acesso via API e marque os bancos', nao_liberado: 'Este login não está liberado para o banco conectado', login: 'Entre de novo no app' }[r && r.erro];
        if (msg) toast(msg); else if (r && r.ok) { const f = (r.itens || []).filter(x => x.falha || x.erro_banco); toast(f.length ? `Alguns bancos não responderam: ${f.map(x => x.banco || 'banco').join(', ')}` : `Pronto: ${(r.itens || []).reduce((t, x) => t + (x.movimentos || 0), 0)} movimentos conferidos no banco`); }
        else toast('Não consegui falar com o banco agora'); }
      S.bco.contas = await api.banco.contas(); S.bco.movs = await api.banco.pendentes(addDays(hoje(), -60));
      S.bco.falta = {};
      for (const b of S.bco.contas.filter(c => c.tipo !== 'CREDIT')) { const cid = bcConta(b); if (!cid) continue;
        try { const rows = await casarImp(cid, bcLin(b.account_id)); S.bco.falta[b.account_id] = rows.filter(r => r.st === 'novo' || r.st === 'prev').length; } catch (e) {} }
      const cts = S.bco.contas.filter(c => c.tipo === 'CREDIT');
      if (cts.length) { S.bco.lig = (await api.meta.get('banco_cartoes')) || {}; S.bco.cmovs = await api.banco.doCartao(cts.map(c => c.account_id), addDays(hoje(), -60));
        for (const b of cts) { const c = bcCartao(b); if (!c) continue; const rows = await casarCartao(c, bcMovsCartao(b.account_id)); S.bco.falta[b.account_id] = rows.filter(r => r.st === 'novo').length; } }
    } catch (e) { toast('Erro no banco conectado: ' + (e.message || e)); }
    S.bco.busy = false; S.bco.ok = true; if (S.view === 'importar') render();
  }
  function blocoBanco() {
    const B = S.bco; if (!B || !B.pode) return '';
    const cm = contaMap(), contas = (B.contas || []), banc = contas.filter(c => c.tipo !== 'CREDIT'), cart = contas.filter(c => c.tipo === 'CREDIT');
    const quando = contas.length ? contas.map(c => c.atualizado_em).sort().pop() : null;
    const opts = sel => `<option value="">Não ligar</option>${S.contas.filter(c => c.ativa && !/^cart/i.test(semAcento(c.nome))).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}`;
    const linhaB = b => { const cid = bcConta(b), tot = (B.movs || []).filter(m => m.account_id === b.account_id).length, n = B.falta && B.falta[b.account_id] != null ? B.falta[b.account_id] : tot, app = cid ? (S.saldos[cid] || 0) : null, dif = app == null || b.saldo == null ? null : Math.round((+b.saldo - app) * 100) / 100;
      return `<div class="bc-l">${logoConta({ nome: bcBanco(b) }, 38)}<div class="bc-m"><div class="or-t"><b>${esc(bcBanco(b))}${b.final ? ` <small class="muted">•${esc(b.final)}</small>` : ''}</b><b class="num">${b.saldo == null ? '' : fmt(+b.saldo)}</b></div>
        <small>${cid ? (dif === 0 ? '✅ bate com o app' : `no app ${fmt(app)} · <span class="${dif ? 'warn' : ''}">diferença ${fmt(dif)}</span>`) : 'Escolha a conta do app abaixo'}</small>
        <div class="bc-acts"><select class="input bc-sel" data-bcl="${esc(b.account_id)}">${opts(cid)}</select>${cid ? `<button class="btn ${n ? '' : 'ghost'} bc-btn" data-action="bc-conferir" data-acc="${esc(b.account_id)}" ${tot ? '' : 'disabled'}>${n ? `${n} faltando no app` : tot ? '✅ Tudo no app · ver' : 'Nada novo'}</button>` : ''}</div>
        ${cid && contaObra(cid) ? '<small class="faint">Esta conta é do controle separado: o que entrar daqui já vai sugerido para ele.</small>' : ''}</div></div>`; };
    const optsC = sel => `<option value="">Não ligar</option>${listaCartoes().map(c => `<option value="${esc(c.etiqueta)}" ${c.etiqueta === sel ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}`;
    const linhaC = c => { const d = c.dados || {}, ca = bcCartao(c), tot = bcMovsCartao(c.account_id).filter(x => !x.conferido).length, n = (B.falta || {})[c.account_id] || 0;
      return `<div class="bc-l">${logoConta({ nome: bcBanco(c) }, 38)}<div class="bc-m"><div class="or-t"><b>💳 ${esc(ca ? ca.nome : c.nome || 'Cartão')}${c.final ? ` <small class="muted">•${esc(c.final)}</small>` : ''}</b><b class="num">${c.saldo == null ? '' : fmt(+c.saldo)}</b></div>
        <small>em aberto no banco${d.disponivel != null ? ` · livre ${fmt(+d.disponivel)}` : ''}</small>
        <div class="bc-acts"><select class="input bc-sel" data-bcc="${esc(c.account_id)}" aria-label="Cartão do app">${optsC(ca && ca.etiqueta)}</select>${ca ? `<button class="btn ${n ? '' : 'ghost'} bc-btn" data-action="bc-conferir-cartao" data-acc="${esc(c.account_id)}" ${tot ? '' : 'disabled'}>${n ? `${n} faltando no app` : tot ? '✅ Tudo no app · ver' : 'Nada novo'}</button>` : ''}</div></div></div>`; };
    const cLig = cart.filter(bcCartao), cSem = cart.filter(c => !bcCartao(c));
    return `<div class="section-title">🔗 Direto do banco<small>${B.busy ? 'Buscando…' : quando ? `Atualizado ${fmtCurto(quando.slice(0, 10))} às ${quando.slice(11, 16) ? new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}` : 'Ainda não buscou'}</small></div>
      <div class="card bc-card">
        ${banc.map(linhaB).join('')}${cLig.map(linhaC).join('')}${cSem.length ? `<details class="bc-cart"><summary>Outros cartões no banco (${cSem.length}) · não ligados ao app</summary>${cSem.map(linhaC).join('')}</details>` : ''}
        ${contas.length ? '' : '<p class="muted" style="margin:4px 2px 10px">Toque abaixo para trazer as contas e o extrato dos bancos que você ligou no Pluggy.</p>'}
        <button class="btn ghost bc-sync" data-action="bc-sync" ${B.busy ? 'disabled' : ''}>${B.busy ? '⏳ Buscando no banco…' : '🔄 Buscar no banco agora'}</button>
        <small class="faint bc-nota">Nada entra sozinho: você vê o que é novo, o que já estava no app e escolhe o que importar. Pode desfazer depois.</small>
      </div>`;
  }
  const bcLin = acc => ((S.bco && S.bco.movs) || []).filter(m => m.account_id === acc).map(m => ({ data: m.data, valor: m.tipo === 'saida' ? -Math.abs(+m.valor) : Math.abs(+m.valor), desc: m.descricao || '', tx: m.tx_id }));
  async function conferirBanco(acc) {
    const b = (S.bco.contas || []).find(x => x.account_id === acc), conta = b && bcConta(b); if (!conta) return;
    const lin = bcLin(acc);
    if (!lin.length) return;
    await montarImp(conta, lin, `${bcBanco(b)} (direto do banco)`, 'banco'); S.imp.banco = true; render(); window.scrollTo(0, 0);
  }
  // ---------- compras do cartão vindas do banco ----------
  // Cada compra vira despesa a pagar no vencimento da fatura (igual a lançar no cartão pelo +).
  // Pagamento de fatura nunca vira lançamento. Dólar entra em reais, já com o IOF junto.
  const bcMovsCartao = acc => ((S.bco && S.bco.cmovs) || []).filter(m => m.account_id === acc && !(m.dados && m.dados.sumiu));
  function bcCartao(b) {
    const L = listaCartoes(), lig = (S.bco && S.bco.lig) || {};
    if (b.account_id in lig) return L.find(c => c.etiqueta === lig[b.account_id]) || null;
    const nb = semAcento(bcBanco(b) + ' ' + (b.nome || ''));
    return L.find(c => c.final && b.final && c.final === b.final) || L.find(c => !c.final && semAcento(c.nome).length > 3 && nb.includes(semAcento(c.nome))) || null;
  }
  const CIDADES_FATURA = /(belo ho(rizont?e?)?|nova lima|sao paulo|rio de jane?i?r?o?|osasco|guarulhos|brasilia|curitiba|porto alegre|salvador|recife|fortaleza|campinas|contagem|barueri|votorantim|atibaia|san francisco|singapore|dublin)\s*$/i;
  function nomeCompra(d) {
    let x = String(d || '').replace(/\s+/g, ' ').replace(/\s*\(?\d{1,2}\/\d{1,2}\)?$/, '').trim();
    if (/^mercado ?livre/i.test(x)) return 'Mercado Livre'; if (/^apple\.com/i.test(x)) return 'Apple';
    const sem = x.replace(/(BRA?|USA|SGP|IRL)$/, ''); x = CIDADES_FATURA.test(sem) ? sem.replace(CIDADES_FATURA, '') : x.replace(/(BRA|USA|SGP|IRL)$/, '');
    x = x.replace(/^IFD\s*\*\s*/i, 'iFood ').replace(/^SHOPEE\s*\*\s*/i, 'Shopee ').replace(/^(MP|MEP|INFPAY|PAG|EC|PG)\s*\*\s*|^INFPAY /i, '').replace(/([a-zà-ú])([A-ZÀ-Ú][a-zà-ú])/g, (m, a, b, i, t) => /^iF/.test(t.slice(i, i + 2)) ? m : a + ' ' + b).trim();
    return x.split(' ').map((w, i) => w.length > 2 && w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : /^(DE|DO|DA|E)$/.test(w) && i ? w.toLowerCase() : w).join(' ') || String(d || '');
  }
  const diasEntre = (a, b) => Math.abs((parseYmd(a) - parseYmd(b)) / 864e5);
  // data da compra anotada no lançamento ("Compra em 05/12", "Compra 16/12", "Compra de 31/10/2026")
  function compraDe(l) {
    const m = /compra(?:\s+(?:em|de|dia))?\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/i.exec(l.observacao || ''); if (!m) return null;
    const md = `-${pad(+m[2])}-${pad(+m[1])}`; if (m[3]) return m[3] + md;
    const y = +l.data.slice(0, 4); return (y + md <= l.data ? y : y - 1) + md;
  }
  // dia da compra no cartão: o que está na anotação ou o que veio na fatura importada; null = o lançamento não diz
  function diaCompra(l) {
    const h = /^cartao-[^:]+:[^:]+:(\d{4}-\d{2}-\d{2})/.exec(l.hash_importacao || ''), p = /parcela com data de (\d{2})\/(\d{2})\/(\d{4})/i.exec(l.observacao || '');
    return compraDe(l) || (h && h[1]) || (p && `${p[3]}-${p[2]}-${p[1]}`) || null;
  }
  // ---------- data do gasto (v2.48) ----------
  // Categorias, Diversão e Orçamento contam a compra no cartão no dia em que foi feita (parcelada: uma parcela por mês, a partir do mês da compra).
  // Saldo, A pagar, Cartões e previsão continuam pela data do lançamento, que é o vencimento da fatura.
  const somaMeses = (d, n) => { const mm = addMeses(d.slice(0, 7), n), fim = mesRange(mm).fim; return mm + '-' + (d.slice(8) > fim.slice(8) ? fim.slice(8) : d.slice(8)); };
  function usoDe(l) {
    if (l.tipo === 'transferencia' || !tagCartao(l)) return l.data;
    const antes = somaMeses(l.data, -1);
    if ((l.etiquetas || []).includes('fatura-paga')) return antes; // fatura antiga em um valor só: são compras do mês anterior
    const pb = /parcela com data de (\d{2})\/(\d{2})\/(\d{4})/i.exec(l.observacao || ''), c = compraDe(l); let d;
    if (pb) d = `${pb[3]}-${pb[2]}-${pb[1]}`;
    else if (c) {
      const n = parcelaDe(l.descricao) || parcelaDe(l.observacao); d = n ? somaMeses(c, +n.split('/')[0] - 1) : c;
      while (d > l.data) d = somaMeses(d, -12); // compra anotada sem o ano, de mais de um ano atrás
    } else { // assinatura sem a data anotada: o ciclo da fatura é o do mês anterior
      const dia = /\(compra dia (\d{1,2})\)/i.exec(l.descricao || ''); d = dia ? antes.slice(0, 8) + pad(Math.min(+dia[1], +mesRange(antes.slice(0, 7)).fim.slice(8))) : antes;
    }
    return d > l.data ? l.data : d;
  }
  // cópia do lançamento na data do gasto; `_o` é o original (o que se edita) e `venc` a data em que o dinheiro sai
  const comUso = l => { if (l.tipo === 'transferencia' || !tagCartao(l)) return l; const d = usoDe(l); return { ...l, data: d, venc: l.data, _o: l, pago: l.pago || d <= hoje() }; };
  // gastos de um mês pela data do gasto; null = ainda não carregou
  function usoDoMes(mm) {
    const H = S.pcHist;
    if (H && H.lista && mm <= H.ate && mm >= addMeses(H.ate, -6)) return H.lista.filter(l => mesDe(l.data) === mm);
    return mm === mesDe(hoje()) && S.usoAtual ? S.usoAtual : null;
  }
  const parcelaDe = t => { const m = /parcela (\d{1,2})\/(\d{1,2})/i.exec(t || ''); return m ? `${+m[1]}/${+m[2]}` : null; };
  // situação, no app, da fatura que vence em `venc`: lançada num valor só, já paga, vencida ou aberta
  function faturaNoApp(c, venc, lanc) {
    const ini = fechamentoDe(c, venc), fim = addDays(venc, 10), g = lanc.filter(l => tagCartao(l) === c.etiqueta && l.data >= ini && l.data <= fim);
    if (g.some(l => (l.etiquetas || []).includes('fatura-paga'))) return { st: 'fechada', data: venc };
    if (g.length && g.every(l => l.pago)) return { st: 'paga', data: g[0].data };
    return { st: venc < hoje() ? 'vencida' : 'aberta', data: venc };
  }
  async function casarCartao(c, movs) {
    movs = movs.filter(m => m.conferido !== 'ignorado'); if (!movs.length) return [];
    // 1) dólar + IOF viram uma compra só, em reais
    const iofs = movs.filter(m => m.tipo === 'saida' && /^iof internacional - /i.test(m.descricao || '')), usado = new Set();
    const rows = [];
    movs.forEach(m => {
      if (iofs.includes(m)) return;
      const d = m.dados || {}, r = { txs: [m.tx_id], data: m.data, desc: nomeCompra(m.descricao), orig: m.descricao || '', conferido: m.conferido, tipo: m.tipo === 'saida' ? 'despesa' : 'receita', cat_banco: m.categoria_banco || '' };
      const iof = m.tipo === 'saida' && iofs.find(i => !usado.has(i) && diasEntre(i.data, m.data) <= 1 && i.descricao.replace(/^iof internacional - /i, '') === m.descricao);
      let v = d.valor_real != null ? Math.abs(+d.valor_real) : +m.valor;
      if (iof) { usado.add(iof); r.txs.push(iof.tx_id); r.ext = true; if (d.valor_real == null) { v = +iof.valor / 0.035; r.aprox = true; } v += +iof.valor; }
      else if (d.moeda && d.moeda !== 'BRL') { r.ext = true; r.aprox = d.valor_real == null; }
      r.valor = Math.round(v * 100) / 100 * (r.tipo === 'despesa' ? -1 : 1);
      const n = d.parcela && d.parcelas > 1 ? [d.parcela, d.parcelas] : null; r.parc = n ? `${+n[0]}/${+n[1]}` : null;
      r.venc = vencDaCompra(c, m.data); rows.push(r);
    });
    iofs.filter(i => !usado.has(i)).forEach(i => rows.push({ txs: [i.tx_id], data: i.data, desc: 'IOF ' + nomeCompra(i.descricao.replace(/^iof internacional - /i, '')), orig: i.descricao, conferido: i.conferido, tipo: 'despesa', cat_banco: '', valor: -i.valor, parc: null, venc: vencDaCompra(c, i.data) }));
    rows.sort((a, b) => a.data.localeCompare(b.data));
    const lanc = (await api.lanc.range(addDays(rows[0].data, -45), addDays(rows[rows.length - 1].data, 75))).filter(l => l.tipo !== 'transferencia' && !/^DUPLICADO:/i.test(l.observacao || ''));
    const meus = lanc.filter(l => tagCartao(l) === c.etiqueta && !(l.etiquetas || []).includes('fatura-paga')).map(l => ({ l, compra: compraDe(l), parc: parcelaDe(l.descricao) || parcelaDe(l.observacao) }));
    // 2) pagamento da fatura não é gasto
    rows.forEach(r => { if (r.tipo === 'receita' && (/^pagamento|^pagto|^pgto/i.test(r.orig.trim()) || /credit card payment/i.test(r.cat_banco))) { r.st = 'fora'; r.motivo = 'pagamento da fatura: não vira lançamento, para não contar duas vezes'; } });
    // 3) casa com o que já está no app: mesmo valor e mesma parcela, ou compra na mesma data (até 3 dias), ou mesma fatura quando o app não sabe a data
    const pares = [];
    rows.filter(r => !r.st).forEach(r => {
      const vs = [...new Set([r.venc, vencDaCompra(c, addDays(r.data, -3)), vencDaCompra(c, addDays(r.data, 3))])];
      meus.forEach(e => {
        if (e.l.tipo !== r.tipo || Math.abs(+e.l.valor - Math.abs(r.valor)) > (r.aprox ? 0.3 : 0.015)) return;
        let nota = null;
        if (r.parc || e.parc) { if (r.parc && r.parc === e.parc) nota = diasEntre(e.l.data, r.venc) <= 45 ? diasEntre(e.l.data, r.venc) / 100 : null; }
        else if (e.compra) { const d = diasEntre(e.compra, r.data); if (d <= 3) nota = 1 + d; }
        if (nota == null && !(r.parc && e.parc) && (!e.compra || e.parc || r.parc)) { const k = vs.findIndex(v => e.l.data >= fechamentoDe(c, v) && e.l.data <= addDays(v, 10)); if (k >= 0) nota = 10 + k; }
        if (nota != null) { const t = tokens(e.l.descricao); pares.push({ r, e, nota: nota - (tokens(r.desc).some(w => t.includes(w)) ? 0.5 : 0) }); }
      });
    });
    pares.sort((a, b) => a.nota - b.nota).forEach(({ r, e }) => { if (r.st || e.usado) return; e.usado = true; r.st = 'ja'; r.ls = [e.l]; r.lanc = e.l; r.partes = 1; });
    // 4) o que sobrou é novo, a não ser que a fatura já esteja no app num valor só ou seja de antes do início
    const c0 = (contaMap()[c.conta_id] || {}).data_saldo_inicial || null, livres = lanc.filter(l => !meus.some(e => e.l === l && e.usado));
    rows.filter(r => !r.st).forEach(r => {
      const f = faturaNoApp(c, r.venc, lanc);
      if (f.st === 'fechada') { r.st = 'fora'; r.motivo = `a fatura de ${fmtCurto(r.venc)} já está no app num valor só`; return; }
      if (c0 && r.venc < c0) { r.st = 'fora'; r.motivo = `fatura de antes do início da conta no app (${fmtCurto(c0)})`; return; }
      r.st = 'novo'; r.fat = f; r.ok = f.st === 'aberta' && !(r.aprox && !r.txs[1]);
      const tk = tokens(r.desc).filter(w => w.length > 3);
      const par = livres.find(l => l.tipo === r.tipo && Math.abs(+l.valor - Math.abs(r.valor)) < 0.02 && diasEntre(compraDe(l) || l.data, r.data) <= 4 && !(l.etiquetas || []).includes('fatura-paga'))
        || (!r.parc && meus.filter(e => !e.usado && e.l.tipo === r.tipo && !e.parc && (e.compra ? diasEntre(e.compra, r.data) <= 3 : diasEntre(e.l.data, r.venc) <= 10)).map(e => e.l).find(l => { const t = tokens(l.descricao); return tk.some(w => t.includes(w)); }));
      if (par) { r.par = par; r.ok = false; }
      const fech = [r.data, addDays(r.data, 2), addDays(r.data, -2)].map(d => vencDaCompra(c, d)); r.perto = fech.some(v => v !== r.venc);
      const m = catMap(), neutra = id => { const k = m[id]; return !k || topCat(k, m).tipo === 'neutro'; };
      const hist = d => { const g = sugerir(d, r.tipo); return g && !neutra(g.categoria_id) ? g : null; }, s1 = hist(r.desc), s2 = s1 && s1.fonte === 'historico' ? null : hist(tokens(r.desc).slice(0, 2).join(' '));
      const g = s2 && s2.fonte === 'historico' ? s2 : s1 || s2; r.cat = g ? g.categoria_id : null;
    });
    // o que já foi conferido só serve para reservar o par certo
    return rows.filter(r => !r.conferido).map((r, i) => ({ ...r, i, tx: r.txs }));
  }
  async function conferirCartao(acc) {
    const b = (S.bco.contas || []).find(x => x.account_id === acc), c = b && bcCartao(b); if (!c) return;
    const movs = bcMovsCartao(acc), rows = await casarCartao(c, movs); if (!rows.length) return;
    const ds = movs.map(m => m.data).sort();
    S.imp = { conta: c.conta_id, nome: `Cartão ${c.nome} (direto do banco)`, tipo: 'banco', rows, banco: true, cartao: c, lanc: await api.lanc.range(addDays(ds[0], -75), addDays(ds[ds.length - 1], 110)) };
    render(); window.scrollTo(0, 0);
  }
  const vencVizinhos = (c, v) => [-1, 0, 1].map(k => diaNoMes(addMeses(v.slice(0, 7), k), c.dia_vencimento));
  function mountImportar() {
    if (!S.imp && api.banco && !(S.bco && (S.bco.ok || S.bco.busy))) carregarBanco();
    $$('[data-bcl]').forEach(x => x.onchange = async () => { try { await api.banco.ligar(x.dataset.bcl, x.value); const b = (S.bco.contas || []).find(c => c.account_id === x.dataset.bcl); if (b) b.conta_id = x.value || null; S.bco.ok = false; carregarBanco(); toast('Conta ligada'); } catch (e) { toast('Erro: ' + e.message); } });
    const sc = $('#imp-conta'); if (sc) sc.onchange = () => { S.impConta = sc.value; };
    const f = $('#imp-arq'); if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; const conta = (sc && sc.value) || S.impConta;
      try { toast('Lendo o arquivo…'); const { lin, tipo } = await lerArquivoImp(file); await montarImp(conta, lin, file.name, tipo); render(); window.scrollTo(0, 0); } catch (e) { toast('Não consegui ler: ' + e.message); } };
    $$('[data-ick]').forEach(x => x.onchange = () => { const r = S.imp.rows[+x.dataset.ick]; r.ok = x.checked; render(); });
    $$('[data-iven]').forEach(x => x.onchange = () => { const I = S.imp, r = I.rows[+x.dataset.iven]; r.venc = x.value; r.fat = faturaNoApp(I.cartao, r.venc, I.lanc); r.perto = false; if (r.fat.st === 'fechada') r.ok = false; render(); });
    $$('[data-bcc]').forEach(x => x.onchange = async () => { try { const lig = { ...((S.bco && S.bco.lig) || {}), [x.dataset.bcc]: x.value }; await api.meta.set('banco_cartoes', lig); S.bco.lig = lig; S.bco.ok = false; carregarBanco(); toast(x.value ? 'Cartão ligado' : 'Cartão desligado'); } catch (e) { toast('Erro: ' + e.message); } });
    $$('[data-icat]').forEach(x => x.onchange = () => { S.imp.rows[+x.dataset.icat].cat = x.value || null; });
  }
  async function salvarImp(btn) {
    const I = S.imp; if (!I) return; btn.disabled = true; btn.textContent = 'Salvando…';
    const lote = 'imp-' + new Date().toISOString().replace(/\D/g, '').slice(0, 12), criados = [], pagos = [];
    try {
      for (const r of I.rows.filter(r => r.ok && (I.cartao || r.data <= hoje()))) {
        if (I.cartao) {
          const c = I.cartao, paga = r.fat.st === 'paga', cat = r.cat || (r.tipo === 'despesa' ? (S.cats.find(x => x.nome === 'A classificar' && !x.pai_id) || {}).id : null) || null;
          const n = await api.lanc.save({ tipo: r.tipo, valor: Math.round(Math.abs(r.valor) * 100) / 100, data: paga ? r.fat.data : r.venc, descricao: r.desc + (r.parc ? ` (parcela ${r.parc})` : ''), observacao: `${r.parc ? 'Parcela com data de' : 'Compra em'} ${r.data.split('-').reverse().join('/')} · veio do banco: ${r.orig}`, conta_id: c.conta_id, conta_destino_id: null, categoria_id: cat, pago: paga, origem: 'manual', etiquetas: [lote, c.etiqueta].concat(cat && obraIds().has(cat) ? ['obra'] : []) }); criados.push(n.id); r.salvo = true; }
        else if (r.st === 'novo') { const n = await api.lanc.save({ tipo: r.tipo, valor: Math.round(Math.abs(r.valor) * 100) / 100, data: r.data, descricao: r.desc || null, conta_id: I.conta, conta_destino_id: null, categoria_id: r.cat || null, pago: true, origem: 'importacao', etiquetas: [lote] }); criados.push(n.id); }
        else if (r.st === 'prev') { for (const l of (r.ls || [r.lanc]).filter(l => !l.pago)) { pagos.push({ id: l.id, data: l.data }); await api.lanc.save({ id: l.id, pago: true, data: r.partes > 1 ? l.data : r.data }); } }
      }
    } catch (e) { toast('Erro: ' + e.message); }
    const reg = { lote, conta: I.conta, ...(I.cartao ? { cartao: I.cartao.nome } : {}), data: hoje(), n: criados.length, ids: criados, pagos };
    if (I.banco && api.banco) { const tx = k => I.rows.filter(r => k(r) && (I.cartao || r.data <= hoje())).flatMap(r => r.tx).filter(Boolean); // agendado volta a aparecer quando cair
      const lanc = tx(r => r.ok && r.st !== 'ja' && (!I.cartao || r.salvo)), ja = tx(r => r.st === 'ja'), ign = tx(r => !r.ok && r.st !== 'ja' && r.st !== 'prev');
      try { await api.banco.marcar(lanc, 'lancado'); await api.banco.marcar(ja, 'ja_existe'); await api.banco.marcar(ign, 'ignorado'); } catch (e) {}
      reg.tx = lanc.concat(ja, ign); if (S.bco) S.bco.ok = false; }
    S.imports = (S.imports || []).concat([reg]).slice(-10); try { await api.meta.set('importacoes', S.imports); } catch (e) {}
    S.imp = null; await refresh(); render();
    toast(`${criados.length} lançamento${criados.length !== 1 ? 's' : ''} importado${criados.length !== 1 ? 's' : ''}${pagos.length ? ` · ${pagos.length} marcado${pagos.length > 1 ? 's' : ''} pago` : ''}`, 'Desfazer', () => desfazerImp(lote));
  }
  async function desfazerImp(lote) {
    const u = (S.imports || []).find(x => x.lote === lote); if (!u || u.desfeito) return;
    try { for (const id of u.ids || []) await api.lanc.remove(id); for (const p of u.pagos || []) await api.lanc.save({ id: p.id, pago: false, data: p.data }); if (u.tx && api.banco) { await api.banco.marcar(u.tx, null); if (S.bco) S.bco.ok = false; } } catch (e) { toast('Erro: ' + e.message); return; }
    u.desfeito = true; try { await api.meta.set('importacoes', S.imports); } catch (e) {}
    await refresh(); render(); toast('Importação desfeita');
  }
  async function salvarRegras(lista, msg) { const antes = (S.regras || []).slice(); try { await api.meta.set('regras', lista); S.regras = lista; render(); toast(msg, 'Desfazer', async () => { await api.meta.set('regras', antes); S.regras = antes; render(); }); } catch (e) { toast('Erro: ' + e.message); } }
  const chaveRegra = d => semAcento(d).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !/^(pix|ted|doc|pag|pagto|compra|deb|cred|transf|enviado|recebido|cartao|elo|visa|master)$/.test(w)).slice(0, 1).join(' ');
  function novaRegra(texto = '', cat = '') {
    openSheet(`<h2><span>📌 Regra de categoria</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="field-label">Quando a descrição tiver</div><input class="input" id="rg-t" value="${esc(texto)}" placeholder="ex.: ifood">
      <div class="field-label" style="margin-top:10px">Usar a categoria</div><select class="input" id="rg-c"><option value="">Escolha…</option>${catOptions(cat, 'despesa')}${catOptions(cat, 'receita')}</select>
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar regra</button>`, body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'salvar') { const t = $('#rg-t', body).value.trim(), c = $('#rg-c', body).value; if (t.length < 3 || !c) { toast('Escreva o texto (3 letras ou mais) e escolha a categoria'); return; }
          closeSheet(); const l = (S.regras || []).filter(r => semAcento(r.t) !== semAcento(t)).concat([{ t, c }]);
          if (S.imp) S.imp.rows.forEach(r => { if (r.st === 'novo' && (' ' + semAcento(r.desc) + ' ').includes(semAcento(t))) r.cat = c; });
          await salvarRegras(l, `Regra salva: “${t}” vira ${(catMap()[c] || {}).nome || ''}`); }
      };
    });
  }

  // =====================================================================
  // ORÇAMENTO: limite por categoria no mês (só o pessoal); meta "orcamento" = { lim: { catId: valor } }
  // =====================================================================
  const orcLim = () => (S.orc && S.orc.lim) || {};
  function orcStatus() {
    const L = orcLim(), m = catMap(); if (!Object.keys(L).length) return [];
    let cs = []; try { cs = catsDoMes({ modo: 'pessoal' }); } catch (e) {}
    const by = Object.fromEntries(cs.filter(x => x.id).map(x => [x.id, x]));
    const sub = {};
    Object.keys(L).filter(id => m[id] && m[id].pai_id).forEach(id => sub[id] = { v: 0, falta: 0 });
    if (Object.keys(sub).length) { const ids = obraIds(), cm = contaMap(); (S.usoAtual || []).forEach(l => { const x = sub[l.categoria_id]; if (!x) return; const k = classeMes(l, m, ids, cm); if (k.fora || k.lado !== 'sai') return; l.pago ? x.v += +l.valor : x.falta += +l.valor; }); }
    return Object.entries(L).filter(([id, v]) => +v > 0 && m[id]).map(([id, lim]) => {
      const c = m[id], x = sub[id] || by[id] || { v: 0, falta: 0 };
      return { id, nome: c.pai_id ? c.nome.replace(/, bares e lanchonetes$/, '') : c.nome, sub: !!c.pai_id, icone: c.icone || '🏷️', cor: c.cor || '#64748b', lim: +lim, gasto: x.v, falta: x.falta, pct: x.v / lim, pctTot: (x.v + x.falta) / lim };
    }).sort((a, b) => b.pct - a.pct);
  }
  function avisoOrcamento() {
    const o = orcStatus().filter(x => x.pct >= 0.8); if (!o.length) return '';
    const t = o[0], est = t.pct >= 1;
    return `<button class="pl-aviso ${est ? '' : 'amber'}" data-go="orcamento">${est ? '🚨' : '⚠️'} ${esc(t.nome)} ${est ? 'passou do orçamento' : `já usou ${Math.round(t.pct * 100)}% do orçamento`}${o.length > 1 ? ` · +${o.length - 1}` : ''} ›</button>`;
  }
  // média dos últimos 3 meses fechados, por categoria principal (mesma conta do Resumo do mês)
  async function mediaCategorias() {
    if (S.orcMedia) return S.orcMedia;
    const m0 = mesDe(hoje()), meses = [1, 2, 3].map(i => addMeses(m0, -i)), soma = {};
    const H = await carregarHist(m0);
    for (const mm of meses) { const R = resumoMes(H.filter(l => mesDe(l.data) === mm)); Object.entries(R.todo.cat.sai).forEach(([k, x]) => { soma[k] = (soma[k] || 0) + (x.v || 0); }); }
    S.orcMedia = Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, v / 3]));
    return S.orcMedia;
  }
  const arred = v => Math.max(10, Math.ceil(v / 10) * 10);
  async function salvarOrc(lim, msg) {
    const antes = { ...orcLim() }, novo = { lim, atualizado: hoje() };
    try { await api.meta.set('orcamento', novo); S.orc = novo; render(); toast(msg, 'Desfazer', async () => { const v = { lim: antes, atualizado: hoje() }; await api.meta.set('orcamento', v); S.orc = v; render(); toast('Desfeito'); }); } catch (e) { toast('Erro: ' + e.message); }
  }
  // v2.34: PREVISTO x MEDIDO com o ritmo do mês, e a comida em dois blocos (em casa x fora, iFood incluído)
  function ritmoMes() { const h = hoje(), fim = mesRange(mesDe(h)).fim, dm = +fim.slice(8), d = +h.slice(8); return { d, dm, f: d / dm }; }
  const COMIDA = {
    casa: { n: 'Mercado em casa', ic: '🛒', d: 'supermercado, padaria, açougue e bebidas', subs: ['Supermercado', 'Padaria e lanche', 'Açougue e hortifrúti', 'Bebidas'] },
    fora: { n: 'Comer fora', ic: '🛵', d: 'delivery, restaurante e café', subs: ['Restaurantes, bares e lanchonetes', 'Delivery de alimentos', 'Café'] }
  };
  function comidaLado(c) { if (!c || ehDiversao(c)) return null; for (const k in COMIDA) if (COMIDA[k].subs.includes(c.nome)) return k; if (/delivery|ifood|restaura|lanchonete/i.test(c.nome)) return 'fora'; if (/mercado|padaria|a[çc]ougue|hortifr|sacol/i.test(c.nome)) return 'casa'; return null; }
  // conta TODO gasto de comida do mês, de qualquer conta (iFood também), menos a obra. Compra no cartão conta como gasto já feito.
  function comidaStatus(lista = S.usoAtual, mm = mesDe(hoje())) {
    const m = catMap(), ids = obraIds(), L = orcLim(), { ini, fim } = mesRange(mm), R = { semDiv: 0 };
    Object.keys(COMIDA).forEach(k => R[k] = { k, ...COMIDA[k], v: 0, falta: 0, subs: {}, lim: +L['g:' + k] || 0 });
    [...new Map((lista || []).map(l => [l.id, l])).values()].forEach(l => {
      if (l.tipo !== 'despesa' || l.data < ini || l.data > fim || isObra(l, ids)) return;
      const c = m[l.categoria_id]; if (!c) return; const k = comidaLado(c), feito = l.pago || !!tagCartao(l);
      if (!k) { if (!c.pai_id && /^alimenta/i.test(c.nome) && feito) R.semDiv += +l.valor; return; }
      const x = R[k]; if (feito) { x.v += +l.valor; x.subs[c.id] = (x.subs[c.id] || 0) + +l.valor; } else x.falta += +l.valor;
    });
    const r = ritmoMes();
    Object.keys(COMIDA).forEach(k => { const x = R[k]; x.pct = x.lim ? x.v / x.lim : 0; x.pctTot = x.lim ? (x.v + x.falta) / x.lim : 0; x.esp = x.lim * r.f; x.proj = r.d >= 3 ? x.v / r.d * r.dm : 0; });
    return R;
  }
  // texto do ritmo: compara o gasto com o que "deveria" ter ido até hoje
  function ritmoTxt(v, lim) {
    const r = ritmoMes(), esp = lim * r.f;
    if (!lim) return { t: '', cls: '' };
    if (v > lim) return { t: `Passou ${fmt(v - lim)} do previsto`, cls: 'bad' };
    if (v > esp * 1.08 + 5) return { t: `Acima do ritmo · o normal até hoje era ${fmt(esp)}`, cls: 'warn' };
    return { t: `No ritmo 👍 · o normal até hoje é ${fmt(esp)}`, cls: 'ok' };
  }
  const barRitmo = (pct, pctTot, cls, big = '') => { const f = ritmoMes().f * 100, a = Math.min(100, pct * 100);
    return `<span class="or-bar ${big}"><i class="${cls}" style="width:${a}%"></i><i class="fut" style="width:${Math.max(0, Math.min(100, pctTot * 100) - a)}%"></i><b class="or-rt" style="left:${f}%"></b></span>`; };
  function comidaBlocos(R = comidaStatus(), curto = false) {
    const m = catMap();
    const um = x => { const rt = ritmoTxt(x.v, x.lim), cls = !x.lim ? 'ok' : x.pct >= 1 ? 'bad' : rt.cls === 'warn' ? 'warn' : 'ok';
      const subs = Object.entries(x.subs).sort((a, b) => b[1] - a[1]).map(([id, v]) => `<span>${esc((m[id] || {}).icone || '')} ${esc(((m[id] || {}).nome || '').replace(/, bares e lanchonetes$/, '').replace(/ de alimentos$/, ''))} <b class="num">${fmt(v)}</b></span>`).join('');
      return `<button class="or-cb" data-action="orc-grupo" data-k="${x.k}">
        <span class="or-ct"><span class="or-ci">${x.ic}</span><b>${x.n}</b></span>
        <span class="or-pm"><span><small>Previsto</small><b class="num">${x.lim ? fmt(x.lim) : '—'}</b></span><span><small>Gasto</small><b class="num ${cls === 'bad' ? 'neg' : ''}">${fmt(x.v)}</b></span></span>
        ${x.lim ? barRitmo(x.pct, x.pctTot, cls) : ''}
        <small class="or-rtx ${rt.cls}">${x.lim ? rt.t : 'Toque para pôr quanto quer gastar no mês'}${x.lim && x.proj && x.v < x.lim ? ` · vai fechar em ${fmt(x.proj)}` : ''}</small>
        ${!curto && subs ? `<span class="or-subs">${subs}</span>` : ''}
      </button>`; };
    return `<div class="or-comida">${um(R.casa)}${um(R.fora)}</div>${!curto && R.semDiv > 0.004 ? `<div class="faint or-nota">Mais ${fmt(R.semDiv)} em “Alimentação” sem dizer se foi em casa ou fora.</div>` : ''}`;
  }
  async function mediaComida() {
    if (S.comMedia) return S.comMedia; const m0 = mesDe(hoje()), soma = { casa: 0, fora: 0 }, H = await carregarHist(m0);
    for (const mm of [1, 2, 3].map(i => addMeses(m0, -i))) { const R = comidaStatus(H, mm); soma.casa += R.casa.v + R.casa.falta; soma.fora += R.fora.v + R.fora.falta; }
    S.comMedia = { casa: soma.casa / 3, fora: soma.fora / 3 }; return S.comMedia;
  }
  async function orcGrupo(k) {
    const g = COMIDA[k]; if (!g) return; const L = orcLim(), md = await mediaComida().catch(() => null), mv = md && md[k] > 5 ? arred(md[k]) : 0;
    openSheet(`<h2><span>${g.ic} ${g.n}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">Quanto você prevê gastar por mês com ${g.n.toLowerCase()}? Junta ${esc(g.d)}, de qualquer conta, iFood também.</div>
      <input class="input num" id="orc-v" inputmode="decimal" placeholder="0,00" value="${+L['g:' + k] > 0 ? moneyInput(L['g:' + k]) : ''}" style="font-size:22px">
      ${mv ? `<button class="chip" data-act="media" style="margin:10px 0 0">Usar a média dos últimos 3 meses: ${fmt(mv)}</button>` : ''}
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar</button>
      ${+L['g:' + k] > 0 ? `<button class="btn ghost" data-act="tirar" style="margin-top:8px">Tirar o previsto</button>` : ''}`, body => {
      setTimeout(() => { const i = $('#orc-v', body); if (i) i.focus(); }, 150);
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (a === 'media') { $('#orc-v', body).value = moneyInput(mv); return; }
        const novo = { ...orcLim() };
        if (a === 'tirar') { delete novo['g:' + k]; closeSheet(); return salvarOrc(novo, `Previsto de ${g.n} tirado`); }
        if (a === 'salvar') { const v = parseMoney($('#orc-v', body).value || ''); if (!(v > 0)) { toast('Digite um valor'); return; } novo['g:' + k] = Math.round(v * 100) / 100; closeSheet(); return salvarOrc(novo, `${g.n}: previsto ${fmt(v)} por mês`); }
      };
    });
  }
  function ctEd() { if (!S.ctrlEd) { const C = ctrl(); S.ctrlEd = { nome: S.controle ? C.nome : (usaObraHa() ? 'Caixa da obra' : ''), curto: S.controle ? (S.controle.curto || '') : '', ic: C.ic, contas: S.contas.filter(c => c.ativa && (recurso('obra') && contaObra(c.id))).map(c => c.id) }; } return S.ctrlEd; }
  function ctLer() { const E = ctEd(), n = $('#ct-nome'), c = $('#ct-curto'); if (n) E.nome = n.value.trim(); if (c) E.curto = c.value.trim(); }
  function viewControle() {
    const E = ctEd(), C = ctrl(), cat = S.controle || usaObraHa() ? ctrlCat() : null, subs = cat ? S.cats.filter(c => c.pai_id === cat.id && c.ativa !== false) : [];
    const sug = [['Caixa da obra', '🏗️'], ['Esposa', '👩'], ['Filhos', '🧒'], ['Empresa', '💼'], ['Casa', '🏠']];
    const ics = ['🏗️', '👩', '👨', '🧒', '💼', '🏠', '🐶', '🚗', '✈️', '🎓'];
    const contas = S.contas.filter(c => c.ativa);
    return `${topbar('Controle separado', 'Um dinheiro à parte, com o nome que você quiser', '', jeitoNovo() && recurso('obra') ? 'caixaobra' : 'recursos')}
      ${recado(`Serve para acompanhar um dinheiro que não é o seu do dia a dia: o caixa de uma obra, os gastos da esposa, dos filhos, de uma empresa. ${jeitoNovo() ? 'Ele fica em Projetos, com a tela dele, e não se mistura com o seu mês.' : 'Ele ganha a pílula própria no Painel: Pessoal | Nome | Tudo.'}`)}
      <div class="section-title">1. Nome</div>
      <div class="card ct-card">
        <input class="input" id="ct-nome" placeholder="Ex.: Caixa da obra, Esposa, Filhos" value="${esc(E.nome)}" maxlength="30">
        <div class="chips" style="margin-top:8px">${sug.map(([n, i]) => `<button class="chip ${E.nome === n ? 'on' : ''}" data-action="ct-sug" data-v="${n}" data-ic="${i}">${i} ${n}</button>`).join('')}</div>
        <div class="field-label" style="margin-top:12px">Nome curto na pílula (opcional)</div>
        <input class="input" id="ct-curto" placeholder="${esc(E.nome ? (/^caixa d[ao] /i.test(E.nome) ? E.nome.replace(/^caixa d[ao] /i, '').replace(/^./, x => x.toUpperCase()) : E.nome) : 'Ex.: Obra')}" value="${esc(E.curto)}" maxlength="14">
        <div class="field-label" style="margin-top:12px">Ícone</div>
        <div class="chips">${ics.map(i => `<button class="chip ${E.ic === i ? 'on' : ''}" data-action="ct-ic" data-v="${i}" style="font-size:18px">${i}</button>`).join('')}</div>
      </div>
      <div class="section-title">2. Contas e cartões que são dele</div>
      <div class="card ct-card"><div class="faint" style="font-size:12.5px;margin-bottom:6px">O saldo dele é o saldo real dessas contas. Elas saem do “Pessoal”.</div>
        ${contas.map(c => { const on = E.contas.includes(c.id); return `<button class="ct-conta" data-action="ct-conta" data-id="${c.id}">${logoConta(c, 26)}<span>${esc(c.nome)}</span><span class="switch ${on ? 'on' : ''}"></span></button>`; }).join('') || '<span class="faint">Cadastre uma conta primeiro.</span>'}
      </div>
      <div class="section-title">3. Partes (categorias dele)</div>
      <div class="card ct-card">${cat ? `<div style="font-size:13.5px;margin-bottom:6px">Os gastos com a categoria <b>${esc(cat.icone || '')} ${esc(cat.nome)}</b> contam aqui. As partes dividem esses gastos.</div>
        ${subs.length ? `<div class="ct-partes">${subs.map(c => `<span>${esc(c.icone || '•')} ${esc(c.nome)}</span>`).join('')}</div>` : '<div class="faint" style="font-size:12.5px">Ainda sem partes.</div>'}
        <button class="chip" data-action="ct-partes" style="margin-top:10px">✨ ${subs.length ? 'Completar com as partes sugeridas' : 'Criar as partes sugeridas'}</button>
        <div class="faint" style="font-size:11.5px;margin-top:6px">Sugestão para “${esc(E.nome || C.nome)}”: ${ctrlSug(E.nome || C.nome).join(', ')}. Dá para mudar em ${emMais('Categorias', 'Organizar')}.</div>`
        : `<div class="faint" style="font-size:12.5px">Ao salvar, crio a categoria “${esc(E.nome || 'com o nome escolhido')}” para os gastos dele. Depois dá para criar as partes.</div>`}
      </div>
      <button class="btn" data-action="ct-salvar" style="margin-top:16px">Salvar</button>
      <div class="faint" style="font-size:11.5px;margin:10px 4px 0;line-height:1.5">Nada é apagado nem muda de valor: só o nome e quais contas ficam à parte. Para desligar, vá em Recursos extras.</div>`;
  }
  async function salvarControle(btn) {
    ctLer(); const E = ctEd(); if (!E.nome) { toast('Dê um nome ao controle'); return; }
    btn.disabled = true;
    try {
      let cat = S.controle || usaObraHa() ? ctrlCat() : null;
      if (!cat) cat = S.cats.find(c => !c.pai_id && c.nome.toLowerCase() === E.nome.toLowerCase()) || null;
      if (!cat) { await api.cats.save({ nome: E.nome, icone: E.ic, ativa: true, tipo: 'neutro', cor: '#eab308', pai_id: null, ordem: 90 }); S.cats = await api.cats.list(); cat = S.cats.find(c => !c.pai_id && c.nome === E.nome); }
      const novo = { nome: E.nome, curto: E.curto || '', ic: E.ic, contas: [...E.contas], cat: cat ? cat.id : null };
      await api.meta.set('controle', novo); S.controle = novo; S.ctrlEd = null;
      await refresh(); toast(`${E.ic} ${E.nome} salvo`); go('controle');
    } catch (e) { toast('Erro: ' + e.message); btn.disabled = false; }
  }
  async function criarPartes(btn) {
    ctLer(); const cat = ctrlCat(); if (!cat) { toast('Salve primeiro'); return; }
    const tem = new Set(S.cats.filter(c => c.pai_id === cat.id).map(c => c.nome.toLowerCase()));
    const faltam = ctrlSug(ctEd().nome || CX()).filter(n => !tem.has(n.toLowerCase())); if (!faltam.length) { toast('Já tem todas as partes sugeridas'); return; }
    btn.disabled = true; let o = 0;
    try { for (const n of faltam) await api.cats.save({ nome: n, icone: ICONE_PARTE[n] || ICONE_SUB[n] || cat.icone || '•', ativa: true, tipo: cat.tipo, cor: cat.cor, pai_id: cat.id, ordem: ++o }); S.cats = await api.cats.list(); toast(`${faltam.length} parte${faltam.length > 1 ? 's' : ''} criada${faltam.length > 1 ? 's' : ''}`); render(); }
    catch (e) { toast('Erro: ' + e.message); btn.disabled = false; }
  }
  // orçamento do controle: gasto do mês por parte (subcategoria), com previsto (lim "x:id") e ritmo
  function ctrlGastos(lista = S.usoAtual, mm = mesDe(hoje())) {
    const cat = ctrlCat(); if (!cat) return null; const ids = obraIds(), { ini, fim } = mesRange(mm), by = {};
    [...new Map((lista || []).map(l => [l.id, l])).values()].forEach(l => {
      if (l.tipo !== 'despesa' || isAjuste(l) || !isObra(l, ids) || l.data < ini || l.data > fim) return;
      const k = l.categoria_id === cat.id ? '_' : l.categoria_id, x = by[k] || (by[k] = { v: 0, falta: 0, n: 0 });
      (l.pago || tagCartao(l)) ? x.v += +l.valor : x.falta += +l.valor; x.n++;
    });
    return { cat, by, subs: S.cats.filter(c => c.pai_id === cat.id && c.ativa !== false) };
  }
  function orcCtrlHtml() {
    const G = ctrlGastos(), mesN = nomeMes(mesDe(hoje())).split(' ')[0], L = orcLim();
    if (!G) return `<div class="card empty" style="padding:20px">Configure o controle primeiro.<br><br><button class="btn" data-go="controle">Configurar</button></div>`;
    const linhas = G.subs.map(c => ({ c, x: G.by[c.id] || { v: 0, falta: 0, n: 0 }, lim: +L['x:' + c.id] || 0 })).sort((a, b) => (b.x.v + b.x.falta) - (a.x.v + a.x.falta));
    const sem = G.by._ || { v: 0, falta: 0, n: 0 };
    const tg = Object.values(G.by).reduce((t, x) => t + x.v, 0), tf = Object.values(G.by).reduce((t, x) => t + x.falta, 0), tl = linhas.reduce((t, x) => t + x.lim, 0);
    const linha = ({ c, x, lim }) => { const rt = ritmoTxt(x.v, lim), pct = lim ? x.v / lim : 0, cls = !lim ? 'ok' : pct >= 1 ? 'bad' : rt.cls === 'warn' ? 'warn' : 'ok';
      return `<button class="or-l" data-action="orc-ctrl" data-id="${c.id}"><span class="pr-ic" style="background:${(c.cor || '#eab308')}22">${esc(c.icone || '•')}</span>
        <span class="or-m"><span class="or-t"><b>${esc(c.nome)}</b><em class="num">${fmt(x.v)}${lim ? ` <small>de ${fmt(lim)}</small>` : ''}</em></span>
        ${lim ? barRitmo(pct, (x.v + x.falta) / lim, cls) : ''}
        <small class="${lim ? rt.cls : ''}">${lim ? rt.t : `${x.n ? `${x.n} lançamento${x.n > 1 ? 's' : ''} · ` : ''}toque para pôr o previsto`}${x.falta > 0.004 ? ` · ${fmt(x.falta)} ainda vai sair` : ''}</small></span></button>`; };
    return `<section class="hero or-hero">
        <div class="label">${CXi()} Gasto de ${esc(CX())} em ${mesN}</div>
        <div class="big num">${fmt(tg)}</div>
        ${tl ? barRitmo(tg / tl, (tg + tf) / tl, tg > tl ? 'bad' : 'ok', 'big') : ''}
        <div class="forecast" style="display:block"><span>${tl ? `Previsto ${fmt(tl)} · ` : ''}${tf > 0.004 ? `mais ${fmt(tf)} a pagar · ` : ''}${G.subs.length} parte${G.subs.length !== 1 ? 's' : ''}</span></div>
      </section>
      ${sem.v + sem.falta > 0.004 ? `<div class="card or-sem"><b>📦 Sem dividir: <span class="num">${fmt(sem.v + sem.falta)}</span></b><small>${sem.n} lançamento${sem.n > 1 ? 's' : ''} só com “${esc(G.cat.nome)}”, sem dizer a parte. Para dividir, abra o lançamento em Lançamentos e escolha a parte.</small></div>` : ''}
      <div class="section-title">Por parte</div>
      ${linhas.length ? `<div class="card or-lista">${linhas.map(linha).join('')}</div>` : `<div class="card" style="font-size:13.5px">Ainda não tem partes para dividir os gastos.<br><button class="chip" data-go="controle" style="margin-top:10px">✨ Criar as partes</button></div>`}
      <div class="faint" style="font-size:11.5px;margin:12px 4px 0;line-height:1.5">Conta os gastos com a categoria ${esc(G.cat.nome)} e suas partes, de qualquer conta. Compra no cartão conta no dia em que foi feita. Não muda o saldo de nada. O risquinho na barra mostra até onde o gasto deveria ir hoje.</div>`;
  }
  function orcCtrlEditar(id) {
    const c = catMap()[id]; if (!c) return; const L = orcLim(), k = 'x:' + id;
    openSheet(`<h2><span>${esc(c.icone || '')} ${esc(c.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">Quanto você prevê gastar por mês com ${esc(c.nome.toLowerCase())} em ${esc(CX())}?</div>
      <input class="input num" id="orc-v" inputmode="decimal" placeholder="0,00" value="${+L[k] > 0 ? moneyInput(L[k]) : ''}" style="font-size:22px">
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar</button>
      ${+L[k] > 0 ? `<button class="btn ghost" data-act="tirar" style="margin-top:8px">Tirar o previsto</button>` : ''}`, body => {
      setTimeout(() => { const i = $('#orc-v', body); if (i) i.focus(); }, 150);
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        const novo = { ...orcLim() };
        if (a === 'tirar') { delete novo[k]; closeSheet(); return salvarOrc(novo, `Previsto de ${c.nome} tirado`); }
        if (a === 'salvar') { const v = parseMoney($('#orc-v', body).value || ''); if (!(v > 0)) { toast('Digite um valor'); return; } novo[k] = Math.round(v * 100) / 100; closeSheet(); return salvarOrc(novo, `${c.nome}: previsto ${fmt(v)}`); }
      };
    });
  }
  function viewOrcamento() {
    const o = orcStatus(), m = catMap(), L = orcLim(), mesN = nomeMes(mesDe(hoje())).split(' ')[0];
    if (!S.orcMedia && !S.orcMediaLoad) { S.orcMediaLoad = true; mediaCategorias().then(() => { if (S.view === 'orcamento') render(); }); }
    const md = S.orcMedia || {};
    const top = topbar('Orçamento', `Previsto x gasto em ${mesN}`, '', 'mais');
    const ladoSeg = recurso('obra') && !jeitoNovo() ? `<div class="pl-modos">${[['pessoal', 'Pessoal'], ['ctrl', esc(CXc())]].map(([k, n]) => `<button class="${(S.orcLado || 'pessoal') === k ? 'on' : ''}" data-action="orc-lado" data-l="${k}">${n}</button>`).join('')}</div>` : '';
    if (ladoSeg && S.orcLado === 'ctrl') return `${top}${ladoSeg}${orcCtrlHtml()}`;
    const rm = ritmoMes(), comida = `<div class="section-title">🍽️ Comida: em casa x fora</div>${comidaBlocos()}`;
    let semLim = []; try { semLim = catsDoMes({ modo: 'pessoal' }).filter(x => x.id && !(+L[x.id] > 0) && !/classificar/i.test(x.nome)); } catch (e) {}
    const outras = S.cats.filter(c => !c.pai_id && c.ativa !== false && c.tipo === 'despesa' && !(+L[c.id] > 0) && !semLim.some(x => x.id === c.id) && !/obra/i.test(c.nome));
    const linha = x => { const sobra = x.lim - x.gasto, cls = x.pct >= 1 ? 'bad' : x.pct >= 0.8 ? 'warn' : 'ok';
      return `<button class="or-l" data-action="orc-editar" data-id="${x.id}"><span class="pr-ic" style="background:${x.cor}22">${x.icone}</span>
        <span class="or-m"><span class="or-t"><b>${esc(x.nome)}</b><em class="num">${fmt(x.gasto)} <small>de ${fmt(x.lim)}</small></em></span>
        ${barRitmo(x.pct, x.pctTot, cls === 'ok' && ritmoTxt(x.gasto, x.lim).cls === 'warn' ? 'warn' : cls)}
        <small class="${cls}">${sobra >= 0 ? `Ainda pode gastar ${fmt(sobra)}` : `Passou ${fmt(-sobra)}`}${x.falta > 0.004 ? ` · ${fmt(x.falta)} ainda vai sair` : ''}${sobra >= 0 && ritmoTxt(x.gasto, x.lim).cls === 'warn' ? ' · <b class="warn">acima do ritmo</b>' : ''}</small></span></button>`; };
    const vazio = (c, v) => `<button class="or-l vaz" data-action="orc-editar" data-id="${c.id}"><span class="pr-ic" style="background:${(c.cor || '#64748b')}22">${c.icone || '🏷️'}</span><span class="or-m"><span class="or-t"><b>${esc(c.nome)}</b>${v ? `<em class="num">${fmt(v)}</em>` : ''}</span><small>${md[c.id] ? `Média ${fmt(md[c.id])}/mês · ` : ''}toque para pôr um limite</small></span></button>`;
    if (!o.length) return `${top}
      ${ladoSeg}<div class="card or-intro"><div class="e">🎯</div><b>Escolha quanto quer gastar por mês em cada categoria.</b><br><span class="muted">O app mostra uma barrinha enchendo e avisa no Painel quando chegar perto do limite (80%) ou passar.</span>
        <button class="btn" data-action="orc-sugerir" style="margin-top:14px">✨ Sugerir pela média dos últimos 3 meses</button>
        <span class="faint" style="display:block;margin-top:8px;font-size:12px">Ou toque numa categoria aqui embaixo para pôr o limite na mão.</span></div>
      ${comida}
      ${semLim.length ? `<div class="section-title">Onde você já gastou em ${mesN}</div><div class="card or-lista">${semLim.map(c => vazio(c, c.v + c.falta)).join('')}</div>` : ''}
      ${outras.length ? `<div class="section-title">Outras categorias</div><div class="card or-lista">${outras.map(c => vazio(c, 0)).join('')}</div>` : ''}`;
    const tl = o.reduce((t, x) => t + x.lim, 0), tg = o.reduce((t, x) => t + x.gasto, 0), tf = o.reduce((t, x) => t + x.falta, 0), pc = tg / tl;
    return `${top}
      ${MER ? ((() => { const C = comidaStatus(), cp = [C.casa, C.fora].find(x => x.lim && x.v > x.lim); return cp && !o.some(x => x.pct >= 1) ? recado(`<b>${esc(cp.n)} passou ${fmt(cp.v - cp.lim)}</b> do previsto. Segura o Bichim até o fim do mês?`, 'seria') : ''; })() || (o.some(x => x.pct >= 1) ? recado(`<b>${esc(o[0].nome)} passou ${fmt(o[0].gasto - o[0].lim)}</b> do limite. Dá para compensar em outra categoria?`, 'seria') : o.some(x => x.pct >= 0.8) ? recado(`<b>${esc(o[0].nome)}</b> já está perto do limite. Olho nele!`, 'seria') : recado('Tudo dentro do orçamento até agora. Continue assim!'))) : ''}
      ${ladoSeg}<section class="hero or-hero">
        <div class="label">🎯 Gasto x previsto em ${mesN}</div>
        <div class="big num">${Math.round(pc * 100)}%</div>
        ${barRitmo(pc, (tg + tf) / tl, pc >= 1 ? 'bad' : pc >= 0.8 ? 'warn' : 'ok', 'big')}
        <div class="forecast" style="display:block"><span>${fmt(tg)} de ${fmt(tl)}${tf > 0.004 ? ` · mais ${fmt(tf)} a pagar` : ''} · dia ${rm.d} de ${rm.dm}</span></div>
      </section>
      ${comida}
      <div class="section-title">Por categoria</div>
      <div class="card or-lista">${o.map(linha).join('')}</div>
      <div class="faint or-leg"><span><i class="ok"></i>já gastou</span><span><i class="fut"></i>ainda vai sair</span><span><i class="rt"></i>onde deveria estar hoje</span></div>
      ${semLim.length ? `<div class="section-title">Sem limite, mas com gasto em ${mesN}</div><div class="card or-lista">${semLim.map(c => vazio(c, c.v + c.falta)).join('')}</div>` : ''}
      <button class="chip" data-action="orc-sugerir" style="margin:14px auto 0;display:block">✨ Sugerir limite pela média de 3 meses</button>
      <div class="faint" style="font-size:11.5px;margin:12px 4px 0;line-height:1.5">Por categoria conta só o pessoal (sem obra, sem iFood e sem transferências). Compra no cartão conta no dia em que você comprou; parcelada, uma parcela por mês. A Comida em casa x fora junta tudo, iFood também. O risquinho na barra mostra até onde o gasto deveria ir no dia de hoje. Vale para o mês corrente e recomeça todo dia 1º. Para mudar ou tirar um limite, toque na categoria.</div>`;
  }
  async function orcSugerir() {
    toast('Calculando a média…'); const md = await mediaCategorias(), m = catMap(), L = { ...orcLim() };
    let n = 0; Object.entries(md).forEach(([id, v]) => { const c = m[id]; if (!c || c.pai_id || v < 20 || +L[id] > 0 || /obra|classificar/i.test(c.nome) || c.tipo !== 'despesa') return; L[id] = arred(v); n++; });
    if (!n) { toast('Não achei categorias novas para sugerir'); return; }
    await salvarOrc(L, `Pus limite em ${n} categoria${n > 1 ? 's' : ''} pela média`);
  }
  function orcEditar(id) {
    const c = catMap()[id]; if (!c) return; const L = orcLim(), md = (S.orcMedia || {})[id], subsC = c.pai_id ? [] : S.cats.filter(x => x.pai_id === id && x.ativa);
    openSheet(`<h2><span>${c.icone || '🏷️'} ${esc(c.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">Quanto você quer gastar, no máximo, por mês nesta categoria?</div>
      <input class="input num" id="orc-v" inputmode="decimal" placeholder="0,00" value="${+L[id] > 0 ? moneyInput(L[id]) : ''}" style="font-size:22px">
      ${md ? `<button class="chip" data-act="media" style="margin:10px 0 0">Usar a média: ${fmt(arred(md))}</button>` : ''}
      ${subsC.length ? `<div class="field-label" style="margin-top:14px">Limite de cada parte (opcional)</div>${subsC.map(x => `<div class="or-sub"><span>${esc(x.icone || '')} ${esc(x.nome.replace(/, bares e lanchonetes$/, ''))}</span><input class="input num" data-sub="${x.id}" inputmode="decimal" placeholder="sem limite" value="${+L[x.id] > 0 ? moneyInput(L[x.id]) : ''}"></div>`).join('')}` : ''}
      <button class="btn" data-act="salvar" style="margin-top:14px">Salvar</button>
      ${+L[id] > 0 ? `<button class="btn ghost" data-act="tirar" style="margin-top:8px">Tirar o limite</button>` : ''}`, body => {
      setTimeout(() => { const i = $('#orc-v', body); if (i) i.focus(); }, 150);
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (a === 'media') { $('#orc-v', body).value = moneyInput(arred(md)); return; }
        const novo = { ...orcLim() };
        if (a === 'tirar') { delete novo[id]; closeSheet(); return salvarOrc(novo, `Limite de ${c.nome} tirado`); }
        if (a === 'salvar') { const v = parseMoney($('#orc-v', body).value || ''); let ns = 0;
          $$('[data-sub]', body).forEach(i => { const sv = parseMoney(i.value || ''); if (sv > 0) { novo[i.dataset.sub] = Math.round(sv * 100) / 100; ns++; } else delete novo[i.dataset.sub]; });
          if (v > 0) novo[id] = Math.round(v * 100) / 100; else if (!ns) { toast('Digite um valor'); return; } else delete novo[id];
          closeSheet(); return salvarOrc(novo, v > 0 ? `Limite de ${c.nome}: ${fmt(v)}${ns ? ` · ${ns} parte${ns > 1 ? 's' : ''}` : ''}` : `${ns} limite${ns > 1 ? 's' : ''} em ${c.nome}`); }
      };
    });
  }

  // =====================================================================
  // FGTS: saldo por empregador, guardado à parte (não é conta, não entra nos saldos)
  // =====================================================================
  const fgtsTotal = () => ((S.fgts && S.fgts.contas) || []).reduce((t, c) => t + (+c.saldo || 0), 0);
  function viewFgts() {
    const F = S.fgts || {}, cs = F.contas || [], tot = fgtsTotal(), hist = (F.hist || []).slice(-6);
    const top = topbar('FGTS', 'Fundo de garantia, por empregador', `<button class="icon-btn" data-action="fgts-editar" aria-label="Atualizar valores">✏️</button>`, 'mais');
    if (!cs.length) return `${top}<div class="card empty" style="padding:22px"><div class="e">🏦</div>Ainda não tem FGTS cadastrado.<br><br><button class="btn" data-action="fgts-editar">Cadastrar agora</button></div>`;
    const ant = hist.length > 1 ? hist[hist.length - 2] : null;
    const linhas = cs.map(c => `<div class="pos-l"><span>${esc(c.nome)}${+c.saldo ? '' : '<small>sem saldo</small>'}</span><b class="num">${fmt(+c.saldo || 0)}</b></div>`).join('');
    return `${top}
      <section class="hero">
        <div class="label">🏦 Seu FGTS (total)</div>
        <div class="big num">${fmt(tot)}</div>
        <div class="forecast" style="display:block"><span>Atualizado em ${fmtCurto(F.atualizado || hoje())}${F.atualizado ? '/' + F.atualizado.slice(0, 4) : ''}${ant ? ` · antes: ${fmt(ant.total)} em ${fmtCurto(ant.data)} (${tot - ant.total >= 0 ? '+' : '−'} ${fmt(Math.abs(tot - ant.total))})` : ''}</span></div>
      </section>
      <div class="section-title">Contas por empregador</div>
      <div class="card" style="padding:6px 14px">${linhas}
        <div class="pos-l pos-tot"><span>Total</span><b class="num pos">${fmt(tot)}</b></div></div>
      <div class="faint" style="font-size:11.5px;margin:8px 4px 0;line-height:1.5">O FGTS é seu, mas fica guardado: só dá para sacar em casos como demissão sem justa causa, compra de imóvel ou saque-aniversário. Por isso ele não entra nos saldos das contas; no Painel aparece "à parte". Para atualizar, abra o app FGTS da Caixa, veja os valores e toque no ✏️ aqui em cima.</div>`;
  }
  function editarFgts() {
    const F = S.fgts || {}; let cs = (F.contas || []).map(c => ({ ...c })); if (!cs.length) cs = [{ nome: '', saldo: 0 }];
    const html = () => `<h2><span>🏦 Atualizar FGTS</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">Copie do app FGTS da Caixa o nome do empregador e o saldo de cada conta.</div>
      ${cs.map((c, i) => `<div class="fg-l"><input class="input" data-i="${i}" data-f="nome" value="${esc(c.nome || '')}" placeholder="Empregador"><input class="input num" data-i="${i}" data-f="saldo" inputmode="decimal" value="${c.saldo ? moneyInput(c.saldo) : ''}" placeholder="0,00"><button class="icon-btn" data-act="tirar" data-i="${i}" aria-label="Tirar">✕</button></div>`).join('')}
      <button class="chip" data-act="mais" style="margin:4px 0 14px">+ Outra conta</button>
      <button class="btn" data-act="salvar">Salvar</button>`;
    const ler = body => { $$('input[data-i]', body).forEach(x => { const c = cs[+x.dataset.i]; if (!c) return; if (x.dataset.f === 'nome') c.nome = x.value.trim(); else c.saldo = x.value.trim() ? parseMoney(x.value) : 0; }); };
    openSheet(html(), body => {
      body.onclick = async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        const act = b.dataset.act;
        if (act === 'fechar') return closeSheet();
        ler(body);
        if (act === 'mais') { cs.push({ nome: '', saldo: 0 }); body.innerHTML = html(); return; }
        if (act === 'tirar') { cs.splice(+b.dataset.i, 1); if (!cs.length) cs.push({ nome: '', saldo: 0 }); body.innerHTML = html(); return; }
        if (act !== 'salvar') return;
        const contas = cs.filter(c => c.nome);
        if (!contas.length) { toast('Digite pelo menos um empregador'); return; }
        const total = Math.round(contas.reduce((t, c) => t + (+c.saldo || 0), 0) * 100) / 100, h = hoje();
        const hist = (F.hist || []).filter(x => x.data !== h).concat([{ data: h, total }]).slice(-24);
        const novo = { contas, atualizado: h, hist };
        try { await api.meta.set('fgts', novo); S.fgts = novo; closeSheet(); toast('FGTS atualizado'); render(); } catch (e) { toast('Erro: ' + e.message); }
      };
    });
  }

  // =====================================================================
  // CONSÓRCIO: só leitura, a partir da conta fixa do consórcio + dados da cota (Mais → Consórcio)
  // =====================================================================
  function consInfo() {
    const cfg = S.consCfg || {};
    const f = S.fixas.find(x => x.id === cfg.fixa_id) || S.fixas.find(x => /cons[oó]rcio/i.test(x.descricao || ''));
    if (!f) return null;
    const mt = /([\d.,]+)\s*mil/i.exec(f.descricao || '');
    const carta = +cfg.carta || (mt ? parseFloat(mt[1].replace(/\./g, '').replace(',', '.')) * 1000 : 0);
    const meses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) + 1;
    const total = +cfg.total_parcelas || (f.fim ? meses(f.inicio, f.fim) : 0);
    const lanc = S.consLanc || [];
    const pagosL = lanc.filter(l => l.pago), pagas = (+cfg.pagas_antes || 0) + pagosL.length;
    const pagoTot = (+cfg.pago_antes || 0) + pagosL.reduce((t, l) => t + +l.valor, 0);
    const faltam = Math.max(total - pagas, 0), h = hoje();
    const prox = lanc.filter(l => !l.pago).sort((a, b) => a.data.localeCompare(b.data))[0];
    let proxData = prox ? prox.data : null;
    if (!proxData && faltam) { let mm = mesDe(h); let dt = diaNoMes(mm, f.dia_vencimento); if (dt < h) dt = diaNoMes(addMeses(mm, 1), f.dia_vencimento); proxData = dt; }
    const lanceDia = +cfg.lance_dia || 0;
    let proxLance = cfg.proximo_lance && cfg.proximo_lance >= h ? cfg.proximo_lance : null;
    if (!proxLance && lanceDia) { proxLance = diaNoMes(mesDe(h), lanceDia); if (proxLance < h) proxLance = diaNoMes(addMeses(mesDe(h), 1), lanceDia); }
    return { f, cfg, carta, total, pagas, faltam, pagoTot, valor: +f.valor, faltaTot: Math.round(faltam * +f.valor * 100) / 100, proxData, proxValor: prox ? +prox.valor : +f.valor, lanceDia, proxLance,
      grupo: cfg.grupo || null, cota: cfg.cota || null, situacao: cfg.situacao || 'Em dia', bem: cfg.bem || null, reajuste: cfg.reajuste || '+5% ao ano', conta: (contaMap()[f.conta_id] || {}).nome };
  }
  async function carregarConsorcio() {
    const ci = consInfo(); if (!ci) { S.consLanc = []; return; }
    if (S._consCarregando) return; S._consCarregando = true;
    try { const xs = await api.lanc.range(addDays(ci.f.inicio, -62), ci.f.fim || '2099-12-31'); S.consLanc = xs.filter(l => l.fixa_id === ci.f.id); }
    catch (e) { S.consLanc = []; toast('Erro ao carregar o consórcio: ' + e.message); }
    S._consCarregando = false;
    if (S.view === 'consorcio' || S.view === 'mais') render();
  }
  function viewConsorcio() {
    const top = topbar('Consórcio', 'Sua cota, parcelas e lances', `<button class="icon-btn" data-action="cons-editar" aria-label="Editar dados da cota">✏️</button>`, 'mais');
    const ci = consInfo();
    if (!ci) return top + '<div class="card empty" style="padding:20px">Nenhuma conta fixa de consórcio cadastrada.</div>';
    if (!S.consLanc) return top + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const pc = ci.total ? ci.pagas / ci.total * 100 : 0, h = hoje();
    const dias = d => Math.round((parseYmd(d) - parseYmd(h)) / 864e5);
    const lin = (k, v, cls = '') => `<div class="pos-l"><span>${k}</span><b class="num ${cls}">${v}</b></div>`;
    return `${top}
      <section class="hero cons-hero">
        <div class="label">🤝 Carta de crédito${ci.bem ? ` · ${esc(ci.bem)}` : ''}</div>
        <div class="big num">${fmt(ci.carta)}</div>
        <div class="cons-tags">${ci.grupo ? `<span>Grupo <b>${esc(ci.grupo)}</b></span>` : ''}${ci.cota ? `<span>Cota <b>${esc(ci.cota)}</b></span>` : ''}<span class="ok">✅ ${esc(ci.situacao)}</span></div>
        <div class="cons-barra"><i style="width:${pc.toFixed(1)}%"></i></div>
        <div class="cons-sub"><span><b>${ci.pagas}</b> de ${ci.total} parcelas pagas</span><span>faltam <b>${ci.faltam}</b></span></div>
      </section>
      ${ci.proxLance ? `<div class="card cons-lance"><div class="cons-ic">🎯</div><div><div class="k">Próxima data de lance</div><div class="v">${fmtCurto(ci.proxLance)} · ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][parseYmd(ci.proxLance).getDay()]}</div><div class="faint">${dias(ci.proxLance) === 0 ? 'é hoje!' : `daqui a ${dias(ci.proxLance)} dia${dias(ci.proxLance) === 1 ? '' : 's'}`}${ci.lanceDia ? ` · todo dia ${ci.lanceDia}` : ''} · aparece na Agenda</div></div></div>` : `<button class="rm-falta" data-action="cons-editar">🎯 Toque para marcar o dia do lance (aparece também na Agenda) ›</button>`}
      <div class="section-title">Parcelas</div>
      <div class="card" style="padding:6px 14px">
        ${lin('Valor da parcela', fmt(ci.valor))}
        ${ci.proxData ? lin(`Próxima parcela (${fmtCurto(ci.proxData)})`, fmt(ci.proxValor)) : ''}
        ${lin(`Já pago (${ci.pagas} parcela${ci.pagas === 1 ? '' : 's'})`, fmt(ci.pagoTot), 'pos')}
        ${lin(`Falta pagar (${ci.faltam} × ${fmt(ci.valor)})`, fmt(ci.faltaTot), 'neg')}
        ${lin('Débito em', esc(ci.conta || '?') + ` · dia ${ci.f.dia_vencimento}`)}
        <div class="faint" style="font-size:11.5px;padding:6px 0 8px;line-height:1.5">Reajuste de ${esc(ci.reajuste)}: o valor da parcela é atualizado quando o reajuste vier. "Falta pagar" usa a parcela de hoje. Termina em ${fmtCurto(ci.f.fim || h)}${ci.f.fim ? '/' + ci.f.fim.slice(0, 4) : ''}.</div>
      </div>`;
  }
  function editarConsorcio() {
    const ci = consInfo(); if (!ci) return;
    const c = ci.cfg;
    const campo = (id, rot, v, ph, mode = 'text') => `<div class="field-label">${rot}</div><input class="input" id="${id}" inputmode="${mode}" value="${esc(v == null ? '' : String(v))}" placeholder="${ph}" style="margin-bottom:10px">`;
    openSheet(`<h2><span>🤝 Dados da cota</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      ${campo('cs-grupo', 'Grupo', c.grupo, 'ex.: 50160', 'numeric')}${campo('cs-cota', 'Cota', c.cota, 'ex.: 1612', 'numeric')}
      ${campo('cs-lance', 'Dia do lance (todo mês)', c.lance_dia, 'ex.: 15', 'numeric')}${campo('cs-bem', 'Bem', c.bem, 'ex.: veículo leve')}
      ${campo('cs-carta', 'Valor da carta', c.carta || ci.carta, '40000', 'decimal')}${campo('cs-total', 'Total de parcelas', c.total_parcelas || ci.total, '79', 'numeric')}
      <button class="btn" data-act="salvar">Salvar</button>`, body => {
      body.onclick = async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act !== 'salvar') return;
        const v = id => $('#' + id, body).value.trim();
        const novo = { ...c, fixa_id: ci.f.id, grupo: v('cs-grupo') || null, cota: v('cs-cota') || null, lance_dia: +v('cs-lance') || null, bem: v('cs-bem') || null, carta: parseMoney(v('cs-carta')) || null, total_parcelas: +v('cs-total') || null };
        try { await api.meta.set('consorcio', novo); S.consCfg = novo; closeSheet(); toast('Dados do consórcio salvos'); render(); } catch (e) { toast('Erro: ' + e.message); }
      };
    });
  }

  // =====================================================================
  // RESUMO DO MÊS: o que já entrou/saiu x o que ainda vai, sempre por categoria, sem a obra
  // =====================================================================
  // de que lado o lançamento fica no resumo pessoal (null = fora do resumo)
  function classeMes(l, m, ids, cm) {
    if (l.tipo === 'transferencia') return { fora: 'transf' };
    if (isAjuste(l)) return { fora: 'acerto' };
    if (isObra(l, ids)) return { fora: 'obra' };
    if (contaBenef(cm[l.conta_id])) return { fora: 'benef' };
    if (isNeutro(l, m) && !(l.etiquetas || []).includes('fatura-paga')) return { fora: 'neutro' };
    if (l.tipo === 'despesa' && (l.etiquetas || []).includes('holerite')) return { lado: 'ent', hol: true };
    return { lado: l.tipo === 'receita' ? 'ent' : 'sai' };
  }
  function resumoMes(lista) {
    const m = catMap(), ids = obraIds(), cm = contaMap();
    const nova = () => ({ ent: 0, sai: 0, cat: { ent: {}, sai: {} } });
    const R = { feito: nova(), falta: nova(), todo: nova(), fora: { obra: { ent: 0, sai: 0, n: 0 }, benef: { ent: 0, sai: 0, n: 0 }, transf: { n: 0 }, acerto: { n: 0 }, neutro: { n: 0 } } };
    const salK = (() => { const c = S.cats.find(x => /^sal[aá]rio/i.test(x.nome)); return c ? c.id : '_sal'; })();
    (lista || []).forEach(l => {
      const c = classeMes(l, m, ids, cm), v = +l.valor;
      if (c.fora) { const f = R.fora[c.fora]; f.n++; const sf = l.pago ? '' : 'P'; if (l.tipo === 'receita') f['ent' + sf] = (f['ent' + sf] || 0) + v; else if (l.tipo === 'despesa') f['sai' + sf] = (f['sai' + sf] || 0) + v; return; }
      const k = c.hol ? salK : !m[l.categoria_id] ? '_' : c.lado === 'ent' ? l.categoria_id : topCat(m[l.categoria_id], m).id; // entradas pela categoria (Salário, Benefícios...), saídas pela categoria principal
      [l.pago ? R.feito : R.falta, R.todo].forEach(B => {
        const g = B.cat[c.lado][k] || (B.cat[c.lado][k] = { k, v: 0, bruto: 0, desc: 0, n: 0, itens: [] });
        if (c.hol) { g.v -= v; g.desc += v; B.ent -= v; } else { g.v += v; g.bruto += v; B[c.lado] += v; }
        g.n++; g.itens.push(l);
      });
    });
    return R;
  }
  async function carregarResumoMes(mes) {
    S.rmCache = S.rmCache || {};
    if (S.rmCache['_' + mes]) return; S.rmCache['_' + mes] = true;
    const { ini, fim } = mesRange(mes);
    try { S.rmCache[mes] = await api.lanc.range(ini, fim); } catch (e) { S.rmCache[mes] = []; toast('Erro ao carregar: ' + e.message); }
    delete S.rmCache['_' + mes];
    if (S.view === 'mes') render();
  }

  function viewResumoMes() {
    const mes0 = mesDe(hoje()), mes = S.rmMes || mes0, h = hoje();
    const aba = S.rmAba || 'feito';
    const top = topbar('Resumo do mês', 'O que entrou e saiu, por categoria', '', 'painel');
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="rm-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="rm-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    const lista = S.rmCache && S.rmCache[mes];
    if (!lista) return top + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const R = resumoMes(lista), B = R[aba], m = catMap(), cm = contaMap();
    const seg = `<div class="pl-modos" style="margin-top:6px">${[['feito', 'Feito'], ['falta', 'Falta'], ['todo', 'Mês todo']].map(([k, n]) => `<button class="${aba === k ? 'on' : ''}" data-action="rm-aba" data-a="${k}">${n}</button>`).join('')}</div>`;
    const res = B.ent - B.sai;
    const explica = aba === 'feito' ? `Só o que já caiu ou já saiu das suas contas${mes === mes0 ? ` até hoje (${fmtCurto(h)})` : ''}. É o que o banco mostra. Compra no cartão só aparece aqui quando a fatura vence; em Categorias ela conta no dia da compra.`
      : aba === 'falta' ? 'O que ainda está lançado como a receber ou a pagar neste mês: ainda não aconteceu.'
      : 'Tudo junto: o que já aconteceu mais o que ainda vai acontecer.';
    const totais = `<div class="pl-card rm-tot2">
        <span class="pl-k">${aba === 'falta' ? 'Diferença do que falta' : aba === 'todo' ? 'Sobra no mês todo' : 'Sobrou até agora'}</span>
        <b class="num pl-big" style="font-size:36px;margin:2px 0 8px">${res < 0 ? '−' : ''}${fmt(Math.abs(res))}</b>
        <span class="lc-l"><i style="background:var(--green)"></i>${aba === 'falta' ? 'Vai entrar' : 'Entrou'} ${fmt(B.ent)}</span>
        <span class="lc-l"><i style="background:var(--cruz)"></i>${aba === 'falta' ? 'Vai sair' : 'Saiu'} ${fmt(B.sai)}</span></div>
      <div class="faint rm-nota">${explica}</div>
      ${aba === 'feito' && (R.falta.ent || R.falta.sai) ? `<button class="rm-falta" data-action="rm-aba" data-a="falta">⏳ Ainda falta neste mês: <b class="num pos">+ ${fmt(R.falta.ent)}</b> a receber e <b class="num neg">− ${fmt(R.falta.sai)}</b> a pagar ›</button>` : ''}`;
    const bloco = (lado, titulo) => {
      const arr = Object.values(B.cat[lado]).sort((a, b) => b.v - a.v);
      if (!arr.length) return `<div class="section-title">${titulo}</div><div class="card empty" style="padding:16px">Nada aqui.</div>`;
      const nomeG = g => m[g.k] ? (m[g.k].tipo === 'neutro' ? 'Fatura sem detalhe' : m[g.k].nome) : g.k === '_sal' ? 'Salário' : 'A classificar', icG = g => m[g.k] && m[g.k].tipo === 'neutro' ? '💳' : catVisual(m[g.k] ? g.k : null, m).icone;
      const ro = lado === 'sai' && arr.length > 1 ? `<div class="card gr" style="margin-bottom:12px">${rosca(arr.map(g => ({ key: g.k, nome: nomeG(g), icone: icG(g), cor: m[g.k] && m[g.k].tipo === 'neutro' ? '#8d6e63' : corCat(m[g.k]), tot: g.v })), 'rm', aba === 'falta' ? 'ainda vai sair' : 'saídas')}<button class="verdet" data-action="rm-graf">Ver mais gráficos</button></div>` : '';
      const mx = Math.max(1, ...arr.map(g => g.bruto || g.v)), tot = lado === 'ent' ? B.ent : B.sai;
      return `<div class="section-title">${titulo} <span class="faint" style="font-size:12px;font-weight:500">${fmt(tot)}</span></div>${ro}<div class="card rm-cats">${arr.map(g => {
        const c = m[g.k], vis = { icone: icG(g), cor: lado === 'sai' ? corCat(c) : catVisual(c ? g.k : null, m).cor }, nome = nomeG(g), key = lado + ':' + g.k, aberto = S.rmOpen && S.rmOpen.has(key);
        const sub = g.desc ? `líquido · bruto ${fmt(g.bruto)} − descontos ${fmt(g.desc)}` : `${g.n} lançamento${g.n === 1 ? '' : 's'} · ${tot ? Math.round(g.v / tot * 100) : 0}%`;
        const itens = aberto ? `<div class="list rm-itens">${[...g.itens].sort((a, b) => a.data.localeCompare(b.data)).map(l => itemLanc(l, { m, cm, showDate: true })).join('')}</div>` : '';
        return `<button class="rm-cat" data-action="rm-abrir" data-k="${esc(key)}"><span class="sp-ci" style="background:${vis.cor}22">${vis.icone}</span>
          <span class="sp-cm"><span class="sp-cn"><span>${esc(nome)}</span><b class="num ${lado === 'ent' ? 'pos' : ''}">${fmt(g.v)}</b></span>
          <span class="sp-cb"><i style="width:${(Math.max(g.v, 0) / mx * 100).toFixed(1)}%;background:${lado === 'ent' ? 'var(--green)' : vis.cor}"></i></span>
          <span class="sp-cs">${sub} ${aberto ? '▴' : '▾'}</span></span></button>${itens}`; }).join('')}</div>`;
    };
    const F = R.fora, foraL = [];
    if (F.obra.n) foraL.push(`🏗️ Dinheiro da obra que passa pelas suas contas: já entrou ${fmt(F.obra.ent || 0)} e saiu ${fmt(F.obra.sai || 0)}${F.obra.entP || F.obra.saiP ? `; ainda ${F.obra.entP ? `vai entrar ${fmt(F.obra.entP)}` : ''}${F.obra.entP && F.obra.saiP ? ' e ' : ''}${F.obra.saiP ? `vai sair ${fmt(F.obra.saiP)} (gastos da obra no seu cartão)` : ''}` : ''}. São reembolsos e gastos da obra: veja em Mais → Separar custos.`);
    if (F.benef.n) foraL.push(`🍔 iFood/benefício: entrou ${fmt((F.benef.ent || 0) + (F.benef.entP || 0))}, gastou ${fmt((F.benef.sai || 0) + (F.benef.saiP || 0))} (só comida, não é dinheiro)`);
    if (F.transf.n) foraL.push(`🔁 ${F.transf.n} transferência${F.transf.n > 1 ? 's' : ''} entre as suas contas (o dinheiro só mudou de lugar)`);
    if (F.acerto.n) foraL.push(`⚖️ ${F.acerto.n} acerto${F.acerto.n > 1 ? 's' : ''} de saldo${(F.acerto.sai || 0) + (F.acerto.saiP || 0) ? ` (${fmt((F.acerto.sai || 0) + (F.acerto.saiP || 0))})` : ''}`);
    const fora = foraL.length ? `<div class="section-title">Fora deste resumo (mês todo)</div><div class="card rm-fora">${foraL.map(x => `<div>${x}</div>`).join('')}</div>` : '';
    return `${top}${nav}${seg}${totais}${bloco('ent', '💰 Entradas por categoria')}${bloco('sai', '💸 Saídas por categoria')}${fora}`;
  }

  // =====================================================================
  // SEPARAR CUSTOS: cada gasto do mês, de que lado é (Pessoal ou Obra), com troca em 2 toques
  // =====================================================================
  async function carregarSeparar(mes, forcar) {
    S.spCache = S.spCache || {};
    if (S.spCache['_' + mes]) return; S.spCache['_' + mes] = true;
    const { ini, fim } = mesRange(mes);
    try { S.spCache[mes] = await api.lanc.range(ini, fim); } catch (e) { S.spCache[mes] = []; toast('Erro ao carregar: ' + e.message); }
    delete S.spCache['_' + mes];
    if (S.view === 'separar') render();
  }
  // só gastos de verdade: sem transferências, sem acertos de saldo e sem pagamento de fatura
  const custoSep = (l, m, ids) => l.tipo === 'despesa' && !isAjuste(l) && !(l.etiquetas || []).includes('fatura-paga') && (isObra(l, ids) || !isNeutro(l, m));
  const suspeitaObra = (l, ids) => !isObra(l, ids) && contaObra(l.conta_id);

  // de qual "caixinha" é o gasto: no pessoal, a categoria principal; na obra, a subcategoria (ou a própria)
  const chaveSep = (l, m, ids) => { const c = m[l.categoria_id]; if (!c) return '_'; return isObra(l, ids) ? c.id : topCat(c, m).id; };
  function resumoSep(lista, m, ids) {
    const r = { pe: 0, ob: 0, nPe: 0, nOb: 0, cat: {} };
    (lista || []).forEach(l => { if (!custoSep(l, m, ids)) return; const v = +l.valor, o = isObra(l, ids);
      if (o) { r.ob += v; r.nOb++; } else { r.pe += v; r.nPe++; }
      const k = chaveSep(l, m, ids); const x = r.cat[k] || (r.cat[k] = { v: 0, n: 0, obra: o }); x.v += v; x.n++; });
    return r;
  }
  const varTxt = (v, base, curto) => { if (base == null) return ''; if (base < 0.01) return v > 0.01 ? '<span class="sp-var up">novo</span>' : ''; const pc = (v - base) / base * 100; if (Math.abs(pc) < 1) return '<span class="sp-var">= igual</span>'; return `<span class="sp-var ${pc > 0 ? 'up' : 'down'}">${pc > 0 ? '▲' : '▼'} ${Math.abs(pc).toFixed(0)}%${curto ? '' : pc > 0 ? ' a mais' : ' a menos'}</span>`; };

  function viewSeparar() {
    const mes0 = mesDe(hoje()), mes = S.spMes || mes0, f = S.spFiltro || 'tudo', cat = S.spCat || null;
    const top = topbar('Separar custos', `Pessoal x ${CXc()}, por categoria`, '', 'mais');
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="sp-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="sp-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    const C = S.spCache || {}, lista = C[mes];
    if (!lista) return top + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const m = catMap(), cm = contaMap(), ids = obraIds();
    const meses = [-3, -2, -1, 0].map(i => addMeses(mes, i));
    const R = Object.fromEntries(meses.map(mm => [mm, C[mm] ? resumoSep(C[mm], m, ids) : null]));
    const cur = R[mes], ant = R[addMeses(mes, -1)], prev = meses.slice(0, 3).map(mm => R[mm]).filter(x => x && x.pe + x.ob > 0.01); // mês sem nenhum gasto lançado (antes de começar o app) não entra na média
    const media = k => prev.length ? prev.reduce((t, x) => t + x[k], 0) / prev.length : null;
    const mediaCat = k => prev.length ? prev.reduce((t, x) => t + ((x.cat[k] && x.cat[k].v) || 0), 0) / prev.length : null;
    const andamento = mes === mes0 ? `<div class="faint sp-nota">📅 ${nomeMes(mes).split(' ')[0]} ainda está em andamento: os números são até hoje (${fmtCurto(hoje())}), inclusive o que já está lançado a pagar.</div>` : '';
    const nmAnt = MESES[+addMeses(mes, -1).slice(5) - 1].slice(0, 3).toLowerCase();

    // 1) os dois lados, com comparativo
    const tot = (k, ic, rot, v, n, kk) => `<button class="sp-t ${k} ${f === k ? 'on' : ''}" data-action="sp-filtro" data-f="${k}">
        <span>${ic} ${rot}</span><b class="num">${fmt(v)}</b><small>${n} gasto${n === 1 ? '' : 's'}${cur.pe + cur.ob > 0 ? ` · ${Math.round(v / (cur.pe + cur.ob) * 100)}% do total` : ''}</small>
        <em>vs ${nmAnt}: ${ant ? varTxt(v, ant[kk], true) || '—' : '…'}</em>
        <em>vs média: ${media(kk) != null ? (varTxt(v, media(kk), true) || '—') + ` <i class="faint">(${fmtK(media(kk))})</i>` : '…'}</em></button>`;
    const blocoTot = `<div class="sp-tots">${tot('pessoal', '👤', 'Pessoal', cur.pe, cur.nPe, 'pe')}${tot('obra', CXi(), esc(CXc()), cur.ob, cur.nOb, 'ob')}</div>`;

    // 2) mês a mês (colunas tocáveis)
    const mx = Math.max(1, ...meses.map(mm => R[mm] ? R[mm].pe + R[mm].ob : 0));
    const col = mm => { const x = R[mm]; const hp = x ? x.pe / mx * 100 : 0, ho = x ? x.ob / mx * 100 : 0;
      return `<button class="sp-col ${mm === mes ? 'on' : ''}" data-action="sp-ir" data-m="${mm}"><b class="num">${x ? fmtK(x.pe + x.ob) : '…'}</b>
        <span class="sp-bar"><i class="ob" style="height:${ho.toFixed(1)}%"></i><i class="pe" style="height:${hp.toFixed(1)}%"></i></span>
        <small>${MESES[+mm.slice(5) - 1].slice(0, 3)}</small></button>`; };
    const mediaTot = media('pe') != null ? media('pe') + media('ob') : null;
    const blocoMeses = `<div class="card sp-meses">
        <div class="sp-h"><span>Mês a mês</span><span class="faint">toque num mês</span></div>
        <div class="sp-cols">${meses.map(col).join('')}</div>
        <div class="sp-leg"><span><i class="pe"></i>Pessoal</span><span><i class="ob"></i>${esc(CXc())}</span>${mediaTot != null ? `<span class="faint">média dos meses anteriores: <b class="num">${fmt(mediaTot)}</b></span>` : ''}</div></div>`;

    // 3) por categoria (do lado escolhido)
    const lado = f === 'obra' ? 'obra' : f === 'pessoal' ? 'pes' : 'tudo';
    const cats = Object.entries(cur.cat).filter(([, x]) => lado === 'tudo' || (lado === 'obra') === x.obra).sort((a, b) => b[1].v - a[1].v);
    const totLado = cats.reduce((t, [, x]) => t + x.v, 0), mxc = Math.max(1, ...cats.map(([, x]) => x.v));
    // categorias que tinham gasto na média e sumiram este mês
    const sumiram = prev.length ? [...new Set(prev.flatMap(x => Object.keys(x.cat)))].filter(k => !cur.cat[k] && (lado === 'tudo' || (lado === 'obra') === prev.some(x => x.cat[k] && x.cat[k].obra)) && mediaCat(k) > 0.01) : [];
    const nomeK = k => { const c = m[k]; return c ? c.nome : 'A classificar'; }, visK = k => catVisual(k === '_' ? null : k, m);
    const barra = ([k, x]) => { const v = visK(k), mc = mediaCat(k), pc = totLado ? x.v / totLado * 100 : 0;
      return `<button class="sp-cat ${cat === k ? 'on' : ''} ${x.obra ? 'obra' : ''}" data-action="sp-cat" data-k="${k}">
        <span class="sp-ci" style="background:${v.cor}22">${v.icone}</span>
        <span class="sp-cm"><span class="sp-cn"><span>${esc(nomeK(k))}${lado === 'tudo' && x.obra ? ' <small class="faint">obra</small>' : ''}</span><b class="num">${fmt(x.v)}</b></span>
          <span class="sp-cb"><i style="width:${(x.v / mxc * 100).toFixed(1)}%;background:${x.obra ? '#eab308' : v.cor}"></i>${mc ? `<em style="left:${Math.min(mc / mxc * 100, 100).toFixed(1)}%" title="média"></em>` : ''}</span>
          <span class="sp-cs">${pc.toFixed(0)}% · ${x.n} gasto${x.n === 1 ? '' : 's'}${mc != null ? ` · média ${fmt(mc)} ${varTxt(x.v, mc, true)}` : ''}</span></span></button>`; };
    const blocoCats = `<div class="section-title">Por categoria${lado === 'obra' ? ' · obra' : lado === 'pes' ? ' · pessoal' : ''} <span class="faint" style="font-size:12px;font-weight:500">${fmt(totLado)}</span></div>
      ${cats.length ? `<div class="card sp-cats">${cats.map(barra).join('')}
        <div class="faint sp-nota" style="margin:8px 2px 0">A risquinha em cada barra é a média dos meses anteriores (até 3). Toque numa categoria para ver só os gastos dela.</div></div>` : '<div class="card empty" style="padding:16px">Nenhum gasto neste lado no mês.</div>'}
      ${sumiram.length ? `<div class="faint sp-nota">Sem gasto este mês (costuma ter): ${sumiram.slice(0, 6).map(k => `${visK(k).icone} ${esc(nomeK(k))} <span class="num">~${fmtK(mediaCat(k))}</span>`).join(' · ')}</div>` : ''}`;

    // 4) lista
    const custos = lista.filter(l => custoSep(l, m, ids)).sort((a, b) => b.data.localeCompare(a.data) || +b.valor - +a.valor);
    const ob = custos.filter(l => isObra(l, ids)), pe = custos.filter(l => !isObra(l, ids)), sus = pe.filter(l => suspeitaObra(l, ids));
    let mostrar = f === 'obra' ? ob : f === 'pessoal' ? pe : f === 'conferir' ? sus : custos;
    if (cat) mostrar = mostrar.filter(l => chaveSep(l, m, ids) === cat);
    const linha = l => { const o = isObra(l, ids), v = catVisual(l.categoria_id, m); return `<div class="item sp-i ${o ? 'obra' : ''}">
        <div role="button" data-action="editar" data-id="${l.id}">${avLanc(l, m, cm)}</div>
        <div class="main" role="button" data-action="editar" data-id="${l.id}"><div class="title">${esc(l.descricao || catLabel(l.categoria_id, m))}</div>
          <div class="meta">${fmtCurto(l.data)} · ${esc(catLabel(l.categoria_id, m))} · ${esc(cm[l.conta_id]?.nome || '?')}${l.pago ? '' : ' · a pagar'}</div>
          ${suspeitaObra(l, ids) ? '<div class="sp-alerta">⚠️ Saiu do Inter: normalmente é da obra</div>' : ''}</div>
        <div class="right"><div class="amount num">${fmt(+l.valor)}</div>
          <button class="sp-lado ${o ? 'obra' : 'pes'}" data-action="sp-trocar" data-id="${l.id}">${o ? '🏗️ Obra' : '👤 Pessoal'}</button></div></div>`; };
    const seg = `<div class="seg" style="margin-top:12px">${[['tudo', 'Todos'], ['pessoal', '👤 Pessoal'], ['obra', '🏗️ Obra']].concat(sus.length ? [['conferir', `⚠️ ${sus.length}`]] : []).map(([k, n]) => `<button class="${f === k ? 'on neutro' : ''}" data-action="sp-filtro" data-f="${k}">${n}</button>`).join('')}</div>`;
    const blocoLista = `<div class="section-title">Gastos${cat ? ` · ${esc(nomeK(cat))} <button data-action="sp-cat" data-k="${cat}">✕ ver todos</button>` : ''}</div>
      <div class="faint sp-nota" style="margin-top:0">Toque no botão da direita (👤 Pessoal ou 🏗️ Obra) para mudar o gasto de lado. Toque no nome para abrir e editar tudo.</div>
      ${mostrar.length ? `<div class="list" style="margin-top:8px">${mostrar.map(linha).join('')}</div>` : `<div class="card empty" style="padding:20px;margin-top:10px"><div class="e">✂️</div>${f === 'conferir' ? 'Nada para conferir.' : 'Nenhum gasto aqui neste mês.'}</div>`}`;
    return `${top}${nav}${blocoTot}${andamento}${seg}${blocoMeses}${blocoCats}${blocoLista}`;
  }

  // troca de lado: escolhe a categoria do outro lado (obra -> pessoal precisa saber qual categoria)
  function trocarLado(id) {
    const l = [...((S.spCache || {})[S.spMes || mesDe(hoje())] || [])].find(x => x.id === id) || findLanc(id); if (!l) return;
    const m = catMap(), ids = obraIds(), praObra = !isObra(l, ids);
    const ativas = S.cats.filter(c => c.ativa !== false);
    let grupos;
    if (praObra) { const topo = ativas.find(c => ids.has(c.id) && !c.pai_id); grupos = topo ? [[topo, ativas.filter(c => c.pai_id === topo.id)]] : []; }
    else grupos = ativas.filter(c => !c.pai_id && c.tipo === 'despesa' && !ids.has(c.id)).map(c => [c, ativas.filter(x => x.pai_id === c.id)]);
    const btn = c => `<button class="chip" data-act="cat" data-c="${c.id}">${esc(c.icone || '')} ${esc(c.nome)}</button>`;
    openSheet(`<h2><span>${praObra ? '🏗️ Passar para a Obra' : '👤 Passar para o Pessoal'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:14px;margin-bottom:10px">${esc(l.descricao || 'Gasto')} · <b class="num" style="color:var(--text)">${fmt(+l.valor)}</b> em ${fmtCurto(l.data)}.<br>${praObra ? 'Escolha onde entra no caixa da obra:' : 'Escolha a categoria pessoal:'}</div>
      ${grupos.map(([c, subs]) => `<div class="sp-g">${btn(c)}${subs.map(btn).join('')}</div>`).join('') || '<div class="faint">Nenhuma categoria disponível.</div>'}`, body => {
      body.onclick = async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') { closeSheet(); return; }
        if (b.dataset.act !== 'cat') return;
        const antes = l.categoria_id, nova = b.dataset.c;
        closeSheet();
        try {
          await api.lanc.save({ id: l.id, categoria_id: nova });
          await recarregarSeparar();
          toast(`${l.descricao || 'Gasto'} agora é ${praObra ? 'da obra' : 'pessoal'} (${m[nova] ? m[nova].nome : ''})`, 'Desfazer', async () => { await api.lanc.save({ id: l.id, categoria_id: antes }); await recarregarSeparar(); });
        } catch (e) { toast('Erro: ' + (e.message || e)); }
      };
    });
  }
  async function recarregarSeparar() {
    const mes = S.spMes || mesDe(hoje());
    if (S.spCache) { delete S.spCache[mes]; delete S.spCache['_' + mes]; }
    await refresh();
    await carregarSeparar(mes);
  }

  // =====================================================================
  // AGENDA: vencimentos do mês (fixas, faturas, a pagar e a receber) + exportar .ics
  // =====================================================================
  async function carregarAgenda(mes) {
    S.agCache = S.agCache || {};
    if (S.agCache['_' + mes]) return; S.agCache['_' + mes] = true;
    const { ini, fim } = mesRange(mes);
    try { S.agCache[mes] = await api.lanc.range(ini, fim); } catch (e) { S.agCache[mes] = []; toast('Erro ao carregar a agenda: ' + e.message); }
    delete S.agCache['_' + mes];
    if (S.view === 'agenda') render();
  }

  // compromissos de um mês: lista = lançamentos do mês
  function agendaMes(mes, lista) {
    const mes0 = mesDe(hoje()), out = [];
    lista.forEach(l => {
      if (l.tipo === 'transferencia' || isAjuste(l) || tagCartao(l)) return;
      if (!(l.fixa_id || !l.pago)) return;
      out.push({ uid: l.id, id: l.id, data: l.data, tipo: l.tipo, valor: +l.valor, titulo: l.descricao || (catMap()[l.categoria_id] || {}).nome || 'Lançamento', pago: l.pago, fixa: !!l.fixa_id, cat: l.categoria_id });
    });
    S.fixas.filter(f => f.ativa).forEach(f => {
      const ult = f.gerada_ate ? mesDe(f.gerada_ate) : addMeses(mes0, -1);
      if (mes <= ult || mes < mesDe(f.inicio) || (f.fim && mes > mesDe(f.fim)) || mes < mes0) return;
      if (lista.some(l => l.fixa_id === f.id)) return;
      const data = diaNoMes(mes, f.dia_vencimento);
      out.push({ uid: `fx-${f.id}-${data}`, data, tipo: f.tipo, valor: +f.valor, titulo: f.descricao, pago: false, fixa: true, virtual: true, cat: f.categoria_id });
    });
    const fats = {};
    lista.filter(l => tagCartao(l)).forEach(l => {
      const t = tagCartao(l), pg = (l.etiquetas || []).includes('fatura-paga'), k = t + '|' + l.data;
      const g = fats[k] || (fats[k] = { uid: `fat-${t}-${l.data}`, tag: t, data: l.data, tipo: 'despesa', valor: 0, titulo: 'Fatura ' + nomeCartao(t), pago: true, fatura: true });
      if (pg) { g.pagamentoValor = (g.pagamentoValor || 0) + +l.valor; return; }
      g.valor += l.tipo === 'receita' ? -l.valor : +l.valor; if (!l.pago) g.pago = false;
    });
    Object.values(fats).forEach(g => { if (!g.valor && g.pagamentoValor) g.valor = g.pagamentoValor; if (g.valor > 0.004) out.push(g); });
    const ci = consInfo(); if (ci && ci.lanceDia) { const dl = diaNoMes(mes, ci.lanceDia); if (mes >= mes0) out.push({ uid: `lance-${dl}`, data: dl, tipo: 'lance', valor: 0, titulo: `🎯 Lance do consórcio${ci.grupo ? ` (grupo ${ci.grupo}, cota ${ci.cota})` : ''}`, pago: false, lance: true }); }
    return out.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === 'receita') - (b.tipo === 'receita'));
  }

  function statusAg(x, h = hoje()) { return x.lance ? 'in' : x.pago ? 'ok' : x.data < h ? 'late' : x.tipo === 'receita' ? 'in' : 'out'; }

  function viewAgenda() {
    const mes0 = mesDe(hoje()), mes = S.agMes || mes0, h = hoje();
    const top = topbar('Agenda', 'Vencimentos dia a dia', `<button class="icon-btn" data-action="ag-ics" aria-label="Levar para a agenda do celular">${ICON.cal || '🗓️'}</button>`, 'mais');
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="ag-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="ag-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    const lista = S.agCache && S.agCache[mes];
    if (!lista) return top + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const itens = agendaMes(mes, lista), porDia = {};
    itens.forEach(x => (porDia[x.data] = porDia[x.data] || []).push(x));
    const { ini, fim } = mesRange(mes), nDias = +fim.slice(8), dow0 = new Date(ini + 'T12:00:00').getDay();
    let cells = '';
    for (let i = 0; i < dow0; i++) cells += '<span class="ag-c vazio"></span>';
    for (let dd = 1; dd <= nDias; dd++) {
      const dt = `${mes}-${pad(dd)}`, xs = porDia[dt] || [];
      const pts = xs.slice(0, 3).map(x => `<i class="${statusAg(x, h)}"></i>`).join('') + (xs.length > 3 ? '<i class="mais"></i>' : '');
      cells += `<button class="ag-c ${dt === h ? 'hoje' : ''} ${dt === S.agDia ? 'sel' : ''} ${xs.length ? 'tem' : ''}" data-action="ag-dia" data-d="${dt}"><span>${dd}</span><em>${pts}</em></button>`;
    }
    const pend = itens.filter(x => !x.pago), aPagar = pend.filter(x => x.tipo === 'despesa').reduce((t, x) => t + x.valor, 0), aReceber = pend.filter(x => x.tipo === 'receita').reduce((t, x) => t + x.valor, 0);
    const mostrar = S.agDia ? (porDia[S.agDia] || []) : itens;
    const dias = [...new Set(mostrar.map(x => x.data))];
    const linha = x => { const st = statusAg(x, h); return `<div class="item ag-i" role="button" ${x.id ? `data-action="editar" data-id="${x.id}"` : x.fatura ? `data-action="ver-fatura" data-tag="${x.tag}" data-data="${x.data}"` : ''}>
        ${x.fatura ? avFatura(x.tag) : avLogo(!x.lance && lojaLogo(x.titulo, 44), 'var(--card-2)', x.lance ? '🎯' : x.cat ? catVisual(x.cat).icone : x.tipo === 'receita' ? '💰' : '🧾')}
        <div class="main"><div class="title">${esc(x.titulo)}</div><div class="meta">${st === 'ok' ? '<span class="badge ok">pago</span>' : st === 'late' ? '<span class="badge late">atrasado</span>' : x.tipo === 'receita' ? '<span class="badge pend">a receber</span>' : '<span class="badge pend">a pagar</span>'}${x.virtual ? ' · previsto' : ''}</div></div>
        <div class="right num ${x.tipo === 'receita' ? 'pos' : ''}">${x.lance ? '🎯' : `${x.tipo === 'receita' ? '+ ' : ''}${fmt(x.valor)}`}</div></div>`; };
    const corpo = dias.length ? dias.map(dt => `<div class="ag-d ${dt < h ? 'passado' : ''}">${dt === h ? 'Hoje' : fmtCurto(dt)} · ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(dt + 'T12:00:00').getDay()]}</div><div class="list">${mostrar.filter(x => x.data === dt).map(linha).join('')}</div>`).join('')
      : `<div class="card empty" style="padding:20px;margin-top:10px"><div class="e">🗓️</div>${S.agDia ? 'Nada vence neste dia.' : 'Nenhum vencimento neste mês.'}</div>`;
    return `${top}${nav}
      <div class="card ag-cal">
        <div class="ag-sem">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div>
        <div class="ag-grid">${cells}</div>
        <div class="ag-leg"><span><i class="out"></i>a pagar</span><span><i class="in"></i>a receber</span><span><i class="late"></i>atrasado</span><span><i class="ok"></i>pago</span></div>
      </div>
      <div class="ag-tot"><span>Falta pagar <b class="num neg">${fmt(aPagar)}</b></span><span>Falta receber <b class="num pos">${fmt(aReceber)}</b></span></div>
      ${S.podeAviso ? `<button class="ag-av" data-action="aviso-cel"><span aria-hidden="true">📲</span><span><b>Aviso no celular</b><small>${avResumo()}</small></span><em>${S.av ? 'mudar' : 'ligar'} ›</em></button>` : ''}
      <button class="btn ag-btn" data-action="ag-ics">🗓️ Levar para a agenda do celular</button>
      <div class="faint" style="font-size:11.5px;margin:6px 4px 0;line-height:1.5">Leva o que ainda vai vencer nos próximos 4 meses, com lembrete às 9h da véspera. No iPhone, toque em "Adicionar todos". No Android, abra o arquivo com o Google Agenda. Pode repetir quando quiser: os eventos são atualizados, não duplicam.</div>
      ${S.agDia ? `<div class="section-title">${fmtCurto(S.agDia)} <button data-action="ag-dia" data-d="${S.agDia}">Ver o mês todo</button></div>` : '<div class="section-title">Vencimentos do mês</div>'}
      ${corpo}`;
  }

  // ---------- v2.73 aviso das contas no celular: segunda e quinta, no máximo ----------
  const avHora = h => `${h}h`;
  const avResumo = () => S.av ? `Ligado · segunda e quinta, às ${avHora(S.av.hora)}` : 'As contas da semana, no máximo 2 avisos por semana';
  // o que o servidor precisa saber para não contar a obra nem o que não é gasto
  const avCfg = () => { const m = catMap(), ob = [...obraIds()], ne = S.cats.filter(c => (topCat(c, m) || {}).tipo === 'neutro').map(c => c.id); return { obra_cat: ob, fora_cat: [...new Set([...ob, ...ne])], fora_conta: S.contas.filter(c => contaObra(c.id)).map(c => c.id), cartoes: Object.fromEntries(listaCartoes().map(c => [c.etiqueta, c.nome])) }; };
  const AV_EX = v => [['Segunda', v ? 'Sua semana: 3 contas até domingo, R$\u00a0935,00' : 'Sua semana: 3 contas até domingo', v ? 'seg: Condomínio R$\u00a0720,00 · qua: Luz R$\u00a095,00 · sex: Internet R$\u00a0120,00' : 'seg: Condomínio · qua: Luz · sex: Internet', v ? 'Semana passada: R$\u00a0410,00 de gastos, menos que na anterior.' : 'Semana passada: gastou menos que na anterior.'],
    ['Quinta, só se ainda faltar', v ? 'Ainda vence 1 conta até domingo, R$\u00a0120,00' : 'Ainda vence 1 conta até domingo', v ? 'sex: Internet R$\u00a0120,00' : 'sex: Internet', '']];
  function avisoSheet() {
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    const da = api.demo || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window), perm = () => api.demo ? 'granted' : Notification.permission;
    if (S.av && da && perm() !== 'granted') S.av = null;
    const D = { hora: S.av ? S.av.hora : 8, valores: !!(S.av && S.av.valores) };
    openSheet('', body => {
      const sw = on => `<span class="switch ${on ? 'on' : ''}"></span>`;
      const des = () => {
        const on = !!S.av, horas = [7, 8, 9, 12, 18, 20], falta = !da ? (iphone && !instalado ? `<p>No iPhone, o aviso só funciona com o Bichim na tela de início. No Safari, toque em <b>Compartilhar</b> e em <b>Adicionar à Tela de Início</b>. Depois abra por lá e volte aqui.</p>` : `<p>${iphone ? 'Este iPhone precisa do iOS 16.4 ou mais novo.' : 'Este navegador não recebe avisos.'}</p>`)
          : perm() === 'denied' ? `<p>Os avisos do Bichim estão bloqueados neste aparelho. ${iphone ? 'Abra <b>Ajustes</b>, <b>Notificações</b>, <b>Bichim</b> e ligue <b>Permitir Notificações</b>.' : 'Libere as notificações deste site nas configurações do navegador.'} Depois volte aqui.</p>` : '';
        body.innerHTML = `${shTit('Aviso no celular')}
          <p class="muted" style="margin:0 0 12px">As contas da semana chegam sem você abrir o app. São no máximo 2 avisos por semana, e nenhum quando não tem conta vencendo.</p>
          <div class="av-ex" aria-label="Exemplo do aviso">${AV_EX(D.valores).map(([q, t, l, m]) => `<small class="av-q">${q}</small><div class="av-n"><img src="icons/icon-192.png" alt=""><div><b data-ver>${t}</b><span data-ver>${l}</span>${m ? `<span data-ver>${m}</span>` : ''}</div></div>`).join('')}</div>
          ${falta ? `<div class="card av-falta">${falta}</div>` : `
          <div class="field-label"><span>Que horas?</span></div><div class="chips wrap" style="padding-top:0">${(horas.includes(D.hora) ? horas : [...horas, D.hora].sort((a, b) => a - b)).map(h => `<button class="chip ${h === D.hora ? 'on' : ''}" aria-pressed="${h === D.hora}" data-h="${h}">${avHora(h)}</button>`).join('')}</div>
          <button class="pl-av" role="switch" aria-checked="${D.valores}" data-act="valores"><span><b>Mostrar os valores</b><small>${D.valores ? 'Quem vir a tela bloqueada vê os valores.' : 'Só o nome das contas aparece na tela bloqueada.'}</small></span>${sw(D.valores)}</button>
          ${on ? `<button class="btn bx-cheio" data-act="teste" style="margin-top:14px">Mandar um aviso de teste</button><button class="btn ghost bx-cheio" data-act="desligar" style="margin-top:8px">Desligar neste aparelho</button>` : '<button class="btn bx-cheio" data-act="ligar" style="margin-top:14px">Ligar neste aparelho</button>'}`}`;
      };
      des();
      const mudar = async (k, v) => {
        const antes = D[k]; D[k] = v; des(); if (!S.av) return;
        try { await api.avisos.mudar(S.av.id, { [k]: v }); S.av = { ...S.av, [k]: v }; render(); } catch (e) { D[k] = antes; if (body.isConnected) des(); toast('Não consegui mudar: ' + (e.message || e)); }
      };
      body.onclick = async ev => {
        const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.act;
        if (a === 'fechar') return closeSheet();
        if (b.dataset.h) return mudar('hora', +b.dataset.h);
        if (a === 'valores') return mudar('valores', !D.valores);
        if (!a) return; const txt = b.textContent; b.disabled = true;
        try {
          if (a === 'ligar') {
            b.textContent = 'Ligando…'; if (!api.demo && await Notification.requestPermission() !== 'granted') { des(); return toast('Sem a permissão, o aviso não chega'); }
            S.av = await api.avisos.ligar({ ...D, cfg: avCfg() }); render(); des(); return toast('Aviso ligado. Mande um de teste para conferir.');
          }
          if (a === 'desligar') { b.textContent = 'Desligando…'; await api.avisos.desligar(); S.av = null; render(); des(); return toast('Aviso desligado neste aparelho'); }
          if (a === 'teste') { b.textContent = 'Mandando…'; const r = await api.avisos.teste(S.av.id); if (r.erro === 'aparelho') { S.av = null; render(); des(); return toast('Este aparelho parou de receber. Ligue de novo.'); } toast(r.ok ? 'Mandei. Deve chegar em alguns segundos.' : r.erro === 'espere' ? 'Espere meio minuto para mandar outro' : 'O aviso não saiu. Tente mais tarde.'); }
        } catch (e) { console.error(e); toast('Não consegui: ' + (e.message || e)); }
        if (b.isConnected) { b.disabled = false; b.textContent = txt; }
      };
    });
  }
  // uma vez por dia, conta ao servidor se mudou alguma categoria, conta ou cartão
  async function avAtualiza() {
    const a = store.get('fin_aviso', null); if (api.demo || !a || a.u !== S.user.id || netFora()) return;
    const c = avCfg(), t = hoje() + JSON.stringify(c); if (a.t === t) return;
    try { await api.avisos.mudar(a.id, { cfg: c }); store.set('fin_aviso', { ...a, t }); } catch (e) { console.warn('aviso', e); }
  }

  const icsTxt = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsDia = d => d.replace(/-/g, '');
  function icsDobra(linha) { const enc = new TextEncoder(), out = []; let cur = '', n = 0; for (const ch of linha) { const b = enc.encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } out.push(cur); return out.join('\r\n'); }

  function gerarIcs(itens) {
    const agora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ev = itens.map(x => [
      'BEGIN:VEVENT',
      `UID:${x.uid}@financas-app`,
      `DTSTAMP:${agora}`,
      `DTSTART;VALUE=DATE:${icsDia(x.data)}`,
      `DTEND;VALUE=DATE:${icsDia(addDays(x.data, 1))}`,
      `SUMMARY:${icsTxt(x.lance ? x.titulo : `${x.tipo === 'receita' ? '💰 Receber' : '💸 Pagar'}: ${x.titulo} · ${fmt(x.valor)}`)}`,
      `DESCRIPTION:${icsTxt(`${x.fatura ? 'Fatura do cartão' : x.fixa ? 'Conta fixa' : 'Lançamento'} no app ${APP}. ${LEMA}`)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsTxt(x.titulo)}`, 'TRIGGER:-PT15H', 'END:VALARM',
      'END:VEVENT'].map(icsDobra).join('\r\n'));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Financas//Agenda//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Finanças · vencimentos', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }

  async function exportarAgenda(btn) {
    if (btn) btn.disabled = true;
    try {
      const h = hoje(), mes0 = mesDe(h), ate = mesRange(addMeses(mes0, 3)).fim;
      const lista = await api.lanc.range(mesRange(mes0).ini, ate);
      let itens = [];
      for (let i = 0; i <= 3; i++) { const m = addMeses(mes0, i); itens = itens.concat(agendaMes(m, lista.filter(l => l.data.slice(0, 7) === m))); }
      itens = itens.filter(x => !x.pago && x.data >= h);
      if (!itens.length) { toast('Nada a vencer nos próximos meses'); return; }
      const blob = new Blob([gerarIcs(itens)], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'vencimentos.ics'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast(`${itens.length} vencimento${itens.length > 1 ? 's' : ''} prontos para a agenda`);
    } catch (e) { toast('Erro ao gerar a agenda: ' + e.message); }
    finally { if (btn) btn.disabled = false; }
  }

  // =====================================================================
  // ÁLBUM DO GIGANTE: figurinhas (fotos ficam no bucket privado, pasta do usuário)
  // =====================================================================
  const figUrl = f => (S.figUrl && S.figUrl[f.p] && S.figUrl[f.p].u) || '';
  const figsOk = () => (S.figs || []).filter(f => figUrl(f));

  async function carregarFigUrls() {
    S.figUrl = S.figUrl || {};
    const need = [...(S.figs || []).map(f => f.p), ...Object.values(S.logos || {})].filter(p => p && (!S.figUrl[p] || S.figUrl[p].exp < Date.now()));
    if (!need.length || S._figLoad) return;
    S._figLoad = true;
    try {
      const r = await api.figurinha.urls(need);
      (r || []).forEach(x => { if (x && x.signedUrl) S.figUrl[x.path] = { u: x.signedUrl, exp: Date.now() + 50 * 60e3 }; });
    } catch (e) { /* sem figurinha, segue o jogo */ }
    S._figLoad = false;
    if (S.ready && !$('#sheet-root').innerHTML) render();
  }

  const FIG_VAZIA = `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="120" height="160" fill="#0d0d0d"/><path d="M-10 128 L118 -6 L136 10 L8 144 Z" fill="#f2f2f2"/><g transform="translate(86 30) scale(.32)"><path d="M-6,-6 L-20,-46 Q0,-37 20,-46 L6,-6 Z" fill="#e3192c"/><path d="M-6,-6 L-20,-46 Q0,-37 20,-46 L6,-6 Z" fill="#e3192c" transform="rotate(90)"/><path d="M-6,-6 L-20,-46 Q0,-37 20,-46 L6,-6 Z" fill="#e3192c" transform="rotate(180)"/><path d="M-6,-6 L-20,-46 Q0,-37 20,-46 L6,-6 Z" fill="#e3192c" transform="rotate(270)"/></g><circle cx="34" cy="118" r="15" fill="#fff" stroke="#111" stroke-width="2"/><path d="M34 108 l7 5 -3 8 h-8 l-3 -8 z" fill="#111"/></svg>`;

  const figCard = (f, n, cls = '') => `<div class="fig ${cls}"><div class="fig-foto" ${f && figUrl(f) ? `style="background-image:url('${esc(figUrl(f))}')"` : ''}>${f && figUrl(f) ? '' : FIG_VAZIA}</div><div class="fig-nome"><span class="fig-n">${String(n).padStart(2, '0')}</span><span>${esc((f && f.t) || 'Roberto Dinamite')}</span></div></div>`;

  function figDoDia(salto = 0) {
    const ok = figsOk(); if (!ok.length) return null;
    const d = new Date(), dia = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    const i = (dia + salto) % ok.length; return { f: ok[i], n: (S.figs || []).indexOf(ok[i]) + 1 };
  }

  function bobFoto() {
    const x = figDoDia(0);
    return x ? `<span class="bob-fig" style="background-image:url('${esc(figUrl(x.f))}')"><i>🧨</i></span>` : '<span class="bola">🧨</span>';
  }

  const FRASES = {
    painel: 'Bora, Gigante! Real economizado é gol na rede.',
    lancamentos: 'Lançou, tá no placar. Nada passa batido pelo VAR.',
    fixas: 'Conta fixa é zaga: tem que estar sempre em dia.',
    mais: 'Gigante da Colina também joga organizado.',
    contas: 'Cada conta é um jogador: todo mundo no time certo.',
    categorias: 'Escalação bem feita ganha o campeonato.',
    porcat: 'Quem está fazendo mais gols contra o seu bolso?',
    catdet: 'Olho no lance: cada gasto conta.',
    cartoes: 'Cartão amarelo avisa. Não deixa virar vermelho.',
    previsao: 'Jogo se ganha antes: mês a mês, sem susto.',
    fechar: 'Apito final: confere o placar real de cada conta.',
    avisos: 'Marcação cerrada nos gastos que fogem do esquema.',
    rateio: 'Cada um paga a sua parte. Time unido!',
    agenda: 'Tabela do campeonato: cada vencimento é um jogo marcado.',
    album: 'Respeita a camisa.'
  };
  if (MER) Object.assign(FRASES, {
    painel: 'Cada real guardado é uma goiaba no pé.', lancamentos: 'Lançou, tá anotado. Nada passa batido.', fixas: 'Conta fixa em dia, cabeça tranquila.',
    mais: 'Tudo em ordem, tintim por tintim.', contas: 'Cada conta no seu lugar.', categorias: 'Saber para onde vai é meio caminho.', porcat: 'Onde o dinheiro está escapando?',
    catdet: 'Olho em cada gasto.', cartoes: 'Fatura conferida não assusta.', previsao: 'Mês planejado, mês sem susto.', fechar: 'Fechou o mês? Confere o saldo real de cada conta.',
    avisos: 'De olho nos gastos que fogem do combinado.', rateio: 'Cada um paga a sua parte.', agenda: 'Cada vencimento no seu dia.', album: 'Suas figurinhas.'
  });

  function rodapeVasco() {
    if (S.view === 'album' || MER) return '';
    const vistas = Object.keys(FRASES), x = figDoDia(vistas.indexOf(S.view) + 1);
    return `<div class="vasco-rodape" role="button" data-go="album">
      ${x ? figCard(x.f, x.n, 'mini') : figCard(null, 1, 'mini vazia')}
      <div class="vr-txt"><small>${x ? 'Figurinha do dia' : 'Álbum do Gigante'}</small><b>${FRASES[S.view] || FRASES.painel}</b>${x ? '' : '<span class="vr-cta">Toque para colar as figurinhas do Dinamite</span>'}</div>
    </div>`;
  }

  function viewAlbum() {
    const figs = S.figs || [], n = figs.length;
    const cards = figs.map((f, i) => `<div class="fig-slot">${figCard(f, i + 1)}
        <input class="fig-leg" data-i="${i}" maxlength="40" placeholder="Legenda (ex.: O chute)" value="${esc(f.t || '')}">
        <button class="btn-link ${S.figDel === i ? 'perigo' : ''}" data-action="fig-rem" data-i="${i}">${S.figDel === i ? 'Toque de novo para descolar' : 'Descolar'}</button></div>`).join('');
    const vazios = n ? '' : [1, 2, 3].map(k => `<div class="fig-slot">${figCard(null, k, 'vazia')}</div>`).join('');
    return `${topbar('Álbum do Gigante', n ? `${n} figurinha${n === 1 ? '' : 's'} colada${n === 1 ? '' : 's'}` : 'Cole as figurinhas do Dinamite', '', 'mais')}
      <div class="album">${cards}${vazios}
        <label class="fig-add">${S.figEnviando ? '<div class="spinner"></div><span>Colando…</span>' : '<b>+</b><span>Colar figurinha</span>'}<input id="fig-file" type="file" accept="image/*" multiple hidden></label>
      </div>
      <div class="faint" style="font-size:12px;margin:12px 4px 0;line-height:1.5">As figurinhas aparecem no card do Bob Dinamite e no rodapé de cada tela, uma por dia. As fotos ficam guardadas só na sua conta, numa área privada; não vão para o site público.${api.demo ? ' No modo demonstração elas somem ao recarregar.' : ''}</div>`;
  }

  // logo: recorta o quadrado do meio e reduz para 192 px
  async function comprimirLogo(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, err) => { img.onload = ok; img.onerror = err; img.src = url; });
      const w = img.naturalWidth, h = img.naturalHeight, l = Math.min(w, h), n = 192;
      const c = document.createElement('canvas'); c.width = c.height = n;
      c.getContext('2d').drawImage(img, (w - l) / 2, (h - l) / 2, l, l, 0, 0, n, n);
      return await new Promise(r => c.toBlob(r, 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }

  async function comprimirFoto(file, max = 900) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, err) => { img.onload = ok; img.onerror = err; img.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.84));
    } finally { URL.revokeObjectURL(url); }
  }

  function mountAlbum() {
    const inp = $('#fig-file');
    if (inp) inp.addEventListener('change', async () => {
      const files = [...inp.files].filter(f => /^image\//.test(f.type)); if (!files.length) return;
      S.figEnviando = true; render();
      try {
        const novos = [];
        for (const f of files) { const blob = await comprimirFoto(f); if (!blob) continue; novos.push({ p: await api.figurinha.upload(blob), t: '' }); }
        S.figs = [...(S.figs || []), ...novos];
        await api.meta.set('figurinhas', S.figs);
        toast(novos.length === 1 ? 'Figurinha colada!' : `${novos.length} figurinhas coladas!`);
      } catch (e) { toast('Erro ao colar: ' + e.message); }
      S.figEnviando = false; render(); carregarFigUrls();
    });
    $$('.fig-leg').forEach(el => el.addEventListener('change', async () => {
      const f = (S.figs || [])[+el.dataset.i]; if (!f) return;
      f.t = el.value.trim();
      try { await api.meta.set('figurinhas', S.figs); render(); } catch (e) { toast('Erro: ' + e.message); }
    }));
  }

  async function removerFigurinha(i) {
    if (S.figDel !== i) { S.figDel = i; render(); return; }
    const f = (S.figs || [])[i]; S.figDel = null; if (!f) return;
    try { await api.figurinha.remove(f.p); } catch (e) { /* arquivo já pode ter sumido */ }
    S.figs.splice(i, 1);
    try { await api.meta.set('figurinhas', S.figs); toast('Figurinha descolada'); } catch (e) { toast('Erro: ' + e.message); }
    render();
  }

  // ---------- esconder os valores (v2.64): troca o texto já na tela, então vale para qualquer lugar do app ----------
  // Só muda o que se vê. Conta, mensagem de WhatsApp e arquivo exportado continuam com o número de verdade.
  const OLHO = { on: store.get('fin_abrir_escondido', false), de: new WeakMap() }; // abre mostrando; quem quiser liga em Mais para abrir escondido (vale por aparelho)
  // de: texto da tela -> [escondido, original]
  const VALOR = /(R\$[\s\u00a0]*(?:menos de )?|\u2060)\d+(?:[.,]\d+)*(?:[\s\u00a0]mil\b)?/g; // R$ 1.234,56 e os números curtos, que levam a marca invisível DIN
  function olhoTexto(n) {
    const v = n.nodeValue; if (!v || !/R\$|\u2060/.test(v)) return; const pai = n.parentElement; if (!pai || pai.closest('script,style,textarea,[data-ver]')) return;
    const novo = v.replace(VALOR, (_, m) => m === '\u2060' ? '•••' : 'R$ ••••'); if (novo !== v) { OLHO.de.set(n, [novo, v]); n.nodeValue = novo; const j = pai.closest('.sheet'); if (j) j.classList.add('tem-valor'); }
  }
  function olhoEm(el, f) { if (el.nodeType === 3) return f(el); if (el.nodeType !== 1) return; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ns = []; while (w.nextNode()) ns.push(w.currentNode); ns.forEach(f); }
  const olhoVe = new MutationObserver(ms => ms.forEach(m => {
    if (m.type === 'characterData') return olhoTexto(m.target);
    if (m.target.id === 'f-valor') m.target.dataset.ver = '1'; // a pessoa está digitando este valor
    m.addedNodes.forEach(n => olhoEm(n, olhoTexto));
  }));
  const olhoBtn = () => `<button class="icon-btn olho" data-action="olho" aria-pressed="${OLHO.on}" aria-label="${OLHO.on ? 'Mostrar os valores' : 'Esconder os valores'}">${OLHO.on ? ICON.olhoNao : ICON.olho}</button>`;
  function olhoAplicar() {
    document.documentElement.classList.toggle('oculto', OLHO.on);
    if (OLHO.on) { olhoEm(document.body, olhoTexto); olhoVe.observe(document.body, { childList: true, subtree: true, characterData: true }); }
    else { olhoVe.disconnect(); olhoEm(document.body, n => { const d = OLHO.de.get(n); if (d && n.nodeValue === d[0]) n.nodeValue = d[1]; }); }
    $$('[data-action="olho"]').forEach(b => { b.outerHTML = olhoBtn(); });
  }
  olhoAplicar();
  function olhoTrocar(on) { OLHO.on = on; olhoAplicar(); }
  // antes dos outros cliques: assim o olho funciona também dentro das janelas, que têm o seu próprio tratamento de toque
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-action="olho"]'); if (!b) return; e.preventDefault(); e.stopPropagation(); olhoTrocar(!OLHO.on); }, true);
  // o valor que a pessoa acabou de digitar continua à vista ao passar para o próximo campo
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('input[inputmode="decimal"]')) e.target.dataset.ver = '1'; }, true);
  let olhoSaiu = 0;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') olhoSaiu = Date.now(); else if (olhoSaiu && !OLHO.on && store.get('fin_abrir_escondido', false) && Date.now() - olhoSaiu > 5 * 60000) olhoTrocar(true); });
  const emMais = (t, g) => jeitoNovo() ? `Mais → ${g} → ${t}` : `Mais → ${t}`; // no jeito novo os itens ficam dentro de grupos
  const topbar = (title, sub = '', right = '', back = '') => `
    <header class="topbar">
      <div style="display:flex;align-items:center;gap:10px;min-width:0">
        ${back ? `<button class="icon-btn" data-go="${back}" aria-label="Voltar">${ICON.back}</button>` : ''}
        <div style="min-width:0"><h1><span class="cruz-t" aria-hidden="true"></span>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      </div>
      <div style="display:flex;gap:8px">${olhoBtn()}${right}</div>
    </header>${api.demo ? '<div class="demo-banner">Modo demonstração: dados de exemplo, salvos só neste navegador.</div>' : ''}`;

  // ---------- faturas de cartão: compras pendentes com etiqueta "cartao-..." agrupadas por vencimento ----------
  const ehCompraCartao = et => (Array.isArray(et) ? et : String(et || '').split(',')).some(t => /^#?cartao-/.test(t.trim()));
  const tagCartao = l => (l.etiquetas || []).find(t => /^cartao-/.test(t));
  const NOMES_CARTAO = { passai: 'Passaí', platinum: 'Platinum', mercadopago: 'Mercado Pago', 'mercado-pago': 'Mercado Pago', obra: 'Obra', click: 'Itaú Click', pierre: 'Pierre' };
  const nomeCartao = tag => { const k = tag.replace(/^cartao-/, ''); if (NOMES_CARTAO[k]) return NOMES_CARTAO[k]; const n = k.replace(/-/g, ' '); return n.charAt(0).toUpperCase() + n.slice(1); };
  function agruparFaturas(lista) {
    const out = [], idx = {};
    lista.forEach(l => {
      const tag = !l.pago && tagCartao(l);
      if (!tag) { out.push(l); return; }
      const k = tag + '|' + l.data;
      if (!idx[k]) { idx[k] = { fatura: true, tag, data: l.data, valor: 0, n: 0, ids: [], tipo: 'despesa' }; out.push(idx[k]); }
      const g = idx[k]; g.valor += l.tipo === 'receita' ? -l.valor : +l.valor; g.n++; g.ids.push(l.id);
    });
    return out;
  }
  function itemFatura(g) {
    const late = g.data < hoje();
    return `<div class="item" role="button" tabindex="0" data-action="ver-fatura" data-tag="${esc(g.tag)}" data-data="${g.data}">
      ${avFatura(g.tag)}
      <div class="main"><div class="title">Fatura ${esc(nomeCartao(g.tag))}</div><div class="meta">vence ${fmtCurto(g.data)} · ${g.n} compra${g.n > 1 ? 's' : ''}${late ? ' · <span class="neg">atrasada</span>' : ''}</div></div>
      <div class="right"><div class="amount num">− ${fmt(g.valor)}</div><button class="pay-btn" data-action="pagar-fatura" data-tag="${esc(g.tag)}" data-data="${g.data}">Marcar paga</button></div></div>`;
  }
  const itemOuFatura = (x, opts) => x.fatura ? itemFatura(x) : itemLanc(x, opts);

  // ---------- cartões ----------
  const CARTOES_CONHECIDOS = { 'cartao-platinum': { nome: 'Platinum', final: '9927', dia_vencimento: 10, cor: '#64748b' }, 'cartao-passai': { nome: 'Passaí', final: '3712', dia_vencimento: 21, cor: '#f97316' }, 'cartao-mercadopago': { nome: 'Mercado Pago', dia_vencimento: 16, cor: '#00b1ea' } };
  const diaNoMes = (mes, dia) => `${mes}-${pad(Math.min(dia, Number(mesRange(mes).fim.slice(8))))}`;
  // lista de cartões: os cadastrados + os que só existem pela etiqueta das compras
  function listaCartoes() {
    const out = (S.cartoes || []).filter(c => c.ativo !== false).map(c => ({ ...c }));
    const tags = new Set(out.map(c => c.etiqueta));
    (S.cartAbertos || []).forEach(l => {
      const t = tagCartao(l); if (!t || tags.has(t)) return; tags.add(t);
      const k = CARTOES_CONHECIDOS[t] || {};
      const v = k.dia_vencimento || Number(l.data.slice(8));
      out.push({ id: null, virtual: true, nome: k.nome || nomeCartao(t), final: k.final || null, etiqueta: t, conta_id: l.conta_id, dia_vencimento: v, dia_fechamento: ((v + 23) % 31) || 31, limite: null, cor: k.cor || '#7c6cff' });
    });
    return out;
  }
  // data de fechamento da fatura que vence em `venc`
  function fechamentoDe(c, venc) { const mv = venc.slice(0, 7); const mf = c.dia_fechamento < c.dia_vencimento ? mv : addMeses(mv, -1); return diaNoMes(mf, c.dia_fechamento); }
  // em qual fatura (vencimento) cai uma compra feita em `data`
  function vencDaCompra(c, data) {
    const m = data.slice(0, 7);
    let fech = diaNoMes(m, c.dia_fechamento);
    if (data >= fech) fech = diaNoMes(addMeses(m, 1), c.dia_fechamento);
    const mf = fech.slice(0, 7);
    return diaNoMes(c.dia_vencimento > c.dia_fechamento ? mf : addMeses(mf, 1), c.dia_vencimento);
  }
  function resumoCartao(c) {
    const itens = (S.cartAbertos || []).filter(l => (l.etiquetas || []).includes(c.etiqueta));
    const porVenc = {};
    itens.forEach(l => { const g = porVenc[l.data] || (porVenc[l.data] = { data: l.data, tot: 0, n: 0 }); g.tot += l.tipo === 'receita' ? -l.valor : +l.valor; g.n++; });
    const faturas = Object.values(porVenc).sort((a, b) => a.data.localeCompare(b.data));
    const h = hoje();
    faturas.forEach(f => { f.fech = fechamentoDe(c, f.data); f.fechada = h >= f.fech; f.atrasada = f.data < h; });
    const usado = faturas.reduce((t, f) => t + f.tot, 0);
    const atual = faturas[0] || null;
    return { faturas, usado, atual, disponivel: c.limite != null ? c.limite - usado : null };
  }
  const cartaoDoLanc = (l, lista = listaCartoes()) => { const t = l && tagCartao(l); return t ? lista.find(c => c.etiqueta === t) : null; };

  // ---------- item de lançamento ----------
  function itemLanc(l, opts = {}) {
    const m = opts.m || catMap(), cm = opts.cm || contaMap();
    const h = hoje();
    let icone, cor, titulo, meta;
    if (l.tipo === 'transferencia') {
      icone = '🔁'; cor = '#7c6cff'; titulo = l.descricao || 'Transferência';
      meta = `${esc(cm[l.conta_id]?.nome || '?')} → ${esc(cm[l.conta_destino_id]?.nome || '?')}`;
    } else {
      const v = catVisual(l.categoria_id, m); icone = v.icone; cor = v.cor;
      titulo = l.descricao || catLabel(l.categoria_id, m);
      const tc = (l.etiquetas || []).find(t => /^cartao-/.test(t)), cn = tc && nomeCartao(tc);
      meta = `${esc(catLabel(l.categoria_id, m))} · ${cn ? '💳 ' + esc(cn) : esc(cm[l.conta_id]?.nome || '?')}`;
    }
    if (opts.fatura) { const d = diaCompra(l); meta = `${d ? `<b class="cp-dia">${fmtCurto(d)}</b>` : l.fixa_id ? 'todo mês' : 'sem o dia da compra'} · ${esc(catLabel(l.categoria_id, m))}`; }
    else if (opts.showDate) { const d = !l._o && l.tipo !== 'transferencia' && tagCartao(l) && diaCompra(l); meta = d && d !== l.data ? `compra ${fmtCurto(d)} · fatura ${fmtCurto(l.data)} · ${meta}` : `${fmtCurto(l.data)} · ${meta}`; }
    const pj = pjPor(pjTag(l, 'proj')), tags = (ehDaCasa(l) ? '<span class="tag">🏠 casa</span>' : '') + (pj && S.view !== 'projeto' ? `<span class="tag">📁 ${esc(pj.nome)}</span>` : '') + (l.etiquetas || []).filter(t => !/^(imp-|cartao-|proj:|parte:|plano:|item:|fatura-paga$|casa$|nao-casa$)/.test(t)).map(t => `<span class="tag">#${esc(t)}</span>`).join('');
    const rec = l.tipo === 'receita';
    const status = l._o ? (l._o.pago ? '' : `<span class="badge ${l.venc < h ? 'late' : 'pend'}">fatura ${fmtCurto(l.venc)}</span>`) : !l.pago ? (l.data < h ? '<span class="badge late">atrasado</span>' : `<span class="badge pend">${rec ? 'a receber' : 'a pagar'}</span>`) : (opts.showPaid ? `<span class="badge ok">✓ ${rec ? 'recebido' : 'pago'}</span>` : '');
    const cls = l.tipo === 'receita' ? 'pos' : l.tipo === 'despesa' ? '' : 'muted';
    const right = opts.payBtn && !l.pago
      ? `<div class="right"><div class="amount num ${cls}">${fmtSigned(l.valor, l.tipo)}</div>${status}<button class="pay-btn" data-action="pagar" data-id="${l.id}">${rec ? 'Marcar recebido' : 'Marcar pago'}</button></div>`
      : `<div class="right"><div class="amount num ${cls}">${fmtSigned(l.valor, l.tipo)}</div>${status}</div>`;
    return `<div class="item" role="button" tabindex="0" data-action="editar" data-id="${l.id}">
      ${avLanc(l, m, cm)}
      <div class="main"><div class="title">${esc(titulo)}${l.comprovante_path ? ' 📎' : ''}</div><div class="meta">${filaMarca(l)}${meta}${tags}</div></div>
      ${right}</div>`;
  }

  // =====================================================================
  // PAINEL
  // =====================================================================
  function calcPainel() {
    const h = hoje(), m = catMap(), cm = contaMap(), ids = obraIds();
    const modo = S.caixa;
    const { fim } = mesRange(mesDe(h));
    const inclui = id => noTotal(cm[id]);
    const saldoContas = S.contas.filter(noTotal).reduce((s, c) => s + (S.saldos[c.id] || 0), 0);
    const saldoBenefTot = S.contas.filter(c => c.ativa && contaBenef(c)).reduce((s, c) => s + (S.saldos[c.id] || 0), 0);
    const sObra = saldoObra();
    // Sem caixa = dinheiro em conta de verdade (contas sem as da obra e sem benefício); a dívida com a obra aparece só como aviso
    const saldoTotal = modo === 'tudo' ? saldoContas : modo === 'obra' ? sObra : saldoContas - saldoContasObra();
    const doModo = l => noCaixa(l, ids);
    let entr = 0, said = 0, entrPrev = 0, saidPrev = 0;
    S.atual.filter(doModo).forEach(l => {
      if (l.tipo === 'transferencia') return;
      if (!contaNoFluxo(l, m, ids)) return;
      if (l.tipo === 'receita') l.pago ? entr += +l.valor : entrPrev += +l.valor;
      else l.pago ? said += +l.valor : saidPrev += +l.valor;
    });
    let delta = 0;
    S.pend.filter(l => l.data <= fim && doModo(l)).forEach(l => {
      if (l.tipo === 'receita' && inclui(l.conta_id)) delta += +l.valor;
      if (l.tipo === 'despesa' && inclui(l.conta_id)) delta -= +l.valor;
      if (l.tipo === 'transferencia') { if ((l.etiquetas || []).includes('emprestimo-obra')) return; if (inclui(l.conta_id)) delta -= +l.valor; if (inclui(l.conta_destino_id)) delta += +l.valor; }
    });
    const pend = S.pend.filter(doModo);
    const atrasadas = pend.filter(l => l.data < h);
    const proximas = pend.filter(l => l.data >= h && l.data <= addDays(h, 15));
    const vence2 = pend.filter(l => l.data >= h && l.data <= addDays(h, 1) && l.tipo !== 'receita');
    const negativas = S.contas.filter(c => c.ativa && (S.saldos[c.id] || 0) < 0);
    const classificar = S.atual.filter(l => doModo(l) && isAClassificar(l, m));
    let gastos;
    if (modo === 'obra') {
      const g = {};
      S.atual.filter(l => isObra(l, ids) && l.tipo === 'despesa' && !isAjuste(l)).forEach(l => { const k = (l.descricao || 'Sem descrição').trim(); g[k] = (g[k] || 0) + +l.valor; });
      gastos = Object.entries(g).map(([nome, v]) => ({ c: { id: null, nome, icone: '🏗️', cor: '#eab308' }, v })).sort((a, b) => b.v - a.v);
    } else {
      const porCat = {};
      S.atual.forEach(l => {
        if (l.tipo !== 'despesa' || isNeutro(l, m)) return;
        const t = topCat(m[l.categoria_id], m); const k = t ? t.id : '_';
        porCat[k] = (porCat[k] || 0) + +l.valor;
      });
      gastos = Object.entries(porCat).map(([id, v]) => ({ c: m[id] || { id: null, nome: 'A classificar', icone: '❓', cor: '#94a3b8' }, v })).sort((a, b) => b.v - a.v);
    }
    const ultimos = S.atual.filter(doModo).slice(0, 5);
    if (modo === 'pessoal') { const RM = resumoMes(S.atual); entr = RM.feito.ent; said = RM.feito.sai; entrPrev = RM.falta.ent; saidPrev = RM.falta.sai; }
    if (modo === 'obra') delta = 0; // caixa da obra não tem previsão: só o que já aconteceu
    return { modo, saldoContas, saldoBenefTot, sObra, saldoTotal, entr, said, entrPrev, saidPrev, previsao: saldoTotal + delta, atrasadas, proximas, vence2, negativas, classificar, gastos, ultimos };
  }

  // =====================================================================
  // AVISOS INTELIGENTES (tudo calculado aqui no aparelho, sem custo)
  // =====================================================================
  const chaveDesc = d => tokens(d).filter(w => !/^\d/.test(w) && !['cartao', 'platinum', 'passai', 'pierre', 'mercado', 'pago', 'parcela'].includes(w)).slice(0, 2).join(' ');
  const ehAssinatura = (l, m) => { const c = m[l.categoria_id]; const t = c && topCat(c, m); return !!c && /assinatura|servi[cç]os digitais|streaming|apple|software/i.test(`${t && t.nome} ${c.nome}`); };

  function calcInsights() {
    const h = hoje(), m = catMap(), ids = obraIds(), mes0 = mesDe(h);
    const hist = (S.hist || []).filter(l => l.tipo !== 'transferencia' && !isAjuste(l) && !isObra(l, ids));
    const avisos = [], perdas = [];
    // 1) cobrança duplicada: mesma descrição e valor, na mesma conta, com até 3 dias de diferença
    const rec = hist.filter(l => l.tipo === 'despesa' && l.data >= addDays(h, -45) && !/parcela/i.test(l.descricao || ''));
    const vistos = new Set();
    rec.forEach(a => {
      if (vistos.has(a.id)) return;
      const k = chaveDesc(a.descricao); if (!k) return;
      const b = rec.find(x => x.id !== a.id && !vistos.has(x.id) && x.conta_id === a.conta_id && Math.abs(+x.valor - +a.valor) < 0.005 && chaveDesc(x.descricao) === k && Math.abs((parseYmd(x.data) - parseYmd(a.data)) / 864e5) <= 3 && !(x.fixa_id && a.fixa_id));
      if (b) { vistos.add(a.id); vistos.add(b.id); if (avisos.filter(v => v.tipo === 'dup').length < 2) avisos.push({ tipo: 'dup', ico: '🖥️', cls: 'amber', q: a.descricao, txt: `<b>Chama o VAR: cobrança repetida?</b> ${esc(a.descricao)} ${fmt(a.valor)} aparece 2 vezes (${fmtCurto(a.data)} e ${fmtCurto(b.data)}). Confira se não cobraram em dobro.` }); }
    });
    // 2) assinatura nova ou que aumentou
    const subs = {};
    hist.filter(l => l.tipo === 'despesa' && ehAssinatura(l, m)).forEach(l => { const k = chaveDesc(l.descricao); if (!k) return; const mm = l.data.slice(0, 7); (subs[k] = subs[k] || {})[mm] = Math.max((subs[k] || {})[mm] || 0, +l.valor); subs[k]._d = subs[k]._d || l.descricao; });
    Object.entries(subs).forEach(([k, o]) => {
      const meses = Object.keys(o).filter(x => !x.startsWith('_')).sort();
      const ult = meses[meses.length - 1]; if (!ult || ult < addMeses(mes0, -1)) return;
      const ant = meses.filter(x => x < ult);
      if (!ant.length) { if (meses.length === 1 && Object.keys(subs).length > 1 && ult >= addMeses(mes0, -1)) avisos.push({ tipo: 'sub', ico: '🆕', cls: 'blue', q: o._d, txt: `<b>Assinatura nova:</b> ${esc(o._d)} ${fmt(o[ult])}/mês. Se não for usar, cancele antes da próxima cobrança.` }); return; }
      const antV = o[ant[ant.length - 1]];
      if (o[ult] > antV * 1.03 && o[ult] - antV >= 1) avisos.push({ tipo: 'sub', ico: '📈', cls: 'amber', q: o._d, txt: `<b>${esc(o._d)} aumentou:</b> de ${fmt(antV)} para ${fmt(o[ult])} (+${fmt(o[ult] - antV)}/mês, ${fmt((o[ult] - antV) * 12)}/ano).` });
    });
    // 3) categoria acima da média dos 3 meses anteriores
    const porMes = {};
    hist.filter(l => l.tipo === 'despesa' && !isNeutro(l, m)).forEach(l => { const t = topCat(m[l.categoria_id], m); if (!t || t.nome === 'A classificar') return; const mm = l.data.slice(0, 7); ((porMes[t.id] = porMes[t.id] || {})[mm] = (porMes[t.id][mm] || 0) + +l.valor); });
    const ant3 = [1, 2, 3].map(i => addMeses(mes0, -i));
    Object.entries(porMes).map(([id, o]) => ({ id, cur: o[mes0] || 0, media: ant3.reduce((t, mm) => t + (o[mm] || 0), 0) / 3 })).sort((a, b) => (b.cur - b.media) - (a.cur - a.media)).slice(0, 2).forEach(({ id, cur, media }) => {
      if (media > 50 && cur > media * 1.25 && cur - media > 150) avisos.push({ tipo: 'cat', ico: '🔺', cls: 'amber', txt: `<b>${esc(m[id].nome)}</b> já está em ${fmt(cur)} este mês, ${fmt(cur - media)} acima da sua média (${fmt(media)}).`, go: null });
    });
    // 4) cartão perto do limite
    listaCartoes().forEach(c => { if (!c.limite) return; const r = resumoCartao(c); const pc = r.usado / c.limite; if (pc >= 0.85) avisos.push({ tipo: 'lim', ico: pc >= 1 ? '🟥' : '🟨', cls: pc >= 1 ? 'red' : 'amber', go: 'cartoes', txt: `<b>${pc >= 1 ? 'Cartão vermelho' : 'Cartão amarelo'}: ${esc(c.nome)}</b> com ${Math.round(pc * 100)}% do limite usado (${fmt(r.usado)} de ${fmt(c.limite)}). Sobram ${fmt(Math.max(c.limite - r.usado, 0))}.` }); });
    // 5) vencimentos da semana
    const semana = agruparFaturas((S.pend || []).filter(l => l.tipo !== 'receita' && l.data >= h && l.data <= addDays(h, 7) && noCaixa(l, ids)));
    if (semana.length) avisos.push({ tipo: 'sem', ico: '🗓️', cls: 'blue', txt: `<b>Esta semana vencem ${semana.length}</b> ${semana.length > 1 ? 'contas' : 'conta'}: ${fmt(semana.reduce((t, x) => t + +(x.valor != null ? x.valor : x.tot || 0), 0))}.` });
    // rateio Vivo: a partir do dia 5, quem ainda não pagou
    if (recurso('rateio') && Number(h.slice(8)) >= 5) { try { const R = statusRateio(mes0); const pend = R.pessoas.filter(x => !x.pago); if (pend.length) avisos.push({ tipo: 'rat', ico: '📱', cls: 'amber', go: 'rateio', txt: `<b>Rateio Vivo:</b> ${pend.length} ${pend.length > 1 ? 'pessoas ainda não pagaram' : 'pessoa ainda não pagou'} (${fmt(pend.reduce((t, x) => t + x.valor, 0))}). Toque para cobrar.` }); } catch (e) {} }
    // 6) meus avisos (regras do Vitor)
    (S.avisosReg || []).forEach(r => { const st = statusAviso(r); if (st.pct >= 0.8) avisos.push({ tipo: 'reg', ico: st.pct >= 1 ? '🚨' : '🔔', cls: st.pct >= 1 ? 'red' : 'amber', go: 'avisos', txt: `<b>${esc(st.nome)}</b>: ${fmt(st.tot)} este mês ${st.pct >= 1 ? 'passou do' : 'perto do'} limite de ${fmt(r.limite)}.` }); });

    // ---------- onde está perdendo dinheiro (últimos 90 dias) ----------
    const d90 = (S.hist || []).filter(l => l.tipo === 'despesa' && !isAjuste(l) && l.data >= addDays(h, -90));
    const txt = l => semAcento(`${l.descricao || ''} ${l.observacao || ''} ${catLabel(l.categoria_id, m)}`);
    const grupo = (nome, re, dica) => { const xs = d90.filter(l => re.test(txt(l))); if (xs.length) perdas.push({ nome, tot: xs.reduce((t, l) => t + +l.valor, 0), n: xs.length, dica }); };
    grupo('Tarifas e mensalidades de cartão/banco', /tarifa|cesta de serv|mensalidade (do )?(plano|cartao)|anuidade|manutencao de conta|pacote de serv/, 'Peça isenção ou troque por conta/cartão sem tarifa.');
    grupo('Juros, multas e encargos', /juros|multa|encargo|rotativo|cheque especial|mora\b/, 'Pagar em dia e não entrar no cheque especial zera isso.');
    grupo('Compras com IOF (em dólar)', /\biof\b|us\$|usd|dolar/, 'Compras em dólar pagam IOF. Se der, pague em real ou junte num cartão com cashback.');
    { const xs = d90.filter(l => /pix (no|via) cartao|com taxa/.test(txt(l))); if (xs.length) perdas.push({ nome: 'Pix pelo cartão (com taxa)', tot: xs.reduce((t, l) => t + +l.valor, 0), n: xs.length, dica: 'O Pix no cartão cobra ~4% de taxa. Pague pela conta quando puder.', soValor: true }); }
    const subsFix = S.fixas.filter(f => f.ativa && f.tipo === 'despesa' && ehAssinatura(f, m));
    if (subsFix.length) { const t = subsFix.reduce((x, f) => x + +f.valor, 0); perdas.push({ nome: `Assinaturas (${subsFix.length})`, tot: t, n: subsFix.length, mensal: true, dica: `${fmt(t * 12)} por ano: ${subsFix.map(f => esc(f.descricao.replace(/^Cartão [^:]+: /, ''))).slice(0, 4).join(', ')}. Cancele as que usa pouco.` }); }
    const cashF = S.fixas.find(f => f.ativa && f.tipo === 'receita' && /cashback/i.test(f.descricao));
    const atras = (S.pend || []).filter(l => l.tipo === 'despesa' && l.data < h && l.fixa_id && noCaixa(l, ids));
    if (cashF && atras.length) perdas.push({ nome: 'Cashback em risco', tot: +cashF.valor, n: atras.length, mensal: true, dica: `${atras.length} conta${atras.length > 1 ? 's' : ''} atrasada${atras.length > 1 ? 's' : ''}. O ${esc(cashF.descricao.split('(')[0].trim())} depende de pagar em dia.` });
    const ordem = { dup: 0, lim: 1, reg: 2, rat: 3, sub: 4, cat: 5, sem: 6 };
    avisos.sort((a, b) => ordem[a.tipo] - ordem[b.tipo]);
    return { avisos: avisos.slice(0, 6), perdas };
  }

  function cardPerdas(perdas) {
    return `<div class="section-title">Onde dá para economizar</div><div class="card perdas">${perdas.map(x => `
      <div class="perda"><div class="perda-h"><span>${esc(x.nome)}</span><b class="num neg">${fmt(x.tot)}${x.mensal ? '/mês' : ''}</b></div>
      <div class="perda-d">${x.mensal ? '' : `${x.n} lançamento${x.n > 1 ? 's' : ''} em 90 dias. `}${x.dica}</div></div>`).join('')}</div>`;
  }

  // ---------- meus avisos: "me avise se X passar de R$ Y" (por mês) ----------
  function statusAviso(r) {
    const m = catMap(), mes0 = mesDe(hoje());
    const doMes = [...new Map([...(S.atual || []), ...(S.hist || []).filter(l => l.data.slice(0, 7) === mes0)].map(l => [l.id, l])).values()].filter(l => l.tipo === 'despesa' && !isAjuste(l));
    let xs, nome;
    if (r.cat) { const tree = catTree(r.cat); xs = doMes.filter(l => tree.has(l.categoria_id)); nome = catLabel(r.cat, m); }
    else { const q = semAcento(r.texto || ''); xs = doMes.filter(l => semAcento(`${l.descricao || ''} ${(l.etiquetas || []).join(' ')}`).includes(q)); nome = `“${r.texto}”`; }
    const tot = xs.reduce((t, l) => t + +l.valor, 0);
    return { nome, tot, n: xs.length, pct: r.limite ? tot / r.limite : 0 };
  }

  function viewAvisos() {
    const regs = S.avisosReg || [], m = catMap();
    const tops = S.cats.filter(c => !c.pai_id && c.ativa && c.tipo !== 'receita');
    const opts = tops.map(t => `<option value="${t.id}">${esc(t.icone)} ${esc(t.nome)}</option>${S.cats.filter(c => c.pai_id === t.id && c.ativa).map(c => `<option value="${c.id}">   ${esc(t.nome)} › ${esc(c.nome)}</option>`).join('')}`).join('');
    const lista = regs.map(r => { const st = statusAviso(r), pc = Math.min(st.pct, 1);
      return `<div class="card aviso-r"><div class="perda-h"><span>${esc(st.nome)}</span><button class="ghost-btn" data-action="av-del" data-id="${r.id}">Remover</button></div>
        <div class="bar" style="margin-top:8px"><i style="width:${(pc * 100).toFixed(1)}%;background:${st.pct >= 1 ? 'var(--red)' : st.pct >= 0.8 ? 'var(--amber)' : 'var(--green)'}"></i></div>
        <div class="muted" style="font-size:13px;margin-top:6px">${fmt(st.tot)} de ${fmt(r.limite)} este mês${st.pct >= 1 ? ' · <b class="neg">passou</b>' : st.pct >= 0.8 ? ' · <b style="color:var(--amber)">perto do limite</b>' : ''}</div></div>`; }).join('');
    return `${topbar('Meus avisos', 'Me avise se um gasto passar de um valor no mês', '', 'mais')}
      ${lista || '<div class="card empty" style="padding:18px">Nenhum aviso ainda. Crie o primeiro abaixo.</div>'}
      <div class="section-title">Novo aviso</div>
      <div class="card av-form">
        <label>Quando o gasto do mês em<select id="av-cat"><option value="">— escrever um nome (ex.: ifood) —</option>${opts}</select></label>
        <input class="input" id="av-txt" placeholder="ou um nome/etiqueta: ifood, uber, #viagem" autocomplete="off">
        <label>passar de<input class="input num" id="av-lim" inputmode="decimal" placeholder="R$ 500,00"></label>
        <button class="btn" data-action="av-add" style="margin-top:10px">Criar aviso</button>
      </div>
      <div class="faint" style="font-size:12px;margin:10px 4px">O aviso aparece no Painel quando chegar a 80% e quando passar do valor.</div>`;
  }

  function ratLer() { $$('.rat-ed').forEach(row => { const x = S.ratEdit[+row.dataset.i]; if (!x) return; $$('[data-f]', row).forEach(inp => { x[inp.dataset.f] = inp.value; }); }); }

  async function salvarAvisos(lista) {
    await api.meta.set('avisos', lista); S.avisosReg = lista; render();
  }

  // =====================================================================
  // RATEIO VIVO: quem já pagou a parte do plano + cobrança pelo WhatsApp
  // =====================================================================
  const RATEIO_PADRAO = { dia: 7, pessoas: [['Ayra', 130, 'ayra'], ['Victor', 130, 'victor lima'], ['Magno', 130, 'magno do carmo'], ['Guilherme', 130, 'guilherme martins rabelo'], ['Eduardo', 130, 'eduardo'], ['Carlos', 130, 'carlos magno'], ['Letícia (3 linhas)', 390, 'leticia castro']].map(([nome, valor, extrato]) => ({ id: uuid(), nome, valor, tel: '', extrato })), pagos: {} };
  const cfgRateio = () => S.rateio || (usaObraHa() ? RATEIO_PADRAO : { dia: 10, pessoas: [], pagos: {} });
  const fixaRateio = () => S.fixas.find(f => f.ativa && f.tipo === 'receita' && /rateio/i.test(f.descricao) && /vivo/i.test(f.descricao));

  function statusRateio(mes) {
    const cfg = cfgRateio(), pagos = (cfg.pagos || {})[mes] || {};
    // janela do mês M: de 25 do mês anterior a 24 de M (a Vivo debita dia 7; quem paga atrasado depois do 24 marca em Recebi)
    const ini = `${addMeses(mes, -1)}-25`, fim = `${mes}-24`;
    const recs = [...new Map([...(S.hist || []), ...(S.atual || [])].map(l => [l.id, l])).values()].filter(l => l.tipo === 'receita' && l.pago && l.data >= ini && l.data <= fim && !l.fixa_id);
    const usados = new Set();
    // primeiro quem tem "nome no extrato" (mais específico), depois pelo primeiro nome
    const ordem = [...cfg.pessoas].sort((a, b) => (b.extrato ? 1 : 0) - (a.extrato ? 1 : 0));
    const achado = {};
    ordem.forEach(x => {
      if (pagos[x.id]) return;
      const n = semAcento((x.extrato || x.nome).trim());
      const l = n.length >= 3 && recs.find(r => !usados.has(r.id) && (r.etiquetas || []).some(t => /vivo|rateio/.test(t)) && semAcento(`${r.descricao} ${r.observacao || ''}`).includes(n));
      if (l) { usados.add(l.id); achado[x.id] = l; }
    });
    const pessoas = cfg.pessoas.map(x => {
      if (pagos[x.id]) return { ...x, pago: true, quando: pagos[x.id].data, manual: true };
      const l = achado[x.id];
      return l ? { ...x, pago: true, quando: l.data, lanc: l.id } : { ...x, pago: false };
    });
    return { pessoas, tot: pessoas.reduce((t, x) => t + x.valor, 0), recebido: pessoas.filter(x => x.pago).reduce((t, x) => t + x.valor, 0) };
  }

  function linkCobranca(x, mes) {
    const msg = `Oi, ${x.nome}! Tudo bem? Passando pra lembrar da sua parte da Vivo de ${MESES[+mes.slice(5) - 1]}: ${fmt(x.valor)}. A conta debita dia ${cfgRateio().dia}. Pode mandar o Pix quando der. Valeu!`;
    const tel = String(x.tel || '').replace(/\D/g, '');
    return `https://wa.me/${tel ? (tel.length <= 11 ? '55' + tel : tel) : ''}?text=${encodeURIComponent(msg)}`;
  }

  function viewRateio() {
    const h = hoje();
    if (!S.ratMes) S.ratMes = mesDe(h);
    const mes = S.ratMes, R = statusRateio(mes), cfg = cfgRateio();
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="rat-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="rat-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    const topo = topbar('Rateio Vivo', `Debita dia ${cfg.dia} · ${cfg.pessoas.length} pessoas dividem`, `<button class="icon-btn" data-action="rat-editar" aria-label="Editar participantes">✏️</button>`, 'mais');
    if (S.ratEdit) {
      return `${topo}<div class="card" style="margin-top:12px">
        <div class="muted" style="font-size:13px;margin-bottom:8px">Nome, valor por mês, WhatsApp (opcional) e o nome que aparece no Pix, para eu achar o pagamento sozinho no extrato. Fica guardado só na sua conta.</div>
        ${S.ratEdit.map((x, i) => `<div class="rat-ed" data-i="${i}"><input class="input" data-f="nome" value="${esc(x.nome)}" placeholder="Nome"><input class="input num" data-f="valor" inputmode="decimal" value="${String(x.valor).replace('.', ',')}" placeholder="Valor"><button class="ghost-btn" data-action="rat-rem" data-i="${i}" aria-label="Remover">✕</button><input class="input" data-f="tel" inputmode="tel" value="${esc(x.tel || '')}" placeholder="WhatsApp (DDD + número)"><input class="input" data-f="extrato" value="${esc(x.extrato || '')}" placeholder="Nome no Pix (ex.: victor lima)"></div>`).join('')}
        <button class="btn ghost" data-action="rat-add" style="margin-top:8px">+ Pessoa</button>
        <div class="btn-row"><button class="btn ghost" data-action="rat-cancelar">Cancelar</button><button class="btn" data-action="rat-salvar">Salvar</button></div></div>`;
    }
    const linhas = R.pessoas.map(x => `<div class="item rat-p">
        <div class="avatar" style="background:${x.pago ? 'var(--green-soft)' : 'var(--card-2)'}">${x.pago ? '✓' : esc(x.nome[0] || '?')}</div>
        <div class="main"><div class="title">${esc(x.nome)}</div><div class="meta">${x.pago ? `pagou ${x.quando ? 'em ' + fmtCurto(x.quando) : ''}${x.manual ? ' · marcado aqui' : ' · achei no extrato'}` : 'pendente'}</div></div>
        <div class="right"><div class="amount num ${x.pago ? 'pos' : ''}">${fmt(x.valor)}</div>
          ${x.pago ? (x.manual ? `<button class="pay-btn" data-action="rat-desfaz" data-id="${x.id}">Desfazer</button>` : '') : `<div class="rat-bts"><a class="pay-btn wa" href="${linkCobranca(x, mes)}" target="_blank" rel="noopener">Cobrar</a><button class="pay-btn" data-action="rat-pago" data-id="${x.id}">Recebi</button></div>`}</div></div>`).join('');
    const falta = R.tot - R.recebido;
    return `${topo}${nav}
      <div class="summary" style="grid-template-columns:repeat(3,1fr)">
        <div class="s"><div class="k">Total</div><div class="v num">${fmt(R.tot)}</div></div>
        <div class="s"><div class="k">Recebido</div><div class="v num pos">${fmt(R.recebido)}</div></div>
        <div class="s"><div class="k">Falta</div><div class="v num ${falta > 0.004 ? 'neg' : ''}">${fmt(falta)}</div></div>
      </div>
      <div class="list" style="margin-top:12px">${linhas}</div>
      <div class="faint" style="font-size:12px;margin:12px 4px">"Cobrar" abre o WhatsApp com a mensagem pronta; quem envia é você. "Recebi" lança a entrada no Itaú e abate da previsão do rateio do mês. Pix com a etiqueta "vivo" e o nome da pessoa aparecem como pagos sozinhos.</div>`;
  }

  async function salvarRateio(cfg) { await api.meta.set('rateio', cfg); S.rateio = cfg; }

  async function marcarRateioPago(pid) {
    const cfg = JSON.parse(JSON.stringify(cfgRateio())), mes = S.ratMes, x = cfg.pessoas.find(y => y.id === pid); if (!x) return;
    const fx = fixaRateio(), h = hoje();
    const conta = fx ? fx.conta_id : (S.contas.find(c => /ita[uú]/i.test(c.nome)) || S.contas[0]).id;
    const novo = await api.lanc.save({ tipo: 'receita', valor: x.valor, data: h, pago: true, conta_id: conta, conta_destino_id: null, categoria_id: fx ? fx.categoria_id : null,
      descricao: `Rateio Vivo: ${x.nome}`, observacao: `Parte de ${nomeMes(mes)}`, etiquetas: ['vivo', 'rateio'], origem: 'manual' });
    // abate da receita prevista do rateio no mês (fixa), para não contar duas vezes
    if (fx) {
      const prev = [...(S.pend || []), ...(S.posPend || []), ...((S.fxCache || {})[mes] || []), ...(S.atual || [])].find(l => l.fixa_id === fx.id && !l.pago && l.data.slice(0, 7) === mes);
      if (prev) { const resto = Math.round((+prev.valor - x.valor) * 100) / 100; if (resto > 0.004) await api.lanc.save({ id: prev.id, valor: resto }); else await api.lanc.remove(prev.id); }
    }
    cfg.pagos = cfg.pagos || {}; (cfg.pagos[mes] = cfg.pagos[mes] || {})[pid] = { data: h, lanc: novo && novo.id };
    await salvarRateio(cfg);
    toast(`${x.nome}: ${fmt(x.valor)} recebido`);
    await refresh();
  }

  async function desfazerRateio(pid) {
    const cfg = JSON.parse(JSON.stringify(cfgRateio())), mes = S.ratMes, reg = ((cfg.pagos || {})[mes] || {})[pid], x = cfg.pessoas.find(y => y.id === pid);
    if (!reg || !x) return;
    if (reg.lanc) { try { await api.lanc.remove(reg.lanc); } catch (e) {} }
    const fx = fixaRateio();
    if (fx) { const prev = [...(S.pend || []), ...(S.posPend || []), ...((S.fxCache || {})[mes] || []), ...(S.atual || [])].find(l => l.fixa_id === fx.id && !l.pago && l.data.slice(0, 7) === mes); if (prev) await api.lanc.save({ id: prev.id, valor: Math.round((+prev.valor + x.valor) * 100) / 100 }); }
    delete cfg.pagos[mes][pid];
    await salvarRateio(cfg); await refresh();
  }

  // =====================================================================
  // MOVIMENTO DO MÊS: sem caixa x caixa da obra x com caixa (só o que já aconteceu)
  // =====================================================================
  function movimentoMes(lista) {
    const ids = obraIds(), R = { sem: { ent: 0, sai: 0 }, obra: { ent: 0, sai: 0 }, com: { ent: 0, sai: 0 } };
    lista.forEach(l => {
      if (!l.pago || l.tipo === 'transferencia' || isAjuste(l)) return;
      const v = +l.valor, k = isObra(l, ids) && !obraPessoal(l, ids) ? 'obra' : 'sem', c = l.tipo === 'receita' ? 'ent' : 'sai';
      R[k][c] += v; R.com[c] += v;
    });
    return R;
  }

  // saldo que veio do mês passado + entrou − saiu = saldo de hoje, por grupo de contas (igual ao extrato do banco)
  // movimento de um mês por grupo de contas: veio do mês anterior + entrou − saiu = fim do mês (ou hoje, no mês corrente)
  // dep = lançamentos pagos DEPOIS do mês (para voltar do saldo de hoje até o fim daquele mês)
  function movContas(mes = mesDe(hoje()), lm = S.atual, dep = []) {
    const ids = obraIds(), { ini, fim } = mesRange(mes);
    const grupo = c => !c || !c.ativa ? null : contaObra(c.id) ? 'obra' : noTotal(c) ? 'sem' : null;
    const cm = contaMap();
    const R = {}; ['sem', 'obra', 'com'].forEach(k => R[k] = { hoje: 0, ent: 0, sai: 0, entObra: 0, saiObra: 0 });
    S.contas.forEach(c => { const g = grupo(c); if (!g) return; const v = S.saldos[c.id] || 0; R[g].hoje += v; R.com.hoje += v; });
    const conta0 = (c, l) => c && (!c.data_saldo_inicial || l.data >= c.data_saldo_inicial);
    [...new Map((dep || []).map(l => [l.id, l])).values()].filter(l => l.pago && l.data > fim).forEach(l => {
      const v = +l.valor, co = cm[l.conta_id], cd = cm[l.conta_destino_id], go = conta0(co, l) ? grupo(co) : null, gd = l.tipo === 'transferencia' && conta0(cd, l) ? grupo(cd) : null;
      const d = l.tipo === 'receita' ? -v : v; // desfaz: receita depois do mês tira, despesa devolve
      if (l.tipo !== 'transferencia') { if (go) { R[go].hoje += d; R.com.hoje += d; } }
      else { if (go) { R[go].hoje += v; R.com.hoje += v; } if (gd) { R[gd].hoje -= v; R.com.hoje -= v; } }
    });
    const lista = [...new Map([...(lm || [])].map(l => [l.id, l])).values()].filter(l => l.pago && l.data >= ini && l.data <= fim);
    const ehObra = l => isObra(l, ids) || (l.etiquetas || []).includes('emprestimo-obra') || (l.etiquetas || []).includes('obra');
    lista.forEach(l => {
      const v = +l.valor, co = cm[l.conta_id], cd = cm[l.conta_destino_id];
      const conta = c => c && (!c.data_saldo_inicial || l.data >= c.data_saldo_inicial);
      const go = conta(co) ? grupo(co) : null, gd = l.tipo === 'transferencia' && conta(cd) ? grupo(cd) : null;
      const mov = (g, lado) => { if (!g) return; R[g][lado] += v; if (g === 'sem' && (ehObra(l) || (l.tipo === 'transferencia' && (gd === 'obra' || go === 'obra')))) R[g][lado + 'Obra'] += v; };
      if (l.tipo === 'receita') { mov(go, 'ent'); if (go) R.com.ent += v; }
      else if (l.tipo === 'despesa') { mov(go, 'sai'); if (go) R.com.sai += v; }
      else {
        if (go !== gd) { mov(go, 'sai'); mov(gd, 'ent'); }
        if (!go && gd) R.com.ent += v; if (go && !gd) R.com.sai += v;
      }
    });
    Object.values(R).forEach(x => { x.veio = Math.round((x.hoje - x.ent + x.sai) * 100) / 100; });
    return R;
  }

  function quadroMovimento() {
    const h = hoje(), mesNome = nomeMes(mesDe(h)).split(' ')[0], antNome = nomeMes(addMeses(mesDe(h), -1)).split(' ')[0];
    const R = movContas();
    const col = (k, rot, cls) => { const x = R[k]; return `<button class="mov-c ${S.caixa === k.replace('sem', 'pessoal').replace('com', 'tudo') ? 'on' : ''} ${cls}" data-action="caixa" data-c="${k === 'sem' ? 'pessoal' : k === 'com' ? 'tudo' : 'obra'}">
        <span class="mov-t">${rot}</span>
        <span class="mov-l"><i>Veio de ${antNome}</i><b class="num">${fmt(x.veio)}</b></span>
        <span class="mov-l"><i>Entrou</i><b class="num pos">+ ${fmt(x.ent)}</b>${x.entObra > 0.004 ? `<em>${fmt(x.entObra)} da obra</em>` : ''}</span>
        <span class="mov-l"><i>Saiu</i><b class="num neg">− ${fmt(x.sai)}</b>${x.saiObra > 0.004 ? `<em>${fmt(x.saiObra)} da obra</em>` : ''}</span>
        <span class="mov-l mov-r"><i>Hoje</i><b class="num ${x.hoje < 0 ? 'neg' : ''}">${fmt(x.hoje)}</b></span></button>`; };
    return `<div class="section-title">Movimento de ${mesNome} até hoje</div>
      <div class="mov">${col('sem', '👤 Sem caixa', '')}${col('obra', CXi() + ' ' + esc(CX()), 'obra')}${col('com', 'Com caixa', '')}</div>
      <div class="faint" style="font-size:11.5px;margin:6px 4px 0;line-height:1.5">Igual ao extrato do banco: o que sobrou de ${antNome} + o que entrou − o que saiu = o saldo de hoje. Sem caixa = suas contas, sem as da obra. Caixa da obra = as contas marcadas como da obra. Benefícios (como iFood) ficam de fora. Dinheiro passado da sua conta para a da obra conta como saída no Sem caixa e entrada no Caixa da obra. Para ver só os seus gastos por categoria, toque em 📊 Ver o mês por categoria.</div>`;
  }

  // caixa da obra mês a mês (modo Caixa da obra)
  function obraMesAMes() {
    const mes0 = mesDe(hoje());
    const todos = [...new Map([...(S.hist || []), ...(S.atual || [])].map(l => [l.id, l])).values()];
    const meses = [0, 1, 2, 3].map(i => addMeses(mes0, -i));
    const linhas = meses.map(mm => { const R = movimentoMes(todos.filter(l => l.data.slice(0, 7) === mm)).obra; return { mm, ...R, res: R.ent - R.sai }; }).filter(x => x.ent || x.sai);
    if (!linhas.length) return '';
    return `<div class="section-title">${esc(CX())} mês a mês</div><div class="card" style="padding:6px 14px">${linhas.map(x => `
      <div class="pos-l"><span>${nomeMes(x.mm).replace(/^./, c => c.toUpperCase())}<small>entrou ${fmt(x.ent)} · saiu ${fmt(x.sai)}</small></span><b class="num ${x.res < 0 ? 'neg' : 'pos'}">${x.res < 0 ? '−' : '+'} ${fmt(Math.abs(x.res))}</b></div>`).join('')}
      <div class="faint" style="font-size:11.5px;padding:6px 0 8px">Saldo do caixa hoje: <b>${fmt(saldoObra())}</b>. Acertos de saldo não entram nas somas.</div></div>`;
  }

  function calcPosicao(P) {
    const h = hoje(), ids = obraIds(), m = catMap(), cm = contaMap();
    const ate = mesRange(mesDe(addDays(h, 20))).fim;
    const inclui = id => cm[id] && cm[id].ativa && cm[id].incluir_no_total;
    const benef = id => /ifood|benef|vale|refei|alimenta/i.test((cm[id] && cm[id].nome) || '');
    const saldoBenef = S.contas.filter(c => c.ativa && c.incluir_no_total && benef(c.id)).reduce((t, c) => t + (S.saldos[c.id] || 0), 0);
    const R = { ate, hoje: P.saldoTotal, entra: 0, reemb: 0, benef: 0, fatPes: 0, fatObra: 0, fixas: 0, outros: 0, dReemb: null };
    const itens = [...(S.posPend || S.pend)].filter(l => l.data <= ate && noCaixa(l, ids));
    // fixas ainda não geradas no período
    S.fixas.filter(f => f.ativa).forEach(f => {
      const ult = f.gerada_ate ? mesDe(f.gerada_ate) : addMeses(mesDe(h), -1);
      for (let mm = mesDe(h); mm <= mesDe(ate); mm = addMeses(mm, 1)) {
        if (mm <= ult || mm < mesDe(f.inicio) || (f.fim && mm > mesDe(f.fim))) continue;
        const l = { id: 'fx:' + f.id + mm, fixa_id: f.id, tipo: f.tipo, valor: +f.valor, data: diaNoMes(mm, f.dia_vencimento), conta_id: f.conta_id, categoria_id: f.categoria_id, etiquetas: [], pago: false };
        if (l.data <= ate && noCaixa(l, ids)) itens.push(l);
      }
    });
    const ev = [];
    itens.forEach(l => {
      const v = +l.valor, d = l.data < h ? h : l.data;
      if (l.tipo === 'transferencia') { if ((l.etiquetas || []).includes('emprestimo-obra')) return; const sg = (inclui(l.conta_destino_id) && !benef(l.conta_destino_id) ? 1 : 0) - (inclui(l.conta_id) && !benef(l.conta_id) ? 1 : 0); if (sg) { if (sg > 0) R.entra += v; else R.outros += v; ev.push({ d, v: sg * v }); } return; }
      if (!inclui(l.conta_id)) return;
      if (l.tipo === 'receita') {
        if (benef(l.conta_id)) { R.benef += v; return; }
        if ((l.etiquetas || []).includes('reembolso')) { R.reemb += v; if (!R.dReemb || d < R.dReemb) R.dReemb = d; ev.push({ d, v, re: true }); return; }
        R.entra += v; ev.push({ d, v }); return;
      }
      if (benef(l.conta_id)) return;
      if (tagCartao(l)) { if (isObra(l, ids)) R.fatObra += v; else R.fatPes += v; }
      else if (l.fixa_id) R.fixas += v; else R.outros += v;
      ev.push({ d, v: -v });
    });
    ev.sort((a, b) => a.d.localeCompare(b.d) || b.v - a.v);
    const minimo = semRe => { let sal = R.hoje, mn = R.hoje, dm = h; ev.forEach(e => { if (semRe && e.re) return; sal += e.v; if (sal < mn - 0.004) { mn = sal; dm = e.d; } }); return { v: mn, d: dm }; };
    R.min = minimo(false); R.minSem = minimo(true);
    R.sobra = R.hoje + R.entra + R.reemb - R.fatPes - R.fatObra - R.fixas - R.outros;
    return R;
  }

  function quadroPosicao(P) {
    const R = calcPosicao(P);
    const lin = (rot, v, cls, sub) => `<div class="pos-l"><span>${rot}${sub ? `<small>${sub}</small>` : ''}</span><b class="num ${cls}">${v}</b></div>`;
    const fat = R.fatPes + R.fatObra;
    let nota = '';
    if (R.min.v < 0) nota = `<div class="pos-alerta neg">⚠️ O saldo fica <b>negativo em ${fmt(Math.abs(R.min.v))}</b> em ${fmtCurto(R.min.d)}.</div>`;
    else if (R.reemb && R.minSem.v < 0) nota = `<div class="pos-alerta">💡 Conta com os reembolsos (${fmt(R.reemb)}, previstos para ${fmtCurto(R.dReemb)}). Sem eles, ficaria <b>negativo em ${fmt(Math.abs(R.minSem.v))}</b> em ${fmtCurto(R.minSem.d)}. Se caírem no Inter, passe para o Itaú.</div>`;
    else nota = `<div class="pos-alerta ok">Menor saldo no período: <b>${fmt(R.min.v)}</b> em ${fmtCurto(R.min.d)}.</div>`;
    return `<div class="card posicao">
      <div class="pos-h"><span>Posição até ${fmtCurto(R.ate)}</span><button data-go="previsao">ver meses</button></div>
      ${lin('Dinheiro hoje', fmt(R.hoje), R.hoje < 0 ? 'neg' : '')}
      ${R.entra ? lin('Vai entrar', '+ ' + fmt(R.entra), 'pos', 'salário, benefícios em dinheiro e outros') : ''}
      ${R.reemb ? lin('Reembolsos da obra', '+ ' + fmt(R.reemb), 'pos', `previstos para ${fmtCurto(R.dReemb)}`) : ''}
      ${fat ? lin('Faturas dos cartões', '− ' + fmt(fat), 'neg', R.fatObra ? `${fmt(R.fatPes)} seus + ${fmt(R.fatObra)} da obra` : '') : ''}
      ${R.fixas ? lin('Contas fixas', '− ' + fmt(R.fixas), 'neg') : ''}
      ${R.outros > 0.004 ? lin('Outros a pagar', '− ' + fmt(R.outros), 'neg') : ''}
      <div class="pos-l pos-tot"><span>Sobra em ${fmtCurto(R.ate)}</span><b class="num ${R.sobra < 0 ? 'neg' : 'pos'}">${fmt(R.sobra)}</b></div>
      ${nota}
      ${R.benef ? `<div class="faint" style="font-size:12px;margin-top:6px">À parte: + ${fmt(R.benef)} de iFood/benefícios (só para comida).</div>` : ''}
    </div>`;
  }

  // as contas logo abaixo do card principal: saldo de cada uma, toque abre o extrato
  function contasTopo() {
    const cs = S.contas.filter(c => c.ativa && !/^cart[aã]o/i.test(c.nome)); if (!cs.length) return '';
    const ordem = c => contaBenef(c) ? 3 : contaObra(c.id) ? 2 : c.tipo === 'corrente' ? 0 : 1;
    const lista = [...cs].sort((a, b) => ordem(a) - ordem(b));
    return `<div class="section-title">Suas contas <button data-go="contas">Ver todas</button></div>
      <div class="ct-grid">${lista.map(c => { const v = S.saldos[c.id] || 0, ob = contaObra(c.id); return `
        <button class="ct-c ${ob ? 'obra' : ''}" data-action="ver-conta" data-id="${c.id}">
          <span class="ct-n">${icConta(c)} ${esc(c.nome)}</span>
          <b class="num ${v < 0 ? 'neg' : ''}">${fmt(v)}</b>
          <small>${ob ? '🏗️ caixa da obra' : contaBenef(c) ? '🍔 benefício · fora do total' : c.incluir_no_total ? (TIPOS_CONTA[c.tipo] || '') : 'fora do total'}</small>
        </button>`; }).join('')}</div>`;
  }

  // ---------- Painel montável: você escolhe os blocos e a ordem (Mais → Montar o Painel) ----------
  const BLOCOS = [
    { k: 'saldo', ic: '💰', n: 'Saldo em conta', d: 'Quanto tem em cada conta, com o logo do banco', go: 'contas' },
    { k: 'fluxo', ic: '📊', n: 'Fluxo do mês', d: 'Entrou x saiu, com a saída dividida por categoria', go: 'mes' },
    { k: 'categorias', ic: '🏷️', n: 'Categorias', d: 'A lista de categorias com o gasto do mês', go: 'porcat' },
    { k: 'apagar', ic: '🧾', n: 'Contas a pagar no mês', d: 'O que ainda vence, mês a mês', act: 'ver-pendentes' },
    { k: 'areceber', ic: '💰', n: 'Contas a receber no mês', d: 'O que ainda vai entrar, mês a mês', act: 'ver-pendentes' },
    { k: 'cartoes', ic: '💳', n: 'Cartões', d: 'Fatura, vencimento e limite de cada cartão', go: 'cartoes' },
    { k: 'assinaturas', ic: '🔁', n: 'Assinaturas', d: 'Quanto as assinaturas custam por mês e por ano', go: 'fixas' },
    { k: 'obra', ic: '🏗️', n: 'Caixa da obra', d: 'Saldo do dinheiro da obra', act: 'caixa', c: 'obra' },
    { k: 'ifood', ic: '🍔', n: 'iFood', d: 'Saldo do benefício, à parte do seu dinheiro', go: 'contas' },
    { k: 'agenda', ic: '🗓️', n: 'Agenda', d: 'Os vencimentos dos próximos 7 dias', go: 'agenda' },
    { k: 'vasco', ic: '⚽', n: 'Cantinho do Vasco', d: 'Placar do mês, artilheiro dos gastos e a figurinha do dia', go: 'album' },
    { k: 'previsao', ic: '📅', n: 'Previsão do fim do mês', d: 'Quanto deve sobrar no último dia do mês', go: 'previsao' },
    { k: 'ultimos', ic: '🕑', n: 'Últimos lançamentos', d: 'Os 4 lançamentos mais recentes', go: 'lancamentos' },
    { k: 'fgts', ic: '🏦', n: 'FGTS', d: 'Saldo guardado, fora do dinheiro disponível', go: 'fgts' },
    { k: 'previsto', ic: '🎯', n: 'Previsto x gasto', d: 'Quanto previu e quanto já gastou, com o ritmo do mês e a comida em casa x fora', go: 'orcamento' },
    { k: 'metas', ic: '🏆', n: 'Metas', d: 'Quanto falta para cada meta (reserva de emergência, viagem…)', go: 'metas' }
  ];
  const BLOCOS_INICIO = ['saldo', 'apagar', 'cartoes', 'categorias', 'previsao', 'ultimos']; // v2.50: Início do jeito novo
  const BLOCO = Object.fromEntries(BLOCOS.map(b => [b.k, b]));
  // v2.28: Painel enxuto. Só 5 blocos ligados de saída; o resto fica em "Escolher o que aparece".
  const PAINEL_ESSENCIAL = ['saldo', 'categorias', 'apagar', 'areceber', 'cartoes', 'previsao', 'ultimos'];
  const PAINEL_PADRAO = { v: 3, ordem: [...PAINEL_ESSENCIAL, ...BLOCOS.map(b => b.k).filter(k => !PAINEL_ESSENCIAL.includes(k))], off: BLOCOS.map(b => b.k).filter(k => !PAINEL_ESSENCIAL.includes(k)), jeito: 'resumo' };
  function cfgPainel() {
    let c = S.painelCfg || store.get('fin_painel', null) || PAINEL_PADRAO;
    if (!(c.v >= 2)) c = { ...PAINEL_PADRAO, jeito: c.jeito || 'resumo' }; // quem tinha o Painel cheio passa para o enxuto (dá para religar tudo)
    const ordem = (c.ordem || []).filter(k => BLOCO[k]);
    const off = (c.off || []).filter(k => BLOCO[k]);
    if (!ordem.includes('areceber') && ordem.includes('apagar')) { ordem.splice(ordem.indexOf('apagar') + 1, 0, 'areceber'); if (off.includes('apagar')) off.push('areceber'); } // v2.43: entra logo depois de A pagar
    if (c.v < 3) { [ordem, off].forEach(x => { const i = x.indexOf('categorias'); if (i >= 0) x.splice(i, 1); }); ordem.splice(ordem.indexOf('saldo') + 1, 0, 'categorias'); } // v2.47: categorias passam a ficar logo depois do saldo (dá para tirar)
    BLOCOS.forEach(b => { if (!ordem.includes(b.k)) ordem.push(b.k); }); // bloco novo entra no fim
    return { ordem, off, jeito: c.jeito || 'resumo' };
  }
  async function salvarPainel(c) {
    c = { jeito: cfgPainel().jeito, ...c, v: 3 };
    S.painelCfg = c; store.set('fin_painel', c); render();
    try { await api.meta.set('painel', c); } catch (e) { /* fica salvo neste aparelho */ }
  }
  const blocoPode = k => !(k === 'obra' && !recurso('obra')) && !(k === 'fgts' && !recurso('fgts')) && !(k === 'vasco' && (MER || !recurso('vasco')));
  const blocosOn = () => { const c = cfgPainel(); return c.ordem.filter(k => !c.off.includes(k) && blocoPode(k)); };
  const blocosOff = () => { const c = cfgPainel(); return c.ordem.filter(k => c.off.includes(k) && blocoPode(k)); };

  // gastos do mês por categoria principal, no mesmo critério do fluxo (só o que já saiu)
  function catsDoMes(P) {
    const m = catMap(), ids = obraIds();
    if (P.modo === 'obra') return (P.gastos || []).map(g => ({ id: null, nome: g.c.nome, icone: g.c.icone, cor: g.c.cor, v: g.v, falta: 0 }));
    if (P.modo === 'pessoal') {
      const R = resumoMes(S.usoAtual), vis = k => m[k] || { id: null, nome: 'A classificar', icone: '❓', cor: '#94a3b8' };
      const ks = new Set([...Object.keys(R.feito.cat.sai), ...Object.keys(R.falta.cat.sai)]);
      return [...ks].map(k => { const c = vis(k); return { id: c.id, nome: c.nome, icone: c.icone, cor: c.cor || '#64748b', v: (R.feito.cat.sai[k] || {}).v || 0, falta: (R.falta.cat.sai[k] || {}).v || 0 }; }).filter(x => x.v > 0.004 || x.falta > 0.004).sort((a, b) => b.v - a.v || b.falta - a.falta);
    }
    const g = {};
    (S.usoAtual || []).forEach(l => {
      if (l.tipo !== 'despesa' || isNeutro(l, m) || !noCaixa(l, ids)) return;
      const t = topCat(m[l.categoria_id], m), k = t ? t.id : '_', x = g[k] || (g[k] = { v: 0, falta: 0 });
      l.pago ? x.v += +l.valor : x.falta += +l.valor;
    });
    return Object.entries(g).map(([k, x]) => { const c = m[k] || { id: null, nome: 'A classificar', icone: '❓', cor: '#94a3b8' }; return { id: c.id, nome: c.nome, icone: c.icone, cor: c.cor || '#64748b', ...x }; }).sort((a, b) => b.v - a.v || b.falta - a.falta);
  }

  const LOGOS = [[/ita[uú]/i, 'itaú', '#ec7000', '#fff'], [/inter/i, 'inter', '#ff7a00', '#fff'], [/mercado ?pago/i, 'mp', '#fff', '#1d2b8f'], [/ifood/i, 'iF', '#ea1d2c', '#fff'], [/nubank|nu\b/i, 'nu', '#820ad1', '#fff'], [/cart[aã]o obra|caixa/i, 'cx', '#1c60ab', '#fff'],
    [/passa[ií]/i, 'passaí', '#0b3b8f', '#fff'], [/pierre/i, 'pierre', '#1e293b', '#fff'], [/bradesco/i, 'b', '#cc092f', '#fff'], [/banco do brasil|\bbb\b/i, 'BB', '#fcf000', '#003da5'],
    [/santander/i, 'S', '#ec0000', '#fff'], [/\bc6\b/i, 'C6', '#1a1a1a', '#fff'], [/picpay/i, 'pp', '#21c25e', '#fff'], [/\bxp\b/i, 'xp', '#111', '#fff'], [/neon/i, 'ne', '#00b7ff', '#fff'], [/sicoob/i, 'sc', '#003641', '#7db61c'], [/btg/i, 'btg', '#0b2341', '#fff'],
    [/pagbank|pagseguro/i, 'pag', '#5fae46', '#fff'], [/binance/i, 'bin', '#0b0e11', '#f0b90b'], [/\bokx\b/i, 'okx', '#000', '#fff']];
  // v2.41: ícone igual ao do app no celular (icons/bancos/). Só uso pessoal: na versão vendida, esvaziar esta lista volta às letras
  const ICONES_BANCO = { 'itaú': 'itau.webp', inter: 'inter.svg', mp: 'mercadopago.webp', iF: 'ifood.svg', cx: 'caixa.webp', nu: 'nubank.svg', C6: 'c6.webp', pp: 'picpay.svg', btg: 'btg.webp', pag: 'pagbank.svg', bin: 'binance.webp', okx: 'okx.webp' };
  const iconeBanco = (k, sz) => ICONES_BANCO[k] ? `<span class="lg lg-app" style="width:${sz}px;height:${sz}px;background-image:url('icons/bancos/${ICONES_BANCO[k]}')"></span>` : '';
  // v2.38: bandeiras (desenho simples) e marca de cada cartão
  const BANDEIRAS = {
    master: { n: 'Mastercard', svg: '<svg viewBox="0 0 40 24" aria-hidden="true"><circle cx="14" cy="12" r="10" fill="#eb001b"/><circle cx="26" cy="12" r="10" fill="#f79e1b"/><path d="M20 4A10 10 0 0 1 20 20A10 10 0 0 1 20 4Z" fill="#ff5f00"/></svg>' },
    visa: { n: 'Visa', svg: '<svg viewBox="0 0 52 18" aria-hidden="true"><text x="26" y="15" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-style="italic" font-size="17" fill="#fff" letter-spacing="-.4">VISA</text></svg>' },
    elo: { n: 'Elo', svg: '<svg viewBox="0 0 44 22" aria-hidden="true"><rect width="44" height="22" rx="11" fill="#111"/><circle cx="9" cy="11" r="3" fill="#ffcb05"/><text x="27" y="16" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="14" fill="#fff">elo</text></svg>' },
    amex: { n: 'American Express', svg: '<svg viewBox="0 0 44 24" aria-hidden="true"><rect width="44" height="24" rx="4" fill="#2e77bc"/><text x="22" y="16" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="10" fill="#fff">AMEX</text></svg>' },
    hiper: { n: 'Hipercard', svg: '<svg viewBox="0 0 50 22" aria-hidden="true"><rect width="50" height="22" rx="5" fill="#b3131b"/><text x="25" y="15.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-style="italic" font-size="12" fill="#fff">Hiper</text></svg>' }
  };
  const BANCOS_CARTAO = ['Itaú', 'Nubank', 'Inter', 'Mercado Pago', 'Bradesco', 'Banco do Brasil', 'Caixa', 'Santander', 'C6', 'PicPay', 'Passaí', 'Pierre', 'XP', 'BTG', 'PagBank'];
  // banco do cartão: o escolhido no cartão; senão pelo nome (Passaí, Nubank…); senão o da conta que paga a fatura
  function bancoCartao(c) {
    if (!c) return null; if (c.banco) return c.banco === '-' ? null : c.banco;
    const nm = c.nome || ''; if (LOGOS.some(x => x[0].test(nm))) return nm;
    const co = contaMap()[c.conta_id]; return co && LOGOS.some(x => x[0].test(co.nome)) ? co.nome : null;
  }
  const bandeiraCartao = c => !c ? null : c.bandeira ? (c.bandeira === '-' ? null : c.bandeira) : /passa[ií]/i.test(c.nome || '') ? 'master' : null;
  const bandeiraSvg = c => { const b = BANDEIRAS[bandeiraCartao(c)]; return b ? b.svg : ''; };
  const logoCartao = (c, sz = 30) => { const b = bancoCartao(c); return b ? logoConta({ nome: b }, sz) : ''; };
  // símbolos de lojas e serviços nos lançamentos (v2.42), pelo nome que aparece no extrato.
  // [regra, arquivo em icons/marcas/] ou [regra, fundo, letra, texto]. A ordem importa: a primeira regra que casar vale.
  const LOJAS = [
    [/\bg-?maia\b|\bpriner\b|^aux[ií]lio combust[ií]vel/i, 'priner.webp'],
    [/\bifd\b|ifood/i, 'banco:iF'],
    [/mercado ?livre|^pix marketplace/i, 'mercadolivre.webp'],
    [/shopee/i, 'shopee.svg'],
    [/apple|itunes|icloud/i, 'apple.svg'],
    [/anthropic|\bclaude\b(?! ?(de|da|dos)\b)/i, 'claude.svg'],
    [/supabase/i, 'supabase.svg'],
    [/netflix/i, 'netflix.svg'],
    [/spotify/i, 'spotify.svg'],
    [/audible/i, 'audible.svg'],
    [/amazon(?!as)|prime video|amzn/i, '#232f3e', '#ff9900', 'amz'],
    [/youtube/i, 'youtube.svg'],
    [/google/i, 'google.svg'],
    [/disney/i, '#0b1c5a', '#fff', 'D+'],
    [/\bhbo\b|^max\b/i, 'hbomax.svg'],
    [/playstation/i, 'playstation.svg'],
    [/\bsteam\b/i, 'steam.svg'],
    [/udemy/i, 'udemy.svg'],
    [/paypal/i, 'paypal.svg'],
    [/aliexpress/i, 'aliexpress.svg'],
    [/\buber\b/i, 'uber.svg'],
    [/^99\b|\b99 ?(app|pop|food|t[aá]xi|tecnologia)/i, '#ffd400', '#111', '99'],
    [/buser\b/i, '#ff1f6b', '#fff', 'buser'],
    [/click ?bus/i, '#6c2bd9', '#fff', 'click'],
    [/azul linhas|voe ?azul/i, '#0b2a6f', '#fff', 'azul'],
    [/\blatam\b/i, '#1b0088', '#fff', 'LATAM'],
    [/\bgol linhas/i, '#ff7020', '#fff', 'GOL'],
    [/localiza\b/i, '#00743b', '#fff', 'L'],
    [/booking/i, 'booking.svg'],
    [/airbnb/i, 'airbnb.svg'],
    [/quinto ?andar/i, '#3e54d3', '#fff', '5º'],
    [/telef[oô]nica bras|\bvivo\b/i, '#660099', '#fff', 'vivo'],
    [/\bclaro\b/i, '#da291c', '#fff', 'claro'],
    [/\btim (s\/?a|celular|brasil)\b|^tim\b/i, '#004691', '#fff', 'TIM'],
    [/mc ?donald|mequi/i, 'mcdonalds.svg'],
    [/burger king/i, 'burgerking.svg'],
    [/\bkfc\b/i, 'kfc.svg'],
    [/\bsubway\b/i, '#008938', '#ffc600', 'SUB'],
    [/starbucks/i, 'starbucks.svg'],
    [/\bshell\b/i, 'shell.svg'],
    [/\bipiranga\b/i, '#ffcc00', '#00529b', 'ip'],
    [/petrobras|\bbr mania/i, '#008542', '#ffcc29', 'BR'],
    [/(^|- |d[eé]bito |drogaria |farm[aá]cia )araujo\b/i, '#00843d', '#fff', 'A'],
    [/drogasil|droga ?raia|raia drogasil/i, '#e2001a', '#fff', 'R'],
    [/drogarias? pacheco/i, '#e30613', '#fff', 'DP'],
    [/pague menos/i, '#0a3c8c', '#fff', 'PM'],
    [/supermercados? bh\b/i, '#e30613', '#fff', 'BH'],
    [/carrefour/i, 'carrefour.svg'],
    [/\bassa[ií]\b/i, '#0b3b8f', '#ff7a00', 'A'],
    [/lojas renner|\brenner\b/i, '#e30613', '#fff', 'R'],
    [/dafiti/i, '#111', '#fff', 'dft'],
    [/magalu|magazine luiza/i, '#0086ff', '#fff', 'mgl'],
    [/\bnike\b/i, 'nike.svg'],
    [/\badidas\b/i, 'adidas.svg'],
    [/\bzara\b/i, 'zara.svg'],
    [/\bikea\b/i, 'ikea.svg'],
    [/cemig/i, '#00a859', '#fff', 'cemig'],
    [/copasa/i, '#0072bc', '#fff', 'cps'],
    [/unimed/i, '#00995d', '#fff', 'U'],
    [/mercado ?pago/i, 'banco:mp'],
    [/caixa econ[oô]mica|caixa loterias/i, 'banco:cx'],
    [/\bpix\b/i, 'pix.svg']
  ];
  // o que é só o meio de pagamento não é a loja: "Cartão Passaí: Araujo" é Araujo, "Padaria (iFood Refeição)" é padaria
  const limpaDesc = d => String(d || '').replace(/^cart[aã]o [^:]{2,30}:\s*/i, '').replace(/\s*[–-]\s*cart[aã]o .*$/i, '').replace(/^parcelado /i, '')
    .replace(/\s*\((ifood (alimenta|refei)|mp\b|cart[aã]o final)[^)]*\)/ig, '').trim();
  const lojaDe = desc => LOJAS.find(x => x[0].test(desc));
  function lojaLogo(desc, sz = 44) {
    const d = limpaDesc(desc); if (!d) return '';
    if (/\bfatura\b/i.test(d) && !/^pix/i.test(d)) { const L = LOGOS.find(x => x[0].test(d)) || (/platinu/i.test(d) ? LOGOS[0] : null); if (L) return logoConta({ nome: d.match(L[0]) ? d.match(L[0])[0] : 'Itaú' }, sz); }
    const L = lojaDe(d); if (!L) return '';
    const [, bg, fg, c] = L;
    if (/^banco:/.test(bg)) return iconeBanco(bg.slice(6), sz);
    if (!c) return `<span class="lg lg-app" style="width:${sz}px;height:${sz}px;background-image:url('icons/marcas/${bg}')"></span>`;
    return `<span class="lg lj" style="width:${sz}px;height:${sz}px;background:${bg};color:${fg};font-size:${Math.round(sz * (c.length > 3 ? .27 : c.length > 2 ? .32 : .42))}px">${esc(c)}</span>`;
  }
  // logo de verdade: a foto que você escolhe em Editar conta → Logo (fica na sua área privada)
  const logoFoto = c => { const p = c && S.logos && S.logos[c.id]; return p ? figUrl({ p }) : ''; };
  function logoConta(c, sz = 36) {
    const u = logoFoto(c);
    if (u) return `<span class="lg lg-img" style="width:${sz}px;height:${sz}px;background-image:url('${esc(u)}')"></span>`;
    if (c.icone && !LOGOS.some(x => x[0].test(c.nome || ''))) return `<span class="lg lg-emo" style="width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .55)}px">${esc(c.icone)}</span>`;
    const L = LOGOS.find(x => x[0].test(c.nome || '')) || [null, (c.nome || '?').slice(0, 2).toLowerCase(), c.cor || '#555', '#fff'];
    const ic = L[0] && iconeBanco(L[1], sz); if (ic) return ic;
    return `<span class="lg" style="width:${sz}px;height:${sz}px;background:${L[2]};color:${L[3]};font-size:${Math.round(sz * (L[1].length > 3 ? .3 : .36))}px">${esc(L[1])}</span>`;
  }

  // v2.41: o mesmo ícone em toda tela que mostra conta ou cartão; sem banco conhecido, fica o emoji escolhido
  const temLogo = c => !!logoFoto(c) || LOGOS.some(x => x[0].test(c.nome || ''));
  const icConta = (c, sz = 18) => temLogo(c) ? logoConta(c, sz) : esc(c.icone || '');
  const avLogo = (lg, cor, emoji) => lg ? `<div class="avatar lj-av">${lg}</div>` : `<div class="avatar" style="background:${cor}">${emoji}</div>`;
  const avConta = c => avLogo(temLogo(c) && logoConta(c, 44), hexA(c.cor, .18), esc(c.icone));
  const cartaoDaTag = tag => listaCartoes().find(c => c.etiqueta === tag);
  const avFatura = tag => { const c = cartaoDaTag(tag); return avLogo(c && logoCartao(c, 44), hexA('#7c6cff', .16), '💳'); };

  // o símbolo de um lançamento, igual em toda tela: loja, Pix, bancos da transferência ou a categoria
  function simboloLanc(l, m, cm, sz = 44) {
    if (l.tipo === 'transferencia') {
      const a = (cm || contaMap())[l.conta_id], b = (cm || contaMap())[l.conta_destino_id];
      if (!a || !b || !temLogo(a) || !temLogo(b)) return '';
      const p = Math.round(sz * .62);
      return `<span class="lg-duo" style="width:${sz}px;height:${sz}px">${logoConta(a, p)}${logoConta(b, p)}</span>`;
    }
    return lojaLogo(l.descricao, sz);
  }
  function avLanc(l, m = catMap(), cm) {
    const v = l.tipo === 'transferencia' ? { cor: '#7c6cff', icone: '🔁' } : catVisual(l.categoria_id, m);
    return avLogo(simboloLanc(l, m, cm), hexA(v.cor, .16), v.icone);
  }

  // atalhos no topo do Painel (estilo app do banco): ícone simples + nome, rola para o lado
  const AT_SVG = d => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ATALHOS = [
    ['Contas a pagar', 'data-action="ver-pendentes"', '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>'],
    ['Contas a receber', 'data-action="ver-pendentes" data-l="receber"', '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 20h16"/>'],
    ['Cartões', 'data-go="cartoes"', '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>'],
    ['Categorias', 'data-action="ver-cat" data-id=""', '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15.5 3.6A9 9 0 0 1 20.4 8.5h-4.9z"/>'],
    ['Extrato', 'data-go="lancamentos"', '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'],
    ['Agenda', 'data-go="agenda"', '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'],
    ['O mês', 'data-go="mes"', '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'],
    ['Previsão', 'data-go="previsao"', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
    ['Contas', 'data-go="contas"', '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'],
    ['Álbum', 'data-go="album"', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 17l8-11"/>']
  ];
  const atalhos = () => `<div class="at-row">${ATALHOS.filter(([n]) => n !== 'Álbum' || recurso('album')).map(([n, a, d]) => `<button class="at" ${a}><span class="at-i">${AT_SVG(d)}</span><small>${n}</small></button>`).join('')}</div>`;

  // a goiaba dá o recado do dia (sem números: o detalhe fica nas telas)
  // frase do topo: só diz "em ordem" quando está mesmo (sem atraso, saldo e previsão no azul)
  function lemaDoDia(P) {
    if (!MER || P.modo === 'obra') return LEMA;
    const at = (P.atrasadas || []).length;
    if (at) return `${at} conta${at > 1 ? 's' : ''} atrasada${at > 1 ? 's' : ''}`;
    if (P.saldoTotal < -0.004) return 'Saldo no vermelho';
    if (P.previsao < -0.004) return 'De olho no fim do mês';
    return LEMA;
  }
  function recadoPainel(P) {
    if (P.modo === 'obra') return '';
    const h = hoje(), { fim } = mesRange(mesDe(h)), falta = Math.round((new Date(fim + 'T12:00:00') - new Date(h + 'T12:00:00')) / 864e5);
    let o = []; try { o = orcStatus().filter(x => x.pct >= 1); } catch (e) {}
    if (o.length) return recado(BICHIM ? `<b>Opa, o Bichim atacou ${esc(o[0].nome)}!</b> Passou do limite. Segura ele até o fim do mês?` : `<b>${esc(o[0].nome)} passou do limite.</b> Que tal segurar até o fim do mês?`, 'seria', 'orcamento');
    if (falta <= 0) return recado(BICHIM ? 'Último dia do mês! Veja no Mapa se a goiaba chegou inteira e amanhã <b>feche o mês</b>.' : 'Último dia do mês! Amanhã é dia de <b>fechar o mês</b> e conferir os saldos.', 'festa', 'fechar');
    if (P.previsao < 0) return recado(BICHIM ? `O Bichim tá comendo o mês: a previsão é <b>fechar no vermelho</b>. Faltam ${falta} dias para segurar ele.` : `Faltam ${falta} dias e a previsão é <b>fechar no vermelho</b>. Bora segurar os gastos?`, 'seria', BICHIM ? 'jogo' : 'previsao');
    if (BICHIM) { let todos = []; try { todos = orcStatus(); } catch (e) {}
      if (todos.length && todos.every(x => x.pct < 0.8)) return recado(`<b>Segurou o Bichim!</b> Tudo bem abaixo do limite e o mês fecha no azul.`, 'festa', 'jogo');
      return recado(`O Bichim tá quietinho. Faltam ${falta} dia${falta > 1 ? 's' : ''} e a previsão é <b>fechar no azul</b>. Continua assim!`, '', 'jogo'); }
    return recado(`Faltam ${falta} dia${falta > 1 ? 's' : ''} e a previsão é <b>fechar no azul</b>. Tá indo bem!`, '', 'previsao');
  }
  // =====================================================================
  // v2.31: MAPA e TROFÉUS do BICHIM. O Bichim são os gastinhos que comem o dinheiro escondido.
  // Tudo é calculado dos lançamentos: não salva nada e não mexe em nenhum saldo.
  // =====================================================================
  const bimg = (k, cls = '') => `<img class="bimg ${cls}" src="icons/${k}.svg" alt="" aria-hidden="true">`;
  function jogoHist() {
    if (!S.estHist && !S.estLoad) { S.estLoad = true; api.lanc.range(addDays(hoje(), -150), hoje()).then(r => { S.estHist = r; S.estLoad = false; if (['painel', 'jogo'].includes(S.view)) render(); }).catch(() => { S.estHist = []; S.estLoad = false; }); }
    const vis = new Map(); [...(S.estHist || []), ...(S.atual || [])].forEach(l => vis.set(l.id, l)); return [...vis.values()];
  }
  const diaLocal = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const RX_TARIFA = /tarifa|anuidade|juros|\biof\b|multa|encargo|mora\b|cesta de servi/i;
  // os bichinhos escondidos do mês: assinaturas, tarifas/juros e gastinhos que se repetem
  function bichinhos() {
    const h = hoje(), mm = mesDe(h), m = catMap(), ids = obraIds(), out = [];
    const doMes = (S.atual || []).filter(l => l.tipo === 'despesa' && l.data <= h && mesDe(l.data) === mm && !isObra(l, ids) && !(l.etiquetas || []).includes('fatura-paga') && !isAjuste(l));
    S.fixas.filter(f => f.ativa && f.tipo === 'despesa' && ehAssinatura(f, m)).forEach(f => out.push({ k: 'ass', n: f.descricao, v: +f.valor, txt: 'assinatura todo mês', q: f.descricao }));
    const tar = {}; doMes.filter(l => RX_TARIFA.test(`${l.descricao || ''} ${(m[l.categoria_id] || {}).nome || ''}`)).forEach(l => { const k = (l.descricao || 'Tarifa').trim(); (tar[k] = tar[k] || { k: 'tar', n: k, v: 0, txt: 'tarifa ou juros', q: k }).v += +l.valor; });
    out.push(...Object.values(tar));
    const rep = {}; doMes.filter(l => +l.valor <= 40 && !l.fixa_id && !RX_TARIFA.test(l.descricao || '')).forEach(l => { const c = chaveEst(l.descricao || ''); if (!c) return; (rep[c] = rep[c] || { k: 'rep', n: l.descricao, v: 0, vezes: 0, q: l.descricao }); rep[c].v += +l.valor; rep[c].vezes++; });
    Object.values(rep).filter(x => x.vezes >= 4).forEach(x => out.push({ ...x, txt: `${x.vezes} vezes no mês` }));
    return out.filter(x => x.v > 0.004).sort((a, b) => b.v - a.v);
  }
  function jogo() {
    const c0 = S.caixa; if (c0 === 'obra') S.caixa = 'pessoal';
    let P; try { P = calcPainel(); } finally { S.caixa = c0; }
    const h = hoje(), mm = mesDe(h), { fim } = mesRange(mm), ultimo = h >= fim;
    const hist = jogoHist(), manuais = hist.filter(l => !['fixa', 'importacao'].includes(l.origem));
    const dias = new Set(manuais.map(l => diaLocal(l.criado_em || l.created_at)).filter(Boolean));
    let streak = 0, d = dias.has(h) ? h : addDays(h, -1); while (dias.has(d)) { streak++; d = addDays(d, -1); }
    let o = []; try { o = orcStatus(); } catch (e) {}
    const passou = o.filter(x => x.pct >= 1), atras = (P.atrasadas || []).length;
    const cm = catMap(), delivery = Object.values(cm).filter(c => /delivery/i.test(c.nome)).map(c => c.id);
    const delMes = (S.atual || []).filter(l => l.tipo === 'despesa' && delivery.includes(l.categoria_id) && l.data <= h).length;
    const ultDel = hist.filter(l => l.tipo === 'despesa' && delivery.includes(l.categoria_id)).map(l => l.data).filter(x => x <= h).sort().pop();
    const semDel = delivery.length && ultDel ? Math.round((new Date(h + 'T12:00:00') - new Date(ultDel + 'T12:00:00')) / 864e5) : 0;
    const bich = bichinhos(), totBich = bich.reduce((t, x) => t + x.v, 0), tarifas = bich.filter(x => x.k === 'tar');
    const metaBatida = (S.metas || []).some(x => +x.alvo > 0 && +x.guardado >= +x.alvo);
    let backup = false; try { backup = !!store.get('fin_export', null); } catch (e) {}
    // mordidas: cada coisa ruim do mês é uma mordida do Bichim na goiaba
    const mordidas = [
      ...passou.map(x => ({ n: `atacou ${x.nome}`, txt: `passou ${fmt(x.gasto - x.lim)} do limite`, go: 'orcamento' })),
      ...(atras ? [{ n: 'atrasou conta', txt: `${atras} conta${atras > 1 ? 's' : ''} atrasada${atras > 1 ? 's' : ''}`, go: 'act:ver-pendentes' }] : []),
      ...(tarifas.length ? [{ n: 'comeu em tarifas e juros', txt: fmt(tarifas.reduce((t, x) => t + x.v, 0)) + ' este mês', go: '' }] : []),
      ...(P.previsao < -0.004 ? [{ n: 'está comendo o fim do mês', txt: 'a previsão é fechar no vermelho', go: 'previsao' }] : [])
    ];
    const goiaba = !mordidas.length ? 'goiaba-inteira' : mordidas.length < 3 ? 'goiaba-mordida' : 'goiaba-oca';
    const paradas = [
      { ic: '🏠', n: 'Contas em dia', st: atras ? 'x' : 'ok', txt: atras ? `${atras} atrasada${atras > 1 ? 's' : ''}: o Bichim tá de olho` : 'Nada atrasado', go: atras ? 'act:ver-pendentes' : 'lancamentos' },
      { ic: '🎯', n: 'Dentro do orçamento', st: !o.length ? 'lock' : passou.length ? 'x' : 'ok', txt: !o.length ? 'Ponha limites no Orçamento para liberar' : passou.length ? `O Bichim atacou ${esc(passou[0].nome)}` : 'Tudo dentro do limite', go: 'orcamento' },
      { ic: '🔥', n: '7 dias lançando', st: streak >= 7 ? 'ok' : 'x', txt: streak >= 7 ? `${streak} dias seguidos` : `${streak} de 7 dias seguidos`, go: 'act:novo' },
      { ic: bimg('goiaba-inteira', 'mini'), n: 'Goiaba inteira no fim do mês', st: ultimo && !mordidas.length ? 'ok' : 'lock', txt: !mordidas.length ? 'Nenhuma mordida até agora' : `${mordidas.length} mordida${mordidas.length > 1 ? 's' : ''} até agora`, go: 'previsao' }
    ];
    const cl = v => Math.max(0, Math.min(1, v || 0));
    const metaPr = Math.max(0, ...(S.metas || []).filter(x => +x.alvo > 0).map(x => +x.guardado / +x.alvo));
    const trofeus = [
      { ic: bimg('goiaba-inteira', 'bb'), n: 'Goiaba inteira', ok: o.length > 0 && !mordidas.length, dica: 'Passe o mês sem nenhuma mordida do Bichim (com limites no Orçamento)', pr: !o.length ? 0 : cl(1 - mordidas.length / 3), st: !o.length ? 'Ponha limites no Orçamento para começar' : !mordidas.length ? 'Nenhuma mordida até agora' : `${mordidas.length} mordida${mordidas.length > 1 ? 's' : ''} este mês`, go: o.length ? 'jogo' : 'orcamento' },
      { ic: '🕵️', n: 'Caçador de bichim', ok: !tarifas.length && bich.length <= 2, dica: 'Nenhuma tarifa ou juros no mês e no máximo 2 bichinhos escondidos', pr: cl((tarifas.length ? 0 : .5) + (bich.length <= 2 ? .5 : 1 / bich.length)), st: `${bich.length} bichinho${bich.length !== 1 ? 's' : ''} escondido${bich.length !== 1 ? 's' : ''}${tarifas.length ? ' · com tarifa' : ''}`, go: 'jogo' },
      { ic: '💙', n: 'Mês no azul', ok: P.previsao >= 0, dica: 'Gaste menos do que entra no mês', pr: P.previsao >= 0 ? 1 : cl(P.entr / (P.said || 1)), st: P.previsao >= 0 ? 'A previsão fecha no azul' : 'A previsão fecha no vermelho', go: 'previsao' },
      { ic: '🧾', n: 'Contas em dia', ok: !atras, dica: 'Não deixe nenhuma conta atrasar', pr: atras ? cl(1 / (1 + atras)) : 1, st: atras ? `${atras} atrasada${atras > 1 ? 's' : ''}` : 'Nada atrasado', go: 'act:ver-pendentes' },
      { ic: '😴', n: 'Bichim dormindo', ok: delivery.length > 0 && !!ultDel && semDel >= 7, dica: 'Uma semana sem pedir delivery', pr: cl(semDel / 7), st: ultDel ? `${semDel} de 7 dias sem delivery` : 'Ainda sem pedidos de delivery', go: 'orcamento' },
      { ic: '🔥', n: '7 dias lançando', ok: streak >= 7, dica: 'Lance algo 7 dias seguidos', pr: cl(streak / 7), st: `${streak} de 7 dias seguidos`, go: 'act:novo' },
      { ic: '🐷', n: 'Meta batida', ok: metaBatida, dica: `Complete uma meta em ${emMais('Metas', 'Planejar')}`, pr: cl(metaPr), st: (S.metas || []).length ? `A mais perto está em ${Math.round(cl(metaPr) * 100)}%` : 'Crie uma meta para começar', go: 'metas' },
      { ic: '💾', n: 'Backup feito', ok: backup, dica: emMais('Exportar tudo', 'Organizar'), pr: backup ? 1 : 0, st: backup ? 'Cópia guardada' : 'Um toque em Exportar tudo', go: 'exportar' },
      { ic: '🎯', n: 'Tudo no limite', ok: o.length > 0 && !passou.length, dica: 'Fique dentro de todos os limites do Orçamento', pr: o.length ? cl((o.length - passou.length) / o.length) : 0, st: o.length ? `${o.length - passou.length} de ${o.length} dentro do limite` : 'Ponha limites no Orçamento', go: 'orcamento' }
    ];
    // as figurinhas que ninguém quer: aparecem quando o Bichim apronta
    const arte = [
      { n: 'O Bichim fez a festa', ok: passou.length >= 2, dica: '2 ou mais categorias passaram do limite', st: `${passou.length} categoria${passou.length !== 1 ? 's' : ''} acima do limite`, go: 'orcamento' },
      { n: 'Bichim do delivery', ok: delMes >= 8 || passou.some(x => /delivery|alimenta/i.test(x.nome)), dica: '8 ou mais pedidos de delivery no mês, ou delivery acima do limite', st: `${delMes} pedido${delMes !== 1 ? 's' : ''} de delivery este mês`, go: 'orcamento' },
      { n: 'Bichim dos juros', ok: tarifas.length > 0, dica: 'Pagou tarifa, juros ou multa no mês', st: tarifas.length ? `${fmt(tarifas.reduce((t, x) => t + x.v, 0))} em tarifas e juros` : 'Nenhuma tarifa este mês', go: 'jogo' },
      { n: 'Bichim do atraso', ok: atras > 0, dica: 'Deixou conta atrasar', st: atras ? `${atras} conta${atras > 1 ? 's' : ''} atrasada${atras > 1 ? 's' : ''}` : 'Nada atrasado', go: 'act:ver-pendentes' },
      { n: 'Goiaba oca', ok: mordidas.length >= 3, dica: '3 ou mais mordidas no mês', st: `${mordidas.length} mordida${mordidas.length !== 1 ? 's' : ''} este mês`, go: 'jogo' }
    ];
    return { P, streak, paradas, vencidas: paradas.filter(p => p.st === 'ok').length, trofeus, arte, bich, totBich, mordidas, goiaba, ultimo };
  }
  const jogoGo = g => !g ? '' : g.startsWith('pj:') ? `data-action="pj-abrir" data-id="${g.slice(3)}"` : g.startsWith('act:') ? `data-action="${g.slice(4)}"` : `data-go="${g}"`;
  // v2.38: confete e a figurinha grande ao tocar
  function festa() {
    const el = document.createElement('div'); el.className = 'confete'; const cores = ['#ffd23f', '#ff5c8a', '#7ad3a8', '#9bc6ff', '#ff9f1c', '#fff'];
    el.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${cores[i % cores.length]};animation-delay:${(Math.random() * .5).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.2).toFixed(2)}s;transform:rotate(${Math.round(Math.random() * 360)}deg)"></i>`).join('');
    document.body.appendChild(el); setTimeout(() => el.remove(), 3200);
    try { navigator.vibrate && navigator.vibrate([30, 40, 30]); } catch (e) {}
  }
  function trofeuSheet(i, novo = false) {
    const J = jogo(), t = J.trofeus[i]; if (!t) return; const pc = Math.round(t.pr * 100), i2 = (i % 5);
    const ir = t.go && t.go !== 'jogo' ? `<button class="btn" data-act="ir" style="margin-top:14px">${t.ok ? 'Ver' : 'Ir conquistar'} ›</button>` : '';
    openSheet(`<div class="jg-sh">
        ${novo ? '<div class="jg-novo">🎉 Troféu novo!</div>' : ''}
        ${jeitoNovo() ? `<div class="tr-big ${t.ok ? 'ok' : 'off'}">${ART.trofeu(i, t.ok)}</div>` : `<div class="jg-big ${t.ok ? 'ok c' + i2 : 'off'}"><b>${t.ic}</b></div>`}
        <h2 style="justify-content:center">${esc(t.n)}</h2>
        <span class="jg-stt ${t.ok ? 'ok' : ''}">${t.ok ? '✔ Conquistado este mês' : 'Ainda não'}</span>
        <div class="jg-shp"><span class="jg-bar big"><i style="width:${pc}%"></i></span><small>${t.st}${t.ok ? '' : ` · ${pc}%`}</small></div>
        <div class="jg-como"><b>${t.ok ? 'Como você ganhou' : 'Como ganhar'}</b><span>${t.dica}.</span></div>
        ${ir}<button class="btn ghost" data-act="fechar" style="margin-top:8px">Fechar</button></div>`, body => {
      body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'ir') { closeSheet(); setTimeout(() => { if (t.go.startsWith('act:')) { const x = document.createElement('button'); x.dataset.action = t.go.slice(4); x.style.display = 'none'; $('#app').appendChild(x); x.click(); x.remove(); } else go(t.go); }, 180); } };
    });
    if (t.ok && !novo) setTimeout(festa, 250);
  }
  function arteSheet(i) {
    const t = jogo().arte[i]; if (!t) return;
    openSheet(`<div class="jg-sh">
        ${jeitoNovo() ? `<div class="tr-big ${t.ok ? '' : 'off'}">${ART.procurado(i)}</div>` : `<div class="jg-big ${t.ok ? 'ruim' : 'off'}">${bimg('bichim-atk', 'bb')}</div>`}
        <h2 style="justify-content:center">${esc(t.n)}</h2>
        <span class="jg-stt ${t.ok ? 'bad' : 'ok'}">${t.ok ? '😬 O Bichim aprontou este mês' : '✔ Longe de você'}</span>
        <div class="jg-como"><b>${t.ok ? 'O que aconteceu' : 'Ela aparece quando'}</b><span>${t.dica}. Agora: ${t.st}.</span></div>
        ${t.ok && t.go && t.go !== 'jogo' ? '<button class="btn" data-act="ir" style="margin-top:14px">Segurar o Bichim ›</button>' : ''}<button class="btn ghost" data-act="fechar" style="margin-top:8px">Fechar</button></div>`, body => {
      body.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.act === 'ir') { closeSheet(); setTimeout(() => { if (t.go.startsWith('act:')) { const x = document.createElement('button'); x.dataset.action = t.go.slice(4); x.style.display = 'none'; $('#app').appendChild(x); x.click(); x.remove(); } else go(t.go); }, 180); } };
    });
  }
  function viewJogo() {
    const J = jogo(), aba = S.jgAba || 'mapa', mesN = nomeMes(mesDe(hoje())).split(' ')[0];
    const seg = `<div class="seg jg-seg"><button class="${aba === 'mapa' ? 'on' : ''}" data-action="jg-aba" data-a="mapa">🗺️ Mapa do mês</button><button class="${aba === 'trof' ? 'on' : ''}" data-action="jg-aba" data-a="trof">🏆 Troféus</button></div>`;
    const atual = J.paradas.findIndex(p => p.st !== 'ok');
    let corpo;
    if (aba === 'mapa') {
      const nm = J.mordidas.length, nova = contaNova();
      const goi = nova ? `<div class="jg-goi">${bimg('goiaba-inteira', 'g')}<div><b>Sua goiaba está brotando</b><small>${nm ? 'Quando puder, dê uma olhada:' : 'Tudo certo até aqui.'}</small>${nm ? `<span class="jg-mord">${J.mordidas.map(x => `<button ${jogoGo(x.go)}><span>${esc(x.txt).replace(/^./, c => c.toUpperCase())}</span></button>`).join('')}</span>` : ''}</div></div>` : `<div class="jg-goi">${bimg(J.goiaba, 'g')}<div><b>${!nm ? 'Goiaba inteira!' : nm < 3 ? `O Bichim deu ${nm} mordida${nm > 1 ? 's' : ''}` : 'O Bichim tá fazendo a festa'}</b>
        <small>${!nm ? 'Nenhuma mordida este mês. Segura assim!' : 'Cada coisa ruim do mês é uma mordida na sua goiaba.'}</small>
        ${nm ? `<span class="jg-mord">${J.mordidas.map(x => `<button ${jogoGo(x.go)}>${bimg('bichim-atk', 'mini')}<span><b>${esc(x.n)}</b> · ${x.txt}</span></button>`).join('')}</span>` : ''}</div></div>`;
      const suave = p => !nova || p.st === 'ok' ? p : { ...p, st: 'lock', txt: p.txt.replace(/: o Bichim tá de olho/, '').replace(/^\d+ mordidas? até agora/, 'A primeira vem aí') };
      const lista = J.paradas.map(suave).map((p, i) => `<div class="jg-par ${i % 2 ? 'dir' : ''}">
          <button class="jg-st ${p.st}" ${jogoGo(p.go)}><span>${p.ic}</span>${p.st === 'ok' ? '<em>✔</em>' : p.st === 'x' ? '<em>!</em>' : ''}</button>
          <span class="jg-pt"><b>${p.n}</b><small>${p.txt}</small></span>
          ${i === atual ? bimg(p.st === 'x' && !nova ? 'bichim-atk' : 'bichim-zz', 'masc2') : ''}</div>`).reverse().join('<div class="jg-cam"></div>');
      const bich = J.bich.length ? `<div class="jg-bich"><div class="jg-bh">${bimg('bichim-atk', 'mini')}<span><b>Bichinhos escondidos</b><small>Juntos, comem ${fmt(J.totBich)} este mês</small></span></div>
        ${J.bich.slice(0, 8).map(x => `<button class="jg-br" data-action="buscar" data-q="${esc(x.q || x.n)}"><span>${x.k === 'ass' ? '🔁' : x.k === 'tar' ? '🏦' : '☕'} ${esc(x.n)}<small>${x.txt}</small></span><b class="num">${fmt(x.v)}</b></button>`).join('')}
        <small class="jg-bn">Assinatura parada, tarifa do banco, cafezinho de todo dia: sozinhos parecem pouco. Corte um e segure o Bichim.</small></div>` : `<div class="jg-bich ok">${bimg('bichim-zz', 'mini')}<span><b>Nenhum bichinho escondido</b><small>Sem tarifas, juros ou gastinhos repetidos este mês.</small></span></div>`;
      corpo = `${goi}<div class="jg-mapa">${lista}</div>${bich}`;
    } else {
      const g = J.trofeus.filter(t => t.ok).length, r = J.arte.filter(t => t.ok).length, n = J.trofeus.length;
      const pi = J.trofeus.map((t, i) => ({ t, i })).filter(x => !x.t.ok).sort((a, b) => b.t.pr - a.t.pr)[0];
      const vistos = (() => { try { return store.get('fin_trof_vistos', null); } catch (e) { return null; } })();
      const novos = J.trofeus.map((t, i) => ({ t, i })).filter(x => x.t.ok && vistos && !vistos.includes(x.t.n));
      try { store.set('fin_trof_vistos', J.trofeus.filter(t => t.ok).map(t => t.n).concat((vistos || []).filter(v => !J.trofeus.some(t => t.n === v)))); } catch (e) {}
      if (novos.length) setTimeout(() => { festa(); trofeuSheet(novos[0].i, true); }, 350);
      corpo = jeitoNovo() ? viewTrofeus(J) : `<div class="jg-est">
          <div class="jg-ring" style="--p:${Math.round(g / n * 100)}"><b>${g}</b><small>de ${n}</small></div>
          <div class="jg-em"><small>Troféus</small><b>${g} de ${n} conquistados</b>
            ${pi ? `<button class="jg-prox" data-action="jg-trofeu" data-i="${pi.i}"><span>Próximo: <b>${pi.t.n}</b></span><span class="jg-bar"><i style="width:${Math.round(pi.t.pr * 100)}%"></i></span><small>${Math.round(pi.t.pr * 100)}% · toque para ver como ganhar ›</small></button>` : '<small>Álbum completo! O Bichim nem chegou perto. 🎉</small>'}</div>
        </div>
        <div class="jg-trof">${J.trofeus.map((t, i) => `<button class="jg-b ${t.ok ? 'ok c' + (i % 5) : 'off'}" data-action="jg-trofeu" data-i="${i}" style="--p:${Math.round(t.pr * 100)}"><b>${t.ic}</b><span>${t.n}</span>${t.ok ? '' : `<em class="jg-pc">${Math.round(t.pr * 100)}%</em>`}</button>`).join('')}</div>
        <div class="section-title jg-arte-t">Arte do Bichim<small>As figurinhas que ninguém quer. Somem quando você segura ele.</small></div>
        <div class="jg-trof">${J.arte.map((t, i) => `<button class="jg-b ${t.ok ? 'ruim' : 'off'}" data-action="jg-arte" data-i="${i}">${bimg('bichim-atk', 'bb')}<span>${t.n}</span></button>`).join('')}</div>
        ${!r ? recado('Nenhuma arte do Bichim este mês. Segurou bonito!', 'festa', '') : ''}`;
    }
    return `${topbar(aba === 'mapa' ? `Mapa de ${mesN}` : 'Troféus', LEMA, '', S.maisG === 'bichim' ? 'mais' : '')}${seg}${corpo}`;
  }
  function painelLimpo(P, saud) {
    const h = hoje(), m = catMap(), cm = contaMap(), mesNome = nomeMes(mesDe(h)).split(' ')[0];
    const nome = api.demo ? '' : ((S.user && S.user.user_metadata && S.user.user_metadata.nome) || (usaObraHa() && window.FIN_CONFIG && window.FIN_CONFIG.NOME) || '');
    const cab = (k, titulo, extra = '') => { const b = BLOCO[k]; return `<div class="pb-cab"><span class="pl-k">${titulo || b.n}</span>${extra}</div>`; };
    const ver = (k, txt = 'ver') => { const b = BLOCO[k]; return b.go ? `<button class="pb-ver" data-go="${b.go}">${txt} ›</button>` : `<button class="pb-ver" data-action="${b.act}"${b.c ? ` data-c="${b.c}"` : ''}>${txt} ›</button>`; };
    let CATS = null; const cats = () => CATS || (CATS = catsDoMes(P));
    const R = {};

    R.saldo = () => {
      const contas = S.contas.filter(c => c.ativa && !/^cart[aã]o/i.test(c.nome) && (P.modo === 'obra' ? contaObra(c.id) : P.modo === 'pessoal' ? noTotal(c) && !contaObra(c.id) : noTotal(c)));
      const totC = contas.reduce((t, c) => t + Math.max(S.saldos[c.id] || 0, 0), 0) || 1;
      const titulo = P.modo === 'obra' ? CX() : P.modo === 'pessoal' ? 'Seu dinheiro em conta' : `Em conta, com ${CXc().toLowerCase()}`;
      const barra = `<div class="pl-barra">${contas.filter(c => (S.saldos[c.id] || 0) > 0.004).map(c => { const L = LOGOS.find(x => x[0].test(c.nome)); return `<i style="flex:${((S.saldos[c.id] || 0) / totC).toFixed(4)};background:${L ? L[2] : c.cor || '#888'}"></i>`; }).join('')}</div>`;
      const lista = contas.map(c => { const v = S.saldos[c.id] || 0; return `<button class="pl-conta" data-action="ver-conta" data-id="${c.id}">${logoConta(c)}<span class="pl-cn">${esc(c.nome)}<small>${totC > 1 ? Math.round(Math.max(v, 0) / totC * 100) : 0}%</small></span><b class="num ${v < 0 ? 'neg' : ''}">${fmt(v)}</b></button>`; }).join('');
      const dv = dividaObra();
      const aviso = P.modo === 'pessoal' && dv > 0.009 ? `<button class="pl-aviso" data-action="ver-pendentes" data-l="pagar">⚠️ Devolver ao caixa da obra <b class="num">${fmt(dv)}</b></button>` : '';
      return `<section class="pl-saldo vasco ${P.modo === 'obra' ? 'obra' : ''}"><span class="pl-k">${titulo}</span><b class="num pl-big">${fmt(P.saldoTotal)}</b>${barra}<div class="pl-contas">${lista}</div></section>${aviso}`;
    };

    R.fluxo = () => {
      if (P.modo === 'obra') return '';
      const cs = cats().filter(x => x.v > 0.004), tot = cs.reduce((t, x) => t + x.v, 0) || 1;
      const top = cs.slice(0, 5), resto = cs.slice(5).reduce((t, x) => t + x.v, 0);
      const fatias = [...top.map(x => ({ cor: x.cor, v: x.v, n: x.nome, ic: x.icone })), ...(resto > 0.004 ? [{ cor: '#6b6b6b', v: resto, n: 'Outras', ic: '•' }] : [])];
      const sobra = P.entr - P.said, mx = Math.max(P.entr, P.said, 1);
      return `<button class="pl-card pb-full" data-go="mes">
        ${cab('fluxo', `Fluxo de ${mesNome}`)}
        <b class="num pl-big" style="font-size:30px;margin:0 0 4px">${sobra < 0 ? '−' : ''}${fmt(Math.abs(sobra))}</b>
        <span class="pb-tr"><span class="pb-ent" style="width:${(P.entr / mx * 100).toFixed(1)}%"></span></span>
        <em class="pb-lin"><i style="background:var(--green)"></i>Entrou <b class="num">${fmt(P.entr)}</b></em>
        <span class="pb-tr"><span class="pb-sai" style="width:${(P.said / mx * 100).toFixed(1)}%">${fatias.map(f => `<i style="flex:${(f.v / tot).toFixed(4)};background:${f.cor}"></i>`).join('') || '<i style="flex:1;background:var(--cruz)"></i>'}</span></span>
        <em class="pb-lin"><i style="background:var(--cruz)"></i>Saiu <b class="num">${fmt(P.said)}</b>${P.entrPrev || P.saidPrev ? ` · falta + ${fmt(P.entrPrev)} / − ${fmt(P.saidPrev)}` : ''}</em>
        ${fatias.length ? `<span class="pb-leg">${fatias.map(f => `<span><i style="background:${f.cor}"></i>${esc(f.ic || '')} ${esc(f.n)} <b class="num">${Math.round(f.v / tot * 100)}%</b></span>`).join('')}</span>` : ''}
      </button>`;
    };

    R.categorias = () => {
      const cs = cats(); if (!cs.length) return `<div class="pl-card pb-full">${cab('categorias', P.modo === 'obra' ? 'Saídas da obra no mês' : 'Categorias do mês')}<span class="faint">Sem gastos este mês.</span></div>`;
      const mx = Math.max(...cs.map(x => x.v + x.falta), 1), tot = cs.reduce((t, x) => t + x.v, 0) || 1;
      const lim = S.pbCatsTodas ? cs.length : 6;
      return `<div class="pl-card pb-full">${cab('categorias', P.modo === 'obra' ? 'Saídas da obra no mês' : 'Categorias do mês', `<button class="pb-ver" data-action="ver-cat" data-id="">todas ›</button>`)}
        <div class="pb-cats">${cs.slice(0, lim).map(x => `
          <div class="pb-cat" role="button" ${x.id ? `data-action="ver-cat" data-id="${x.id}"` : P.modo === 'obra' ? `data-action="buscar" data-q="${esc(x.nome)}"` : ''}>
            <span class="pb-ci" style="background:${hexA(x.cor, .18)}">${esc(x.icone || '•')}</span>
            <span class="pb-cm"><span class="pb-cn"><b>${esc(x.nome)}</b><b class="num">${fmt(x.v)}</b></span>
              <span class="pb-cb"><i style="width:${(x.v / mx * 100).toFixed(1)}%;background:${x.cor}"></i><i class="falta" style="width:${(x.falta / mx * 100).toFixed(1)}%;background:${x.cor}"></i></span>
              <small>${x.v > 0.004 ? `${Math.round(x.v / tot * 100)}% do que saiu` : 'ainda não saiu nada'}${x.falta > 0.004 ? ` · falta ${fmt(x.falta)}` : ''}</small></span>
          </div>`).join('')}</div>
        ${cs.length > 6 ? `<button class="pb-mais" data-action="pb-cats">${S.pbCatsTodas ? 'Mostrar menos' : `Mostrar as ${cs.length} categorias`}</button>` : ''}</div>`;
    };

    R.apagar = () => apBloco('pagar');
    R.areceber = () => apBloco('receber');

    R.cartoes = () => {
      let cs = [];
      try { cs = listaCartoes().filter(c => S.caixa === 'tudo' || (S.caixa === 'obra') === cartaoObra(c)).map(c => ({ c, R: resumoCartao(c) })); } catch (e) { return ''; }
      if (!cs.length) return '';
      const tot = cs.reduce((t, x) => t + (x.R.atual ? x.R.atual.tot : 0), 0);
      return `<div class="pb-bloco">${cab('cartoes', `Cartões · ${fmt(tot)}`, ver('cartoes', 'ver tudo'))}
        <div class="pb-cc">${cs.map(({ c, R: r }) => { const f = r.atual, pct = c.limite ? Math.min(r.usado / c.limite * 100, 100) : null; return `
          <button class="pb-cartao" style="--cc:${c.cor || '#333'}" ${f ? `data-action="ver-fatura" data-tag="${esc(c.etiqueta)}" data-data="${f.data}"` : 'data-go="cartoes"'}>
            <span class="pb-cct"><span class="pb-ccm">${logoCartao(c, 24)}<b>${esc(c.nome)}</b></span>${c.final ? `<em>•${esc(c.final)}</em>` : ''}</span><span class="pb-ccb">${bandeiraSvg(c)}</span>
            <b class="num pb-ccv">${fmt(f ? f.tot : 0)}</b>
            <small>${f ? `${f.data < h ? 'venceu' : 'vence'} ${fmtCurto(f.data)} · ${f.fechada ? 'fechada' : 'aberta'}` : 'sem fatura em aberto'}</small>
            ${pct != null ? `<span class="pb-ccl"><i style="width:${pct.toFixed(1)}%;${pct >= 80 ? 'background:#fff' : ''}"></i></span><small>${Math.round(pct)}% do limite</small>` : ''}
          </button>`; }).join('')}</div></div>`;
    };

    R.assinaturas = () => {
      if (P.modo === 'obra') return '';
      const subs = S.fixas.filter(f => f.ativa && f.tipo === 'despesa' && ehAssinatura(f, m)).sort((a, b) => b.valor - a.valor);
      if (!subs.length) return `<button class="pl-card pb-full" data-go="fixas">${cab('assinaturas')}<span class="faint">Nenhuma assinatura nas contas fixas. Toque para cadastrar.</span></button>`;
      const tot = subs.reduce((t, f) => t + +f.valor, 0);
      return `<div class="pl-card pb-full">${cab('assinaturas', `Assinaturas · ${subs.length}`, ver('assinaturas', 'fixas'))}
        <span class="pb-duo"><b class="num pl-big" style="font-size:28px;margin:0">${fmt(tot)}<small>/mês</small></b><em>${fmt(tot * 12)} por ano</em></span>
        <div class="pb-subs">${subs.slice(0, 6).map(f => `<span class="pb-sub"><b>${esc((f.descricao || '').replace(/^Cartão [^:]+: /, ''))}</b><em class="num">${fmt(+f.valor)}</em><small>dia ${pad(f.dia_vencimento || 1)}</small></span>`).join('')}</div></div>`;
    };

    R.obra = () => {
      if (P.modo === 'obra') return '';
      const cx = saldoObra();
      return `<button class="pl-card pb-meio pb-obra" data-action="caixa" data-c="obra"><span class="pl-k">${CXi()} ${esc(CX())}</span><b class="num pl-v">${fmt(cx)}</b><small>toque para ver</small></button>`;
    };

    R.ifood = () => {
      if (P.modo === 'obra') return '';
      const c = S.contas.find(x => x.ativa && contaBenef(x));
      return `<button class="pl-card pb-meio pb-ifood" ${c ? `data-action="ver-conta" data-id="${c.id}"` : 'data-go="contas"'}><span class="pl-k">🍔 iFood</span><b class="num pl-v">${fmt(P.saldoBenefTot)}</b><small>só comida · fora do total</small></button>`;
    };

    R.agenda = () => {
      const ids = obraIds(), dias = [...Array(7)].map((_, i) => addDays(h, i));
      const pend = S.pend.filter(l => noCaixa(l, ids) && l.data <= dias[6]);
      const it = agruparFaturas(pend.filter(l => l.data >= h)), porDia = {};
      it.forEach(x => (porDia[x.data] = porDia[x.data] || []).push(x));
      const atras = pend.filter(l => l.data < h && l.tipo !== 'receita').length;
      const prox = it.sort((a, b) => a.data.localeCompare(b.data)).slice(0, 3);
      const nomeX = x => x.fatura ? `Fatura ${nomeCartao(x.tag)}` : (x.descricao || catLabel(x.categoria_id, m));
      return `<div class="pl-card pb-full">${cab('agenda', 'Agenda · próximos 7 dias', ver('agenda', 'mês'))}
        <div class="pb-semana">${dias.map(d => { const xs = porDia[d] || []; const v = xs.reduce((t, x) => t + (x.tipo === 'receita' ? 0 : +x.valor), 0); return `<button class="pb-dia ${d === h ? 'hoje' : ''} ${xs.length ? 'tem' : ''}" data-action="pb-dia" data-d="${d}"><small>${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(d + 'T12:00:00').getDay()]}</small><b>${+d.slice(8)}</b><em>${xs.length ? (v ? fmtK(v) : '💰') : ''}</em></button>`; }).join('')}</div>
        ${atras ? `<button class="pb-alerta" data-action="ver-pendentes">⏰ ${atras} atrasada${atras > 1 ? 's' : ''} ›</button>` : ''}
        ${prox.length ? `<div class="pb-prox">${prox.map(x => `<span><em>${x.data === h ? 'hoje' : fmtCurto(x.data)}</em><b>${esc(nomeX(x))}</b><b class="num ${x.tipo === 'receita' ? 'pos' : ''}">${x.tipo === 'receita' ? '+ ' : ''}${fmt(+x.valor)}</b></span>`).join('')}</div>` : '<span class="faint">Nada vence nos próximos 7 dias.</span>'}</div>`;
    };

    R.vasco = () => {
      const res = P.entr > P.said + 0.004 ? 'v' : P.entr < P.said - 0.004 ? 'd' : 'e';
      const art = P.modo !== 'obra' ? cats().filter(x => x.v > 0.004)[0] : null, fig = figDoDia(0);
      return `<div class="pb-vasco">
        <div class="pb-vt"><span class="cruz-t" aria-hidden="true"></span><b>Bora, Gigante!</b><button class="pb-ver" data-go="album">álbum ›</button></div>
        <div class="pb-vg">
          <button class="pb-fig" data-go="album">${fig ? figCard(fig.f, fig.n, 'mini') : figCard(null, 1, 'mini vazia')}<small>${fig ? 'Figurinha do dia' : 'Cole as figurinhas do Dinamite'}</small></button>
          <div class="pb-vd">
            ${P.entr || P.said ? `<div class="pb-placar"><small>⚽ Placar de ${mesNome}</small><b class="num">${fmtK(P.entr)} x ${fmtK(P.said)}</b><span class="res ${res}">${res === 'v' ? 'Vitória' : res === 'd' ? 'Derrota' : 'Empate'}</span></div>` : ''}
            ${art ? `<button class="pb-art" ${art.id ? `data-action="ver-cat" data-id="${art.id}"` : ''}>${bobFoto()}<span><small>Artilheiro de gastos</small><b>${esc(art.icone || '')} ${esc(art.nome)}</b><em class="num">${fmt(art.v)}</em></span></button>` : ''}
            <small class="pb-frase">${esc(FRASES.painel)}</small>
          </div>
        </div></div>`;
    };

    R.previsao = () => P.modo === 'obra' ? '' : `<button class="pl-link" data-go="previsao">📅 Previsão para ${fmtCurto(mesRange(mesDe(h)).fim)} <b class="num ${P.previsao < 0 ? 'neg' : ''}">${fmt(P.previsao)}</b> ›</button>`;

    R.previsto = () => P.modo === 'obra' ? '' : `<div class="pl-card pb-full">${comidaBlocos(comidaStatus(), true)}<button class="pl-link" data-go="orcamento">🎯 Ver previsto x gasto de todas as categorias ›</button></div>`;
    R.metas = () => { const ms = S.metas || []; return `<div class="pl-card pb-full">${ms.map(metaLinha).join('') || '<span class="faint">Nenhuma meta ainda.</span>'}<button class="pl-link" data-go="metas">🏆 Ver e guardar nas metas ›</button><button class="pl-link" data-go="patrimonio">💎 Ver o patrimônio ›</button></div>`; };
    R.fgts = () => P.modo === 'obra' || !(typeof fgtsTotal === 'function' && fgtsTotal() > 0.004) ? '' : `<button class="pl-link" data-go="fgts">🏦 FGTS (guardado) <b class="num">${fmt(fgtsTotal())}</b> ›</button>`;

    R.ultimos = () => {
      const ult = P.ultimos.slice(0, 4).map(l => { const v = catVisual(l.categoria_id, m), co = cm[l.conta_id], rec = l.tipo === 'receita', sb = simboloLanc(l, m, cm, 40);
        return `<div class="pl-l" role="button" data-action="editar" data-id="${l.id}"><span class="pl-li" style="background:${sb ? 'transparent' : v.cor + '22'}">${sb || v.icone}${co && l.tipo !== 'transferencia' ? `<span class="pl-lb">${logoConta(co, 16)}</span>` : ''}</span>
          <span class="pl-lm"><b>${esc(l.descricao || catLabel(l.categoria_id, m))}</b><small>${filaMarca(l)}${fmtCurto(l.data)} · ${esc((m[l.categoria_id] || {}).nome || (l.tipo === 'transferencia' ? 'Transferência' : 'A classificar'))}</small></span>
          <b class="num ${rec ? 'pos' : 'neg'}">${rec ? '+' : l.tipo === 'despesa' ? '−' : ''}${fmt(+l.valor)}</b></div>`; }).join('');
      return ult ? `<div class="pb-bloco">${cab('ultimos', 'Últimos lançamentos', ver('ultimos', 'todos'))}<div class="pl-ult">${ult}</div></div>` : '';
    };

    const atras = (P.atrasadas.length ? `<button class="pl-aviso" data-action="ver-pendentes">⏰ ${P.atrasadas.length} conta${P.atrasadas.length > 1 ? 's' : ''} atrasada${P.atrasadas.length > 1 ? 's' : ''} ›</button>` : '') + (P.modo === 'obra' ? '' : avisoEstranho() + (MER && cfgPainel().jeito !== 'completo' ? '' : avisoOrcamento()));
    const mes = nomeMes(mesDe(h)), sub = jeitoNovo() ? `dia ${+h.slice(8)} de ${+mesRange(mesDe(h)).fim.slice(8)}` : lemaDoDia(P);
    const topo = `<div class="pl-top"><div><h1><span class="cruz-t" aria-hidden="true"></span>${saud}${nome ? ', ' + esc(nome) : ''}</h1><div class="pl-sub">${mes.charAt(0).toUpperCase() + mes.slice(1)} · ${sub}</div></div><div style="display:flex;gap:8px;flex:none">${olhoBtn()}<button class="icon-btn" data-action="refresh" aria-label="Atualizar">${ICON.refresh}</button></div></div>
      ${caixaSeg()}`;

    // ---------- jeito RESUMIDO: só o número principal de cada bloco; toque abre o detalhe ----------
    const NV = jeitoNovo(), bOn = NV ? BLOCOS_INICIO : blocosOn();
    if (NV || cfgPainel().jeito !== 'completo') {
      const ids = obraIds(), { fim } = mesRange(mesDe(h));
      // cada setor numa linha só: ícone + nome + um desenho/frase curta, sem valor em R$ (o valor aparece ao tocar)
      const bol = (cor, ic, t = '') => `<span class="pr-bol" style="background:${cor}22" ${t ? `title="${esc(t)}"` : ''}>${ic}</span>`;
      const T = {
        fluxo: () => { if (P.modo === 'obra') return null; const mx = Math.max(P.entr, P.said, 1), sb = P.entr - P.said;
          return { s: sb < -0.004 ? 'Saiu mais do que entrou' : 'Entrou mais do que saiu 👍', tom: sb < -0.004 ? 'bad' : 'ok',
            vis: `<span class="pr-barras"><i class="e" style="width:${Math.max(6, P.entr / mx * 100)}%"></i><i class="s" style="width:${Math.max(6, P.said / mx * 100)}%"></i></span>` }; },
        categorias: () => { const cs = cats().filter(x => x.v > 0.004).slice(0, 5); const o = P.modo === 'obra' ? [] : orcStatus();
          if (o.length) { const t = o[0], pc = Math.round(t.pct * 100); return { s: t.pct >= 1 ? `${esc(t.nome)} passou do limite` : `${esc(t.nome)}: ${pc}% do limite`, tom: t.pct >= 1 ? 'bad' : t.pct >= 0.8 ? 'warn' : 'ok', bar: Math.min(1, t.pct), barTom: t.pct >= 1 ? 'bad' : t.pct >= 0.8 ? 'warn' : 'ok', vis: `<span class="pr-bols">${bol(t.cor, t.icone, t.nome)}</span>` }; }
          if (!cs.length) return { s: 'Sem gastos ainda' };
          return { s: `${esc(cs[0].nome)} na frente`, vis: `<span class="pr-bols">${cs.map(c => bol(c.cor || '#94a3b8', c.icone || '🏷️', c.nome)).join('')}</span>` }; },
        apagar: () => apLinha('pagar'),
        areceber: () => apLinha('receber'),
        cartoes: () => { let cs = []; try { cs = listaCartoes().filter(c => S.caixa === 'tudo' || (S.caixa === 'obra') === cartaoObra(c)); } catch (e) { return null; } if (!cs.length) return null;
          const prox = cs.map(c => ({ c, r: resumoCartao(c) })).filter(x => x.r.atual).sort((x, y) => x.r.atual.data.localeCompare(y.r.atual.data))[0];
          return { s: prox ? `Próxima: ${esc(prox.c.nome)}, vence ${prox.r.atual.data === h ? 'hoje' : fmtCurto(prox.r.atual.data)}` : 'Nenhuma fatura aberta',
            vis: `<span class="pr-cards">${cs.slice(0, 5).map(c => logoCartao(c, 22) || `<i style="background:${c.cor || '#555'}"></i>`).join('')}</span>` }; },
        assinaturas: () => { if (P.modo === 'obra') return null; const ss = S.fixas.filter(f => f.ativa && f.tipo === 'despesa' && ehAssinatura(f, m));
          return { s: ss.length ? `${ss.length} por mês` : 'Nenhuma cadastrada', vis: ss.length ? `<span class="pr-bols">${ss.slice(0, 5).map(f => { const v = catVisual(f.categoria_id, m); return lojaLogo(f.descricao, 26) || bol(v.cor, v.icone, f.descricao); }).join('')}</span>` : '' }; },
        obra: () => P.modo === 'obra' ? null : { s: 'Dinheiro da obra, separado do seu' },
        ifood: () => P.modo === 'obra' ? null : { s: 'À parte · só para comida' },
        agenda: () => { const dias = [...Array(7)].map((_, i) => addDays(h, i)), pend = S.pend.filter(l => noCaixa(l, ids) && l.tipo !== 'receita' && l.data >= h && l.data <= dias[6]);
          const tem = new Set(pend.map(l => l.data));
          return { s: pend.length ? `${tem.size} dia${tem.size > 1 ? 's' : ''} com conta` : 'Semana livre 🎉', tom: pend.length ? '' : 'ok',
            vis: `<span class="pr-dias">${dias.map(x => `<i class="${tem.has(x) ? 'tem' : ''} ${x === h ? 'hoje' : ''}">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][new Date(x + 'T12:00:00').getDay()]}</i>`).join('')}</span>` }; },
        vasco: () => { const r = P.entr > P.said + 0.004 ? 'v' : P.entr < P.said - 0.004 ? 'd' : 'e'; return { s: `${r === 'v' ? 'Vitória' : r === 'd' ? 'Derrota' : 'Empate'} no placar do mês`, tom: r === 'v' ? 'ok' : r === 'd' ? 'bad' : '', cls: 'vas' }; },
        previsao: () => P.modo === 'obra' ? null : { s: P.previsao < 0 ? 'Fecha o mês no vermelho' : 'Fecha o mês no azul 👍', tom: P.previsao < 0 ? 'bad' : 'ok' },
        ultimos: () => { const ls = P.ultimos.slice(0, 4); return ls.length ? { s: esc(ls[0].descricao || catLabel(ls[0].categoria_id, m)), vis: `<span class="pr-bols">${ls.map(l => { const v = catVisual(l.categoria_id, m); return simboloLanc(l, m, cm, 26) || bol(v.cor, v.icone); }).join('')}</span>` } : null; },
        fgts: () => P.modo === 'obra' || !(typeof fgtsTotal === 'function' && fgtsTotal() > 0.004) ? null : { s: 'Guardado à parte' },
        previsto: () => { if (P.modo === 'obra') return null; const C = comidaStatus(), o = orcStatus(), itens = [C.casa, C.fora].filter(x => x.lim).map(x => ({ nome: x.n, v: x.v, lim: x.lim })).concat(o.map(x => ({ nome: x.nome, v: x.gasto, lim: x.lim })));
          if (!itens.length) return { s: 'Toque para dizer quanto quer gastar' };
          const pior = itens.map(x => ({ ...x, r: ritmoTxt(x.v, x.lim) })).sort((a, b) => (b.v / b.lim) - (a.v / a.lim))[0], ruim = itens.filter(x => ritmoTxt(x.v, x.lim).cls !== 'ok').length;
          return { s: ruim ? `${esc(pior.nome)} ${pior.r.cls === 'bad' ? 'passou do previsto' : 'acima do ritmo'}${ruim > 1 ? ` · +${ruim - 1}` : ''}` : 'Tudo no ritmo 👍', tom: pior.r.cls === 'bad' ? 'bad' : ruim ? 'warn' : 'ok', bar: Math.min(1, pior.v / pior.lim), barTom: pior.r.cls === 'bad' ? 'bad' : ruim ? 'warn' : 'ok' }; },
        metas: () => { if (P.modo === 'obra') return null; const ms = S.metas || []; if (!ms.length) return { s: 'Toque para criar a reserva de emergência' }; const x = ms[0], pc = Math.min(1, (+x.guardado || 0) / (+x.alvo || 1)); return { s: `${esc(x.nome)}: ${Math.round(pc * 100)}%${ms.length > 1 ? ` · +${ms.length - 1} meta${ms.length > 2 ? 's' : ''}` : ''}`, tom: pc >= 1 ? 'ok' : '', bar: pc, barTom: 'ok' }; }
      };
      const NOME = { previsto: 'Previsto x gasto', fluxo: `Fluxo de ${mesNome}`, apagar: 'A pagar', areceber: 'A receber', agenda: 'Próximos 7 dias', vasco: 'Placar do Vasco', previsao: 'Fim do mês', obra: CX(), ultimos: 'Últimos gastos' };
      // hero: só o total; os logos das contas em fila, a lista abre ao tocar
      const contas = S.contas.filter(c => c.ativa && !/^cart[aã]o/i.test(c.nome) && (P.modo === 'obra' ? contaObra(c.id) : P.modo === 'pessoal' ? noTotal(c) && !contaObra(c.id) : noTotal(c)));
      const abertoS = S.pbAberto === 'saldo', sep = NV && P.modo !== 'obra' ? contasSep() : [];
      const titulo = P.modo === 'obra' ? CX() : P.modo === 'pessoal' ? 'Seu dinheiro em conta' : `Em conta, com ${CXc().toLowerCase()}`;
      let hero = '';
      if (bOn.includes('saldo')) {
        const dv = P.modo === 'pessoal' && !NV ? dividaObra() : 0;
        hero = `<section class="pl-saldo vasco pr-hero ${P.modo === 'obra' ? 'obra' : ''}">
          <button class="pr-hb" data-action="pb-abrir" data-k="saldo"><span class="pl-k">${titulo}</span><b class="num pl-big">${fmt(P.saldoTotal)}</b>
            <span class="pr-logos">${contas.slice(0, 6).map(c => logoConta(c, 28)).join('')}<em>${abertoS ? 'fechar ▴' : `${contas.length} conta${contas.length !== 1 ? 's' : ''}${sep.length ? ` + ${esc(sep.map(c => c.nome).join(', '))}` : ''} ▾`}</em></span></button>
          ${abertoS ? R.saldo().replace(/^<section[^>]*>[\s\S]*?<div class="pl-contas">/, '<div class="pl-contas">').replace(/<\/section>[\s\S]*$/, '') + (sep.length ? `<div class="pr-sep"><span>${CXi()} ${esc(CX())} · não soma no seu dinheiro</span>${sep.map(c => `<button data-action="ver-conta" data-id="${c.id}">${logoConta(c, 28)}<span class="cn">${esc(c.nome)}</span><b class="num">${fmt(S.saldos[c.id] || 0)}</b><em>›</em></button>`).join('')}</div>` : '') : ''}
        </section>${dv > 0.009 ? `<button class="pl-aviso" data-action="ver-pendentes" data-l="pagar">⚠️ Devolver à obra <b class="num">${fmt(dv)}</b></button>` : ''}`;
      }
      const onde = !NV && bOn.includes('categorias') && P.modo !== 'obra' ? cardOnde() : '';
      const tiles = [];
      bOn.filter(k => k !== 'saldo' && !(k === 'categorias' && P.modo !== 'obra' && !NV)).forEach(k => {
        let t = null; try { t = T[k] && T[k](); } catch (e) { console.warn('resumo', k, e); }
        if (!t) return;
        const b = BLOCO[k];
        if (S.pbAberto === k) {
          let full = ''; try { full = R[k](); } catch (e) { console.warn('bloco', k, e); }
          tiles.push(`<div class="pr-open"><button class="pr-fechar" data-action="pb-abrir" data-k="${k}"><span>${b.ic} ${NOME[k] || b.n}</span><em>fechar ▴</em></button>${full}</div>`);
        } else tiles.push(`<button class="pr-r ${t.cls || ''}" data-action="pb-abrir" data-k="${k}"><span class="pr-ic">${k === 'vasco' ? '<span class="cruz-t" aria-hidden="true"></span>' : b.ic}</span><span class="pr-m"><b>${NOME[k] || b.n}</b><small class="${t.tom || ''}">${t.s}</small>${t.bar != null ? `<span class="pr-bar ${t.barTom || ''}"><i style="width:${Math.max(4, t.bar * 100)}%"></i></span>` : ''}</span>${t.vis || ''}<span class="pr-seta">›</span></button>`);
      });
      if (NV) return `${topo}${hero}${huInicio(P)}${falasInicio(P)[0].m === 'calmo' || huHoje() === 'a' || huPesado() ? '' : avisoEstranho()}<div class="section-title">Seu mês</div>${notaLinha()}<div class="pr-lista">${tiles.join('')}</div>`;
      return `${topo}${atalhos()}${atras}${hero}${MER ? recadoPainel(P) : ''}${onde}<div class="pr-lista">${tiles.join('')}</div>
        <button class="pb-montar" data-go="montar">🧩 Escolher o que aparece no Painel</button>`;
    }

    // monta na ordem escolhida; Caixa da obra e iFood ficam lado a lado quando vêm em sequência
    const on = blocosOn(), html = [];
    for (let i = 0; i < on.length; i++) {
      const k = on[i];
      if ((k === 'obra' || k === 'ifood') && (on[i + 1] === 'obra' || on[i + 1] === 'ifood') && on[i + 1] !== k) {
        const a = R[k](), b = R[on[i + 1]](); i++;
        html.push(a && b ? `<div class="pl-duo">${a}${b}</div>` : a || b); continue;
      }
      try { html.push(R[k]()); } catch (e) { console.warn('bloco', k, e); }
    }
    return `${topo}
      ${atras}
      <div class="pb-col">${html.filter(Boolean).join('')}</div>
      <button class="pb-montar" data-go="montar">🧩 Montar o Painel: escolher e ordenar os blocos</button>`;
  }

  function viewMontar() {
    const c = cfgPainel(), on = c.ordem.filter(k => !c.off.includes(k)), off = c.ordem.filter(k => c.off.includes(k));
    const linha = (k, i, lig) => { const b = BLOCO[k]; return `<div class="item mt-i ${lig ? '' : 'off'}">
        <div class="avatar" style="background:var(--card-2)">${b.ic}</div>
        <div class="main"><div class="title">${b.n}</div><div class="meta">${b.d}</div></div>
        <div class="mt-acts">${lig ? `<button class="mt-b" data-action="mt-mover" data-k="${k}" data-n="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir">▲</button><button class="mt-b" data-action="mt-mover" data-k="${k}" data-n="1" ${i === on.length - 1 ? 'disabled' : ''} aria-label="Descer">▼</button>` : ''}
          <button class="mt-sw" data-action="mt-lig" data-k="${k}" aria-label="${lig ? 'Tirar do Painel' : 'Pôr no Painel'}"><span class="switch ${lig ? 'on' : ''}"></span></button></div></div>`; };
    return `${topbar('Montar o Painel', 'Escolha o que aparece e em que ordem', '', 'painel')}
      <div class="section-title" style="margin-top:8px">Jeito do Painel</div>
      <div class="seg mt-jeito"><button class="${c.jeito !== 'completo' ? 'on' : ''}" data-action="pb-jeito" data-j="resumo">Resumido: limpo, detalhe ao tocar</button><button class="${c.jeito === 'completo' ? 'on' : ''}" data-action="pb-jeito" data-j="completo">Completo</button></div>
      <div class="mt-pre">
        <button class="btn ghost" data-action="mt-todos">Mostrar tudo</button>
        <button class="btn ghost" data-action="mt-simples">Só o essencial</button>
        <button class="btn ghost" data-action="mt-padrao">Padrão</button>
      </div>
      <div class="section-title">No Painel · ${on.length}</div>
      <div class="list">${on.map((k, i) => linha(k, i, true)).join('') || '<div class="card empty" style="padding:16px">Nenhum bloco. Ligue algum abaixo.</div>'}</div>
      <div class="section-title">Ficam em Mais · ${off.length}</div>
      <div class="list">${off.map((k, i) => linha(k, i, false)).join('') || '<div class="card empty" style="padding:16px">Tudo está no Painel.</div>'}</div>
      <div class="faint" style="font-size:12px;margin:10px 4px 0;line-height:1.5">Use ▲ ▼ para mudar a ordem. O que você desliga continua em Mais. A escolha fica salva na sua conta e vale no celular e no computador.</div>`;
  }

  function viewPainel() {
    const P = calcPainel();
    const hr = new Date().getHours();
    const saud = hr < 5 ? 'Boa noite' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
    const mes = nomeMes(mesDe(hoje()));
    if (jeitoNovo() || store.get('fin_visual', 'limpo') === 'limpo') return painelLimpo(P, saud);
    const alerts = [];
    if (P.atrasadas.length) alerts.push(`<button class="alert red" data-action="ver-pendentes"><span class="ico">⏰</span><span class="t"><b>${P.atrasadas.length} ${P.atrasadas.length > 1 ? 'contas atrasadas' : 'conta atrasada'}</b> · ${fmt(P.atrasadas.reduce((s, l) => s + (l.tipo === 'receita' ? 0 : +l.valor), 0))}</span>${ICON.next}</button>`);
    P.negativas.forEach(c => alerts.push(`<button class="alert red" data-action="ver-conta" data-id="${c.id}"><span class="ico">🚨</span><span class="t"><b>${esc(c.nome)}</b> está negativa em ${fmt(Math.abs(S.saldos[c.id]))}</span>${ICON.next}</button>`));
    if (P.vence2.length) alerts.push(`<button class="alert amber" data-action="ver-pendentes"><span class="ico">📅</span><span class="t"><b>${P.vence2.length}</b> vence${P.vence2.length > 1 ? 'm' : ''} hoje ou amanhã · ${fmt(P.vence2.reduce((s, l) => s + +l.valor, 0))}</span>${ICON.next}</button>`);
    if (P.modo === 'pessoal' && P.saldoTotal < 0) alerts.push(`<button class="alert red" data-action="caixa" data-c="obra"><span class="ico">🏗️</span><span class="t">Seu pessoal está <b>negativo em ${fmt(Math.abs(P.saldoTotal))}</b>: pelo lançado, a obra deveria ter ${fmt(P.sObra)} e suas contas têm ${fmt(P.saldoContas)}. Falta lançar gastos da obra ou dinheiro dela foi usado no pessoal.</span>${ICON.next}</button>`);
    if (P.modo !== 'obra' && P.previsao < 0) alerts.push(`<div class="alert amber"><span class="ico">📉</span><span class="t">A previsão para o fim do mês fica <b>negativa</b> (${fmt(P.previsao)}).</span></div>`);
    { const mf = mesParaFechar(); if (mf && !(S.fechamentos || {})[mf]) alerts.push(`<button class="alert blue" data-go="fechar"><span class="ico">🧾</span><span class="t"><b>Apito final de ${nomeMes(mf)}</b>: feche o mês conferindo o saldo real de cada conta</span>${ICON.next}</button>`); }
    if (P.classificar.length) alerts.push(`<button class="alert blue" data-action="ver-classificar"><span class="ico">🏷️</span><span class="t"><b>${P.classificar.length}</b> lançamento${P.classificar.length > 1 ? 's' : ''} a classificar este mês</span>${ICON.next}</button>`);
    let INS = null;
    if (P.modo !== 'obra') { try { INS = calcInsights(); INS.avisos.forEach(a => alerts.push(`<${a.go ? `button data-go="${a.go}"` : a.q ? `button data-action="buscar" data-q="${esc(a.q)}"` : 'div'} class="alert ${a.cls || 'amber'}"><span class="ico">${a.ico}</span><span class="t">${a.txt}</span>${a.go || a.q ? ICON.next : ''}</${a.go || a.q ? 'button' : 'div'}>`)); } catch (e) { console.warn('insights', e); } }
    if (!alerts.length) alerts.push(`<div class="alert blue"><span class="ico">✅</span><span class="t">Defesa em dia: nada atrasado.</span></div>`);

    const onboarding = !S.contas.length ? `
      <div class="card" style="margin-top:14px">
        <div style="font-weight:700;font-size:16px;margin-bottom:4px">Comece cadastrando suas contas</div>
        <div class="muted" style="font-size:14px;margin-bottom:12px">Escolha seus bancos e o app cria as contas com saldo zero; depois é só ajustar o saldo de cada uma.</div>
        <div class="btn-row" style="margin-top:0"><button class="btn" data-go="boas">Escolher meus bancos</button><button class="btn ghost" data-action="nova-conta">Outra conta</button></div>
      </div>` : (!S.fixas.length ? `
      <div class="card" style="margin-top:14px">
        <div style="font-weight:700;font-size:16px;margin-bottom:4px">Cadastre suas contas fixas</div>
        <div class="muted" style="font-size:14px;margin-bottom:12px">Aluguel ou condomínio, luz, internet, celular, assinaturas: cadastre uma vez e o app lança todo mês sozinho.</div>
        <div class="btn-row" style="margin-top:0"><button class="btn" data-action="nova-fixa">Cadastrar conta fixa</button></div>
      </div>` : '');

    const proximas = agruparFaturas([...P.atrasadas, ...P.proximas]).slice(0, 6);
    const m = catMap(), cm = contaMap();
    const maxG = P.gastos[0]?.v || 1;
    const totalG = P.gastos.reduce((s, g) => s + g.v, 0);
    const ultimos = P.ultimos;
    const heroLabel = P.modo === 'obra' ? `${CXi()} ${CX()}` : P.modo === 'pessoal' ? `👤 Seu saldo (sem ${CX().toLowerCase()})` : `Saldo em contas (com ${CX().toLowerCase()})`;
    const dv = dividaObra(), cxo = saldoContasObra(), temDv = !api.demo && Math.abs(dv) > 0.009;
    const linDv = temDv ? (dv > 0 ? `você deve à obra ${fmt(dv)}` : `a obra te deve ${fmt(-dv)}`) : '';
    const notaBenef = P.modo !== 'obra' && P.saldoBenefTot > 0.004 ? `<div class="forecast" style="margin-top:6px;opacity:.8"><span>🍔 À parte: iFood/benefício (só comida, não é dinheiro)</span><b class="num">${fmt(P.saldoBenefTot)}</b></div>` : '';
    const heroNota = P.modo === 'tudo' ? (P.sObra ? `<div class="forecast" style="margin-top:6px;opacity:.8"><span>Desse total, da obra ${fmt(P.sObra)}${temDv ? ` (Inter ${fmt(cxo)} ${dv > 0 ? '+' : '−'} ${fmt(Math.abs(dv))} ${dv > 0 ? 'que está com você' : 'que a obra te deve'})` : ''}</span></div>` : '')
      : P.modo === 'pessoal' ? `${temDv ? `<div class="forecast divida" style="margin-top:8px"><span>${dv > 0 ? '⚠️ Aviso: devolver ao caixa da obra (Inter)' : '🔁 A obra te deve'}</span><b class="num">${fmt(Math.abs(dv))}</b></div>` : ''}<div class="forecast" style="margin-top:6px;opacity:.8;display:block"><span>${api.demo ? `Contas (sem iFood) ${fmt(P.saldoContas)} − obra ${fmt(P.sObra)}` : `Em conta: contas (sem iFood) ${fmt(P.saldoContas)} − Inter (caixa da obra) ${fmt(cxo)} = ${fmt(P.saldoTotal)}`}</span></div>`
      : temDv ? `<div class="forecast" style="margin-top:6px;opacity:.8;display:block"><span>No Inter ${fmt(cxo)} ${dv > 0 ? `+ ${fmt(dv)} que está com você (a devolver)` : `− ${fmt(-dv)} que a obra te deve`}</span></div>` : '';

    const nome = api.demo ? '' : ((S.user && S.user.user_metadata && S.user.user_metadata.nome) || (usaObraHa() && window.FIN_CONFIG && window.FIN_CONFIG.NOME) || '');
    return `${topbar(`${saud}${nome ? ', ' + esc(nome) : ''} 👋`, `${mes.charAt(0).toUpperCase() + mes.slice(1)} · ${LEMA}`, `<button class="icon-btn" data-action="refresh" aria-label="Atualizar">${ICON.refresh}</button>`)}
      ${caixaSeg()}
      <section class="hero ${P.modo === 'obra' ? 'obra' : ''}">
        <div class="label">${heroLabel}</div>
        <div class="big num">${fmt(P.saldoTotal)}</div>
        <div class="row">
          <div class="pill ${P.modo !== 'obra' ? 'click' : ''}" ${P.modo !== 'obra' ? 'role="button" data-go="mes"' : ''}><div class="k"><span style="color:#5ef0a0">${ICON.up}</span>Entrou até hoje</div><div class="v num">${fmt(P.entr)}</div>${P.entrPrev ? `<div class="k" style="margin-top:2px">⏳ falta receber ${fmt(P.entrPrev)}</div>` : ''}</div>
          <div class="pill ${P.modo !== 'obra' ? 'click' : ''}" ${P.modo !== 'obra' ? 'role="button" data-go="mes"' : ''}><div class="k"><span style="color:#ff9aa5">${ICON.down}</span>Saiu até hoje</div><div class="v num">${fmt(P.said)}</div>${P.saidPrev ? `<div class="k" style="margin-top:2px">⏳ falta pagar ${fmt(P.saidPrev)}</div>` : ''}</div>
        </div>
        ${P.modo !== 'obra' ? `<div class="forecast click" role="button" data-go="mes" style="margin-top:8px"><span>📊 Ver o mês por categoria · <u>já aconteceu x vai acontecer</u></span><b>›</b></div>` : ''}
        ${P.modo === 'obra' ? '' : `<div class="forecast click" role="button" data-go="previsao"><span>Previsão para ${fmtCurto(mesRange(mesDe(hoje())).fim)} · <u>ver meses</u></span><b class="num">${fmt(P.previsao)}</b></div>`}
        ${heroNota}
        ${notaBenef}
        ${P.modo !== 'obra' && fgtsTotal() > 0.004 ? `<div class="forecast click" role="button" data-go="fgts" style="margin-top:6px;opacity:.8"><span>🏦 À parte: FGTS (guardado, não é dinheiro disponível)</span><b class="num">${fmt(fgtsTotal())}</b></div>` : ''}
        ${P.entr || P.said ? `<div class="placar"><span><span class="pl-t">⚽ Placar do mês (entrou x saiu)</span><b class="num">${fmt(P.entr)} x ${fmt(P.said)}</b></span><span class="res ${P.entr > P.said + 0.004 ? 'v' : P.entr < P.said - 0.004 ? 'd' : 'e'}">${P.entr > P.said + 0.004 ? 'Vitória' : P.entr < P.said - 0.004 ? 'Derrota' : 'Empate'}</span></div>` : ''}
      </section>
      ${contasTopo()}
      ${painelCartoes()}
      ${P.modo === 'pessoal' ? quadroPosicao(P) : ''}
      <div class="alerts">${alerts.join('')}</div>
      ${INS && INS.perdas.length ? cardPerdas(INS.perdas) : ''}
      ${onboarding}
      ${quadroMovimento()}
      ${P.modo === 'obra' ? obraMesAMes() : ''}
      <div class="dash-grid">
        <div>
          <div class="section-title">Próximas contas <button data-action="ver-pendentes">Ver todas</button></div>
          ${proximas.length ? `<div class="list">${proximas.map(l => itemOuFatura(l, { m, cm, showDate: true, payBtn: true })).join('')}</div>` : `<div class="card empty" style="padding:22px"><div class="e">🎉</div>Nada a pagar nos próximos 15 dias.</div>`}
          <div class="section-title">Contas <button data-go="contas">Gerenciar</button></div>
          ${S.contas.filter(c => c.ativa).length ? `<div class="list">${S.contas.filter(c => c.ativa).map(c => `
            <div class="item" role="button" data-action="ver-conta" data-id="${c.id}">
              ${avConta(c)}
              <div class="main"><div class="title">${esc(c.nome)}</div><div class="meta">${TIPOS_CONTA[c.tipo] || ''}${contaBenef(c) ? ' · benefício, fora do total' : c.incluir_no_total ? '' : ' · fora do total'}</div></div>
              <div class="right"><div class="amount num ${(S.saldos[c.id] || 0) < 0 ? 'neg' : ''}">${fmt(S.saldos[c.id] || 0)}</div></div>
            </div>`).join('')}</div>` : `<div class="card empty" style="padding:22px">Nenhuma conta ainda.</div>`}
        </div>
        <div>
          <div class="section-title">${P.modo === 'obra' ? 'Maiores saídas da obra no mês' : 'Gastos do mês'} <button data-action="ver-cat" data-id="">Ver por categoria</button></div>
          ${P.gastos.length && P.modo !== 'obra' ? `<div class="artilheiro" role="button" ${P.gastos[0].c.id ? `data-action="ver-cat" data-id="${P.gastos[0].c.id}"` : ''}>${bobFoto()}<span><small>Bob Dinamite · artilheiro de despesas</small><b>${esc(P.gastos[0].c.icone || '')} ${esc(P.gastos[0].c.nome)}</b></span><span class="num">${fmt(P.gastos[0].v)}</span></div>` : ''}
          <div class="card">${P.gastos.length ? P.gastos.slice(0, P.modo === 'obra' ? 7 : 20).map(g => `
            <div class="bar-row ${g.c.id ? 'click' : ''}" ${g.c.id ? `role="button" data-action="ver-cat" data-id="${g.c.id}"` : (P.modo === 'obra' ? `role="button" data-action="buscar" data-q="${esc(g.c.nome)}"` : '')}><div style="font-size:19px">${esc(g.c.icone)}</div>
              <div><div class="n"><span>${esc(g.c.nome)}</span><span>${Math.round(g.v / totalG * 100)}%</span></div><div class="bar"><i style="width:${(g.v / maxG * 100).toFixed(1)}%;background:${g.c.cor}"></i></div></div>
              <div class="num" style="font-weight:650;font-size:14px">${fmt(g.v)}</div></div>`).join('') : '<div class="empty" style="padding:14px">Sem gastos este mês.</div>'}${P.modo !== 'obra' && P.gastos.length ? '<div class="faint" style="font-size:12px;margin-top:6px">Toque numa categoria para ver os lançamentos.</div>' : ''}</div>
          <div class="section-title">Últimos lançamentos <button data-go="lancamentos">Ver todos</button></div>
          ${ultimos.length ? `<div class="list">${ultimos.map(l => itemLanc(l, { m, cm, showDate: true })).join('')}</div>` : `<div class="card empty" style="padding:22px"><div class="e">✍️</div>Toque no <b>+</b> para lançar o primeiro gasto.</div>`}
        </div>
      </div>`;
  }

  // =====================================================================
  // LANÇAMENTOS
  // =====================================================================
  function filtrarLanc(lista, semTipo) {
    const m = catMap(), ids = obraIds(), tree = S.filtroCat ? catTree(S.filtroCat) : null;
    return lista.filter(l => {
      if (tree) { if (!tree.has(l.categoria_id)) return false; }
      else if (!noCaixa(l, ids)) return false;
      if (semTipo) return !S.filtroConta || l.conta_id === S.filtroConta || l.conta_destino_id === S.filtroConta;
      if (S.filtroConta && l.conta_id !== S.filtroConta && l.conta_destino_id !== S.filtroConta) return false;
      if (S.filtro === 'despesa' || S.filtro === 'receita' || S.filtro === 'transferencia') return l.tipo === S.filtro;
      if (S.filtro === 'classificar') return isAClassificar(l, m);
      return true;
    });
  }

  // período da lista: mes | semana | dia | custom
  function periodoLanc() {
    const per = S.per || 'mes', ref = S.perRef || hoje();
    if (per === 'dia') return { per, ini: ref, fim: ref, label: fmtDia(ref), dias: 1 };
    if (per === 'semana') {
      const dw = (parseYmd(ref).getDay() + 6) % 7, ini = addDays(ref, -dw), fim = addDays(ini, 6);
      return { per, ini, fim, label: `Semana ${fmtCurto(ini)} a ${fmtCurto(fim)}`, dias: 7 };
    }
    if (per === 'custom') {
      let ini = S.perIni || addDays(hoje(), -6), fim = S.perFim || hoje();
      if (fim < ini) [ini, fim] = [fim, ini];
      const dias = Math.round((parseYmd(fim) - parseYmd(ini)) / 864e5) + 1;
      return { per, ini, fim, label: `${fmtCurto(ini)} a ${fmtCurto(fim)}${ini.slice(0, 4) !== hoje().slice(0, 4) ? '/' + ini.slice(2, 4) : ''}`, dias };
    }
    const r = mesRange(S.mes);
    return { per: 'mes', ini: r.ini, fim: r.fim, label: nomeMes(S.mes), dias: Number(r.fim.slice(8)) };
  }

  async function carregarPeriodo() {
    const P = periodoLanc();
    if (P.per === 'mes') return;
    const key = P.ini + '|' + P.fim;
    if (S.lancPer && S.lancPer.key === key) return;
    S.lancPer = { key, lista: null };
    let lista;
    try { lista = await api.lanc.range(P.ini, P.fim); } catch (e) { lista = []; toast('Erro ao carregar: ' + e.message); }
    if (S.lancPer && S.lancPer.key === key) { S.lancPer.lista = lista; if (S.view === 'lancamentos') renderLancList(); }
  }

  // =====================================================================
  // v2.53 LANÇAMENTOS DO JEITO NOVO: Entradas | Saídas do mês lado a lado; tocar abre a lista com as datas.
  // O que já aconteceu e o que ainda vai acontecer nunca se misturam. Com filtro de categoria/conta, abre a lista de antes.
  // =====================================================================
  const lnNovo = () => {
    if (!jeitoNovo() || S.filtroCat || S.filtroConta || S.filtro === 'classificar') return false;
    if (S.filtro === 'pendentes') { // quem vem de "a pagar"/"a receber" cai direto no lado certo
      const mm = apMes(); S.lnLado = S.apLado || 'pagar'; S.filtro = 'todos';
      if (S.mes !== mm || !S.lancMes) { S.mes = mm; S.lancMes = mm === mesDe(hoje()) ? S.atual : null; }
    }
    return true;
  };
  async function lnMes(mm) {
    S.mes = mm; S.busca = ''; S.buscaRes = null;
    const { ini, fim } = mesRange(mm);
    S.lancMes = mm === mesDe(hoje()) ? S.atual : null; render();
    if (S.lancMes) return;
    let xs; try { xs = await api.lanc.range(ini, fim); } catch (e) { xs = []; toast('Erro ao carregar: ' + e.message); }
    if (S.mes === mm) { S.lancMes = xs; if (S.view === 'lancamentos') render(); }
  }
  // as compras de uma fatura já paga também viram uma linha só
  function lnFaturas(itens) {
    const abertas = agruparFaturas(itens.filter(l => !l.pago)), g = {}, out = [];
    itens.filter(l => l.pago).forEach(l => {
      const tag = l.tipo !== 'transferencia' && tagCartao(l); if (!tag) return out.push(l);
      const k = tag + '|' + l.data; if (!g[k]) out.push(g[k] = { fatura: true, pago: true, tag, data: l.data, valor: 0, n: 0, tipo: 'despesa' });
      g[k].valor += l.tipo === 'receita' ? -l.valor : +l.valor; g[k].n++;
    });
    return [...abertas, ...out];
  }
  // dinheiro do controle separado que só passa pela sua conta: gasto dele pago por você, reembolso e transferência para a conta dele
  const TAGS_OBRA = ['obra', 'emprestimo-obra', 'obra-a-reembolsar', 'reembolsado-obra'];
  const lnDaObra = (l, ids) => recurso('obra') && (isObra(l, ids) || (l.etiquetas || []).some(e => TAGS_OBRA.includes(e)) || (l.tipo === 'transferencia' && contaObra(l.conta_id) !== contaObra(l.conta_destino_id)));
  // o que somar em Lançamentos: meu (sem o controle separado) | obra (só ele) | tudo (o que passou pela sua conta)
  const lnVer = () => recurso('obra') && S.lnVer || 'meu';
  function lnSepara(xs, ver) {
    if (ver !== 'meu' || S.caixa !== 'pessoal' || !recurso('obra')) return apSepara(xs);
    const idsO = obraIds(), meus = new Set(apContas().map(c => c.id)), dela = xs.filter(l => lnDaObra(l, idsO)), fora = new Set(dela), R = apSepara(xs.filter(l => !fora.has(l)));
    dela.forEach(l => {
      const entra = l.tipo === 'transferencia' ? meus.has(l.conta_destino_id) : l.tipo === 'receita'; if (!meus.has(l.conta_id) && !(l.tipo === 'transferencia' && entra)) return;
      const E = R[entra && !tagCartao(l) ? 'receber' : 'pagar'].extra; (E.obra = E.obra || []).push(l);
    });
    return R;
  }
  function lnDados(mm, lista = S.lancMes, ver = lnVer()) {
    const m0 = mesDe(hoje()), { ini, fim } = mesRange(mm); if (!lista) return null;
    const pend = mm >= m0 ? apItens(mm) : lista.filter(l => !l.pago); if (!pend) { apCarregar(mm); return null; }
    const pagos = lista.filter(l => l.pago && l.data >= ini && l.data <= fim), acertos = pagos.filter(isAjuste);
    const F = lnSepara(apLiquida(pagos.filter(l => !isAjuste(l))), ver), A = lnSepara(mm >= m0 ? pend.filter(l => apDoMes(l, mm)) : apLiquida(pend), ver), X = apSepara(acertos);
    const soma = xs => r2(xs.reduce((t, x) => t + +x.valor, 0)), R = {};
    ['receber', 'pagar'].forEach(k => {
      const fe = lnFaturas(F[k].itens).sort((a, b) => b.data.localeCompare(a.data)), fa = A[k].itens.sort((a, b) => a.data.localeCompare(b.data)), extra = {};
      [F[k].extra, A[k].extra].forEach(E => Object.keys(E).forEach(e => { extra[e] = (extra[e] || []).concat(E[e]); }));
      // a fatura aparece sem as compras do controle separado: diz quanto ficou de fora
      (extra.obra || []).forEach(l => { const f = tagCartao(l) && [...fe, ...fa].find(x => x.fatura && x.tag === tagCartao(l) && x.data === l.data && !!x.pago === !!l.pago); if (f) f.fora = r2((f.fora || 0) + (l.tipo === 'receita' ? -l.valor : +l.valor)); });
      const ac = X[k].itens; if (ac.length) extra.acerto = ac;
      R[k] = { feito: fe, falta: fa, extra, crus: [...F[k].crus, ...A[k].crus], tFeito: soma(fe), tFalta: soma(fa), atr: fa.filter(x => x.data < hoje()).length };
    });
    return R;
  }

  // ---------- nomes: a mesma pessoa ou lugar escrita de jeitos diferentes pelo banco ----------
  const lnNome = l => {
    let n = String(l.descricao || '').replace(/^(pix\s*(enviado|recebido|qr)?|pagamento de (boleto|t[ií]tulo)|(ted|doc|transfer[eê]ncia) (enviad[ao]|recebid[ao]))\s*[-–:]?\s+/i, '').replace(/^\d[\d.\/-]{6,}\s+/, '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+\d{1,2}\s*\/\s*\d{1,2}\s*$/, '').replace(/-\s*code$/i, '').trim();
    return lugarDe({ descricao: n || l.descricao });
  };
  const lnChave = l => semAcento(lnNome(l)).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+(s a|sa|ltda|me|epp)\s*$/, '').replace(/\s+/g, ' ').trim();
  function lnVezes() {
    const H = S.pcHist && S.pcHist.lista; if (!H) return {};
    if (S.lnVz && S.lnVz.H === H) return S.lnVz.v;
    const v = {}; H.forEach(l => { if (l.tipo === 'transferencia' || isAjuste(l)) return; const k = lnChave(l); if (k) v[k] = (v[k] || 0) + 1; });
    S.lnVz = { H, v }; return v;
  }
  async function lnPessoa(id) {
    const base = findLanc(id) || await api.lanc.get(id).catch(() => null); if (!base) return toast('Não achei esse lançamento. Atualize a tela.');
    const k = lnChave(base), nome = lnNome(base), H = (await carregarHist(mesDe(hoje()))).map(l => l._o || l);
    let mais = []; try { mais = await api.lanc.busca(nome.split(' ').slice(0, 2).join(' ')); } catch (e) {}
    const xs = [...new Map([base, ...H, ...mais].filter(l => l.tipo !== 'transferencia' && lnChave(l) === k).map(l => [l.id, l])).values()].sort((a, b) => b.data.localeCompare(a.data));
    S.extra = xs;
    const soma = f => xs.filter(f).reduce((t, l) => t + +l.valor, 0), pg = soma(l => l.tipo === 'despesa' && l.pago), rc = soma(l => l.tipo === 'receita' && l.pago), ap = soma(l => l.tipo === 'despesa' && !l.pago), ar = soma(l => l.tipo === 'receita' && !l.pago);
    const cx = (t, v, c = '') => v > 0.004 ? `<span><small>${t}</small><b class="num ${c}">${fmt(v)}</b></span>` : '';
    openSheet(`<h2><span>${esc(nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" aria-label="Fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="ln-soma">${cx('Já paguei', pg)}${cx('Já recebi', rc, 'pos')}${cx('Ainda vou pagar', ap)}${cx('Ainda vou receber', ar, 'pos')}</div>
      <div class="muted" style="font-size:13.5px;margin:0 2px 6px">${xs.length} lançamento${xs.length !== 1 ? 's' : ''}. Toque em um para abrir.</div>
      <div class="ln-lista">${xs.map(l => lnItem(l, { ano: true, edita: true })).join('')}</div>`, body => {
      body.onclick = ev => {
        const it = ev.target.closest('[data-action="editar"]');
        if (it) { ev.stopPropagation(); closeSheet(true); editarPorId(it.dataset.id); return; }
        if (ev.target.closest('[data-act="fechar"]')) closeSheet();
      };
    });
  }

  // ---------- tela ----------
  const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  // na obra a categoria é sempre a mesma, então o símbolo é a loja ou as iniciais de quem recebeu
  const LN_CORES = ['#7ad3a8', '#9bc6ff', '#ffd23f', '#ffb3c4', '#d9c2ff', '#ffc08a'];
  function lnAv(x, m, cm) {
    if (x.fatura) return avFatura(x.tag);
    if (x.tipo === 'transferencia' || !isObra(x)) return avLanc(x, m, cm);
    const n = lnNome(x), lg = lojaLogo(n, 44); if (lg) return avLogo(lg);
    const ps = n.split(' ').filter(w => /^[a-zà-ú0-9]/i.test(w) && w.length > 2), k = lnChave(x);
    return avLogo('', LN_CORES[[...k].reduce((t, c) => t + c.charCodeAt(0), 0) % LN_CORES.length], `<b class="ln-ini">${esc(((ps[0] || n || '?')[0] + (ps.length > 1 ? ps[ps.length - 1][0] : '')).toUpperCase())}</b>`);
  }
  function lnItem(x, o = {}) {
    const m = catMap(), cm = contaMap(), h = hoje(), ent = o.lado ? o.lado === 'receber' : x.tipo === 'receita', atr = !x.pago && x.data < h;
    const dia = `<span class="ln-dia"><b>${fmtCurto(x.data)}</b><small>${x.data.slice(0, 4)}</small></span>`;
    let nome, sub, ac, vz = 0;
    if (x.fatura) { nome = 'Fatura ' + nomeCartao(x.tag); sub = `${x.n} compra${x.n > 1 ? 's' : ''}${Math.abs(x.fora || 0) > 0.004 ? ` · sem ${fmt(x.fora)} de ${esc(CX())}` : ''}`; ac = `data-action="ver-fatura" data-tag="${esc(x.tag)}" data-data="${x.data}"`; }
    else {
      nome = x.tipo === 'transferencia' ? x.descricao || 'Transferência' : lnNome(x) || catLabel(x.categoria_id, m);
      sub = x.tipo === 'transferencia' ? `${esc(cm[x.conta_id]?.nome || '?')} → ${esc(cm[x.conta_destino_id]?.nome || '?')}` : x.virtual ? 'conta fixa' : isObra(x) ? (o.edita ? esc(cm[x.conta_id]?.nome || '') : '') : esc((m[x.categoria_id] || {}).nome || 'A classificar');
      vz = o.edita || x.virtual || x.tipo === 'transferencia' ? 0 : lnVezes()[lnChave(x)] || 0;
      ac = x.virtual ? `data-action="editar-fixa" data-id="${x.fixa_id}"` : vz > 1 ? `data-action="ln-pessoa" data-id="${x.id}"` : `data-action="editar" data-id="${x.id}"`;
    }
    const pagar = !x.pago && !o.edita && !x.virtual && x.data <= addDays(h, 31) ? (x.fatura ? `<button class="pay-btn" data-action="pagar-fatura" data-tag="${esc(x.tag)}" data-data="${x.data}">Marcar paga</button>` : `<button class="pay-btn" data-action="pagar" data-id="${x.id}">${ent ? 'Marcar recebido' : 'Marcar pago'}</button>`) : '';
    const metas = filaMarca(x) + [atr ? '<span class="neg">atrasada</span>' : o.edita && !x.pago ? 'ainda não aconteceu' : '', sub].filter(Boolean).join(' · ');
    return `<div class="ln-i" role="button" tabindex="0" ${ac}>${o.ano ? dia : `<span class="ln-av">${lnAv(x, m, cm)}</span>`}<span class="ln-m"><b>${esc(nome)}${vz > 1 ? `<em>${vz}×</em>` : ''}</b>${metas ? `<small>${metas}</small>` : ''}</span><span class="ln-v"><b class="num ${ent ? 'pos' : ''}">${ent ? '+' : '−'} ${fmt(+x.valor)}</b>${pagar}</span></div>`;
  }
  // cada dia é uma parada da trilha, com um cartão do lado
  const lnBloco = (t, tot, xs, lado, vem) => {
    if (!xs.length) return ''; const g = [];
    xs.forEach(x => { const u = g[g.length - 1]; if (u && u.d === x.data) u.xs.push(x); else g.push({ d: x.data, xs: [x] }); });
    return `<section class="ln-bl ${vem ? 'vem' : 'foi'} ${lado}"><div class="ln-sec"><span>${t}</span><b class="num">${fmt(tot)}</b></div><div class="ln-trilha">${g.map(q => `<div class="ln-dg"><div class="ln-dh ${vem && q.d < hoje() ? 'atr' : ''}"><b>${+q.d.slice(8)}</b><small>${mesDe(q.d) !== S.mes ? mesCurto(mesDe(q.d)).slice(0, 3) : SEM[parseYmd(q.d).getDay()]}</small></div><div class="ln-cartao">${q.xs.map(x => lnItem(x, { lado })).join('')}</div></div>`).join('')}</div></section>`;
  };
  const lnHoje = () => `<div class="ln-hoje">${ART.bich('maroto', '', '')}<span>Hoje, dia ${+hoje().slice(8)}</span></div>`;
  function lnExtras(E, lado) {
    const T = { obra: [`${CX()}`, 'Só passa pela sua conta. Não soma no seu total.'], benef: ['Benefício', 'Só para comida. Não soma no seu total.'], fora: S.caixa === 'obra' ? ['Pago por outra conta', `Não mexe no dinheiro de ${esc(CX())}.`] : ['Entre contas ou fora do total', 'Não soma no total.'], acerto: ['Acerto de saldo', 'Só para o app bater com o banco. Não soma no total.'] };
    return ['obra', 'benef', 'fora', 'acerto'].filter(k => E[k]).map(k => { const xs = lnFaturas(E[k]).sort((a, b) => a.data.localeCompare(b.data));
      return `<details class="ln-ex"><summary><span>${esc(T[k][0])}</span><b class="num">${fmt(xs.reduce((t, x) => t + +x.valor, 0))}</b></summary><small>${T[k][1]}</small><div class="ln-lista">${xs.map(x => lnItem(x, { lado })).join('')}</div></details>`; }).join('');
  }
  function lnDuo(R) {
    const obra = S.caixa === 'obra', b = (k, ic, t, ja, vai) => { const L = R[k], on = S.lnLado === k;
      if (S.mes > mesDe(hoje())) return `<button class="ln-b ${k} ${on ? 'on' : ''}" data-action="ln-lado" data-l="${k}" aria-expanded="${on}"><span>${ic} ${t}</span><b class="num">${fmt(L.tFalta + L.tFeito)}</b><small>${k === 'receber' ? 'previsto para entrar' : 'previsto para sair'}</small></button>`;
      return `<button class="ln-b ${k} ${on ? 'on' : ''}" data-action="ln-lado" data-l="${k}" aria-expanded="${on}"><span>${ic} ${t}</span><b class="num">${fmt(L.tFeito)}</b><small>${ja}</small>${obra ? '' : `<u aria-hidden="true"><s style="width:${L.tFeito + L.tFalta ? Math.round(L.tFeito / (L.tFeito + L.tFalta) * 100) : 0}%"></s></u>`}${L.tFalta > 0.004 ? `<i>${vai} <b class="num">${fmt(L.tFalta)}</b></i>` : obra || S.mes < mesDe(hoje()) ? '' : '<i>nada mais neste mês</i>'}${L.atr ? `<i class="neg">${L.atr} atrasada${L.atr > 1 ? 's' : ''}</i>` : ''}</button>`; };
    return `<div class="ln-duo">${b('receber', '↓', 'Entradas', 'já entrou na conta', 'ainda vai entrar')}${b('pagar', '↑', 'Saídas', 'já saiu da conta', 'ainda vai sair')}</div>`;
  }
  const lnCaixa = () => { const dv = dividaObra(); return `<div class="ln-cx"><span>${CXi()} ${esc(CX())} tem hoje</span><b class="num">${fmt(saldoObra())}</b>${dv > 0.009 ? `<small>Já contando ${fmt(dv)} que você ainda vai devolver</small>` : ''}</div>`; };
  const LN_VER = { meu: 'Só o seu dinheiro', obra: 'Os mesmos números que estão em Projetos', tudo: 'Tudo o que passou pela sua conta, como no banco' };
  // as contas do controle separado, com saldo; o toque abre o extrato igual ao do banco
  const contasSep = () => S.contas.filter(c => c.ativa && contaObra(c.id) && !/^cart[aã]o/i.test(c.nome));
  const lnContasSep = () => contasSep().map(c => `<button class="ln-link ln-conta" data-action="ver-conta" data-id="${c.id}">${logoConta(c, 30)}<span class="cn">${esc(c.nome)}<small>ver extrato</small></span><b class="num ${(S.saldos[c.id] || 0) < 0 ? 'neg' : ''}">${fmt(S.saldos[c.id] || 0)}</b><em>›</em></button>`).join('');
  const lnFiltro = () => !recurso('obra') ? '' : `<div class="pl-modos ln-ver" role="group" aria-label="O que somar">${[['meu', 'Só meu'], ['obra', esc(CXc())], ['tudo', 'Tudo']].map(([k, n]) => `<button class="${lnVer() === k ? 'on' : ''}" data-action="ln-ver" data-v="${k}" aria-pressed="${lnVer() === k}">${n}</button>`).join('')}</div><p class="ln-dica ln-ver-d">${LN_VER[lnVer()]}</p>`;
  // discreto: quanto do controle separado passou pela sua conta e ficou fora da soma
  function lnFora(R) {
    const t = k => r2((R[k].extra.obra || []).reduce((s, l) => s + (l.tipo === 'receita' && tagCartao(l) ? -l.valor : +l.valor), 0)), e = t('receber'), p = t('pagar');
    return e || p ? `<button class="ln-link ln-fora" data-action="ln-ver" data-v="tudo"><span>${CXi()} ${esc(CX())} fora desta soma<small>${[e && `entrou ${fmt(e)}`, p && `saiu ${fmt(p)}`].filter(Boolean).join(' · ')}</small></span><em>somar ›</em></button>` : '';
  }
  function viewLn() {
    // o filtro "obra" mostra os números da tela do controle separado sem sair de Lançamentos
    if (S.caixa === 'pessoal' && lnVer() === 'obra' && !S.lnBusca && !S.busca) { S.caixa = 'obra'; try { return lnTela(true); } finally { S.caixa = 'pessoal'; } }
    return lnTela(false);
  }
  function lnTela(filtrada) {
    const mm = S.mes, R = lnDados(mm), lado = S.lnLado, obra = S.caixa === 'obra', nm = mesCurto(mm), m = catMap();
    const busca = S.lnBusca || S.busca;
    const tela = obra && !filtrada, cab = `${topbar(tela ? esc(CX()) : 'Lançamentos', tela ? 'Dinheiro separado do seu' : '', tela ? '' : `<button class="icon-btn" data-action="ln-busca" aria-label="Buscar" aria-pressed="${!!busca}">${busca ? ICON.x : ICON.search}</button>`, tela ? 'projetos' : '')}
      ${busca ? `<label class="search">${ICON.search}<input id="busca" type="search" placeholder="Nome, lugar ou #etiqueta, em todos os meses" value="${esc(S.busca)}" autocomplete="off"></label><div id="ln-res">${lnResultado()}</div>` : ''}`;
    if (busca) return cab;
    const nav = `${caixaSeg()}<div class="monthnav card" style="padding:8px"><button class="icon-btn" data-action="mes-ant" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button><div class="m">${nomeMes(mm)}</div><button class="icon-btn" data-action="mes-prox" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    if (!R) return cab + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    let corpo;
    if (lado) {
      const L = R[lado], e = lado === 'receber', nEx = Object.keys(L.extra).length;
      corpo = `${!e && !obra ? `<button class="ln-link" data-action="go-abrir"><span>✂️ Onde dá para cortar?</span><em>ver ›</em></button>` : ''}
        ${lnBloco(e ? '⏳ Ainda vai entrar' : '⏳ Ainda vai sair', L.tFalta, L.falta, lado, true)}${mm === mesDe(hoje()) && (L.falta.length || L.feito.length) ? lnHoje() : ''}${lnBloco(e ? '✅ Já entrou' : '✅ Já saiu', L.tFeito, L.feito, lado)}
        ${L.feito.length || L.falta.length ? '' : `<div class="empty">Nenhuma ${e ? 'entrada' : 'saída'} em ${nm}.</div>`}${nEx ? `<div class="ln-sec"><span>À parte</span></div>${lnExtras(L.extra, lado)}` : ''}`;
    } else {
      const nc = obra ? 0 : S.atual.filter(l => noCaixa(l) && isAClassificar(l, m)).length;
      corpo = `<p class="ln-dica">Toque em Entradas ou Saídas para ver a lista com as datas.</p>
        ${obra && !tela ? '<button class="ln-link" data-go="caixaobra"><span>Cartão, trocar de lado e ajustes</span><em>abrir ›</em></button>' : obra ? `${listaCartoes().some(cartaoObra) ? '<button class="ln-link" data-go="cartoes"><span>💳 Cartão e fatura</span><em>ver ›</em></button>' : ''}<button class="ln-link" data-go="separar"><span>↔️ Trocar um gasto de lado</span><em>ver ›</em></button><button class="ln-link" data-go="controle"><span>⚙️ Nome e contas</span><em>mudar ›</em></button>` : `${mm >= mesDe(hoje()) ? cardAPagar(apItens(mm), mm) : ''}<button class="ln-link" data-action="abas-cat"><span>📊 Gasto do mês${gastoMes(mm) === null ? '' : `: <b class="num">${fmt(gastoMes(mm))}</b>`}</span><em>por categoria ›</em></button>${nc ? `<button class="ln-link" data-action="ver-classificar"><span>❓ ${nc} para classificar</span><em>ver ›</em></button>` : ''}`}`;
    }
    return `${cab}${nav}${tela ? '' : lnFiltro()}${obra ? lnCaixa() : ''}${lnDuo(R)}${obra && !lado ? lnContasSep() : ''}${!obra && lnVer() === 'meu' && !lado ? lnFora(R) : ''}${corpo}`;
  }
  function lnResultado() {
    if (S.busca.length < 2) return '<div class="empty">Escreva pelo menos 2 letras.</div>';
    if (!S.buscaRes) return '<div class="loading" style="height:20vh"><div class="spinner"></div></div>';
    const xs = [...S.buscaRes].sort((a, b) => b.data.localeCompare(a.data));
    return xs.length ? `<div class="ln-sec"><span>${xs.length} resultado${xs.length !== 1 ? 's' : ''}</span></div><div class="ln-lista">${xs.map(l => lnItem(l, { ano: true, edita: true })).join('')}</div>` : '<div class="empty">Nada com esse nome.</div>';
  }
  function mountLn() {
    if (!S.pcHist) carregarHist(mesDe(hoje())).then(() => { if (S.view === 'lancamentos' && lnNovo() && !S.lnBusca) render(); });
    if (!S.lancMes && !S.lnCarga) { S.lnCarga = true; lnMes(S.mes).finally(() => { S.lnCarga = false; }); }
    const inp = $('#busca'); if (!inp) return; let tmr;
    inp.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(async () => {
      const q = S.busca = inp.value.trim(); S.buscaRes = null; $('#ln-res').innerHTML = lnResultado(); if (q.length < 2) return;
      let r = []; try { r = await runSearch(q); } catch (e) { toast(e.message); }
      const kq = semAcento(q).toLowerCase(), H = q[0] === '#' ? [] : (await carregarHist(mesDe(hoje()))).map(l => l._o || l).filter(l => semAcento(l.descricao || '').toLowerCase().includes(kq)); // acha também sem o acento
      r = [...new Map([...r, ...H].map(l => [l.id, l])).values()];
      if (S.busca === q && $('#ln-res')) { S.buscaRes = r; $('#ln-res').innerHTML = lnResultado(); }
    }, 280); });
  }

  // =====================================================================
  // ONDE DÁ PARA CORTAR (preferência "essenciais"): Essenciais | Fixas que não são essenciais | Demais, com o valor do mês.
  // O app sugere o que é essencial pelo tipo de gasto; o que a pessoa marcar vale para todos os meses. Não mexe em lançamento nem em saldo.
  // =====================================================================
  const GORD = {
    e: { n: 'Essenciais', d: 'Não tem como fugir: é o custo do mês mesmo apertando o cinto.' },
    f: { n: 'Fixas que não são essenciais', d: 'Chegam todo mês. Dá para renegociar, trocar ou cancelar.' },
    d: { n: 'Demais', d: 'O resto do mês. É aqui que costuma dar para segurar.' }
  };
  const goEssencial = txt => /moradia|aluguel|condominio|eletric|energia|luz\b|agua\b|gas\b|internet|celular|telefone|telecom|supermercado|mercado em casa|acougue|hortifr|saude|farmacia|medic|consulta|dentista|imposto|ipva|iptu|licenci|posto|gasolina|combustivel|onibus|metro\b|escola|faculdade|pensao/.test(semAcento(txt).toLowerCase()) && !/academia/i.test(txt);
  // GASTO DO MÊS: a mesma conta em Categorias, Lançamentos e aqui. Vale o dia da compra (também no cartão) e entram o benefício
  // e os descontos do salário. Só o pessoal: ficam fora o controle separado, as transferências e o que não é gasto.
  const ehGasto = (l, m, ids) => l.tipo === 'despesa' && !isAjuste(l) && noCaixa(l, ids) && (!isNeutro(l, m) || (!isObra(l, ids) && (l.etiquetas || []).includes('fatura-paga')));
  function gastoMes(mm) {
    const H = S.pcHist && S.pcHist.lista; if (!H) return null; const m = catMap(), ids = obraIds();
    return r2(H.filter(l => mesDe(l.data) === mm && ehGasto(l, m, ids)).reduce((t, l) => t + +l.valor, 0));
  }
  // por que o gasto do mês não é igual ao que sai da conta: cada diferença com nome, e a soma sempre fecha
  function gastoPonte(mm) {
    const H = S.pcHist && S.pcHist.lista; if (!H) return null; const m = catMap(), cm = contaMap(), ids = obraIds();
    const R = lnDados(mm, H.map(l => l._o || l).filter(l => mesDe(l.data) === mm), 'meu'); if (!R) return null;
    const val = l => l.tipo === 'receita' && tagCartao(l) ? -l.valor : +l.valor;
    const A = new Map(H.filter(l => mesDe(l.data) === mm && ehGasto(l, m, ids)).map(l => [l.id, l])), B = new Map(R.pagar.crus.map(l => [l.id, l])), D = {};
    const poe = (k, v) => { D[k] = r2((D[k] || 0) + v); };
    A.forEach((l, id) => { if (B.has(id)) return poe('dif', +l.valor - val(B.get(id))); poe(tagCartao(l) ? 'depois' : contaBenef(cm[l.conta_id]) ? 'benef' : (l.etiquetas || []).includes('holerite') ? 'hol' : 'outra', +l.valor); });
    B.forEach((l, id) => { if (!A.has(id)) poe(tagCartao(l) ? 'antes' : l.data < mm ? 'atras' : 'fora', -val(l)); });
    const saida = r2(R.pagar.tFeito + R.pagar.tFalta), T = [['antes', 'Compras de outros meses no cartão, pagas agora'], ['atras', 'Contas atrasadas de outros meses'], ['fora', 'Transferências e o que não é gasto'], ['depois', 'Compras no cartão que ainda vão sair da conta'], ['benef', 'Pago com o benefício'], ['hol', 'Descontos do salário'], ['outra', 'Pago por outra conta'], ['dif', 'Outros acertos']];
    const linhas = T.map(([k, t]) => [t, D[k] || 0]).filter(x => Math.abs(x[1]) > 0.004);
    return { saida, linhas, total: r2(saida + linhas.reduce((t, x) => t + x[1], 0)) };
  }
  function ponteHtml(mm, tot) {
    const P = gastoPonte(mm); if (!P || !P.linhas.length || Math.abs(P.total - tot) > 0.01) return '';
    return `<details class="ln-ex go-ponte"><summary><span>Por que não é igual a Saídas?</span></summary><small>Gasto conta no dia da compra. Saídas conta no dia em que o dinheiro deixa a conta.</small>
      <div><span>Saídas de ${mesCurto(mm)}</span><b class="num">${fmt(P.saida)}</b></div>${P.linhas.map(([t, v]) => `<div><span>${t}</span><b class="num">${v < 0 ? '−' : '+'} ${fmt(Math.abs(v))}</b></div>`).join('')}<div class="tot"><span>Gasto de ${mesCurto(mm)}</span><b class="num">${fmt(tot)}</b></div></details>`;
  }
  function goItens(mm) {
    const H = S.pcHist && S.pcHist.lista; if (!H) return null;
    const m = catMap(), ids = obraIds(), g = {}, porNome = {};
    S.fixas.filter(f => f.tipo === 'despesa').forEach(f => { porNome[lnChave(f)] = f.id; });
    H.forEach(l => {
      const x = mesDe(l.data); if (x > mm || x < addMeses(mm, -3) || !ehGasto(l, m, ids)) return;
      const fx = l.fixa_id || porNome[lnChave(l)], k = fx ? 'f:' + fx : 'c:' + (l.categoria_id || '');
      const i = g[k] || (g[k] = { k, fx, v: 0, vem: 0, n: 0, ant: {}, itens: [] });
      if (x !== mm) { i.ant[x] = (i.ant[x] || 0) + +l.valor; return; }
      i.v += +l.valor; i.n++; i.itens.push({ ...(l._o || l), dUso: l.data }); if (!l.pago) i.vem += +l.valor;
    });
    return Object.values(g).filter(i => i.n).map(i => {
      const l = i.itens[0], fx = i.fx && S.fixas.find(f => f.id === i.fx), c = m[l.categoria_id], nome = i.fx ? (fx ? fx.descricao : lnNome(l)) : c ? c.nome : 'Sem categoria';
      const dele = (S.ess || {})[i.k], ess = dele ? dele === 's' : goEssencial(c ? catLabel(l.categoria_id, m) : nome), an = Object.values(i.ant);
      return { ...i, nome, cat: l.categoria_id, ess, dele: !!dele, g: ess ? 'e' : i.fx ? 'f' : 'd', media: an.length ? an.reduce((t, v) => t + v, 0) / an.length : null };
    }).sort((a, b) => b.v - a.v);
  }
  function viewGordura() {
    const m0 = mesDe(hoje()); if (!S.goMes || S.goMes > m0 || S.goMes < addMeses(m0, -5)) S.goMes = m0;
    const mm = S.goMes, xs = goItens(mm), nm = mesCurto(mm), m = catMap(), soma = l => l.reduce((t, x) => t + x.v, 0);
    const cab = `${topbar('Onde dá para cortar', '', '', S.goVolta === 'lancamentos' ? 'lancamentos' : 'mais')}<div class="monthnav card" style="padding:8px"><button class="icon-btn" data-action="go-mes" data-n="-1" aria-label="Mês anterior" ${mm <= addMeses(m0, -5) ? 'disabled' : ''} style="border:0;background:var(--card-2)">${ICON.back}</button><div class="m">${nomeMes(mm)}</div><button class="icon-btn" data-action="go-mes" data-n="1" aria-label="Próximo mês" ${mm >= m0 ? 'disabled' : ''} style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    if (!xs) return cab + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    if (!xs.length) return cab + `<div class="empty">Nenhum gasto em ${nm}.</div>`;
    const tot = soma(xs), por = k => xs.filter(x => x.g === k), vem = xs.reduce((t, x) => t + x.vem, 0), KS = ['e', 'f', 'd'].filter(k => por(k).length);
    const linha = x => { const v = catVisual(x.cat, m), mais = x.media != null && x.v - x.media > Math.max(20, x.media * 0.15) ? x.v - x.media : 0;
      return `<button class="go-i" data-action="go-item" data-k="${esc(x.k)}"><span class="go-ic">${v.icone}</span><span class="ln-m"><b>${esc(x.nome)}</b>${mais ? `<small class="neg">${fmt(mais)} acima da sua média</small>` : ''}</span><b class="num">${fmt(x.v)}</b></button>`; };
    return `${cab}
      <div class="go-topo"><span>Gasto de ${nm}</span><b class="num">${fmt(tot)}</b>${vem > 0.004 ? `<small>${fmt(tot - vem)} já aconteceu e ${fmt(vem)} ainda vai vencer</small>` : ''}
        <div class="go-bar" role="img" aria-label="${KS.map(k => `${GORD[k].n} ${Math.round(soma(por(k)) / tot * 100)}%`).join(', ')}">${KS.map(k => `<i class="g-${k}" style="flex:${soma(por(k)).toFixed(2)}"></i>`).join('')}</div></div>
      ${ponteHtml(mm, r2(tot))}
      ${KS.map(k => { const ys = por(k), on = S.goAb === k;
        return `<div class="go-g ${on ? 'on' : ''}"><button class="go-h" data-action="go-ab" data-k="${k}" aria-expanded="${on}"><i class="g-${k}"></i><span>${GORD[k].n}</span><b class="num">${fmt(soma(ys))}</b><em>${on ? '▴' : '▾'}</em></button>${on ? `<p>${GORD[k].d}</p>${ys.map(linha).join('')}` : ''}</div>`; }).join('')}
      <p class="ln-dica">Toque em um grupo para vasculhar e em um gasto para dizer se é essencial. A compra no cartão conta no mês em que foi feita.</p>`;
  }
  function goAbrirItem(k) {
    const x = (goItens(S.goMes) || []).find(i => i.k === k); if (!x) return;
    S.extra = x.itens; const itens = [...x.itens].sort((a, b) => b.dUso.localeCompare(a.dUso));
    openSheet(`<h2><span>${esc(x.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" aria-label="Fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="go-op">${[['s', 'É essencial'], ['n', 'Não é essencial']].map(([g, t]) => `<button data-g="${g}" class="${x.ess === (g === 's') ? 'on' : ''}" aria-pressed="${x.ess === (g === 's')}">${t}</button>`).join('')}</div><p class="muted" style="font-size:13.5px;margin:8px 2px 12px">Vale para todos os meses.${x.dele ? '' : ' Por enquanto é sugestão do app.'}</p>
      <div class="ln-lista">${itens.map(l => lnItem({ ...l, data: l.dUso, pago: true }, { ano: true, edita: true })).join('')}</div>`, body => {
      body.onclick = async ev => {
        const it = ev.target.closest('[data-action="editar"]');
        if (it) { ev.stopPropagation(); closeSheet(true); editarPorId(it.dataset.id); return; }
        if (ev.target.closest('[data-act="fechar"]')) return closeSheet();
        const b = ev.target.closest('[data-g]'); if (!b) return;
        closeSheet(); await goSalvar(k, b.dataset.g, b.dataset.g === 's' ? `${x.nome} é essencial` : `${x.nome} não é essencial`);
      };
    });
  }
  async function goSalvar(k, g, msg) {
    const antes = (S.ess || {})[k];
    const grava = async v => { const E = { ...((await api.meta.get('essenciais')) || {}) }; if (v) E[k] = v; else delete E[k]; await api.meta.set('essenciais', E); S.ess = E; render(); };
    try { await grava(g); toast(msg, 'Desfazer', () => grava(antes).then(() => toast('Desfeito')).catch(e => toast('Erro: ' + e.message))); } catch (e) { toast('Erro: ' + e.message); }
  }
  // ---------- o bichinho do dia (v2.69): uma pergunta por dia no Início ----------
  // Preferência 'humor' = { off, r: { 'AAAA-MM-DD': 'e' | 't' | 'q' | 'a' | '-' }, s: { dia: astral }, sOff, vs: semana já vista, vm: mês já visto }. '-' = pulou.
  // Fala de como a pessoa está: é só dela. Não entra em roteiro, casa, link compartilhado nem em mensagem nenhuma.
  const HU = {
    e: { n: 'Tô na linha', nos: 'na linha', q: 'Que orgulho! Assim a gente vai longe.' },
    t: { n: 'Tô aprontando', nos: 'aprontando', q: 'Foi só uma mordidinha... Bora anotar?' },
    q: { n: 'Tô de boa', nos: 'de boa', q: 'Dia sem gastar também conta, viu?' },
    a: { n: 'Tô no aperto', nos: 'no aperto', q: 'Calma, a gente resolve junto.' }
  };
  const huArte = k => `<div class="hu-a hu-${k}">${ART.humor(k)}</div>`;
  // o astral (v2.70): segundo toque, opcional
  const AS = {
    c: { n: 'Lá em cima', nos: 'lá em cima', q: 'Que bom! Guarda um pouco dessa energia para amanhã.' },
    t: { n: 'Tranquilo', nos: 'de astral tranquilo', q: 'Dia tranquilo é bom para olhar as contas sem pressa.' },
    k: { n: 'Cansado', nos: 'de cansaço', q: 'Cansaço costuma dar vontade de pedir comida. Vai com calma hoje.' },
    s: { n: 'Estressado', nos: 'de estresse', q: 'Respira. Compra que não é urgente pode esperar até amanhã.' },
    b: { n: 'Pra baixo', nos: 'para baixo', q: 'Tudo bem ter dia assim. Vai no seu tempo.' }
  };
  const asArte = k => `<div class="hu-a as-a as-${k}">${ART.astral(k)}</div>`;
  const asHoje = () => (S.hu && (S.hu.s || {})[hoje()]) || '';
  // três dias seguidos para baixo, terminando hoje ou ontem: o Bichim para de falar de dinheiro. Não é diagnóstico, é cuidado.
  function huPesado() {
    if (!S.hu || S.hu.off || S.hu.sOff) return false;
    const x = S.hu.s || {}, h = hoje(); let d = x[h] && x[h] !== '-' ? h : addDays(h, -1), n = 0; while (x[d] === 'b') { n++; d = addDays(d, -1); } return n >= 3;
  }
  const huCuidado = () => `<section class="hu-c hu-cui">${asArte('b')}<h2>Os últimos dias andam pesados, né?</h2><p>Hoje eu não vou falar de dinheiro. Que tal conversar com alguém de confiança? Dividir ajuda, e você não precisa dar conta de tudo por conta própria.</p><p>Se quiser falar com alguém agora, o CVV atende de graça, a qualquer hora, no 188.</p><a class="btn ghost bx-cheio" href="tel:188">Ligar para o 188</a></section>`;
  function asPergunta() {
    if (S.hu.sOff) return ''; const k = asHoje();
    if (AS[k] && S.huTroca !== 'as') return S.huVi === hoje() || k === 'b' ? `<section class="hu-c as-r">${asArte(k)}<p>${AS[k].q}</p><button data-action="as-troca">Trocar</button></section>` : '';
    if (k === '-' && S.huTroca !== 'as') return '';
    return `<section class="hu-c as-c"><h2>E o seu astral?</h2><div class="as-g">${Object.keys(AS).map(x => `<button data-action="as-dia" data-k="${x}">${asArte(x)}<b>${AS[x].n}</b></button>`).join('')}</div><div class="hu-p"><button data-action="as-pular">Pular</button></div></section>`;
  }
  // resumo pronto: a semana (domingo a sábado) aparece de domingo a terça; o mês, do dia 1º ao 5. Some depois que a pessoa abre.
  const semIni = d => addDays(d, -new Date(d + 'T12:00:00').getDay());
  function huResumo() {
    if (!S.hu || S.hu.off) return ''; const h = hoje(), r = S.hu.r || {}, n = (a, b) => Object.keys(r).filter(d => d >= a && d <= b && HU[r[d]]).length;
    const mm = addMeses(mesDe(h), -1), M = mesRange(mm), w = addDays(semIni(h), -7);
    const c = (k, t, kk) => `<button class="hu-res" data-action="hu-ver" data-q="${k}" data-d="${kk}">${huArte('e')}<span><b>${t}</b><small>Como você esteve e quanto gastou</small></span><em>›</em></button>`;
    if (+h.slice(8) <= 5 && S.hu.vm !== mm && n(M.ini, M.fim) >= 7) return c('mes', `O resumo de ${nomeMes(mm).split(' ')[0].toLowerCase()} chegou`, mm);
    if (new Date(h + 'T12:00:00').getDay() <= 2 && S.hu.vs !== w && n(w, addDays(w, 6)) >= 3) return c('sem', 'O resumo da sua semana chegou', w);
    return '';
  }
  const huHoje = () => { const k = S.hu && !S.hu.off && (S.hu.r || {})[hoje()]; return HU[k] ? k : ''; };
  function huSeguidos() { const r = (S.hu && S.hu.r) || {}; let d = hoje(), n = 0; while (r[d] === 'e') { n++; d = addDays(d, -1); } return n; }
  // no primeiro dia a pessoa só conhece o app: a pergunta começa no dia seguinte ao da primeira conta cadastrada
  const huJa = () => Object.keys((S.hu && S.hu.r) || {}).length > 0 || S.contas.some(c => c.criado_em && new Date(c.criado_em).toLocaleDateString('sv-SE') < hoje());
  function huInicio(P) {
    if (!S.hu || S.hu.off || !huJa()) return inicioBichim(P);
    if (huPesado()) return huCuidado() + (!(S.hu.r || {})[hoje()] || S.huTroca === hoje() ? huPergunta() : asPergunta());
    return huResumo() + huCorpo(P);
  }
  const huPergunta = () => { const dado = (S.hu.r || {})[hoje()]; return `<section class="hu-c"><h2>E aí, como tá o seu bichinho hoje?</h2>
      <div class="hu-g">${Object.keys(HU).map(k => `<button data-action="hu-dia" data-k="${k}" class="${dado === k ? 'on' : ''}">${huArte(k)}<b>${HU[k].n}</b></button>`).join('')}</div>
      <div class="hu-p"><button data-action="hu-pular">${dado ? 'Deixar como estava' : 'Hoje não'}</button>${dado ? '' : '<button data-action="hu-lig">Não perguntar mais</button>'}</div></section>`; };
  function huCorpo(P) {
    const h = hoje(), dado = (S.hu.r || {})[h], fs = falasInicio(P), calmo = fs[0].m === 'calmo';
    if (!dado || S.huTroca === h) return `${calmo ? inicioBichim(P) : ''}${huPergunta()}`;
    const k = huHoje(); if (!k) return inicioBichim(P);
    // no aperto não tem piada o dia todo; conta atrasada volta a vir primeiro quando a pessoa abre o app de novo
    const semPiada = k === 'a' || asHoje() === 'b';
    if (S.huVi !== h && (!semPiada || calmo)) return inicioBichim(P);
    const n = huSeguidos(), mais = !semPiada || calmo;
    const d = k === 'e' ? (n > 1 ? `Já são ${n} dias seguidos na linha.` : 'Volte amanhã para juntar dias seguidos.')
      : k === 't' ? 'Anotado na hora, fica mais fácil de achar depois.'
      : k === 'q' ? 'Se lembrar de algum gasto, é só tocar no +.' : huVence();
    return `<div class="bx-ini hu-r">${huArte(k)}<div class="bx-ini-f"><q>${HU[k].q}</q>${k === 'a' ? d : `<p>${d}</p>`}<div class="bx-fb">${k === 't' ? '<button data-action="novo">Anotar o gasto ›</button>' : k === 'a' ? '<button data-action="ver-pendentes">Ver o que vence ›</button>' : ''}${mais ? `<button data-action="hu-segue">${calmo ? 'Próximo aviso' : 'Fala mais'}</button>` : ''}<button data-action="hu-troca">Trocar</button></div></div></div>${asPergunta()}`;
  }
  // o que vence em 7 dias, do mais perto para o mais longe, com uma dica
  function huVence() {
    const h = hoje(), m = catMap(), ids = obraIds(), xs = agruparFaturas((S.pend || []).filter(l => l.tipo === 'despesa' && noCaixa(l, ids) && l.data >= h && l.data <= addDays(h, 7))).sort((a, b) => a.data.localeCompare(b.data));
    if (!xs.length) return '<p>Nenhuma conta anotada vence nos próximos 7 dias. Dá para respirar e olhar o mês com calma.</p>';
    return `<ul class="hu-v">${xs.slice(0, 3).map(x => `<li><span>${esc(x.fatura ? 'Fatura ' + nomeCartao(x.tag) : x.descricao || catLabel(x.categoria_id, m))}<small>${fmtDia(x.data)}</small></span><b class="num">${fmt(+x.valor)}</b></li>`).join('')}</ul>
      <p>${xs.length > 3 ? `E mais ${xs.length - 3} nos próximos 7 dias. ` : ''}<b>Dica:</b> não vai dar para tudo? Pague primeiro o que corta serviço ou cobra juros, e combine o resto.</p>`;
  }
  // sempre parte do que está no servidor; se a leitura falhar, não grava nada
  async function huGravar(fn) {
    try { const H = (await api.meta.get('humor')) || {}, N = { ...H, r: { ...(H.r || {}) }, s: { ...(H.s || {}) } }; fn(N); await api.meta.set('humor', N); S.hu = N; return true; }
    catch (e) { toast('Não consegui salvar: ' + (e.message || e)); return false; }
  }
  // gastos do dia a dia por jeito: fora contas fixas, fatura antiga em valor único e parcelas depois da primeira. O dia de hoje ainda não acabou, então não entra.
  // de, ate = período; campo = 'r' (bichinho) ou 's' (astral). null = gastos ainda não carregados
  function huFaixa(de, ate, campo = 'r') {
    const r = (S.hu && S.hu[campo]) || {}, L = campo === 'r' ? HU : AS, h = hoje(), dias = Object.keys(r).filter(d => d >= de && d <= ate && d <= h && L[r[d]]);
    let xs = []; for (let m = mesDe(de); m <= mesDe(ate); m = addMeses(m, 1)) { const g = goItens(m); if (!g) return null; xs = xs.concat(g); }
    const J = {}; Object.keys(L).forEach(k => { J[k] = { k, n: 0, fim: 0, v: 0, cat: {} }; });
    dias.forEach(d => { J[r[d]].n++; if (d < h) J[r[d]].fim++; });
    const m = catMap(); let tot = 0;
    xs.filter(x => !x.fx).forEach(x => x.itens.forEach(l => {
      const k = r[l.dUso], pc = parcelaDe(l.descricao) || parcelaDe(l.observacao); if (l.dUso < de || l.dUso > ate || l.dUso >= h || (l.etiquetas || []).includes('fatura-paga') || (pc && +pc.split('/')[0] > 1)) return;
      tot += +l.valor; if (!L[k]) return;
      const c = m[l.categoria_id] ? m[l.categoria_id].nome : 'Sem categoria'; J[k].v += +l.valor; J[k].cat[c] = (J[k].cat[c] || 0) + +l.valor;
    }));
    Object.values(J).forEach(j => { j.md = j.fim ? j.v / j.fim : null; });
    return { J, n: dias.length, tot: r2(tot) };
  }
  // só compara com pelo menos 3 dias de cada lado; antes disso seria chute
  function huConta(J, k) {
    const j = J[k], o = Object.values(J).filter(x => x.k !== k), on = o.reduce((t, x) => t + x.fim, 0), ov = o.reduce((t, x) => t + x.v, 0);
    if (j.fim < 3 || on < 3 || !(ov > 0) || !(j.v > 0)) return null;
    const x = j.md / (ov / on), top = Object.entries(j.cat).sort((a, b) => b[1] - a[1])[0];
    return { x, mais: j.md - ov / on, top: top && top[1] >= j.v * .4 ? top[0] : '' };
  }
  // a coisa mais forte que o período mostrou, com UMA sugestão. "Pra baixo" nunca entra na comparação com gasto.
  function huAchado(de, ate) {
    const R = huFaixa(de, ate, 'r'), A = huFaixa(de, ate, 's'); if (!R || !A) return null;
    const xs = [['r', 't'], ['r', 'a'], ...(S.hu.sOff ? [] : [['s', 'k'], ['s', 's']])].map(([c, k]) => ({ c, k, z: huConta((c === 'r' ? R : A).J, k) })).filter(x => x.z && x.z.x >= 1.3).sort((a, b) => b.z.x - a.z.x);
    if (xs[0]) {
      const { c, k, z } = xs[0], comida = /delivery|restaur|lanch|padaria|aliment|bebida|café/i.test(z.top);
      return { arte: c === 'r' ? huArte(k) : asArte(k), t: `Nos dias ${(c === 'r' ? HU : AS)[k].nos}, você gastou em média ${fmt(z.mais)} a mais por dia${z.top ? `, e o que mais pesou foi ${esc(z.top)}` : ''}.`,
        d: comida ? 'Deixe algo fácil de comer em casa para esses dias.' : 'Nesses dias, espere até o dia seguinte para comprar o que não é urgente.' };
    }
    const bom = R.J.e.n + R.J.q.n;
    if (R.n < 7) return { arte: huArte('q'), t: 'Ainda são poucos dias para comparar com os gastos.', d: 'Continue respondendo, que eu te conto quando aparecer alguma coisa.' };
    return bom >= R.n * .6 ? { arte: huArte('e'), t: 'O seu jeito não pesou muito no gasto. Bom sinal!', d: 'Aproveite para guardar um pouco, mesmo que seja pouco.' } : { arte: huArte('t'), t: 'O gasto ficou parecido em todos os dias.', d: 'Escolha um gasto só para segurar nos próximos dias.' };
  }
  // para baixo em 3 dias seguidos, ou em metade dos dias respondidos (mínimo 4): o resumo não fala de dinheiro
  function huFaixaPesada(de, ate) {
    if (S.hu.sOff) return false;
    const x = S.hu.s || {}; let run = 0, mx = 0, n = 0, t = 0; for (let d = de; d <= ate; d = addDays(d, 1)) { if (AS[x[d]]) t++; if (x[d] === 'b') { n++; run++; mx = Math.max(mx, run); } else run = 0; } return mx >= 3 || (n >= 4 && n >= t / 2);
  }
  const huAchadoHtml = (de, ate) => { const f = huAchado(de, ate); return f ? `<div class="hu-f">${f.arte}<div><p>${f.t}</p><small><b>Dica:</b> ${f.d}</small></div></div>` : ''; };
  const huNav = (k, t, ant, prox) => `<div class="monthnav card" style="padding:8px"><button class="icon-btn" data-action="hu-nav" data-q="${k}" data-n="-1" aria-label="Anterior" ${ant ? '' : 'disabled'}>${ICON.back}</button><div class="m${k === 'sem' ? ' hu-sm' : ''}">${t}</div><button class="icon-btn" data-action="hu-nav" data-q="${k}" data-n="1" aria-label="Próximo" ${prox ? '' : 'disabled'}>${ICON.next}</button></div>`;
  function viewHumor() {
    const h = hoje(), m0 = mesDe(h), w0 = semIni(h); if (!S.huM || S.huM > m0 || S.huM < addMeses(m0, -5)) S.huM = m0; if (!S.huW || S.huW > w0) S.huW = w0;
    const topo = topbar('Bichinho do dia', 'Só você vê', '', 'mais'), aba = S.huAba === 'mes' ? 'mes' : 'sem';
    if (!S.hu) return topo + '<div class="empty">Não consegui abrir as suas respostas. Tente de novo daqui a pouco.</div>';
    const seg = `<div class="seg hu-seg">${[['sem', 'Semana'], ['mes', 'Mês']].map(([k, t]) => `<button class="${aba === k ? 'on' : ''}" data-action="hu-aba" data-k="${k}">${t}</button>`).join('')}</div>`;
    const sw = (ac, on, t, d) => `<button class="pl-av" role="switch" aria-checked="${on}" data-action="${ac}"><span><b>${t}</b><small>${d}</small></span><span class="switch ${on ? 'on' : ''}"></span></button>`;
    const tem = Object.keys(S.hu.r || {}).length + Object.keys(S.hu.s || {}).length;
    return `${topo}${seg}${aba === 'sem' ? huSemana() : huMesHtml()}<div class="section-title">Do seu jeito</div>${sw('hu-lig', !S.hu.off, 'Perguntar todo dia', 'Uma vez por dia, no Início.')}${S.hu.off ? '' : sw('as-lig', !S.hu.sOff, 'Perguntar o astral também', 'Logo depois do bichinho.')}${huHoje() ? '<button class="btn ghost bx-cheio" data-action="hu-troca">Trocar a resposta de hoje</button>' : ''}${tem ? '<button class="btn ghost bx-cheio" data-action="hu-apagar">Apagar as minhas respostas</button>' : ''}`;
  }
  const huEspera = '<div class="loading" style="height:20vh"><div class="spinner"></div></div>';
  function huSemana() {
    const h = hoje(), w = S.huW, f = addDays(w, 6), r = S.hu.r || {}, x = S.hu.s || {}, D = huFaixa(w, f), nav = huNav('sem', `${fmtCurto(w).slice(0, 5)} a ${fmtCurto(f).slice(0, 5)}`, w > addDays(semIni(h), -70), w < semIni(h));
    const dias = Array.from({ length: 7 }, (_, i) => addDays(w, i)), linha = `<div class="hu-7">${dias.map((d, i) => `<div class="${d === h ? 'h' : ''}"><small>${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][i]}</small>${HU[r[d]] ? huArte(r[d]).replace('<div', `<div role="img" aria-label="${HU[r[d]].nos}"`) : '<div class="hu-a hu-v0"></div>'}${S.hu.sOff ? '' : AS[x[d]] ? asArte(x[d]).replace('<div', `<div role="img" aria-label="${AS[x[d]].n}"`) : '<div class="hu-a as-a hu-v0"></div>'}</div>`).join('')}</div>`;
    if (!D) return nav + linha + huEspera;
    if (!D.n) return `${nav}${linha}<div class="empty">${w === semIni(h) ? 'Quando você responder à pergunta do Início, o dia aparece aqui.' : 'Nenhuma resposta nesta semana.'}</div>`;
    if (huFaixaPesada(w, f)) return nav + linha + (w >= addDays(semIni(h), -7) ? huCuidado().replace('Hoje eu não vou falar de dinheiro. ', 'Este resumo não vai falar de dinheiro. ') : '<div class="empty">Foi uma semana pesada. Que bom que ela passou.</div>');
    const conta = (L, o) => Object.keys(L).map(k => [k, dias.filter(d => L[o[d]] && o[d] === k).length]).filter(z => z[1]).sort((p, q) => q[1] - p[1]);
    const ult = f >= h ? addDays(h, -1) : f, nd = dias.filter(d => d <= ult).length, ant = nd ? huFaixa(addDays(w, -7), addDays(w, nd - 8)) : null, dif = ant ? r2(D.tot - ant.tot) : 0;
    const b = conta(HU, r), s = S.hu.sOff ? [] : conta(AS, x), emp = s[1] && s[1][1] === s[0][1];
    return `${nav}${linha}${!nd ? '' : `<div class="go-topo"><span>Gasto do dia a dia${f >= h ? ' até ontem' : ' na semana'}</span><b class="num">${fmt(D.tot)}</b>${ant && ant.tot > 0 && Math.abs(dif) >= 1 ? `<small>${fmt(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} que ${f >= h ? 'nos mesmos dias da' : 'na'} semana anterior</small>` : ''}</div>`}
      <p class="hu-diz">Você esteve ${b.map(([k, n]) => `${n} dia${n > 1 ? 's' : ''} ${HU[k].nos}`).join(', ').replace(/, ([^,]*)$/, ' e $1')}.${s.length && !emp && s[0][1] > 1 ? ` O astral que mais apareceu foi “${AS[s[0][0]].n.toLowerCase()}”.` : ''}</p>
      <div class="section-title">O que eu notei<small>em 28 dias</small></div>${huAchadoHtml(addDays(f > h ? h : f, -27), f > h ? h : f)}`;
  }
  function huMesHtml() {
    const h = hoje(), m0 = mesDe(h), mm = S.huM, { ini, fim } = mesRange(mm), pad = new Date(ini + 'T12:00:00').getDay(), as = S.huQual === 's' && !S.hu.sOff, L = as ? AS : HU, r = S.hu[as ? 's' : 'r'] || {}, art = as ? asArte : huArte, D = huFaixa(ini, fim, as ? 's' : 'r');
    const cal = `${S.hu.sOff ? '' : `<div class="chips wrap hu-q2">${[['r', 'Bichinho'], ['s', 'Astral']].map(([k, t]) => `<button class="chip ${(as ? 's' : 'r') === k ? 'on' : ''}" data-action="hu-qual" data-k="${k}">${t}</button>`).join('')}</div>`}<div class="hu-cal"><div class="hu-w">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span>${d}</span>`).join('')}</div><div class="hu-d">${'<i></i>'.repeat(pad)}${Array.from({ length: +fim.slice(8) }, (_, i) => { const d = `${mm}-${String(i + 1).padStart(2, '0')}`, k = L[r[d]] ? r[d] : ''; return `<span class="${d === h ? 'h' : ''}" ${k ? `role="img" aria-label="Dia ${i + 1}: ${L[k].nos}"` : ''}>${k ? art(k) : ''}<small>${i + 1}</small></span>`; }).join('')}</div></div>`;
    const nav = huNav('mes', nomeMes(mm), mm > addMeses(m0, -5), mm < m0);
    if (!D) return nav + cal + huEspera;
    if (!D.n) return `${nav}${cal}<div class="empty">${mm === m0 ? 'Quando você responder à pergunta do Início, o dia aparece aqui.' : 'Nenhuma resposta neste mês.'}</div>`;
    const js = Object.values(D.J).filter(j => j.n), mx = Math.max(...js.map(j => j.md || 0), 1), pesado = huFaixaPesada(ini, fim), semDin = !as && mm === m0 && huPesado();
    // no astral a lista mostra só os dias; o dinheiro aparece no que eu notei, e nunca ligado a "pra baixo"
    return `${nav}${cal}${pesado ? '' : huAchadoHtml(ini, fim)}${semDin ? '' : `<div class="section-title">${as ? 'Quantos dias' : 'Gasto por dia, em média'}</div><div class="hu-l">${js.map(j => `<div>${art(j.k)}<span><b>${as ? AS[j.k].n : HU[j.k].nos.replace(/^./, x => x.toUpperCase())}</b>${as ? '' : `<small>${j.n} dia${j.n > 1 ? 's' : ''}</small>`}<i><u class="hb-${as ? 's' + j.k : j.k}" style="width:${as ? j.n / D.n * 100 : j.md ? Math.max(3, j.md / mx * 100) : 0}%"></u></i></span><b class="num">${as ? `${j.n} dia${j.n > 1 ? 's' : ''}` : j.md == null ? 'hoje' : fmt(j.md)}</b></div>`).join('')}</div>
      ${as ? '' : '<p class="ln-dica">Conta só o gasto do dia a dia: contas fixas e parcelas antigas ficam de fora. A compra no cartão vale no dia em que foi feita.</p>'}`}`;
  }
  async function huAcao(a) {
    const h = hoje();
    switch (a.dataset.action) {
      case 'hu-dia': { const k = a.dataset.k; if (!HU[k] || S.huIndo) return; S.huIndo = true; const ok = await huGravar(H => { H.r[h] = k; }); S.huIndo = false; if (ok) { S.huTroca = null; S.huVi = h; S.bxLn = 0; render(); } return; }
      case 'hu-pular': if ((S.hu.r || {})[h]) { S.huTroca = null; return render(); } if (await huGravar(H => { H.r[h] = '-'; })) render(); return;
      case 'hu-troca': S.huTroca = h; S.huVi = h; return S.view === 'painel' ? render() : go('painel');
      case 'hu-segue': S.huVi = null; S.bxLn = 0; return render();
      case 'hu-nav': if (a.dataset.q === 'sem') S.huW = addDays(S.huW, 7 * +a.dataset.n); else S.huM = addMeses(S.huM, +a.dataset.n); return render();
      case 'hu-aba': S.huAba = a.dataset.k; return render();
      case 'hu-qual': S.huQual = a.dataset.k; return render();
      case 'hu-ver': { const sem = a.dataset.q === 'sem', d = a.dataset.d; S.huAba = sem ? 'sem' : 'mes'; S.huQual = 'r'; if (sem) S.huW = d; else S.huM = d; go('humor'); huGravar(H => { H[sem ? 'vs' : 'vm'] = d; }); return; }
      case 'as-dia': { const k = a.dataset.k; if (!AS[k] || S.huIndo) return; S.huIndo = true; const ok = await huGravar(H => { H.s[h] = k; }); S.huIndo = false; if (ok) { S.huTroca = null; S.huVi = h; render(); } return; }
      case 'as-pular': if (AS[asHoje()]) { S.huTroca = null; return render(); } if (await huGravar(H => { H.s[h] = '-'; })) render(); return;
      case 'as-troca': S.huTroca = 'as'; return render();
      case 'as-lig': { const off = !S.hu.sOff; if (await huGravar(H => { H.sOff = off; })) { render(); toast(off ? 'Não pergunto mais do astral' : 'Pergunta do astral ligada'); } return; }
      case 'hu-lig': {
        const off = !S.hu.off; if (!(await huGravar(H => { H.off = off; }))) return; render();
        if (off && S.view === 'painel') toast('Não pergunto mais. Para voltar: Mais, em O Bichim.', 'Desfazer', () => huGravar(H => { H.off = false; }).then(render)); else toast(off ? 'Pergunta do dia desligada' : 'Pergunta do dia ligada');
        return;
      }
      case 'hu-apagar': return openSheet(`${shTit('Apagar as respostas?')}<p class="muted">Apaga todos os dias que você respondeu. Os seus gastos não mudam. Não dá para desfazer.</p><button class="btn bx-cheio" data-act="ok">Apagar</button>`, body => {
        body.onclick = async ev => { if (ev.target.closest('[data-act="fechar"]')) return closeSheet(); if (!ev.target.closest('[data-act="ok"]')) return; if (await huGravar(H => { H.r = {}; H.s = {}; })) { closeSheet(); S.huVi = null; render(); toast('Respostas apagadas'); } };
      });
      case 'hu-olho': { const vendo = store.get('fin_abrir_escondido', false); store.set('fin_abrir_escondido', !vendo); olhoTrocar(!vendo); render(); return toast(vendo ? 'O app vai abrir mostrando os valores neste aparelho' : 'O app vai abrir com os valores escondidos'); }
    }
  }
  function lnAcao(a) {
    switch (a.dataset.action) {
      case 'ln-ver': S.lnVer = a.dataset.v; return render();
      case 'ln-lado': S.lnLado = S.lnLado === a.dataset.l ? null : a.dataset.l; return render();
      case 'ln-busca': { const on = !(S.lnBusca || S.busca); S.lnBusca = on; S.busca = ''; S.buscaRes = null; render(); if (on) $('#busca').focus(); return; }
      case 'ln-pessoa': return lnPessoa(a.dataset.id);
      case 'go-abrir': S.goMes = S.mes; S.goVolta = 'lancamentos'; return go('gordura');
      case 'go-mes': S.goMes = addMeses(S.goMes, +a.dataset.n); return render();
      case 'go-ab': S.goAb = S.goAb === a.dataset.k ? null : a.dataset.k; return render();
      case 'go-item': return goAbrirItem(a.dataset.k);
    }
  }

  const abasLanc = on => `<div class="seg abas-lc">${[['lista', '📋 Lista', 'data-go="lancamentos"'], ['cat', '📊 Categorias', 'data-action="abas-cat"']].map(([k, n, a]) => `<button class="${on === k ? 'on' : ''}" aria-pressed="${on === k}" ${a}>${n}</button>`).join('')}</div>`;
  function viewLancamentos() {
    if (lnNovo()) return viewLn();
    const cm = contaMap();
    const filtros = [['todos', 'Tudo'], ['receita', 'Entradas'], ['despesa', 'Saídas'], ['transferencia', 'Transferências'], ['pendentes', 'A pagar e receber'], ['classificar', 'A classificar']];
    if (jeitoNovo()) S.per = 'mes'; // sem dia/semana/período no jeito novo
    const P = periodoLanc(), pend = S.filtro === 'pendentes';
    const perSeg = jeitoNovo() ? '' : pend ? apMeses(apMes()) : `<div class="seg per-seg">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['custom', 'Período']].map(([k, n]) => `<button class="${P.per === k ? 'on' : ''}" data-action="per" data-p="${k}">${n}</button>`).join('')}</div>
      ${P.per === 'custom' ? `<div class="per-datas"><label>De<input type="date" id="per-ini" value="${P.ini}"></label><label>Até<input type="date" id="per-fim" value="${P.fim}"></label></div>` : ''}`;
    const contaChip = S.filtroConta ? `<button class="chip on" data-action="limpar-conta">${esc(cm[S.filtroConta]?.icone || '')} ${esc(cm[S.filtroConta]?.nome || '')} ✕</button>` : '';
    const fc = S.filtroCat ? catMap()[S.filtroCat] : null;
    const fcPai = fc && fc.pai_id ? catMap()[fc.pai_id] : null;
    const catChip = fc ? `<button class="chip on" data-action="limpar-cat">${esc(fc.icone)} ${fcPai ? esc(fcPai.nome) + ' › ' : ''}${esc(fc.nome)} ✕</button><button class="chip" data-action="editar-cat-atual">✏️</button>` : '';
    return `${topbar('Lançamentos')}
      ${S.filtroCat || jeitoNovo() ? '' : abasLanc('lista')}
      ${S.filtroCat ? '' : caixaSeg()}
      <div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="mes-ant" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${pend ? nomeMes(apMes()) : P.label}</div>
        <button class="icon-btn" data-action="mes-prox" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button>
      </div>
      ${perSeg}
      <label class="search">${ICON.search}<input id="busca" type="search" placeholder="Buscar em todos os meses ou #etiqueta" value="${esc(S.busca)}" autocomplete="off"></label>
      <div class="chips">${catChip}${contaChip}${filtros.map(([k, n]) => `<button class="chip ${S.filtro === k ? 'on' : ''}" data-action="filtro" data-f="${k}">${n}</button>`).join('')}</div>
      <div id="lanc-list"></div>`;
  }

  // v2.32: no "A pagar", o fluxo de verdade: o que tem em conta hoje + o que vai entrar − o que vai sair = quanto sobra
  // v2.33: "A pagar" segue UM mês (o escolhido nas setas). Mês atual: veio do mês passado + já entrou − já saiu = hoje; depois o que ainda falta no mês.
  function apMes() { const m0 = mesDe(hoje()); if (!S.apMes || S.apMes < m0) S.apMes = m0; return S.apMes; }
  const apOutroMes = mm => mm !== mesDe(hoje()) || mesRange(mm).fim > addDays(hoje(), 31);
  function apFonte(mm = apMes()) { return apOutroMes(mm) ? (S.apCache || {})[mm] || null : S.pend || []; }
  async function apCarregar(mm = apMes()) {
    S.apCache = S.apCache || {}; S.apLoad = S.apLoad || {};
    if (S.apCache[mm] || S.apLoad[mm]) return;
    S.apLoad[mm] = true;
    let xs; try { xs = await api.lanc.pendentes(mesRange(mm).fim); } catch (e) { xs = []; toast('Erro ao carregar: ' + e.message); }
    delete S.apLoad[mm]; S.apCache[mm] = xs;
    if (S.view === 'lancamentos' && !lnNovo()) renderLancList(); else if (['painel', 'lancamentos'].includes(S.view)) render();
  }
  // v2.43: o que está pendente até o fim do mês + contas fixas de meses que ainda não foram gerados,
  // com o salário já líquido (descontos do holerite não são conta a pagar: saem do salário)
  function apItens(mm) {
    const fonte = apFonte(mm); if (!fonte) return null;
    const mes0 = mesDe(hoje()), out = fonte.slice();
    S.fixas.filter(f => f.ativa).forEach(f => {
      const ult = f.gerada_ate ? mesDe(f.gerada_ate) : addMeses(mes0, -1);
      for (let x = mes0; x <= mm; x = addMeses(x, 1)) {
        if (x <= ult || x < mesDe(f.inicio) || (f.fim && x > mesDe(f.fim))) continue;
        const data = diaNoMes(x, f.dia_vencimento);
        if (data < f.inicio || (f.fim && data > f.fim)) continue;
        out.push({ id: `fx:${f.id}:${x}`, virtual: true, fixa_id: f.id, tipo: f.tipo, valor: +f.valor, data, descricao: f.descricao, conta_id: f.conta_id, categoria_id: f.categoria_id, etiquetas: [], pago: false });
      }
    });
    return apLiquida(out).sort((a, b) => a.data.localeCompare(b.data));
  }
  // o salário entra já sem os descontos do holerite
  function apLiquida(out) {
    const hol = l => (l.etiquetas || []).includes('holerite'), desc = {};
    out.forEach(l => { if (l.tipo === 'despesa' && hol(l)) { const k = l.data + '|' + l.conta_id; desc[k] = (desc[k] || 0) + +l.valor; } });
    const sal = {};
    out.forEach(l => { if (l.tipo === 'receita' && (hol(l) || /sal[aá]rio/i.test(l.descricao || ''))) { const k = l.data + '|' + l.conta_id; if (desc[k]) (sal[k] = sal[k] || []).push(l); } });
    const novo = new Map(), tira = new Set();
    Object.keys(sal).forEach(k => {
      if (sal[k].reduce((t, l) => t + +l.valor, 0) < desc[k] - 0.004) return; // salário não cobre os descontos: mostra tudo como está
      let d = desc[k]; tira.add(k);
      sal[k].sort((a, b) => hol(b) - hol(a)).forEach(l => { const x = Math.min(d, +l.valor); d -= x; novo.set(l.id, Math.round((l.valor - x) * 100) / 100); });
    });
    return out.filter(l => !(l.tipo === 'despesa' && hol(l) && tira.has(l.data + '|' + l.conta_id)) && !(novo.has(l.id) && novo.get(l.id) < 0.005))
      .map(l => novo.has(l.id) ? { ...l, valor: novo.get(l.id) } : l);
  }
  function apDoMes(l, mm) { const { ini, fim } = mesRange(mm); return l.data <= fim && (l.data >= ini || mm === mesDe(hoje())); }
  function apContas() { const cx = S.caixa; return S.contas.filter(c => c.ativa && (cx === 'obra' ? contaObra(c.id) : cx === 'tudo' ? noTotal(c) : noTotal(c) && !contaObra(c.id))); }
  // divide o mês em a pagar | a receber; "extra" é o que aparece à parte e não soma (dinheiro da obra, benefício, outra conta)
  function apLados(mm) {
    const todos = apItens(mm); if (!todos) return null;
    return apSepara(todos.filter(l => apDoMes(l, mm)));
  }
  function apSepara(doMes) {
    const cm = contaMap(), idsO = obraIds(), ids = new Set(apContas().map(c => c.id));
    const R = { pagar: { itens: [], extra: {}, tot: 0, n: 0, atr: 0 }, receber: { itens: [], extra: {}, tot: 0, n: 0, atr: 0 } };
    const extra = (L, k, l) => (L.extra[k] = L.extra[k] || []).push(l);
    // dinheiro de ${esc(CX())} que vai cair na SUA conta: a lista Pessoal esconde, aqui aparece à parte
    const passa = l => l.tipo === 'receita' && S.caixa !== 'obra' && ids.has(l.conta_id) && isObra(l, idsO) && !(l.etiquetas || []).includes('reembolso');
    const vis = new Set(filtrarLanc(doMes, true));
    if (S.caixa === 'obra') doMes.forEach(l => { if (ids.has(l.conta_id) || ids.has(l.conta_destino_id)) vis.add(l); }); // tudo que passa pelas contas do controle é dele
    doMes.filter(l => vis.has(l) || (!S.filtroCat && !S.filtroConta && passa(l))).forEach(l => {
      if (l.tipo === 'transferencia') {
        const vem = ids.has(l.conta_destino_id), vai = ids.has(l.conta_id);
        if (vem === vai) return extra(R.pagar, 'fora', l);
        return R[vem ? 'receber' : 'pagar'].itens.push(l);
      }
      const L = R[l.tipo === 'receita' ? 'receber' : 'pagar'];
      if (passa(l)) return extra(L, 'obra', l);
      if (contaBenef(cm[l.conta_id])) return extra(L, 'benef', l);
      if (!ids.has(l.conta_id)) return extra(L, 'fora', l);
      L.itens.push(l);
    });
    const h = hoje();
    [R.pagar, R.receber].forEach(L => { L.crus = L.itens; L.itens = agruparFaturas(L.itens); L.n = L.itens.length; L.tot = L.itens.reduce((t, x) => t + +x.valor, 0); L.atr = L.itens.filter(x => x.data < h).length; });
    return R;
  }
  const mesCurto = mm => nomeMes(mm).split(' ')[0];
  function apMeses(mm) { // 6 meses à vista, sem precisar achar a seta
    const m0 = mesDe(hoje()), ini = mm > addMeses(m0, 5) ? addMeses(mm, -5) : m0;
    return `<div class="ap-meses">${[...Array(6)].map((_, i) => addMeses(ini, i)).map(x => `<button class="${x === mm ? 'on' : ''}" data-action="ap-mes" data-m="${x}" aria-label="${nomeMes(x)}">${mesCurto(x).slice(0, 3)}</button>`).join('')}</div>`;
  }
  function apItemHtml(x, o) {
    if (!x.virtual) { const it = itemOuFatura(x, { ...o, payBtn: x.data <= addDays(hoje(), 31) }); return x.tipo === 'transferencia' && o.lado === 'receber' ? it.replace('Marcar pago', 'Marcar recebido') : it; }
    return `<div class="item" role="button" tabindex="0" data-action="editar-fixa" data-id="${x.fixa_id}">${avLanc(x, o.m, o.cm)}<div class="main"><div class="title">${esc(x.descricao)}</div><div class="meta">conta fixa · ${esc(o.cm[x.conta_id]?.nome || '?')}</div></div><div class="right"><div class="amount num ${x.tipo === 'receita' ? 'pos' : ''}">${fmtSigned(x.valor, x.tipo)}</div><span class="badge pend">prevista</span></div></div>`;
  }
  function apDias(itens, lado) {
    const o = { m: catMap(), cm: contaMap(), lado }, dias = []; const h = hoje();
    itens.forEach(x => { const g = dias[dias.length - 1]; if (g && g.d === x.data) g.xs.push(x); else dias.push({ d: x.data, xs: [x] }); });
    return dias.map(g => { const t = itens.filter(x => x.data === g.d).reduce((s, x) => s + +x.valor, 0);
      return `<div class="day-head"><span>${g.d < h ? '⏰ ' : ''}${fmtDia(g.d)}</span><span class="num">${fmt(t)}</span></div><div class="list">${g.xs.map(x => apItemHtml(x, o)).join('')}</div>`; }).join('');
  }
  function apExtras(L, lado) {
    const T = { obra: [`${CXi()} ${CX()}`, 'Só passa pela sua conta. Não soma no seu total.'], benef: ['🍔 Benefício', 'Só para comida. Não soma no seu total.'], fora: ['🔁 Entre contas ou fora do total', 'Não soma no total.'] };
    return ['obra', 'benef', 'fora'].filter(k => L.extra[k]).map(k => { const xs = agruparFaturas(L.extra[k]), t = xs.reduce((s, x) => s + +x.valor, 0);
      return `<div class="ap-extra"><div class="ap-ex-t"><b>${esc(T[k][0])}</b><b class="num">${fmt(t)}</b></div><small>${T[k][1]}</small>${apDias(xs, lado)}</div>`; }).join('');
  }
  const apConta = (L, lado) => lado === 'pagar' ? `${L.n} conta${L.n !== 1 ? 's' : ''}` : `${L.n} entrada${L.n !== 1 ? 's' : ''}`;
  function apVazio(mm, lado) {
    const px = addMeses(mm, 1);
    return `<div class="empty ap-vazio"><div class="e">${lado === 'pagar' ? '🎉' : '🗓️'}</div>Nada mais a ${lado} em ${mesCurto(mm)}.<br><button class="pb-mais" data-action="ap-mes" data-m="${px}">Ver ${mesCurto(px)} ›</button></div>`;
  }
  // linha compacta do Painel: dia, nome e valor; tocar abre
  function apMini(x, lado) {
    const m = catMap(), cm = contaMap(), h = hoje(), v = catVisual(x.categoria_id, m), sb = x.fatura ? null : simboloLanc(x, m, cm, 40);
    const ac = x.fatura ? `data-action="ver-fatura" data-tag="${esc(x.tag)}" data-data="${x.data}"` : x.virtual ? `data-action="editar-fixa" data-id="${x.fixa_id}"` : `data-action="editar" data-id="${x.id}"`;
    return `<div class="pl-l" role="button" tabindex="0" ${ac}>${x.fatura ? avFatura(x.tag) : `<span class="pl-li" style="background:${sb ? 'transparent' : (v.cor || '#7c6cff') + '22'}">${sb || v.icone}</span>`}
      <span class="pl-lm"><b>${esc(x.fatura ? 'Fatura ' + nomeCartao(x.tag) : x.descricao || catLabel(x.categoria_id, m))}</b><small>${x.data < h ? '<span class="neg">atrasada</span> · ' : ''}${fmtDia(x.data).replace(/ \d{4}$/, '')}${x.virtual ? ' · prevista' : ''}</small></span>
      <b class="num ${lado === 'receber' ? 'pos' : ''}">${lado === 'receber' ? '+' : '−'}${fmt(+x.valor)}</b></div>`;
  }
  // Painel: o mesmo bloco serve para A pagar e A receber
  function apBloco(lado) {
    const mm = apMes(), R = apLados(mm);
    if (!R) { apCarregar(mm); return `<div class="pl-card pb-full">${apMeses(mm)}<div class="loading" style="height:120px"><div class="spinner"></div></div></div>`; }
    const L = R[lado], nEx = Object.values(L.extra).reduce((t, xs) => t + xs.length, 0), MAX = 6;
    return `<div class="pl-card pb-full ap-bloco"><div class="pb-cab"><span class="pl-k">Contas a ${lado}</span></div>${apMeses(mm)}
      ${L.n ? `<div class="ap-tot"><b class="num pl-big">${fmt(L.tot)}</b><small>${apConta(L, lado)} em ${mesCurto(mm)}${L.atr ? ` · <span class="neg">${L.atr} atrasada${L.atr > 1 ? 's' : ''}</span>` : ''}</small></div><div class="pl-ult">${L.itens.slice(0, MAX).map(x => apMini(x, lado)).join('')}</div>` : apVazio(mm, lado)}
      ${L.extra.obra ? `<small class="faint">${CXi()} À parte: ${fmt(L.extra.obra.reduce((t, x) => t + +x.valor, 0))} de ${esc(CX())}, que só passa pela sua conta</small>` : ''}
      ${L.n || nEx ? `<button class="pb-mais" data-action="ver-pendentes" data-l="${lado}" data-m="${mm}">${L.n > MAX ? `Ver ${lado === 'pagar' ? 'as' : 'todas as'} ${L.n} de ${mesCurto(mm)}` : L.n ? `Abrir ${mesCurto(mm)} e marcar ${lado === 'pagar' ? 'pago' : 'recebido'}` : 'Ver o que não soma no total'} ›</button>` : ''}</div>`;
  }
  // resumo de uma linha no Painel (sem valor em R$)
  function apLinha(lado) {
    const m0 = mesDe(hoje()), R = apLados(m0); if (!R) { apCarregar(m0); return { s: '…' }; }
    const L = R[lado];
    if (!L.n) return { s: `Nada mais em ${mesCurto(m0)} · veja ${mesCurto(addMeses(m0, 1))}`, tom: lado === 'pagar' ? 'ok' : '' };
    return { s: `${apConta(L, lado)} até o fim do mês${L.atr ? ` · ${L.atr} atrasada${L.atr > 1 ? 's' : ''}` : ''}`, tom: L.atr ? (lado === 'pagar' ? 'bad' : 'warn') : '' };
  }
  function renderAp(el) {
    const mm = apMes(), R = apLados(mm);
    if (!R) { el.innerHTML = '<div class="loading" style="height:30vh"><div class="spinner"></div></div>'; apCarregar(mm); return; }
    const lado = S.apLado || 'pagar', L = R[lado];
    const cart = (k, ic, t) => `<button class="${lado === k ? 'on' : ''}" data-action="ap-lado" data-l="${k}" aria-pressed="${lado === k}"><span>${ic} ${t}</span><b class="num">${fmt(R[k].tot)}</b><small>${apConta(R[k], k)}${R[k].atr ? ` · ${R[k].atr} atrasada${R[k].atr > 1 ? 's' : ''}` : ''}</small></button>`;
    el.innerHTML = `<div class="ap-duo">${cart('pagar', '🧾', 'A pagar')}${cart('receber', '💰', 'A receber')}</div>
      ${S.filtroCat || S.filtroConta ? '' : cardAPagar(apItens(mm), mm)}
      ${L.n ? apDias(L.itens, lado) : apVazio(mm, lado)}${apExtras(L, lado)}`;
  }
  function cardAPagar(lista, mm) {
    const h = hoje(), m0 = mesDe(h), atual = mm === m0, { ini, fim } = mesRange(mm), cx = S.caixa;
    const Mes = s => s.charAt(0).toUpperCase() + s.slice(1);
    const nm = nomeMes(mm).split(' ')[0], nAnt = nomeMes(addMeses(mm, -1)).split(' ')[0];
    const contas = apContas(), ids = new Set(contas.map(c => c.id)), idsO = obraIds();
    const hojeT = contas.reduce((t, c) => t + (S.saldos[c.id] || 0), 0);
    let ent = 0, sai = 0, atr = 0, nE = 0, nS = 0, antes = 0, daObra = 0; const fats = new Set();
    lista.forEach(l => {
      let d = 0;
      if (l.tipo === 'receita') d = ids.has(l.conta_id) ? +l.valor : 0;
      else if (l.tipo === 'despesa') d = ids.has(l.conta_id) ? -l.valor : 0;
      else d = (ids.has(l.conta_destino_id) ? +l.valor : 0) - (ids.has(l.conta_id) ? +l.valor : 0);
      if (!d || l.data > fim) return;
      if (d > 0 && cx !== 'obra' && l.tipo === 'receita' && isObra(l, idsO) && !(l.etiquetas || []).includes('reembolso')) daObra += d;
      if (!atual && l.data < ini) { antes += d; return; } // meses seguintes: o que ainda falta antes deste mês entra no "começa com"
      if (d > 0) { ent += d; nE++; } else { sai -= d; const t = tagCartao(l), k = t && t + l.data; if (!k || !fats.has(k)) nS++; if (k) fats.add(k); if (l.data < h) atr -= d; }
    });
    const ln = (cor, t, v, cls, extra = '') => `<span class="lc-m"><i>${cor ? `<em style="background:${cor}"></em>` : ''}${t}${extra}</i><b class="num ${cls}">${v}</b></span>`;
    let topo = '', base = hojeT;
    if (atual) {
      const R = movContas(mm, S.atual)[cx === 'obra' ? 'obra' : cx === 'tudo' ? 'com' : 'sem'];
      topo = `<span class="lc-ap-sec">✅ Já aconteceu em ${nm}</span>
        ${ln('', `Veio de ${nAnt}`, fmt(R.veio), R.veio < 0 ? 'neg' : '')}
        ${ln('var(--green)', 'Já entrou', '+ ' + fmt(R.ent), 'pos')}
        ${ln('var(--cruz)', 'Já saiu', '− ' + fmt(R.sai), 'neg')}
        <span class="lc-m lc-tot"><i>Em conta hoje</i><b class="num ${hojeT < 0 ? 'neg' : ''}">${fmt(hojeT)}</b></span>
        <span class="lc-ap-sec">⏳ Ainda falta em ${nm}</span>`;
    } else {
      base = hojeT + antes;
      topo = `${ln('', `Começa ${nm} com`, fmt(base), base < 0 ? 'neg' : '', ` <small>se tudo até ${nAnt} for pago</small>`)}`;
    }
    const sobra = base + ent - sai;
    const falta = sobra < -0.004;
    if (!S.apFluxo) return `<button class="ap-sobra" data-action="ap-fluxo"><span>${falta ? '⚠️ Vai faltar' : '✅ Dá para tudo: sobra'} <b class="num">${fmt(Math.abs(sobra))}</b> no fim de ${nm}${daObra > 0.004 ? `<small>Contando ${fmt(daObra)} de ${esc(CX())} que vai cair na sua conta</small>` : ''}</span><em>ver conta ▾</em></button>`;
    return `<div class="pl-card lc-fluxo lc-mov lc-apagar" role="button" data-action="ap-fluxo">
      <span class="lc-ap-mes">${esc(Mes(nm))}</span>
      <span class="pl-k">Tem dinheiro para tudo em ${nm}?</span>
      ${topo}
      ${ln('var(--green)', 'Vai entrar', '+ ' + fmt(ent), 'pos', ` <small>${nE} lançamento${nE !== 1 ? 's' : ''}</small>`)}
      ${ln('var(--cruz)', 'Falta pagar', '− ' + fmt(sai), 'neg', ` <small>${nS} conta${nS !== 1 ? 's' : ''}${atr > 0.004 ? ` · ${fmt(atr)} atrasado` : ''}</small>`)}
      <span class="lc-m lc-tot"><i>${sobra < -0.004 ? `Vai faltar no fim de ${nm}` : `Sobra no fim de ${nm}`}</i><b class="num ${sobra < -0.004 ? 'neg' : 'pos'}">${fmt(sobra)}</b></span>
      <small class="lc-ap-m">Só conta ${nm}${atual ? ' (e o que ficou atrasado)' : ''}.${daObra > 0.004 ? ` Contando ${fmt(daObra)} de ${esc(CX())} que vai cair na sua conta.` : ''} Toque para fechar ▴</small>
    </div>`;
  }
  function renderLancList() {
    const el = $('#lanc-list'); if (!el) return;
    const m = catMap(), cm = contaMap();
    let lista, titulo = '';
    if (S.busca && S.buscaRes) { lista = filtrarLanc(S.buscaRes); titulo = `${lista.length} resultado${lista.length !== 1 ? 's' : ''} para “${esc(S.busca)}”`; }
    else if (S.filtro === 'pendentes') return renderAp(el);
    else if ((S.per || 'mes') !== 'mes') {
      if (!S.lancPer || !S.lancPer.lista) { el.innerHTML = '<div class="loading" style="height:30vh"><div class="spinner"></div></div>'; carregarPeriodo(); return; }
      lista = filtrarLanc(S.lancPer.lista);
    }
    else lista = filtrarLanc(S.lancMes || []);
    const PER = periodoLanc(), mostraMedia = !S.busca && S.filtro !== 'pendentes' && PER.dias > 1;
    const h0 = hoje(); if (PER.ini <= h0 && PER.fim > h0) PER.dias = Math.round((parseYmd(h0) - parseYmd(PER.ini)) / 864e5) + 1;
    let ent = 0, sai = 0, entP = 0, saiP = 0;
    const idsO = obraIds();
    const pes = S.caixa === 'pessoal';
    lista.forEach(l => {
      let lado;
      if (pes) { const c = classeMes(l, m, idsO, cm); if (c.fora) return; lado = c.lado; } else { if (!contaNoFluxo(l, m, idsO)) return; lado = l.tipo === 'receita' ? 'ent' : 'sai'; }
      const val = (pes && l.tipo === 'despesa' && lado === 'ent') ? -l.valor : +l.valor;
      if (lado === 'ent') { ent += val; if (!l.pago) entP += val; } else { sai += val; if (!l.pago) saiP += val; }
    });
    const res = ent - sai;
    const grupos = [];
    const asc = S.filtro === 'pendentes';
    lista.forEach(l => { const g = grupos[grupos.length - 1]; if (g && g.data === l.data) g.itens.push(l); else grupos.push({ data: l.data, itens: [l] }); });
    let quebra = '';
    if (S.filtroCat && !S.busca) {
      const subs = {};
      lista.forEach(l => {
        if (l.tipo === 'transferencia') return;
        const k = l.categoria_id || '_';
        const g = subs[k] || (subs[k] = { c: m[k] || { nome: 'Sem categoria', icone: '❓' }, pago: 0, prev: 0, n: 0 });
        if (l.pago) g.pago += +l.valor; else g.prev += +l.valor; g.n++;
      });
      const arr = Object.values(subs).sort((a, b) => (b.pago + b.prev) - (a.pago + a.prev));
      const cor = (m[S.filtroCat] || {}).cor || '#7c6cff';
      const tipoTop = (m[S.filtroCat] || {}).tipo;
      if (arr.length) quebra = `<div class="card" style="margin-top:12px">${linhasCategoria(arr.map(g => ({ nome: g.c.pai_id ? g.c.nome : 'Geral', icone: g.c.icone, cor, catId: null, pago: g.pago, prev: g.prev, n: g.n })), tipoTop === 'receita' ? 'receita' : 'despesa')}</div>`;
    }
    let aPagar = 0, aReceber = 0;
    lista.forEach(l => { if (l.pago || !contaNoFluxo(l, m, idsO)) return; if (l.tipo === 'receita') aReceber += +l.valor; else aPagar += +l.valor; });
    const focoTipo = !S.busca && (S.filtro === 'receita' || S.filtro === 'despesa') ? S.filtro : null;
    let focoCard = '';
    if (focoTipo) {
      const rec = focoTipo === 'receita', tot = rec ? ent : sai, falta = rec ? aReceber : aPagar, feito = tot - falta;
      const nItens = lista.filter(l => l.tipo === focoTipo && contaNoFluxo(l, m, idsO)).length;
      focoCard = `<div class="card foco-tot">
        <div class="k">${rec ? 'Entradas' : 'Saídas'} · ${esc(PER.label)}</div>
        <div class="v num ${rec ? 'pos' : 'neg'}">${fmt(tot)}</div>
        <div class="muted" style="font-size:13px">${nItens} lançamento${nItens !== 1 ? 's' : ''}${falta > 0.004 ? ` · ${fmt(feito)} ${rec ? 'recebido' : 'pago'} + ${fmt(falta)} ${rec ? 'a receber' : 'a pagar'}` : ''}${!rec && mostraMedia && sai ? ` · ${fmt(sai / PER.dias)}/dia` : ''}</div>
      </div>`;
    }
    // Mês inteiro, sem busca/filtro: igual ao extrato do banco (veio do mês anterior + entrou − saiu = saldo)
    let fluxoMov = '';
    if ((S.per || 'mes') === 'mes' && !S.busca && !S.filtroCat && !S.filtroConta && (!S.filtro || S.filtro === 'todos' || S.filtro === 'tudo') && S.lancMes) {
      const mm = S.mes || mesDe(h0), atual = mm === mesDe(h0), fut = mm > mesDe(h0);
      const dep = atual || fut ? [] : (S.movDep = S.movDep || {})[mm];
      if (!fut && (atual || dep)) {
        const R = movContas(mm, S.lancMes, dep || []), k = S.caixa === 'obra' ? 'obra' : S.caixa === 'tudo' ? 'com' : 'sem', x = R[k];
        const ant = nomeMes(addMeses(mm, -1)).split(' ')[0], nomesC = f => { const ns = S.contas.filter(c => c.ativa && f(c)).map(c => c.nome); return ns.length > 3 ? ns.slice(0, 3).join(', ') + '…' : ns.join(' e ').replace(/ e (?=.* e )/g, ', '); }, rot = { sem: `Seu dinheiro (${nomesC(c => noTotal(c) && !contaObra(c.id) && !/^cart[aã]o/i.test(c.nome))})`, obra: `Caixa da obra (${nomesC(c => contaObra(c.id))})`, com: 'Todas as contas, com a obra' }[k];
        fluxoMov = `<button class="pl-card lc-fluxo lc-mov" data-action="rm-ir">
          <span class="pl-k">${rot} · ${esc(PER.label)}</span>
          <span class="lc-m"><i>Veio de ${ant}</i><b class="num">${fmt(x.veio)}</b></span>
          <span class="lc-m"><i><em style="background:var(--green)"></em>Entrou</i><b class="num pos">+ ${fmt(x.ent)}</b></span>
          <span class="lc-m"><i><em style="background:var(--cruz)"></em>Saiu</i><b class="num neg">− ${fmt(x.sai)}</b></span>
          <span class="lc-m lc-tot"><i>${atual ? 'Em conta hoje' : 'Ficou no fim do mês'}</i><b class="num ${x.hoje < -0.004 ? 'neg' : ''}">${fmt(x.hoje)}</b></span>
          ${atual && (aPagar > 0.004 || aReceber > 0.004) ? `<small>Ainda ${aReceber > 0.004 ? `vai entrar ${fmt(aReceber)}` : ''}${aPagar > 0.004 && aReceber > 0.004 ? ' e ' : ''}${aPagar > 0.004 ? `vai sair ${fmt(aPagar)}` : ''} até o fim do mês.</small>` : ''}
          <small>${k === 'sem' && (x.entObra > 0.004 || x.saiObra > 0.004) ? `Passou pelo Itaú dinheiro da obra (entrou ${fmt(x.entObra)}, saiu ${fmt(x.saiObra)}). ` : ''}Toque para ver por categoria ›</small></button>`;
      } else if (!fut && !dep && !S.movDepLoad) {
        S.movDepLoad = true; api.lanc.range(addDays(mesRange(mm).fim, 1), h0).then(r => { S.movDep[mm] = r; S.movDepLoad = false; renderLancList(); }).catch(() => { S.movDep[mm] = []; S.movDepLoad = false; });
      }
    }
    const notaPrev = false && (aPagar || aReceber) && S.filtro !== 'pendentes' && !S.busca ? `<div class="muted" style="font-size:12.5px;margin:6px 4px 0">Inclui ${aPagar ? `${fmt(aPagar)} a pagar` : ''}${aPagar && aReceber ? ' e ' : ''}${aReceber ? `${fmt(aReceber)} a receber` : ''} (programado).</div>` : '';
    el.innerHTML = `
      ${titulo ? `<div class="muted" style="margin:12px 4px 0;font-size:14px">${titulo}</div>` : ''}${quebra}
      ${focoTipo ? focoCard : fluxoMov ? fluxoMov : `<button class="pl-card lc-fluxo" data-action="rm-ir">
        <span class="pl-k">${pes ? 'Seu fluxo' : 'Fluxo'} · ${esc(PER.label)}</span>
        <b class="num pl-big" style="font-size:32px;margin:2px 0 6px">${ent - entP - (sai - saiP) < 0 ? '−' : ''}${fmt(Math.abs(ent - entP - (sai - saiP)))}</b>
        <span class="lc-l"><i style="background:var(--green)"></i>Entrou ${fmt(ent - entP)}${entP > 0.004 ? ` <em>· falta ${fmt(entP)}</em>` : ''}</span>
        <span class="lc-l"><i style="background:var(--cruz)"></i>Saiu ${fmt(sai - saiP)}${saiP > 0.004 ? ` <em>· falta ${fmt(saiP)}</em>` : ''}</span>
        <small>${pes ? 'Só o que já aconteceu, sem obra, iFood e transferências. ' : 'Só o que já aconteceu. '}Toque para ver por categoria ›</small></button>`}
      ${grupos.length ? (() => {
        const bloco = g => { const tot = g.itens.reduce((s, l) => s + (l.tipo === 'receita' ? +l.valor : l.tipo === 'despesa' ? -l.valor : 0), 0);
          return `<div class="day-head"><span>${fmtDia(g.data)}</span><span class="num">${tot ? fmt(tot) : ''}</span></div><div class="list">${(asc ? agruparFaturas(g.itens) : g.itens).map(l => itemOuFatura(l, { m, cm, payBtn: asc })).join('')}</div>`; };
        // o que ainda vai vencer fica separado, embaixo, para não misturar com o que já aconteceu
        const fut = asc || S.busca ? [] : grupos.filter(g => g.data > h0), ja = grupos.filter(g => !fut.includes(g));
        const nF = fut.reduce((t, g) => t + g.itens.length, 0);
        return (ja.length ? ja.map(bloco).join('') : `<div class="empty"><div class="e">🗓️</div>Nada aconteceu ainda neste período.</div>`)
          + (fut.length ? `<button class="lc-fut" data-action="lc-fut">⏳ Ainda vai acontecer · ${nF} lançamento${nF > 1 ? 's' : ''}<em>${S.lcFut ? 'esconder ▴' : 'ver ▾'}</em></button>${S.lcFut ? [...fut].reverse().map(bloco).join('') : ''}` : '');
      })() : `<div class="empty"><div class="e">🔍</div>Nenhum lançamento aqui.</div>`}`;
  }

  async function runSearch(t) {
    const tag = t.startsWith('#') ? t.slice(1).trim() : null;
    return tag ? api.lanc.porEtiqueta(tag) : api.lanc.busca(t);
  }

  function mountLancamentos() {
    if (lnNovo()) return mountLn();
    renderLancList();
    ['per-ini', 'per-fim'].forEach(idx => { const d = $('#' + idx); if (d) d.addEventListener('change', () => { if (!d.value) return; if (idx === 'per-ini') S.perIni = d.value; else S.perFim = d.value; S.lancPer = null; render(); }); });
    const inp = $('#busca');
    let tmr;
    inp.addEventListener('input', () => {
      clearTimeout(tmr);
      tmr = setTimeout(async () => {
        S.busca = inp.value.trim();
        if (S.busca.length >= 2) { try { S.buscaRes = await runSearch(S.busca); } catch (e) { toast(e.message); } }
        else S.buscaRes = null;
        renderLancList();
      }, 280);
    });
  }

  async function mudarMes(n) {
    if (lnNovo()) return lnMes(addMeses(S.mes, n));
    if (S.filtro === 'pendentes') { const m0 = mesDe(hoje()), nv = addMeses(apMes(), n); if (nv < m0) { toast('O que ficou atrasado já aparece em ' + nomeMes(m0).split(' ')[0]); return; } S.apMes = nv; render(); return; }
    const per = S.per || 'mes';
    if (per !== 'mes') {
      if (per === 'custom') { const P = periodoLanc(), d = P.dias * n; S.perIni = addDays(P.ini, d); S.perFim = addDays(P.fim, d); }
      else S.perRef = addDays(S.perRef || hoje(), (per === 'semana' ? 7 : 1) * n);
      S.busca = ''; S.buscaRes = null; S.lancPer = null; render(); return;
    }
    S.mes = addMeses(S.mes, n);
    S.busca = ''; S.buscaRes = null;
    const { ini, fim } = mesRange(S.mes);
    S.lancMes = S.mes === mesDe(hoje()) ? S.atual : await api.lanc.range(ini, fim);
    render();
  }

  // =====================================================================
  // FIXAS
  // =====================================================================
  async function carregarFxMes(mes) {
    const { ini, fim } = mesRange(mes);
    S.fxCache = S.fxCache || {};
    try { S.fxCache[mes] = await api.lanc.range(ini, fim); } catch (e) { S.fxCache[mes] = []; toast('Erro ao carregar: ' + e.message); }
    if (S.view === 'fixas' && S.fxMes === mes) render();
  }

  // quanto um lançamento muda o saldo do modo atual (Pessoal = contas − obra; Obra = caixa da obra; Tudo = contas)
  function deltaModo(l, ids = obraIds()) {
    const c = S.contas, inc = id => noTotal(c.find(y => y.id === id));
    const v = +l.valor;
    let tot = 0;
    if (l.tipo === 'receita') tot = inc(l.conta_id) ? v : 0;
    else if (l.tipo === 'despesa') tot = inc(l.conta_id) ? -v : 0;
    else tot = (inc(l.conta_destino_id) ? v : 0) - (inc(l.conta_id) ? v : 0);
    const ob = l.tipo !== 'transferencia' && isObra(l, ids) && !obraPessoal(l, ids) ? (l.tipo === 'receita' ? v : -v) : 0;
    return S.caixa === 'tudo' ? tot : S.caixa === 'obra' ? ob : tot - ob;
  }

  async function carregarFxSaldo(mes) {
    S.fxSal = S.fxSal || {};
    if (S.fxSal[mes] || S.fxSal['_' + mes]) return;
    S.fxSal['_' + mes] = true;
    const ini = mesRange(mes).ini;
    try {
      S.fxSal[mes] = mes > mesDe(hoje())
        ? (await api.lanc.pendentes(addDays(ini, -1)))
        : (await api.lanc.range(ini, '2100-12-31')).filter(l => l.pago);
    } catch (e) { S.fxSal[mes] = []; toast('Erro ao calcular saldo: ' + e.message); }
    delete S.fxSal['_' + mes];
    if (S.view === 'fixas' && (S.fxMes || mesDe(hoje())) === mes) render();
  }

  const semPrevObra = titulo => `${titulo}${caixaSeg()}<div class="card empty" style="padding:22px;margin-top:12px"><div class="e">🏗️</div><b>O caixa da obra não tem contas fixas nem previsão.</b><br>Lá aparece só o que já aconteceu. Gastos da obra feitos com seu cartão ou conta pessoal, e os reembolsos, ficam em <b>Sem caixa</b>, marcados como obra.</div>`;

  function viewFixas() {
    if (S.caixa === 'obra') return semPrevObra(topbar('Contas fixas', 'Mês a mês: fixas, cartões e parcelas'));
    const mes0 = mesDe(hoje()), mes = S.fxMes || mes0;
    const lista = mes === mes0 ? S.atual : (S.fxCache && S.fxCache[mes]);
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="fx-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="fx-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    const top = topbar('Contas fixas', 'Mês a mês: fixas, cartões e parcelas', `<button class="icon-btn" data-action="nova-fixa" aria-label="Nova fixa">${ICON.plus}</button>`);
    if (!lista) return top + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const m = catMap(), cm = contaMap(), h = hoje();
    // 1) contas fixas do mês (lançamentos gerados) + projeção das que ainda não foram geradas
    const fixasMes = lista.filter(l => l.fixa_id && !tagCartao(l));
    S.fixas.filter(f => f.ativa).forEach(f => {
      const ult = f.gerada_ate ? mesDe(f.gerada_ate) : addMeses(mes0, -1);
      if (mes <= ult || mes < mesDe(f.inicio) || (f.fim && mes > mesDe(f.fim)) || mes < mes0) return;
      if (fixasMes.some(l => l.fixa_id === f.id)) return;
      fixasMes.push({ id: 'fx:' + f.id, virtual: true, fixa_id: f.id, tipo: f.tipo, valor: +f.valor, data: diaNoMes(mes, f.dia_vencimento), descricao: f.descricao, conta_id: f.conta_id, categoria_id: f.categoria_id, etiquetas: [], pago: false });
    });
    fixasMes.sort((a, b) => a.data.localeCompare(b.data));
    // 2) faturas dos cartões que vencem no mês (pagas ou não)
    const doCartao = lista.filter(l => tagCartao(l));
    const fats = {};
    doCartao.forEach(l => { const t = tagCartao(l), pg = (l.etiquetas || []).includes('fatura-paga'), k = t + '|' + l.data + (pg ? '|pg' : ''); const g = fats[k] || (fats[k] = { tag: t, data: l.data, tot: 0, n: 0, pend: 0, pagamento: pg, id: l.id }); g.tot += l.tipo === 'receita' ? -l.valor : +l.valor; g.n++; if (!l.pago) g.pend++; });
    const fatArr = Object.values(fats).sort((a, b) => a.data.localeCompare(b.data));
    const parcelas = doCartao.filter(l => l.fixa_id && !(l.etiquetas || []).includes('fatura-paga'));
    const despFix = fixasMes.filter(l => l.tipo === 'despesa'), recFix = fixasMes.filter(l => l.tipo === 'receita');
    const totSai = despFix.reduce((t, l) => t + +l.valor, 0) + fatArr.reduce((t, g) => t + g.tot, 0);
    const pagoSai = despFix.filter(l => l.pago).reduce((t, l) => t + +l.valor, 0) + fatArr.filter(g => !g.pend).reduce((t, g) => t + g.tot, 0);
    const totEnt = recFix.reduce((t, l) => t + +l.valor, 0), recebido = recFix.filter(l => l.pago).reduce((t, l) => t + +l.valor, 0);
    const linhaFixa = l => l.virtual
      ? `<div class="item" role="button" data-action="editar-fixa" data-id="${l.fixa_id}">${avLanc(l, m, cm)}<div class="main"><div class="title">${esc(l.descricao)}</div><div class="meta">${fmtCurto(l.data)} · prevista · ${esc(cm[l.conta_id]?.nome || '?')}</div></div><div class="right"><div class="amount num ${l.tipo === 'receita' ? 'pos' : ''}">${fmtSigned(l.valor, l.tipo)}</div><span class="badge" style="background:var(--card-2);color:var(--muted)">prevista</span></div></div>`
      : itemLanc(l, { m, cm, showDate: true, showPaid: true, payBtn: l.data <= addDays(h, 31) });
    const linhaFatura = g => `<div class="item" role="button" ${g.pagamento ? `data-action="editar" data-id="${g.id}"` : `data-action="ver-fatura" data-tag="${esc(g.tag)}" data-data="${g.data}"`}>
        ${avFatura(g.tag)}
        <div class="main"><div class="title">Fatura ${esc(nomeCartao(g.tag))}</div><div class="meta">${g.pagamento ? `paga em ${fmtCurto(g.data)} · pelo extrato` : `vence ${fmtCurto(g.data)} · ${g.n} lançamento${g.n > 1 ? 's' : ''}`}</div></div>
        <div class="right"><div class="amount num">− ${fmt(g.tot)}</div>${g.pend ? (g.data < h ? '<span class="badge late">atrasada</span>' : `<span class="badge pend">a pagar</span><button class="pay-btn" data-action="pagar-fatura" data-tag="${esc(g.tag)}" data-data="${g.data}">Marcar paga</button>`) : '<span class="badge ok">✓ paga</span>'}</div></div>`;
    // 3) fechamento: gastos por categoria (mês atual e passados)
    let fechamento = '';
    if (mes <= mes0) {
      const R = agregarCategorias(usoDoMes(mes) || lista, 'despesa', 'cats');
      const max = Math.max(...R.arr.map(g => g.tot), 1);
      fechamento = `<div class="section-title">${mes < mes0 ? 'Fechamento do mês' : 'Gastos do mês até agora'} · ${fmt(R.tot)} <button data-action="fx-porcat">Ver por categoria</button></div>
        <div class="card">${R.arr.length ? R.arr.slice(0, 12).map(g => `<div class="bar-row ${g.kind ? 'click' : ''}" ${g.kind ? `role="button" data-action="abrir-det" data-kind="${g.kind}" data-id="${esc(g.id)}"` : ''}><div style="font-size:19px">${esc(g.icone)}</div>
          <div><div class="n"><span>${esc(g.nome)}</span><span>${pct(g.tot, R.tot)}</span></div><div class="bar"><i style="width:${(g.tot / max * 100).toFixed(1)}%;background:${g.cor}"></i></div></div>
          <div class="num" style="font-weight:700;font-size:14px">${fmt(g.tot)}</div></div>`).join('') : '<div class="empty" style="padding:16px">Nenhum gasto neste mês.</div>'}</div>`;
    }
    // saldo do mês: começou com + entrou − saiu (± acertos) = terminou com. Bate com o saldo real das contas.
    const ids = obraIds(), consolidado = mes < mes0, futuro = mes > mes0, nm = nomeMes(mes);
    const base = S.fxSal && S.fxSal[mes];
    const linS = (rot, v, cls, sub, tot) => `<div class="pos-l ${tot ? 'pos-tot' : ''}"><span>${rot}${sub ? `<small>${sub}</small>` : ''}</span><b class="num ${cls}">${v}</b></div>`;
    const sinal = v => (v < 0 ? '− ' : '+ ') + fmt(Math.abs(v));
    let corpo = '', nota = '', selo = '';
    if (!base) corpo = '<div class="loading" style="height:90px"><div class="spinner"></div></div>';
    else {
      const balHoje = calcPainel().saldoTotal;
      let ent = 0, sai = 0, aj = 0, entP = 0, saiP = 0, ini;
      const ini0 = mesRange(mes).ini, fim0 = mesRange(mes).fim;
      if (!futuro) {
        // saldo no início do mês = saldo de hoje − tudo que foi pago desde o dia 1
        // acertos de saldo corrigem o passado: não entram na conta de volta (o começo já fica corrigido)
        ini = balHoje - base.reduce((t, l) => t + (isAjuste(l) ? 0 : deltaModo(l, ids)), 0);
        base.filter(l => l.data <= fim0).forEach(l => { const d = deltaModo(l, ids); if (!d) return; if (isAjuste(l)) aj += d; else if (d > 0) ent += d; else sai -= d; });
      } else {
        ini = balHoje + base.reduce((t, l) => t + deltaModo(l, ids), 0);
      }
      const atrasAnt = futuro ? [] : (S.pend || []).filter(l => !l.pago && l.data < ini0); // atrasadas de meses anteriores ainda vão sair
      if (!consolidado) lista.filter(l => !l.pago).concat(fixasMes.filter(l => l.virtual), atrasAnt).forEach(l => { const d = deltaModo(l, ids); if (d > 0) entP += d; else saiP -= d; });
      const fimR = ini + ent - sai, fimP = fimR + entP - saiP, subIni = `em ${fmtCurto(ini0)}${!futuro && base.some(l => isAjuste(l) && deltaModo(l, ids)) ? ' · já corrigido pelos acertos de saldo' : ''}`;
      if (consolidado) {
        selo = '<span class="badge ok">consolidado</span>';
        corpo = linS('Começou com', fmt(ini), ini < 0 ? 'neg' : '', subIni) + linS('Entrou', '+ ' + fmt(ent), 'pos') + linS('Saiu', '− ' + fmt(sai), 'neg') + linS(`Terminou com`, fmt(fimR), fimR < 0 ? 'neg' : 'pos', `em ${fmtCurto(fim0)} · resultado do mês ${sinal(ent - sai)}`, true);
        nota = 'Só o que foi pago e recebido. Transferências entre suas contas não contam.';
      } else if (futuro) {
        selo = '<span class="badge pend">ainda não aconteceu</span>';
        corpo = linS('Começa com', fmt(ini), ini < 0 ? 'neg' : 'prev', 'previsto, se tudo do mês anterior acontecer') + linS('Vai entrar', '+ ' + fmt(entP), 'prev') + linS('Vai sair', '− ' + fmt(saiP), 'prev') + linS(fimP < 0 ? 'Vai faltar' : 'Deve terminar com', fmt(Math.abs(fimP)), fimP < 0 ? 'neg' : 'prev', `resultado do mês ${sinal(entP - saiP)}`, true);
        nota = `Nada de ${nm} aconteceu ainda. Só fixas, faturas, parcelas e o que está lançado a pagar ou receber; gastos do dia a dia ainda vão entrar.`;
      } else {
        selo = '<span class="badge pend">em andamento</span>';
        corpo = linS('Começou com', fmt(ini), ini < 0 ? 'neg' : '', subIni) + linS('Já entrou', '+ ' + fmt(ent), 'pos') + linS('Já saiu', '− ' + fmt(sai), 'neg') + linS('Saldo hoje', fmt(fimR), fimR < 0 ? 'neg' : 'pos', 'igual ao das suas contas', true)
          + ((entP || saiP) ? (entP ? linS('Ainda vai entrar', '+ ' + fmt(entP), 'prev') : '') + (saiP ? linS('Ainda vai sair', '− ' + fmt(saiP), 'prev') : '') + linS(fimP < 0 ? 'Vai faltar' : 'Deve terminar com', fmt(Math.abs(fimP)), fimP < 0 ? 'neg' : 'prev', `em ${fmtCurto(fim0)}`, true) : '');
        nota = 'Transferências entre suas contas não contam como entrada nem saída.';
      }
    }
    const fAnt = (S.fechamentos || {})[addMeses(mes, -1)];
    let abertura = '';
    if (fAnt) {
      const abre = Object.entries(fAnt.contas || {}).filter(([id]) => S.caixa === 'tudo' || (S.caixa === 'obra' ? contaObra(id) : !contaObra(id))).reduce((t, [, c]) => t + c.real, 0);
      abertura = `<div class="fe-abre"><span>Abriu o mês com <small>fechamento de ${nomeMes(addMeses(mes, -1))}</small></span><b class="num">${fmt(abre)}</b></div>`;
    }
    const saldoMes = `<div class="card mes-saldo ${futuro ? 'fut' : ''}">${abertura}
        <div class="mes-saldo-h"><span>${futuro ? 'Previsão do mês' : 'Saldo do mês'}</span>${selo}</div>
        <div style="margin-top:6px">${corpo}</div>
        <div class="faint" style="font-size:11.5px;margin-top:8px">${nota} ${S.caixa === 'pessoal' ? 'Sem o caixa da obra.' : ''}</div>
      </div>`;
    return `${top}${caixaSeg()}${nav}${saldoMes}
      <div class="summary ${futuro ? 'fut' : ''}">
        <div class="s"><div class="k">Fixas + cartões${futuro ? ' (previsto)' : ''}</div><div class="v num neg">${fmt(totSai)}</div><div class="k">${totSai - pagoSai > 0.004 ? `${fmt(totSai - pagoSai)} a pagar` : 'tudo pago'}</div></div>
        <div class="s"><div class="k">Entradas fixas${futuro ? ' (previstas)' : ''}</div><div class="v num pos">${fmt(totEnt)}</div><div class="k">${totEnt - recebido > 0.004 ? `${fmt(totEnt - recebido)} a receber` : totEnt ? 'tudo recebido' : ''}</div></div>
      </div>
      <div class="section-title">Contas fixas</div>
      ${fixasMes.length ? `<div class="list">${fixasMes.map(linhaFixa).join('')}</div>` : '<div class="card empty" style="padding:18px">Nenhuma conta fixa neste mês.</div>'}
      <div class="section-title">Faturas dos cartões <button data-go="cartoes">Ver cartões</button></div>
      ${fatArr.length ? `<div class="list">${fatArr.map(linhaFatura).join('')}</div>` : '<div class="card empty" style="padding:18px">Nenhuma fatura vence neste mês.</div>'}
      ${parcelas.length ? `<div class="section-title">Parcelas no cartão</div><div class="list">${parcelas.map(l => itemLanc(l, { m, cm, showDate: true, showPaid: true })).join('')}</div>` : ''}
      ${fechamento}
      ${viewFixasCadastro()}`;
  }

  function viewFixasCadastro() {
    const m = catMap(), cm = contaMap();
    const ativas = S.fixas.filter(f => f.ativa), inativas = S.fixas.filter(f => !f.ativa);
    const totD = ativas.filter(f => f.tipo === 'despesa').reduce((s, f) => s + +f.valor, 0);
    const totR = ativas.filter(f => f.tipo === 'receita').reduce((s, f) => s + +f.valor, 0);
    const h = hoje();
    const statusMes = f => {
      const l = S.atual.find(x => x.fixa_id === f.id);
      if (!l) return '<span class="badge" style="background:var(--card-2);color:var(--faint)">—</span>';
      if (l.pago) return `<span class="badge ok">${f.tipo === 'receita' ? 'recebida' : 'paga'}</span>`;
      return l.data < h ? '<span class="badge late">atrasada</span>' : '<span class="badge pend">pendente</span>';
    };
    const parcelas = f => (S.cartAbertos || []).filter(l => l.fixa_id === f.id && !l.pago).length;
    const item = f => { const np = parcelas(f); return `
      <div class="item" role="button" data-action="editar-fixa" data-id="${f.id}" style="${f.ativa ? '' : 'opacity:.5'}">
        ${avLanc(f, m, cm)}
        <div class="main"><div class="title">${esc(f.descricao)}</div><div class="meta">Dia ${pad(f.dia_vencimento)} · ${np ? `💳 faltam ${np} parcela${np > 1 ? 's' : ''} · ` : ''}${esc(cm[f.conta_id]?.nome || '?')}${f.debito_auto ? ' · débito automático' : ''}${f.fim ? ' · até ' + fmtCurto(f.fim) + '/' + f.fim.slice(2, 4) : ''}</div></div>
        <div class="right"><div class="amount num ${f.tipo === 'receita' ? 'pos' : ''}">${fmt(f.valor)}</div>${f.ativa ? statusMes(f) : '<span class="badge" style="background:var(--card-2);color:var(--faint)">pausada</span>'}</div>
      </div>`; };
    if (!S.fxCadastro) return `<button class="btn ghost" data-action="fx-cadastro" style="margin-top:16px">Ver cadastro das contas fixas (${ativas.length})</button>`;
    return `<div class="section-title">Cadastro das contas fixas <button data-action="fx-cadastro">Esconder</button></div>
      <div class="summary" style="grid-template-columns:1fr 1fr;margin-top:0">
        <div class="s"><div class="k">Despesas fixas / mês</div><div class="v num neg">${fmt(totD)}</div></div>
        <div class="s"><div class="k">Receitas fixas / mês</div><div class="v num pos">${fmt(totR)}</div></div>
      </div>
      ${ativas.length ? `<div class="list" style="margin-top:10px">${ativas.map(item).join('')}</div>` : `<div class="card empty"><div class="e">🔁</div>Nenhuma conta fixa. Toque no <b>+</b> acima.</div>`}
      ${inativas.length ? `<div class="section-title">Pausadas</div><div class="list">${inativas.map(item).join('')}</div>` : ''}`;
  }
  function cartoesFixas() {
    const cs = listaCartoes().filter(c => !cartaoObra(c)); if (!cs.length) return '';
    return `<div class="section-title">Faturas dos cartões <button data-go="cartoes">Ver cartões</button></div>
      <div class="list">${cs.map(c => { const R = resumoCartao(c), f = R.atual; return `
        <div class="item" role="button" ${f ? `data-action="ver-fatura" data-tag="${esc(c.etiqueta)}" data-data="${f.data}"` : 'data-go="cartoes"'}>
          ${avLogo(logoCartao(c, 44), hexA(c.cor, .2), '💳')}
          <div class="main"><div class="title">Fatura ${esc(c.nome)}</div><div class="meta">Dia ${pad(c.dia_vencimento)} · ${f ? `próxima ${fmtCurto(f.data)} · ${f.n} lanç.` : 'sem fatura em aberto'}${R.faturas.length > 1 ? ` · +${R.faturas.length - 1} fatura${R.faturas.length > 2 ? 's' : ''} futura${R.faturas.length > 2 ? 's' : ''}` : ''}</div></div>
          <div class="right"><div class="amount num">${fmt(f ? f.tot : 0)}</div>${f ? `<span class="badge ${f.atrasada ? 'late' : 'pend'}">${f.atrasada ? 'atrasada' : f.fechada ? 'fechada' : 'aberta'}</span>` : ''}</div>
        </div>`; }).join('')}</div>`;
  }

  // =====================================================================
  // TRAVA DO APP (v2.71): digital, rosto ou o PIN que o aparelho já usa. Vale por aparelho e por pessoa.
  // É uma tranca de tela: protege de quem pega o aparelho aberto. O login continua sendo a senha,
  // que também é a saída quando a digital falha. O app nunca recebe digital nem rosto, só o "sim" do aparelho.
  // =====================================================================
  const travaMinha = () => { const t = store.get('fin_trava', null); return t && t.id && S.user && t.u === S.user.id ? t : null; };
  const b64 = { de: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), para: b => btoa(String.fromCharCode(...new Uint8Array(b))) };
  const sorteio = n => crypto.getRandomValues(new Uint8Array(n));
  let travaCtl = null, travaFim = null, travaSaiu = 0;
  async function travaPedir(t) {
    if (travaCtl) travaCtl.abort(); const ctl = travaCtl = new AbortController();
    try {
      const r = await navigator.credentials.get({ signal: ctl.signal, publicKey: { challenge: sorteio(32), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id: b64.de(t.id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
      return !!r && !!(new Uint8Array(r.response.authenticatorData)[32] & 4); // bit que diz que o aparelho conferiu a pessoa
    } finally { if (travaCtl === ctl) travaCtl = null; }
  }
  const travaFundo = on => ['#app', '#nav', '#sheet-root'].forEach(x => { const el = $(x); if (el) el.inert = on; });
  // tampa: esconde a tela enquanto o app está em segundo plano, sem pedir nada ainda
  function travaTampa() {
    if ($('#trava')) return; const el = document.createElement('div'); el.id = 'trava'; el.innerHTML = '<img src="icons/icon.svg" alt="">';
    document.body.appendChild(el); travaFundo(true);
  }
  function travaTira(ok = false) {
    if (travaCtl) travaCtl.abort(); const el = $('#trava'); if (el) el.remove(); travaFundo(false);
    const f = travaFim; travaFim = null; if (f) f(ok);
  }
  // devolve true quando a pessoa destranca, e false se ela sair da conta
  function travar() {
    const t = travaMinha(); if (!t) return Promise.resolve(true);
    travaTampa(); const el = $('#trava'); if (travaFim) return Promise.resolve(false);
    el.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="App trancado"><img src="icons/icon.svg" alt=""><h1>Bichim trancado</h1><p>Só você abre.</p>
      <button class="btn block" data-t="abrir">Destrancar</button>
      <button class="linkbtn" data-t="senha">Usar a minha senha</button>
      <form hidden><input class="input" type="email" autocomplete="username" value="${esc(S.user.email || '')}" readonly tabindex="-1" aria-label="E-mail"><input class="input" type="password" autocomplete="current-password" placeholder="Senha do Bichim" aria-label="Senha do Bichim" required><button class="btn block" type="submit">Entrar com a senha</button></form>
      <div class="err" role="alert"></div><button class="linkbtn fraco" data-t="sair">Sair da conta</button></div>`;
    const err = m => { const x = $('.err', el); if (x) x.textContent = m; }, f = $('form', el);
    const tentar = async sozinho => { err(''); try { if (await travaPedir(t)) return travaTira(true); err('O aparelho não confirmou que é você.'); } catch (e) { if (!sozinho && e.name !== 'AbortError') err('Não deu certo. Tente de novo ou use a sua senha.'); } };
    el.onclick = async ev => {
      const b = ev.target.closest('[data-t]'); if (!b) return;
      if (b.dataset.t === 'abrir') return tentar(false);
      if (b.dataset.t === 'senha') { if (travaCtl) travaCtl.abort(); f.hidden = false; b.hidden = true; err(''); $('[type="password"]', f).focus(); return; }
      if (b.dataset.t === 'sair') { b.disabled = true; try { await api.signOut(); } catch (e) { b.disabled = false; return err('Não consegui sair. Confira a internet.'); } travaTira(); S.user = null; S.ready = false; renderLogin(); }
    };
    f.onsubmit = async ev => {
      ev.preventDefault(); const b = $('[type="submit"]', f); b.disabled = true; err('');
      try { await api.signIn(S.user.email, $('[type="password"]', f).value); travaTira(true); }
      catch (e) { b.disabled = false; err(/invalid/i.test(e.message) ? 'Senha incorreta.' : 'Não consegui conferir a senha. Confira a internet.'); }
    };
    $('[data-t="abrir"]', el).focus();
    return new Promise(ok => { travaFim = ok; tentar(true); });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (S.ready && travaMinha() && !travaFim) { travaSaiu = Date.now(); travaTampa(); } return; }
    if (!travaSaiu || travaFim) return; const fora = Date.now() - travaSaiu; travaSaiu = 0;
    if (fora > 60000 && travaMinha()) travar(); else travaTira();
  });
  async function travaTrocar() {
    if (travaMinha()) { localStorage.removeItem('fin_trava'); render(); return toast('Trava desligada neste aparelho'); }
    let tem = false; try { tem = !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) {}
    openSheet(`${shTit('Trava do app')}<p class="muted">Ao abrir o Bichim, ou voltar depois de 1 minuto fora, ele pede o que este aparelho já usa para saber que é você.</p>
      <div class="list tv-l"><div><b>No celular</b><span>Rosto, digital ou o código do aparelho</span></div><div><b>No computador</b><span>Windows Hello (rosto, digital ou PIN) ou Touch ID e senha do Mac</span></div><div><b>Se falhar</b><span>A senha do Bichim sempre abre</span></div></div>
      <p class="faint bx-nota">Vale só neste aparelho. O Bichim não recebe a sua digital nem o seu rosto.</p>
      ${tem ? '<button class="btn bx-cheio" data-act="ligar">Ligar a trava</button>' : '<div class="card bx-c"><b>Este aparelho ainda não está pronto</b><p class="muted">Ligue o bloqueio de tela (rosto, digital ou PIN) nas configurações dele e tente de novo.</p></div>'}<div class="err tv-err" role="alert"></div>`, body => {
      body.onclick = async ev => {
        if (ev.target.closest('[data-act="fechar"]')) return closeSheet(); const b = ev.target.closest('[data-act="ligar"]'); if (!b) return;
        b.disabled = true; $('.tv-err', body).textContent = '';
        try {
          const c = await navigator.credentials.create({ publicKey: { rp: { id: location.hostname, name: 'Bichim' }, user: { id: sorteio(16), name: 'Trava do Bichim', displayName: 'Trava do Bichim' }, challenge: sorteio(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'discouraged', requireResidentKey: false, userVerification: 'required' }, attestation: 'none', timeout: 60000 } });
          store.set('fin_trava', { id: b64.para(c.rawId), u: S.user.id });
          if (!travaMinha()) throw new Error('não gravou'); closeSheet(); render(); toast('Trava ligada neste aparelho');
        } catch (e) { b.disabled = false; $('.tv-err', body).textContent = 'Não liguei a trava: o aparelho não confirmou. Nada mudou.'; }
      };
    });
  }
  // ---------- apagar a conta (v2.71) ----------
  function apagarContaSheet() {
    const casa = S.casa && S.casa.membros.length > 1, rots = (S.rots || []).filter(r => r.membros.length > 1).length;
    const junto = [casa ? 'A <b>casa do casal</b> continua com a outra pessoa, sem os seus gastos.' : '', rots ? 'O <b>roteiro a dois</b> continua com quem monta com você.' : '', 'Os <b>links</b> que você compartilhou param de abrir. Quem já copiou um roteiro fica com a cópia.'].filter(Boolean);
    openSheet(`${shTit('Apagar minha conta')}<div class="card bx-c ap-av"><b>Não dá para desfazer</b><p class="muted">Apaga o seu login e tudo que é seu: contas, lançamentos, cartões, projetos, fotos, metas e respostas do bichinho.</p></div>
      <ul class="ap-l">${junto.map(x => `<li>${x}</li>`).join('')}</ul>
      <button class="btn ghost bx-cheio" data-act="copia">Guardar uma cópia antes</button>
      <form><label><span class="field-label">Senha do Bichim</span><input class="input" type="password" name="s" autocomplete="current-password" required></label>
      <label><span class="field-label">Escreva APAGAR para confirmar</span><input class="input" name="c" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
      <div class="err tv-err" role="alert"></div><button class="btn danger bx-cheio" type="submit" disabled>Apagar tudo de vez</button></form>`, body => {
      const f = $('form', body), b = $('[type="submit"]', f), err = $('.tv-err', body), certo = () => f.s.value && f.c.value.trim().toUpperCase() === 'APAGAR'; let indo = false;
      f.oninput = () => { b.disabled = indo || !certo(); };
      body.onclick = ev => { if (indo) return; if (ev.target.closest('[data-act="fechar"]')) return closeSheet(); if (ev.target.closest('[data-act="copia"]')) { closeSheet(); go('exportar'); } };
      f.onsubmit = async ev => {
        ev.preventDefault(); if (indo || !certo()) return; indo = true; b.disabled = true; err.textContent = ''; b.textContent = 'Conferindo a senha…'; S.apagou = true; let mexeu = false;
        try { await api.conta.apagar(S.user.email, f.s.value, t => { mexeu = true; b.textContent = t; }); }
        catch (e) {
          S.apagou = false; indo = false; b.disabled = false; b.textContent = 'Apagar tudo de vez'; console.warn('apagar conta', e);
          err.textContent = /invalid/i.test(e.message) ? 'Senha incorreta. Nada foi apagado.' : mexeu ? 'Parou no meio: algumas fotos podem ter saído, mas a conta continua. Tente de novo.' : 'Não consegui agora. Nada foi apagado.'; return;
        }
        Object.keys(localStorage).filter(k => /^fin_/.test(k) && k !== 'fin_theme').forEach(k => localStorage.removeItem(k)); try { sessionStorage.clear(); } catch (e) {}
        S.user = null; S.ready = false; closeSheet(true); $('#nav').classList.add('hidden');
        $('#app').innerHTML = `<div class="login"><div class="box"><img class="logo" src="icons/icon.svg" alt=""><h1>Conta apagada</h1><p>Os seus dados saíram do Bichim. Obrigado pelo tempo que a gente passou junto.</p><button class="btn block" onclick="location.replace(location.pathname)">Fechar</button></div></div>`;
      };
    });
  }

  // =====================================================================
  // MAIS / CONTAS / CATEGORIAS
  // =====================================================================
  const BANCOS = [['Nubank', '#820ad1'], ['Itaú', '#ec7000'], ['Bradesco', '#cc092f'], ['Banco do Brasil', '#f8d117'], ['Caixa', '#005ca9'], ['Santander', '#ec0000'], ['Inter', '#ff7a00'], ['Mercado Pago', '#00b1ea'], ['PicPay', '#21c25e'], ['C6 Bank', '#242424']];
  function viewBoas() {
    const p = S.boasPasso || 1, B = S.boasBancos || (S.boasBancos = new Set(['Dinheiro']));
    const passos = `<div class="boas-p">${[1, 2, 3].map(i => `<i class="${i <= p ? 'on' : ''}"></i>`).join('')}</div>`;
    let corpo;
    if (p === 1) corpo = `${recado(`Oi! Eu sou o <b>Bichim</b>, o bichinho que come o dinheiro escondido. Me segura! Em 3 passos o app fica pronto. Primeiro: <b>onde fica o seu dinheiro?</b>`)}
      <div class="boas-bancos">${[...BANCOS, ['Dinheiro', '#22c55e']].map(([n, c]) => `<button class="chip ${B.has(n) ? 'on' : ''}" data-action="boas-banco" data-n="${esc(n)}"><i style="background:${c}"></i>${esc(n)}</button>`).join('')}</div>
      <p class="muted boas-t">Marque todos que você usa. O saldo de cada um você ajusta depois em Mais → Contas. Nunca pedimos senha do banco.</p>
      <button class="btn block" data-action="boas-contas" ${B.size ? '' : 'disabled'}>Criar ${B.size} conta${B.size !== 1 ? 's' : ''} e seguir</button>`;
    else if (p === 2) corpo = `${recado('Agora os <b>cartões de crédito</b>. Cada compra entra na fatura certa e eu aviso antes de vencer.')}
      <div class="card boas-t">Para cadastrar, só precisa do <b>nome</b>, do <b>dia que fecha</b> e do <b>dia que vence</b>. Do número, só os 4 últimos dígitos. Nunca o número inteiro nem o código de segurança.</div>
      <div class="btn-row"><button class="btn" data-action="novo-cartao">💳 Cadastrar um cartão</button><button class="btn ghost" data-action="boas-passo" data-p="3">Não uso / depois</button></div>
      ${listaCartoes().length ? `<button class="btn block" data-action="boas-passo" data-p="3" style="margin-top:10px">Seguir (${listaCartoes().length} ${listaCartoes().length > 1 ? 'cartões' : 'cartão'})</button>` : ''}`;
    else corpo = `${recado('Pronto! Tá tudo no jeito. 🎉', 'festa')}
      <div class="list">
        <div class="item"><div class="avatar">➕</div><div class="main"><div class="title">Lançar um gasto</div><div class="meta">O botão rosa no meio da barra de baixo. Valor, categoria e pronto.</div></div></div>
        <div class="item"><div class="avatar">🏠</div><div class="main"><div class="title">${jeitoNovo() ? 'Início' : 'Painel'}</div><div class="meta">Quanto tem em conta, o que falta pagar e como o mês vai fechar.</div></div></div>
        <div class="item"><div class="avatar">🏦</div><div class="main"><div class="title">Ajustar os saldos</div><div class="meta">Mais → Contas → toque na conta → saldo de hoje.</div></div></div>
        <div class="item"><div class="avatar">🧰</div><div class="main"><div class="title">Quer mais?</div><div class="meta">${emMais('Recursos extras', 'Configurações')} liga rateio, FGTS, caixa de obra e mais.</div></div></div>
      </div>
      <button class="btn block" data-action="boas-fim" style="margin-top:14px">Começar a usar</button>`;
    return `<div class="boas">${passos}<h1 class="boas-h">${['Suas contas', 'Seus cartões', 'Tudo pronto'][p - 1]}</h1>${corpo}</div>`;
  }
  async function boasCriarContas() {
    const B = [...(S.boasBancos || [])], cor = Object.fromEntries(BANCOS);
    try {
      for (const nome of B) { const din = nome === 'Dinheiro', mp = /mercado pago|picpay/i.test(nome); await api.contas.save({ nome, tipo: din ? 'dinheiro' : mp ? 'carteira' : 'corrente', icone: din ? '💵' : '🏦', cor: din ? '#22c55e' : cor[nome] || '#64748b', instituicao: din ? null : nome, saldo_inicial: 0, data_saldo_inicial: hoje(), incluir_no_total: true, ativa: true }); }
      await refresh(); S.boasPasso = 2; go('boas');
    } catch (e) { toast('Erro: ' + e.message); }
  }
  function viewRecursos() {
    return `${topbar('Recursos extras', 'Ligue só o que faz sentido para você', '', 'mais')}
      ${recado('Comece simples. Cada recurso aparece no app só quando você liga, e dá para desligar a qualquer hora sem perder nada.')}
      <div class="list">${RECURSOS.map(r => `<div class="item" role="button" data-action="rec-trocar" data-k="${r.k}"><div class="avatar" style="background:var(--card-2)">${r.ic}</div><div class="main" style="flex:1;min-width:0"><div class="title">${r.n}</div><div class="meta">${r.d}</div></div><div class="right" style="flex:none"><span class="switch ${recurso(r.k) ? 'on' : ''}"></span></div></div>`).join('')}</div>`;
  }
  async function trocarRecurso(k) {
    const antes = S.recursos, novo = { ...Object.fromEntries(RECURSOS.map(r => [r.k, recurso(r.k)])), [k]: !recurso(k) };
    S.recursos = novo; if (!recurso('obra')) S.caixa = 'pessoal'; render();
    try { await api.meta.set('recursos', novo); } catch (e) { S.recursos = antes; render(); toast('Erro: ' + e.message); return; }
    const r = RECURSOS.find(x => x.k === k);
    if (k === 'vasco' && !novo.vasco && !MER) { store.set('fin_marca', 'bichim'); location.reload(); return; }
    if (k === 'obra' && novo.obra) { S.ctrlEd = null; go('controle'); return; }
    toast(`${r.n} ${novo[k] ? 'ligado' : 'desligado'}`, 'Desfazer', () => trocarRecurso(k));
  }
  function viewMais() {
    const tema = document.documentElement.dataset.theme;
    const row = (icone, titulo, meta, attrs, right = ICON.next) => `<div class="item" ${/role=/.test(attrs) ? '' : 'role="button"'} ${attrs}><div class="avatar" style="background:var(--card-2)">${icone}</div><div class="main"><div class="title">${titulo}</div>${meta ? `<div class="meta">${meta}</div>` : ''}</div><div class="right muted" style="${/switch/.test(right) ? 'flex:none' : 'width:20px'}">${right}</div></div>`;
    const grupo = (t, d, itens) => `<div class="mais-g"><div class="section-title">${t}<small>${d}</small></div><div class="list">${itens.filter(Boolean).join('')}</div></div>`;
    const escondido = store.get('fin_abrir_escondido', false), sw = on => `<span class="switch ${on ? 'on' : ''}"></span>`;
    const conta = [row('🔒', 'Trava do app', travaMinha() ? 'Ligada neste aparelho' : 'Desligada · digital, rosto ou o PIN do aparelho', `data-action="trava" role="switch" aria-checked="${!!travaMinha()}"`, sw(travaMinha())),
      api.demo ? '' : row('🔑', 'Trocar minha senha', 'Escolher uma senha nova', 'data-action="trocar-senha"'), row('🚪', 'Sair', esc(S.user?.email || ''), 'data-action="sair"', ''), S.podeApagar ? row('🗑️', 'Apagar minha conta', 'Apaga tudo, sem volta', 'data-action="apagar-conta"') : ''];
    if (jeitoNovo()) return viewMaisNovo(row, sw, conta, escondido);
    return `${topbar('Mais')}
      <div class="list">${row('🐛', 'Usar o jeito novo', 'Início simples, Projetos e o Bichim falando. Volta quando quiser', 'data-action="jeito"')}${(S.projetos || []).length ? row('📁', 'Projetos', `${pjAtivos().length} em andamento`, 'data-go="projetos"') : ''}</div>
      ${grupo('💰 Meu dinheiro', 'O que você tem e o que entra e sai', [
        S.rotOff ? '' : row('🧳', 'Viagem a dois', rotDeOutro().length ? rotDeOutro().map(r => esc(r.nome)).join(', ') : 'Montar um roteiro com alguém', rotDeOutro().length === 1 ? `data-action="pj-rt-ver" data-id="${rotDeOutro()[0].id}"` : 'data-go="rot-junto"'),
        S.casaOff ? '' : row('🏠', S.casa ? esc(S.casa.nome) : 'Casa do casal', S.casa ? (S.casa.membros.length > 1 ? `Com ${esc(S.casa.membros.filter(m => m.user_id !== S.casa.eu.user_id).map(m => m.nome).join(', '))} · quanto a casa custou e quem pagou` : 'Falta convidar a outra pessoa') : 'Os custos da casa juntos, cada conta separada', 'data-go="casa"'),
        `${row('🏦', 'Contas', `${S.contas.length} cadastrada${S.contas.length !== 1 ? 's' : ''}`, 'data-go="contas"')}`, `${row('🔁', 'Contas fixas', `${S.fixas.filter(f => f.ativa).length} ativas · mês a mês`, 'data-go="fixas"')}`, `${row('📊', 'Gastos por categoria', 'Gráficos do mês, diversão e o que mudou', 'data-action="ver-cat" data-id=""')}`, `${row('🏷️', 'Categorias', `${S.cats.filter(c => !c.pai_id).length} categorias · ${S.cats.filter(c => c.pai_id).length} subcategorias`, 'data-go="categorias"')}`, `${row('📥', 'Importar extrato', S.bco && S.bco.pode ? 'Direto do banco ou por arquivo, sem duplicar' : 'Arquivo OFX ou CSV do banco, sem duplicar' + ((S.regras || []).length ? ` · ${S.regras.length} regra${S.regras.length > 1 ? 's' : ''}` : ''), 'data-go="importar"')}`, `${row('🧾', 'Fechar mês', 'Conferir o saldo real de cada conta no fim do mês', 'data-go="fechar"')}`, `${row('💎', 'Patrimônio', 'Tudo o que você tem menos o que deve', 'data-go="patrimonio"')}`,
        recurso('fgts') ? `${row('🏦', 'FGTS', S.fgts && (S.fgts.contas || []).length ? `${fmt(fgtsTotal())} · atualizado ${fmtCurto(S.fgts.atualizado)}` : 'Toque para cadastrar o saldo do FGTS', 'data-go="fgts"')}` : '', `${consInfo() ? row('🤝', 'Consórcio', `${consInfo().pagas} de ${consInfo().total} parcelas pagas · carta ${fmt(consInfo().carta)}`, 'data-go="consorcio"') : ''}`,
        recurso('obra') ? `${row('✂️', 'Separar custos', `Pessoal x ${esc(CXc())}: marque de que lado é cada gasto`, 'data-go="separar"')}` : '', recurso('rateio') ? `${row('📱', 'Dividir conta (rateio)', 'Quem já pagou a parte e cobrança pelo WhatsApp', 'data-go="rateio"')}` : '', recurso('album') ? `${row('🃏', 'Álbum do Gigante', `${figsOk().length || 'Nenhuma'} figurinha${figsOk().length === 1 ? '' : 's'} do Dinamite colada${figsOk().length === 1 ? '' : 's'}`, 'data-go="album"')}` : ''])}
      ${grupo('🎯 Planejar', 'Para o dinheiro durar até o fim do mês', [
        `${row('🎯', 'Orçamento: previsto x gasto', orcStatus().length ? (() => { const o = orcStatus(), est = o.filter(x => x.pct >= 1).length; return `${o.length} categoria${o.length > 1 ? 's' : ''} com limite${est ? ` · ${est} passou` : ''}`; })() : 'Quanto quer gastar por categoria no mês', 'data-go="orcamento"')}`, `${row('🏆', 'Metas', (S.metas || []).length ? `${S.metas.length} meta${S.metas.length > 1 ? 's' : ''} · ${S.metas.map(x => Math.round(Math.min(1, (+x.guardado || 0) / (+x.alvo || 1)) * 100) + '%').join(' · ')}` : 'Reserva de emergência e outros objetivos', 'data-go="metas"')}`, `${row('📅', 'Previsão mês a mês', 'Como cada mês começa e termina', 'data-go="previsao"')}`, `${row('🗓️', 'Agenda', 'Vencimentos dia a dia e lembretes na agenda do celular', 'data-go="agenda"')}`, `${row('🔔', 'Meus avisos', 'Me avise se um gasto passar de um valor', 'data-go="avisos"')}`])}
      ${grupo('⚙️ Configurações', 'Do seu jeito', [
        recurso('obra') ? `${row(CXi(), esc(CX()), 'Controle separado: nome, contas e partes', 'data-go="controle"')}` : '', `${row('🧰', 'Recursos extras', `${RECURSOS.filter(r => recurso(r.k)).length} de ${RECURSOS.length} ligados · rateio, FGTS, álbum…`, 'data-go="recursos"')}`, row('🧩', 'Montar o Painel', `${blocosOn().length} blocos no Painel${blocosOff().length ? ` · ${blocosOff().length} desligados` : ''}`, 'data-go="montar"'), row('🎨', 'Visual do Painel', store.get('fin_visual', 'limpo') === 'limpo' ? 'Limpo (novo) · toque para o completo' : 'Completo (antigo) · toque para o limpo', 'data-action="trocar-visual"'), recurso('vasco') || !BICHIM ? row('⚽', 'Tema do Vasco', BICHIM ? 'Desligado · toque para vestir a camisa' : 'Ligado · toque para voltar ao Bichim', 'data-action="trocar-marca"', `<span class="switch ${BICHIM ? '' : 'on'}"></span>`) : '', `${row(tema === 'dark' ? '🌙' : '☀️', 'Modo escuro', tema === 'dark' ? 'Ligado' : 'Desligado', 'data-action="tema"', `<span class="switch ${tema === 'dark' ? 'on' : ''}"></span>`)}`, row('👁️', 'Esconder valores ao abrir', escondido ? 'Ligado · toque no olho para mostrar' : 'Desligado · abre mostrando', `data-action="hu-olho" role="switch" aria-checked="${escondido}"`, sw(escondido)), `${row('💾', 'Exportar tudo', store.get('fin_export', null) ? `Última cópia em ${fmtCurto(store.get('fin_export'))} · Excel ou cópia completa` : 'Planilha Excel ou cópia de segurança completa', 'data-go="exportar"')}`])}
      <div class="section-title">Celular</div>
      <div class="card" style="font-size:14px;line-height:1.5"><b>Instalar na tela inicial</b><br>
        <span class="muted">iPhone (Safari): botão Compartilhar → “Adicionar à Tela de Início”.<br>Android (Chrome): menu ⋮ → “Instalar app”.</span></div>
      <div class="section-title">Conta</div>
      <div class="list">${conta.join('')}</div>
      <div class="faint" style="text-align:center;font-size:12px;margin-top:20px">${APP} v${VERSION}${api.demo ? ' · demonstração' : ''}</div>`;
  }

  // jeito novo: os quatro mais usados à mão e o resto em grupos. Nada fica a mais de dois toques.
  function viewMaisNovo(row, sw, conta, escondido) {
    const tema = document.documentElement.dataset.theme;
    const G = {
      bichim: ['🐛', 'O Bichim', 'Mapa, troféus, a sua nota e o bichinho do dia', () => [
        row('🗺️', 'Mapa do mês, Troféus e Nota', 'O que o Bichim comeu, o seu goiabal e a sua nota', 'data-go="jogo"'),
        row('📅', 'Bichinho do dia', 'Resumo da semana e do mês: como você esteve e quanto gastou', 'data-go="humor"'),
        S.hu ? row('💬', 'Pergunta do dia', S.hu.off ? 'Desligada' : huJa() ? 'Ligada · uma vez por dia' : 'Ligada · começa amanhã', `data-action="hu-lig" role="switch" aria-checked="${!S.hu.off}"`, sw(!S.hu.off)) : '',
        row('🎭', 'Quem é o Bichim?', 'Ele se apresenta de novo', 'data-action="bx-oi-rever" data-v="mais"')]],
      planejar: ['🎯', 'Planejar', 'Orçamento, metas, previsão, agenda e avisos', () => [
        row('🎯', 'Orçamento: previsto x gasto', orcStatus().length ? (() => { const o = orcStatus(), est = o.filter(x => x.pct >= 1).length; return `${o.length} categoria${o.length > 1 ? 's' : ''} com limite${est ? ` · ${est} passou` : ''}`; })() : 'Quanto quer gastar por categoria no mês', 'data-go="orcamento"'),
        row('🏆', 'Metas', (S.metas || []).length ? `${S.metas.length} meta${S.metas.length > 1 ? 's' : ''} · ${S.metas.map(x => Math.round(Math.min(1, (+x.guardado || 0) / (+x.alvo || 1)) * 100) + '%').join(' · ')}` : 'Reserva de emergência e outros objetivos', 'data-go="metas"'),
        row('📅', 'Previsão mês a mês', 'Como cada mês começa e termina', 'data-go="previsao"'),
        row('🗓️', 'Agenda', 'Vencimentos dia a dia e lembretes na agenda do celular', 'data-go="agenda"'),
        S.podeAviso ? row('📲', 'Aviso no celular', avResumo(), 'data-action="aviso-cel"') : '',
        row('🔔', 'Meus avisos', 'Me avise se um gasto passar de um valor', 'data-go="avisos"')]],
      organizar: ['🗂️', 'Organizar', 'Categorias, extrato, fechar o mês e cópia', () => [
        row('🏷️', 'Categorias', `${S.cats.filter(c => !c.pai_id).length} categorias · ${S.cats.filter(c => c.pai_id).length} subcategorias`, 'data-go="categorias"'),
        row('📥', 'Importar extrato', S.bco && S.bco.pode ? 'Direto do banco ou por arquivo, sem duplicar' : 'Arquivo OFX ou CSV do banco, sem duplicar' + ((S.regras || []).length ? ` · ${S.regras.length} regra${S.regras.length > 1 ? 's' : ''}` : ''), 'data-go="importar"'),
        row('🧾', 'Fechar mês', 'Conferir o saldo real de cada conta no fim do mês', 'data-go="fechar"'),
        row('💎', 'Patrimônio', 'Tudo o que você tem menos o que deve', 'data-go="patrimonio"'),
        recurso('fgts') ? row('🏦', 'FGTS', S.fgts && (S.fgts.contas || []).length ? `${fmt(fgtsTotal())} · atualizado ${fmtCurto(S.fgts.atualizado)}` : 'Toque para cadastrar o saldo do FGTS', 'data-go="fgts"') : '',
        consInfo() ? row('🤝', 'Consórcio', `${consInfo().pagas} de ${consInfo().total} parcelas pagas · carta ${fmt(consInfo().carta)}`, 'data-go="consorcio"') : '',
        recurso('rateio') ? row('📱', 'Dividir conta (rateio)', 'Quem já pagou a parte e cobrança pelo WhatsApp', 'data-go="rateio"') : '',
        recurso('album') ? row('🃏', 'Álbum do Gigante', `${figsOk().length || 'Nenhuma'} figurinha${figsOk().length === 1 ? '' : 's'} do Dinamite colada${figsOk().length === 1 ? '' : 's'}`, 'data-go="album"') : '',
        row('💾', 'Exportar tudo', store.get('fin_export', null) ? `Última cópia em ${fmtCurto(store.get('fin_export'))} · Excel ou cópia completa` : 'Planilha Excel ou cópia de segurança completa', 'data-go="exportar"')]],
      config: ['⚙️', 'Configurações', 'Aparência, valores escondidos e recursos extras', () => [
        row(tema === 'dark' ? '🌙' : '☀️', 'Modo escuro', tema === 'dark' ? 'Ligado' : 'Desligado', 'data-action="tema"', `<span class="switch ${tema === 'dark' ? 'on' : ''}"></span>`),
        row('👁️', 'Esconder valores ao abrir', escondido ? 'Ligado · toque no olho para mostrar' : 'Desligado · abre mostrando', `data-action="hu-olho" role="switch" aria-checked="${escondido}"`, sw(escondido)),
        row('🧰', 'Recursos extras', `${RECURSOS.filter(r => recurso(r.k)).length} de ${RECURSOS.length} ligados · rateio, FGTS, álbum…`, 'data-go="recursos"'),
        recurso('vasco') || !BICHIM ? row('⚽', 'Tema do Vasco', BICHIM ? 'Desligado · toque para vestir a camisa' : 'Ligado · toque para voltar ao Bichim', 'data-action="trocar-marca"', `<span class="switch ${BICHIM ? '' : 'on'}"></span>`) : '',
        row('↩️', 'Voltar para o jeito de antes', 'O Painel de sempre, como estava', 'data-action="jeito"')]],
      conta: ['🔒', 'Segurança e conta', S.podeApagar ? 'Trava, senha, sair e apagar a conta' : 'Trava, senha e sair', () => conta]
    };
    const g = G[S.maisG], rodape = `<div class="faint" style="text-align:center;font-size:12px;margin-top:20px">${APP} v${VERSION}${api.demo ? ' · demonstração' : ''}</div>`;
    if (g) return `${topbar(g[1], '', '', 'mais-')}<div class="list">${g[3]().filter(Boolean).join('')}</div>${S.maisG === 'config' ? `<div class="section-title">Celular</div>
      <div class="card" style="font-size:14px;line-height:1.5"><b>Instalar na tela inicial</b><br>
        <span class="muted">iPhone (Safari): botão Compartilhar → “Adicionar à Tela de Início”.<br>Android (Chrome): menu ⋮ → “Instalar app”.</span></div>` : ''}`;
    return `${topbar('Mais')}<div class="list">${[
      row('🏦', 'Contas', `${S.contas.length} cadastrada${S.contas.length !== 1 ? 's' : ''}`, 'data-go="contas"'),
      row('🔁', 'Contas fixas', `${S.fixas.filter(f => f.ativa).length} ativas · mês a mês`, 'data-go="fixas"'),
      row('📊', 'Gastos por categoria', 'Gráficos do mês, diversão e o que mudou', 'data-action="ver-cat" data-id=""'),
      row('✂️', 'Onde dá para cortar', 'Os essenciais, as outras fixas e o resto do mês', 'data-go="gordura"')].join('')}</div>
      <div class="list mais-gs">${Object.entries(G).map(([k, x]) => row(x[0], x[1], x[2], `data-go="mais-${k}"`)).join('')}</div>${rodape}`;
  }

  function viewContas() {
    const total = S.contas.filter(noTotal).reduce((s, c) => s + (S.saldos[c.id] || 0), 0);
    return `${topbar('Contas', `Total ${fmt(total)}`, `<button class="icon-btn" data-action="nova-conta" aria-label="Nova conta">${ICON.plus}</button>`, 'mais')}
      ${S.contas.length ? `<div class="list" style="margin-top:6px">${S.contas.map(c => `
        <div class="item" role="button" data-action="ver-conta" data-id="${c.id}" style="${c.ativa ? '' : 'opacity:.5'}">
          ${avConta(c)}
          <div class="main"><div class="title">${esc(c.nome)}</div><div class="meta">${TIPOS_CONTA[c.tipo]}${c.instituicao && c.instituicao !== c.nome ? ' · ' + esc(c.instituicao) : ''}${c.ativa ? '' : ' · desativada'}${c.incluir_no_total ? '' : ' · fora do total'}</div></div>
          <div class="right"><div class="amount num ${(S.saldos[c.id] || 0) < 0 ? 'neg' : ''}">${fmt(S.saldos[c.id] || 0)}</div></div>
        </div>`).join('')}</div>` : `<div class="card empty"><div class="e">🏦</div>Nenhuma conta. Toque no <b>+</b>.</div>`}
      <div class="muted" style="font-size:13px;margin:12px 4px">Toque numa conta para ver o extrato dela, com o saldo de cada dia. O saldo é o saldo inicial + tudo que foi pago/recebido a partir da data dele.</div>`;
  }

  // =====================================================================
  // EXTRATO DA CONTA: movimentações de uma conta, com saldo do dia (igual ao banco)
  // =====================================================================
  // quanto o lançamento mexe no saldo desta conta (+ entra, − sai)
  const deltaConta = (l, id) => l.tipo === 'receita' ? (l.conta_id === id ? +l.valor : 0)
    : l.tipo === 'despesa' ? (l.conta_id === id ? -l.valor : 0)
    : (l.conta_id === id ? -l.valor : 0) + (l.conta_destino_id === id ? +l.valor : 0);
  async function carregarConta() {
    const X = S.cx; if (!X) return;
    const chave = X.id + '|' + X.mes;
    try {
      const lista = await api.lanc.range(mesRange(X.mes).ini, '2099-12-31');
      if (!S.cx || S.cx.id + '|' + S.cx.mes !== chave) return;
      S.cx.lista = lista.filter(l => l.conta_id === X.id || l.conta_destino_id === X.id);
    } catch (e) { S.cx.lista = []; toast('Erro ao carregar: ' + e.message); }
    if (S.view === 'conta') render();
  }
  function abrirExtrato(id, mes) {
    S.cx = { id, mes: mes || mesDe(hoje()), lista: null, volta: S.view === 'conta' ? (S.cx && S.cx.volta) : S.view === 'lancamentos' && jeitoNovo() && S.caixa === 'obra' ? 'caixaobra' : S.view };
    S.view = 'conta'; history.replaceState(null, '', '#contas'); render(); window.scrollTo(0, 0);
    carregarConta();
  }
  function viewConta() {
    const X = S.cx, c = X && S.contas.find(k => k.id === X.id);
    if (!c) { S.view = 'contas'; return viewContas(); }
    const saldo = S.saldos[c.id] || 0, h = hoje();
    const head = `<header class="topbar"><div style="display:flex;align-items:center;gap:10px;min-width:0"><button class="icon-btn" data-action="cx-voltar" aria-label="Voltar">${ICON.back}</button><div style="min-width:0"><h1>${icConta(c, 28)} ${esc(c.nome)}</h1><div class="sub">${TIPOS_CONTA[c.tipo] || ''}${c.instituicao && c.instituicao !== c.nome ? ' · ' + esc(c.instituicao) : ''}</div></div></div><button class="icon-btn" data-action="editar-conta" data-id="${c.id}" aria-label="Editar conta">✏️</button></header>`;
    const outras = S.contas.filter(k => k.ativa || k.id === c.id);
    const chips = `<div class="chips" style="margin-top:4px">${outras.map(k => `<button class="chip ${k.id === c.id ? 'on' : ''}" data-action="cx-conta" data-id="${k.id}">${icConta(k)} ${esc(k.nome)}</button>`).join('')}<button class="chip" data-action="imp-conta" data-id="${c.id}">📥 Importar extrato</button></div>`;
    const dupl = l => /^DUPLICADO:/i.test(l.observacao || '');
    const pendTodos = [...new Map([...(S.pend || []), ...(S.posPend || []), ...(X.lista || [])].filter(l => !l.pago && !dupl(l) && (l.conta_id === c.id || l.conta_destino_id === c.id)).map(l => [l.id, l])).values()];
    const pendSoma = pendTodos.reduce((t, l) => t + deltaConta(l, c.id), 0);
    const notaPend = pendTodos.length ? `<div class="forecast" style="margin-top:6px;opacity:.85;display:block"><span>⏳ Pendente, ainda não está no banco: ${pendTodos.length} lançamento${pendTodos.length > 1 ? 's' : ''}, ${pendSoma >= 0 ? '+ ' : '− '}${fmt(Math.abs(pendSoma))}. Se tudo acontecer, a conta fica em ${fmt(saldo + pendSoma)}.</span></div>` : '';
    const hero = `<section class="hero" style="margin-top:10px"><div class="label">Saldo real hoje · só o que já entrou e saiu (igual ao banco)</div><div class="big num">${fmt(saldo)}</div>${notaPend}
      <div class="forecast click" role="button" data-action="cx-conferir"><span>Saldo inicial ${fmt(c.saldo_inicial)} em ${fmtCurto(c.data_saldo_inicial)} · <u>conferir com o banco</u></span><b>⚖️</b></div></section>`;
    const nav = `<div class="monthnav card" style="padding:8px;margin-top:12px">
        <button class="icon-btn" data-action="cx-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(X.mes)}</div>
        <button class="icon-btn" data-action="cx-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button></div>`;
    if (!X.lista) return head + chips + hero + nav + '<div class="loading" style="height:30vh"><div class="spinner"></div></div>';
    const { ini, fim } = mesRange(X.mes), dsi = c.data_saldo_inicial, m = catMap(), cm = contaMap();
    // saldo depois de cada dia: parte do saldo de hoje e desconta, do mais novo para o mais antigo
    const pagos = X.lista.filter(l => l.pago).sort((a, b) => b.data.localeCompare(a.data) || String(b.criado_em).localeCompare(String(a.criado_em)));
    const saldoDia = {}; let bal = saldo;
    pagos.forEach(l => { if (!(l.data in saldoDia)) saldoDia[l.data] = bal; if (l.data >= dsi) bal -= deltaConta(l, c.id); });
    const doMes = pagos.filter(l => l.data >= ini && l.data <= fim);
    const conta = doMes.filter(l => l.data >= dsi);
    const entr = conta.reduce((t, l) => t + Math.max(deltaConta(l, c.id), 0), 0), said = conta.reduce((t, l) => t + Math.max(-deltaConta(l, c.id), 0), 0);
    const pend = X.lista.filter(l => !l.pago && !dupl(l) && l.data >= ini && l.data <= fim).sort((a, b) => a.data.localeCompare(b.data));
    const pendTot = pend.reduce((t, l) => t + deltaConta(l, c.id), 0);
    const linha = l => {
      const d = deltaConta(l, c.id), antes = l.data < dsi;
      let icone, cor, titulo, meta;
      if (l.tipo === 'transferencia') { icone = '🔁'; cor = '#7c6cff'; titulo = l.descricao || 'Transferência'; meta = d >= 0 ? `de ${esc(cm[l.conta_id]?.nome || '?')}` : `para ${esc(cm[l.conta_destino_id]?.nome || '?')}`; }
      else { const v = catVisual(l.categoria_id, m); icone = v.icone; cor = v.cor; titulo = l.descricao || catLabel(l.categoria_id, m); meta = esc(catLabel(l.categoria_id, m)); }
      if (!l.pago) meta = `${fmtCurto(l.data)} · ${meta}`;
      if (antes) meta += ' · <span class="faint">antes do saldo inicial</span>';
      return `<div class="item" role="button" tabindex="0" data-action="editar" data-id="${l.id}" style="${antes ? 'opacity:.55' : ''}">
        ${avLanc(l, m, cm)}
        <div class="main"><div class="title">${esc(titulo)}${l.comprovante_path ? ' 📎' : ''}</div><div class="meta">${meta}</div></div>
        <div class="right"><div class="amount num ${d > 0 ? 'pos' : ''}">${d > 0 ? '+ ' : d < 0 ? '− ' : ''}${fmt(Math.abs(d))}</div>${!l.pago ? `<span class="badge ${l.data < h ? 'late' : 'pend'}">${l.data < h ? 'atrasado' : d > 0 ? 'a receber' : 'a pagar'}</span>` : ''}</div></div>`;
    };
    const dias = []; doMes.forEach(l => { const g = dias[dias.length - 1]; if (g && g.data === l.data) g.itens.push(l); else dias.push({ data: l.data, itens: [l] }); });
    let corpo = dias.map(g => `<div class="day-head"><span>${fmtDia(g.data)}</span><span class="num">${g.data >= dsi ? 'Saldo do dia ' + fmt(saldoDia[g.data]) : ''}</span></div><div class="list">${g.itens.map(linha).join('')}</div>`);
    if (dsi >= ini && dsi <= fim) {
      const i = dias.findIndex(g => g.data < dsi);
      corpo.splice(i < 0 ? corpo.length : i, 0, `<div class="day-head"><span>📌 Saldo inicial em ${fmtCurto(dsi)}</span><span class="num">${fmt(c.saldo_inicial)}</span></div>`);
    }
    const futuros = pend.length ? `<div class="section-title">Pendentes neste mês (fora do saldo) · ${pendTot >= 0 ? '+ ' : '− '}${fmt(Math.abs(pendTot))}</div><div class="list">${pend.map(linha).join('')}</div>` : '';
    return `${head}${chips}${hero}${nav}
      <div class="card" style="display:flex;justify-content:space-around;padding:12px;margin-top:10px;text-align:center">
        <div><div class="muted" style="font-size:12px">Entrou</div><div class="num pos" style="font-weight:700">${fmt(entr)}</div></div>
        <div><div class="muted" style="font-size:12px">Saiu</div><div class="num" style="font-weight:700">${fmt(said)}</div></div>
        <div><div class="muted" style="font-size:12px">Resultado</div><div class="num ${entr - said < 0 ? 'neg' : 'pos'}" style="font-weight:700">${fmt(entr - said)}</div></div></div>
      ${futuros}
      <div class="section-title">Extrato</div>
      ${corpo.length ? corpo.join('') : '<div class="card empty">Nenhuma movimentação neste mês.</div>'}`;
  }
  function conferirConta() {
    const c = S.contas.find(k => k.id === S.cx.id); if (!c) return;
    const calc = S.saldos[c.id] || 0;
    openSheet(`<h2><span>Conferir ${esc(c.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13.5px">Abra o app do banco e digite o saldo que aparece lá agora.</div>
      <div class="field-label">Saldo no banco</div><input class="input num" id="cf-real" inputmode="decimal" placeholder="0,00">
      <div id="cf-res" class="card" style="margin-top:12px;padding:12px">No app: <b class="num">${fmt(calc)}</b></div>
      <div class="btn-row"><button class="btn" data-act="acertar" type="button" disabled>Lançar ajuste da diferença</button></div>`, body => {
      const inp = $('#cf-real', body), res = $('#cf-res', body), btn = $('[data-act="acertar"]', body);
      let dif = 0;
      inp.oninput = () => {
        const real = parseMoney(inp.value);
        if (isNaN(real)) { res.innerHTML = `No app: <b class="num">${fmt(calc)}</b>`; btn.disabled = true; return; }
        dif = Math.round((real - calc) * 100) / 100;
        res.innerHTML = Math.abs(dif) < 0.01 ? `✅ <b>Bateu!</b> App e banco com ${fmt(calc)}.`
          : `No app <b class="num">${fmt(calc)}</b> · no banco <b class="num">${fmt(real)}</b><br><span class="${dif < 0 ? 'neg' : 'pos'}">Diferença de ${fmt(Math.abs(dif))}</span>: ${dif < 0 ? 'falta lançar alguma saída' : 'falta lançar alguma entrada'}. Confira o extrato abaixo contra o do banco.`;
        btn.disabled = Math.abs(dif) < 0.01;
      };
      body.onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.act === 'acertar' && Math.abs(dif) >= 0.01) {
          t.disabled = true;
          const catAcerto = S.cats.find(k => k.nome === 'Acerto de saldo'), topObra = ctrlCat();
          try {
            await api.lanc.save({ tipo: dif > 0 ? 'receita' : 'despesa', valor: Math.abs(dif), data: hoje(), pago: true, conta_id: c.id, conta_destino_id: null,
              categoria_id: contaObra(c.id) && topObra ? topObra.id : (catAcerto ? catAcerto.id : null),
              descricao: `Ajuste de saldo ${c.nome} (a identificar)`,
              observacao: `Pelo app ${fmt(calc)}, no banco ${fmt(calc + dif)}. Quando achar o que faltou, apague este ajuste e lance o certo.`,
              etiquetas: ['acerto', 'a-identificar'], origem: 'manual' });
            closeSheet(); toast('Ajuste lançado'); await refresh();
          } catch (e) { toast('Erro: ' + e.message); t.disabled = false; }
        }
      };
    });
  }

  function subSugestoes(id) {
    const t = catMap()[id]; if (!t) return;
    const tem = S.cats.filter(c => c.pai_id === id), faltam = (SUBS_SUGERIDAS[t.nome] || []).filter(n => !tem.some(x => semAcento(x.nome) === semAcento(n)));
    let marc = new Set(faltam);
    const html = () => `<h2><span>✨ Subdivisões de ${esc(t.nome)}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:10px">Marque as que fazem sentido para você. Depois dá para renomear, desligar ou criar outras em "+ sub".</div>
      <div class="chips" style="flex-wrap:wrap;overflow:visible">${faltam.map(n => `<button class="chip ${marc.has(n) ? 'on' : ''}" data-n="${esc(n)}">${esc(ICONE_SUB[n] || t.icone)} ${esc(n)}</button>`).join('')}</div>
      <button class="btn" data-act="criar" style="margin-top:14px" ${marc.size ? '' : 'disabled'}>Criar ${marc.size}</button>`;
    openSheet(html(), body => {
      body.onclick = async ev => { const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') return closeSheet();
        if (b.dataset.n) { const n = b.dataset.n; marc.has(n) ? marc.delete(n) : marc.add(n); body.innerHTML = html(); return; }
        if (b.dataset.act === 'criar') { b.disabled = true; let o = tem.length;
          try { for (const n of faltam.filter(x => marc.has(x))) await api.cats.save({ nome: n, icone: ICONE_SUB[n] || t.icone, ativa: true, tipo: t.tipo, cor: t.cor, pai_id: t.id, ordem: ++o }); }
          catch (e) { toast('Erro: ' + e.message); }
          closeSheet(); await refresh(); toast(`${marc.size} subdivisão${marc.size > 1 ? 'ões' : ''} criada${marc.size > 1 ? 's' : ''} em ${t.nome}`); }
      };
    });
  }
  function viewCategorias() {
    const tops = S.cats.filter(c => !c.pai_id);
    return `${topbar('Categorias', 'Toque para ver os gastos · ✏️ para editar', `<button class="icon-btn" data-action="nova-cat" aria-label="Nova categoria">${ICON.plus}</button>`, 'mais')}
      <div class="btn-row" style="margin-top:6px"><button class="btn ghost" data-action="ver-cat" data-id="">📊 Gráficos</button><button class="btn" data-action="nova-cat">＋ Nova categoria</button></div>
      ${tops.map(t => {
        const subs = S.cats.filter(c => c.pai_id === t.id);
        return `<div class="card" style="margin-top:10px;${t.ativa ? '' : 'opacity:.5'}">
          <div style="display:flex;align-items:center;gap:12px" role="button" data-action="ver-cat" data-id="${t.id}">
            <div class="avatar" style="background:${hexA(t.cor, .18)}">${esc(t.icone)}</div>
            <div style="flex:1"><div style="font-weight:650">${esc(t.nome)}</div><div class="meta muted" style="font-size:12.5px">${t.tipo === 'receita' ? 'Receita' : t.tipo === 'neutro' ? 'Não entra nos gastos' : 'Despesa'} · ${subs.length} sub</div></div>
            <button class="chip" data-action="editar-cat" data-id="${t.id}" aria-label="Editar categoria">✏️ Editar</button>
          </div>
          <div class="chips" style="flex-wrap:wrap;overflow:visible">${subs.map(s => `<button class="chip" data-action="ver-cat" data-id="${s.id}" style="${s.ativa ? '' : 'opacity:.45;text-decoration:line-through'}">${esc(s.nome)}</button>`).join('')}
            <button class="chip" data-action="nova-sub" data-id="${t.id}" style="color:var(--accent-2)">+ sub</button>${(SUBS_SUGERIDAS[t.nome] || []).some(n => !subs.some(x => semAcento(x.nome) === semAcento(n))) ? `<button class="chip" data-action="sub-sug" data-id="${t.id}">✨ Sugestões</button>` : ''}</div>
        </div>`;
      }).join('')}`;
  }

  // =====================================================================
  // Sheet (painel inferior)
  // =====================================================================
  let sheetClose = null;
  // com o teclado aberto, o painel cabe na parte da tela que sobra (no iPhone o teclado cobre a página sem encolhê-la)
  const vv = window.visualViewport;
  function sheetTeclado() {
    const sh = $('#sheet-root .sheet'); if (!sh) return;
    const kb = vv ? Math.round(window.innerHeight - vv.height - vv.offsetTop) : 0, on = !!vv && vv.scale < 1.05 && window.innerHeight - vv.height > 80;
    sh.classList.toggle('teclado', on);
    if (on) { sh.style.setProperty('--kb', Math.max(0, kb) + 'px'); sh.style.setProperty('--vvh', Math.round(vv.height) + 'px'); }
  }
  if (vv) { vv.addEventListener('resize', sheetTeclado); vv.addEventListener('scroll', sheetTeclado); }
  // puxar o topo do painel para baixo também fecha
  function sheetPuxar(sh) {
    let y0 = null, dy = 0;
    const fim = () => { if (y0 === null) return; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if (dy > 90) closeSheet(); dy = 0; };
    sh.addEventListener('touchstart', e => { if (e.touches.length === 1 && window.innerWidth < 700 && e.target.closest('.grab, .sheet-body > h2') && !e.target.closest('button, input')) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
    sh.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); e.preventDefault(); sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; }, { passive: false });
    sh.addEventListener('touchend', fim); sh.addEventListener('touchcancel', () => { dy = 0; fim(); });
  }
  function openSheet(html, mount, onClose) {
    closeSheet(true);
    const root = $('#sheet-root');
    root.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sheet-body">${html}</div></div>`;
    const bd = $('.backdrop', root), sh = $('.sheet', root);
    requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
    bd.onclick = () => closeSheet();
    sheetPuxar(sh); sheetTeclado();
    sheetClose = onClose || null;
    document.body.style.overflow = 'hidden';
    if (mount) mount($('.sheet-body', root));
    return $('.sheet-body', root);
  }
  function closeSheet(instant) {
    const root = $('#sheet-root');
    if (!root.innerHTML) return;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', keypadKeys);
    if (sheetClose) { const f = sheetClose; sheetClose = null; f(); }
    if (instant) { root.innerHTML = ''; return; }
    $('.backdrop', root)?.classList.remove('show'); $('.sheet', root)?.classList.remove('show');
    setTimeout(() => { root.innerHTML = ''; }, 230);
  }

  // ---------- v2.72 sem internet: aviso, lista do que espera e envio quando o sinal volta ----------
  const netFora = () => !!(api.net && api.net.fora);
  const filaMarca = l => !l || !l._fila ? '' : `<span class="fila-m">${l._erro ? '⚠️ não entrou' : '⏳ espera internet'}</span> · `;
  const netHora = () => { const t = api.net.ts; if (!t) return ''; const d = new Date(t), dia = ymd(d); return dia === hoje() ? `das ${pad(d.getHours())}h${pad(d.getMinutes())}` : `de ${fmtCurto(dia)}`; };
  function netFaixa() {
    let el = $('#net'); const N = api.net, f = N ? N.fila() : [], n = f.length, ruim = f.filter(x => x.erro).length, fora = netFora(), pl = (k, a, b) => `${k} lançamento${k > 1 ? 's' : ''} ${k > 1 ? b : a}`;
    const t = !N || !S.ready || S.view === 'boas' || S.view === 'oi' ? '' : fora ? (n ? `Sem internet · ${pl(n, 'guardado', 'guardados')}` : `Sem internet${netHora() ? ' · dados ' + netHora() : ''}`) : ruim ? pl(ruim, 'não entrou · ver', 'não entraram · ver') : n ? (N.enviando ? `Enviando ${pl(n, '', '').trim()}…` : pl(n, 'por enviar', 'por enviar')) : '';
    document.body.classList.toggle('com-net', !!t);
    if (!t) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('button'); el.id = 'net'; el.dataset.action = 'net-ver'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.className = !fora && ruim ? 'erro' : ''; if (el.textContent !== t) el.textContent = t;
  }
  function netSheet() {
    openSheet('', body => {
      const des = () => {
        const f = api.net.fila(), fora = netFora(), cm = contaMap();
        body.innerHTML = `${shTit(fora ? 'Sem internet' : f.length ? 'Por enviar' : 'Tudo enviado')}
          <p class="muted" style="margin:0 0 12px">${fora ? `Pode lançar normalmente: fica guardado neste aparelho e vai sozinho quando o sinal voltar, com o app aberto.${netHora() ? ` O resto que você vê são os dados ${netHora()}.` : ''} Mudar ou apagar o que já estava lançado precisa de internet.` : f.length ? 'O app tenta de novo sozinho. Se algum não entrar, toque nele para conferir a conta e a categoria.' : 'Não tem nada esperando neste aparelho.'}</p>
          ${f.map(({ p, erro }) => `<div class="net-l" role="button" tabindex="0" data-f="${p.id}"><div><b>${esc(p.descricao || catLabel(p.categoria_id, catMap()) || 'Lançamento')}</b><small>${fmtCurto(p.data)} · ${esc(cm[p.conta_id]?.nome || '')}</small>${erro ? `<small class="neg">Não entrou: ${esc(erro)}</small>` : ''}</div><b class="num">${fmtSigned(p.valor, p.tipo)}</b></div>`).join('')}
          <button class="btn bx-cheio" data-act="ja" style="margin-top:14px">${f.length ? 'Tentar enviar agora' : 'Atualizar agora'}</button>`;
      };
      des();
      body.onclick = async ev => {
        if (ev.target.closest('[data-act="fechar"]')) return closeSheet();
        const l = ev.target.closest('[data-f]'); if (l) { const x = await api.lanc.get(l.dataset.f).catch(() => null); if (x) abrirLancamento(x); return; }
        const b = ev.target.closest('[data-act="ja"]'); if (!b) return; b.disabled = true; b.textContent = 'Tentando…';
        if (!(await netTentar(true))) { toast('Ainda sem internet'); if (b.isConnected) des(); return; }
        if (b.isConnected) { if (api.net.fila().length) des(); else closeSheet(); } if (!api.net.fila().length) toast('Tudo enviado e atualizado');
      };
    });
  }
  let netIndo = null;
  // confere se o sinal voltou de verdade, manda o que está guardado e atualiza a tela
  function netTentar(jaPediu) {
    if (netIndo) return netIndo;
    return netIndo = (async () => {
      const estava = netFora(); if (!(await api.net.sinal())) return false;
      const n = (await api.net.enviar()).length;
      if ((estava || jaPediu) && !n) { if (!F) await refresh(); else S._netAtualiza = true; }
      if (estava && !sessionStorage.getItem('fin_fixas_ok')) try { await api.gerarFixas(mesRange(addMeses(mesDe(hoje()), 1)).fim); sessionStorage.setItem('fin_fixas_ok', '1'); } catch (e) {}
      return true;
    })().catch(e => { console.warn('sinal', e); return false; }).finally(() => { netIndo = null; netFaixa(); });
  }
  function netLigar() {
    const N = api.net, vivo = () => S.ready && document.visibilityState === 'visible';
    N.aoMudar = () => netFaixa();
    N.aoEnviar = async foram => {
      if (!S.ready) return; if (F) S._netAtualiza = true; else await refresh();
      for (const x of foram) if (x.item && !F) try { await itAbater(x.item.p, x.item.i); } catch (e) { console.warn('item', e); }
      toast(foram.length > 1 ? `Internet voltou: ${foram.length} lançamentos enviados` : `Internet voltou: ${foram[0].p.descricao || 'lançamento'} enviado`);
    };
    window.addEventListener('offline', () => { N.caiu(); netFaixa(); });
    window.addEventListener('online', () => { if (S.ready) netTentar(); });
    setInterval(() => { if (!vivo()) return; if (S._netAtualiza && !$('#sheet-root').innerHTML) { S._netAtualiza = false; refresh(); } if (N.fora || N.fila().some(x => !x.erro)) netTentar(); }, 20000);
  }

  let toastTmr;
  function toast(msg, actionLabel, fn) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button>${esc(actionLabel)}</button>` : ''}`;
    if (actionLabel) $('button', t).onclick = () => { t.classList.remove('show'); fn(); };
    t.classList.add('show');
    clearTimeout(toastTmr); toastTmr = setTimeout(() => t.classList.remove('show'), actionLabel ? 5000 : 2600);
  }

  // =====================================================================
  // Formulário de lançamento (3 toques: +, valor, categoria → Salvar)
  // =====================================================================
  let F = null;
  function contaDoLado(obra, last) {
    const ativas = S.contas.filter(c => c.ativa), lado = ativas.filter(c => !jeitoNovo() || contaObra(c.id) === obra), xs = lado.length ? lado : ativas;
    return (xs.find(c => c.id === last) || xs.find(c => !contaBenef(c)) || xs[0]).id;
  }
  // "Para onde vai" do lançamento novo: o seu dinheiro (padrão), o controle separado ou um projeto
  const temLado = () => jeitoNovo() && (temObraConta() || pjAtivos().length > 0);
  const temObraConta = () => recurso('obra') && S.contas.some(c => c.ativa && contaObra(c.id));
  function escolherLado(k) {
    const eraObra = F.lado === 'obra', obra = k === 'obra';
    F.proj = k === 'obra' || k === 'meu' ? null : k; F.parte = null; F.lado = obra ? 'obra' : 'meu';
    if (obra !== eraObra) {
      Object.assign(F, { cartao: null, cartaoNovo: false, categoria_id: null, catManual: false, catAuto: false, sugInfo: '', contaManual: false, pago: F.data <= hoje(), conta_id: contaDoLado(obra, store.get('fin_last_conta', null)) });
      if (F.conta_destino_id === F.conta_id) F.conta_destino_id = null;
      aplicarContaObra();
    }
    const p = F.proj && pjPor(F.proj); F.pane = p && F.tipo === 'despesa' && p.partes.length ? 'onde' : null;
  }
  function ladoHtml() {
    const op = (k, ic, n, on) => `<button class="lc-op ${on ? 'on' : ''}" data-lado="${k}" aria-pressed="${on}"><span>${ic}</span><span>${esc(n)}</span></button>`, p = F.proj && pjPor(F.proj);
    return `<div class="lc-pane"><div class="field-label"><span>${F.tipo === 'receita' ? 'Para onde entrou' : 'Para onde vai esse gasto'}</span></div><div class="lc-ops">${op('meu', '🙂', 'Meu', F.lado === 'meu' && !p)}${temObraConta() ? op('obra', CXi(), CX(), F.lado === 'obra') : ''}${pjAtivos().map(x => op(x.id, '📁', x.nome, F.proj === x.id)).join('')}</div>
      ${p && F.tipo === 'despesa' && p.partes.length ? `<div class="field-label"><span>Em qual parte?</span></div><div class="chips wrap" style="padding-top:0">${p.partes.map(x => `<button class="chip ${x.id === F.parte ? 'on' : ''}" data-parte="${x.id}">${esc(x.n)}</button>`).join('')}</div>` : ''}</div>`;
  }
  function abrirLancamento(l, opts) {
    closeSheet(true);
    const contasAtivas = S.contas.filter(c => c.ativa);
    if (!contasAtivas.length) { toast('Cadastre uma conta primeiro'); go('contas'); return; }
    const last = (id => S.contas.some(c => c.id === id) ? id : null)(store.get('fin_last_conta', null));
    // no jeito novo, o "+" é do seu dinheiro; dentro do controle separado, é das contas dele
    const obra = S.caixa === 'obra' && !(opts && opts.proj), contaPadrao = contaDoLado(obra, last);
    F = l ? {
      id: l.id, tipo: l.tipo, cents: Math.round(l.valor * 100), categoria_id: l.categoria_id, conta_id: l.conta_id,
      conta_destino_id: l.conta_destino_id, data: l.data, descricao: l.descricao || '', observacao: l.observacao || '',
      etiquetas: (l.etiquetas || []).join(', '), pago: l.pago, comprovante_path: l.comprovante_path, file: null,
      fixa_id: l.fixa_id, showAll: false, showMore: !!(l.observacao || (l.etiquetas || []).length || l.comprovante_path), confirmDel: false
    } : {
      id: null, tipo: 'despesa', cents: 0, categoria_id: null, conta_id: contaPadrao, conta_destino_id: null, data: hoje(),
      descricao: '', observacao: '', etiquetas: '', pago: true, comprovante_path: null, file: null, showAll: false, showMore: false, confirmDel: false
    };
    F.lado = !l && jeitoNovo() && obra ? 'obra' : 'meu';
    if (!l) aplicarContaObra();
    if (!l && opts && opts.tipo) F.tipo = opts.tipo;
    F.cartao = l ? (tagCartao(l) || null) : null; F.cartaoOrig = F.cartao; F.cartaoNovo = false;
    // casa: null = segue a categoria ("sempre da casa"); true/false = escolhido neste gasto
    { const t = l ? (l.etiquetas || []) : []; F.casa = t.includes('casa') ? true : t.includes('nao-casa') ? false : null; F.casaTags = t.filter(x => x === 'casa' || x === 'nao-casa'); F.etiquetas = t.filter(x => x !== 'casa' && x !== 'nao-casa').join(', '); }
    F.proj = l ? pjTag(l, 'proj') : (opts && opts.proj) || null; F.parte = l ? pjTag(l, 'parte') : null; F.plano = l ? pjTag(l, 'plano') : null; F.planoProj = F.plano ? F.proj : null; F.item = l ? pjTag(l, 'item') : null; F.itemProj = F.item ? F.proj : null;
    if (!l && opts && opts.plano) { const x = opts.plano, q = pjPor(F.proj); F.plano = x.id; F.planoProj = F.proj; F.descricao = x.t; F.cents = Math.round(x.v * 100); F.parte = q && q.partes.some(y => y.id === x.parte) ? x.parte : null; }
    if (!l && opts && opts.item) { const i = opts.item, q = pjPor(F.proj); F.pjItem = { p: F.proj, i: i.id }; F.item = i.id; F.itemProj = F.proj; F.descricao = i.t; F.cents = Math.round((+i.v || 0) * 100); F.parte = q && q.partes.some(x => x.id === i.parte) ? i.parte : null; } F.etiquetas = semTagProj(F.etiquetas.split(',').map(x => x.trim()).filter(Boolean)).join(', ');
    F.orig = l ? { pago: !!l.pago, origem: l.origem || null } : null;
    if (!l && opts && opts.cartao) { const c = listaCartoes().find(x => x.etiqueta === opts.cartao); if (c) { F.cartao = c.etiqueta; F.cartaoNovo = true; F.conta_id = c.conta_id; F.pago = false; } }
    openSheet('', body => renderLancSheet(body), () => { F = null; });
    document.addEventListener('keydown', keypadKeys);
  }

  // ---------- Sugestão inteligente: aprende com o seu histórico ----------
  const STOP = new Set(['pix', 'compra', 'compras', 'pagamento', 'pagto', 'pgto', 'enviado', 'enviada', 'recebido', 'recebida', 'transferencia', 'debito', 'credito', 'cartao', 'para', 'com', 'dos', 'das', 'por', 'ltda', 'eireli', 'sao', 'paulo', 'belo', 'horizonte', 'brasil']);
  const semAcento = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const tokens = s => semAcento(s).replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w));
  const REGRAS = [
    [/ifood|rappi|ze delivery/, 'Delivery de alimentos'], [/uber|99 ?pop|cabify/, 'App de transporte'],
    [/posto|shell|ipiranga|petrobras|gasolina|combust/, 'Postos de gasolina'], [/drogaria|farmacia|droga|araujo|pacheco|raia/, 'Farmácia'],
    [/supermercado|mercado(?! ?livre| ?pago)|carrefour|atacad|verdemar/, 'Supermercado'], [/padaria|panific|lanchonete|salgad/, 'Padaria e lanche'], [/cafe|cafeteria|starbucks|kopenhagen/, 'Café'], [/adega|bebida|cervej|distribuidora|emporio de bebidas/, 'Bebidas'],
    [/netflix|spotify|disney|prime video|hbo|globoplay|youtube/, 'Streaming'], [/apple|icloud/, 'Apple e iCloud'],
    [/shopee|mercado ?livre|amazon|aliexpress|shein|magalu/, 'Marketplace'], [/restaurante| bar |lanchonete|pizzaria|hamburg|churrasc/, 'Restaurantes, bares e lanchonetes'],
    [/estacion|parking/, 'Estacionamentos'], [/pedagio|sem parar|veloe|conectcar/, 'Pedágio'], [/academia|smart ?fit|bluefit/, 'Academia'],
    [/vivo| claro | tim /, 'Celular'], [/cemig|alsol/, 'Energia'], [/condominio/, 'Condomínio'], [/salario/, 'Salário'],
    [/obra|pedreiro|servente|material de constr|cimento|areia|tijolo|ferragem|eletricista|encanador/, 'Caixa da obra']
  ];
  function sugerir(desc, tipo) {
    const q = tokens(desc); if (!q.length) return null;
    const m = catMap(), want = tipo === 'receita' ? 'receita' : 'despesa';
    const okTipo = id => { const c = m[id]; if (!c || !c.ativa) return false; const tt = topCat(c, m).tipo; return want === 'receita' ? (tt === 'receita' || tt === 'neutro') : tt !== 'receita'; };
    const ru = regraDe(desc); if (ru && okTipo(ru)) return { categoria_id: ru, conta_id: null, vezes: 0, fonte: 'regra' };
    const cat = {}, conta = {};
    S.dic.forEach(d => {
      if ((d.tipo === 'receita') !== (want === 'receita') || !d.categoria_id) return;
      const dt = tokens(d.descricao);
      if (!q.every(w => dt.some(x => x.startsWith(w)))) return;
      if (okTipo(d.categoria_id)) cat[d.categoria_id] = (cat[d.categoria_id] || 0) + 1;
      if (d.conta_id) conta[d.conta_id] = (conta[d.conta_id] || 0) + 1;
    });
    const best = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
    const bc = best(cat), bk = best(conta);
    if (bc) return { categoria_id: bc[0], conta_id: bk ? bk[0] : null, vezes: bc[1], fonte: 'historico' };
    const low = ' ' + semAcento(desc) + ' ';
    for (const [re, nome] of REGRAS) if (re.test(low) && !(nome === 'Caixa da obra' && !recurso('obra'))) { const c = S.cats.find(x => x.nome === nome && x.ativa); if (c && okTipo(c.id)) return { categoria_id: c.id, conta_id: null, vezes: 0, fonte: 'regra' }; }
    return null;
  }
  function aplicarSugestao(body) {
    if (!F || F.tipo === 'transferencia') return;
    const inp0 = $('#f-desc', body); if (!inp0) return;
    F.descricao = inp0.value;
    const sg = $('#f-sug', body);
    if (F.catManual || (!F.id && F.lado === 'obra')) return;
    const r = sugerir(F.descricao, F.tipo);
    if (!r) {
      if (F.catAuto) { F.categoria_id = null; F.catAuto = false; }
      F.sugInfo = ''; if (sg) sg.innerHTML = ''; { const rs = $('#f-res', body); if (rs) rs.innerHTML = lancResumo(); }
      $$('[data-cat]', body).forEach(b => b.classList.toggle('on', b.dataset.cat === F.categoria_id));
      return;
    }
    const mudouConta = !F.id && !F.contaManual && r.conta_id && !(jeitoNovo() && contaObra(r.conta_id)) && r.conta_id !== F.conta_id && S.contas.some(c => c.id === r.conta_id && c.ativa);
    if (mudouConta) F.conta_id = r.conta_id;
    F.categoria_id = r.categoria_id; F.catAuto = true;
    F.sugInfo = `✨ ${esc(catLabel(r.categoria_id))}${r.fonte === 'historico' ? (r.vezes > 1 ? ` · como nas outras ${r.vezes} vezes` : ' · como da última vez') : ''}${mudouConta ? ` · conta ${esc(contaMap()[r.conta_id]?.nome || '')}` : ''}`;
    if (F.pane === 'mais') { if (sg) sg.innerHTML = F.sugInfo; const rs = $('#f-res', body); if (rs) rs.innerHTML = lancResumo(); }
    else if (!$(`[data-cat="${r.categoria_id}"]`, body) || mudouConta) {
      const pos = inp0.selectionStart;
      renderLancSheet(body);
      const inp = $('#f-desc', body); inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) {}
    } else {
      $$('[data-cat]', body).forEach(b => b.classList.toggle('on', b.dataset.cat === F.categoria_id));
      if (sg) sg.innerHTML = F.sugInfo;
    }
  }

  // Conta com "obra" no nome (ex.: Cartão Obra) puxa a categoria Caixa da obra
  const contaDaObra = id => contaObra(id) || (!S.controle && /obra/i.test(contaMap()[id]?.nome || ''));
  function aplicarContaObra() {
    if (!F || F.tipo === 'transferencia' || F.catManual) return false;
    const top = ctrlCat();
    if (!top || !recurso('obra')) return false;
    if (contaDaObra(F.conta_id)) { if (F.categoria_id === top.id || S.cats.some(c => c.id === F.categoria_id && c.pai_id === top.id)) return false; F.categoria_id = top.id; F.catAuto = true; F.sugInfo = `🏗️ Conta de ${esc(CX())}`; return true; }
    if (F.catAuto && F.categoria_id === top.id && F.sugInfo && F.sugInfo.startsWith('🏗️')) { F.categoria_id = null; F.catAuto = false; F.sugInfo = ''; return true; }
    return false;
  }

  function syncForm(body) {
    if (!F || !body) return;
    const v = id => $('#' + id, body)?.value;
    if ($('#f-desc', body)) F.descricao = v('f-desc');
    if ($('#f-data', body)) F.data = v('f-data') || F.data;
    if ($('#f-tags', body)) F.etiquetas = v('f-tags');
    if ($('#f-obs', body)) F.observacao = v('f-obs');
  }

  function catsOrdenadas(tipo) {
    const want = tipo === 'receita' ? ['receita'] : ['despesa', 'neutro'];
    const tops = S.cats.filter(c => !c.pai_id && c.ativa && want.includes(c.tipo));
    const folhas = [];
    tops.forEach(t => {
      const subs = S.cats.filter(c => c.pai_id === t.id && c.ativa);
      if (subs.length) subs.forEach(s => folhas.push(s)); else folhas.push(t);
    });
    const ordemTop = Object.fromEntries(tops.map(t => [t.id, t.ordem]));
    return folhas.sort((a, b) => ((S.uso[b.id] || 0) - (S.uso[a.id] || 0)) || ((ordemTop[a.pai_id || a.id] || 0) - (ordemTop[b.pai_id || b.id] || 0)) || (a.ordem - b.ordem));
  }

  function renderLancSheet(body) {
    body = body || $('.sheet-body');
    if (!body || !F) return;
    if (!F.id && F.dicaValor == null) { const n = +store.get('fin_dica_valor', 0) || 0; F.dicaValor = n < 5; if (F.dicaValor) store.set('fin_dica_valor', n + 1); }
    const m = catMap();
    const contas = S.contas.filter(c => c.ativa || c.id === F.conta_id || c.id === F.conta_destino_id);
    const catBtn = c => { const v = catVisual(c.id, m); return `<button class="cat ${F.categoria_id === c.id ? 'on' : ''}" data-cat="${c.id}"><span class="e" style="background:${hexA(v.cor, .18)}">${esc(c.icone || v.icone)}</span><span class="l">${esc(c.nome)}</span></button>`; };
    let catsHtml = '';
    if (F.tipo !== 'transferencia') {
      if (F.showAll) {
        catsHtml = catsTodasHtml();
      } else {
        const oIds = recurso('obra') ? null : obraIds(); let lista = catsOrdenadas(F.tipo).filter(c => !oIds || !oIds.has(c.id)).slice(0, 7);
        if (F.categoria_id && !lista.some(c => c.id === F.categoria_id) && m[F.categoria_id]) lista = [m[F.categoria_id], ...lista.slice(0, 6)];
        const sel = m[F.categoria_id], topSel = sel ? topCat(sel, m) : null, irmas = topSel ? S.cats.filter(c => c.pai_id === topSel.id && c.ativa).sort((a, b) => ((S.uso[b.id] || 0) - (S.uso[a.id] || 0)) || (a.ordem - b.ordem)) : [];
        const subRow = irmas.length > 1 ? `<div class="sub-row"><span class="sub-k">${esc(topSel.icone || '')} ${esc(topSel.nome)}: qual?</span><div class="chips">${irmas.map(x => `<button class="chip ${F.categoria_id === x.id ? 'on' : ''}" data-cat="${x.id}">${esc(x.icone ? x.icone + ' ' : '')}${esc(x.nome.replace(/, bares e lanchonetes$/, '').replace(/ de alimentos$/, ' (iFood)'))}</button>`).join('')}</div></div>` : '';
        catsHtml = `<div class="field-label"><span>Categoria</span></div><div class="catgrid">${lista.map(catBtn).join('')}<button class="cat" data-act="cats-all"><span class="e" style="background:var(--card-2)">⋯</span><span class="l">Todas</span></button></div>${subRow}`;
      }
    }
    if (!F.id) return renderLancNovo(body, contas);
    const contaChips = (sel, attr) => `<div class="chips" style="padding-top:0">${contas.map(c => `<button class="chip ${sel === c.id ? 'on' : ''}" ${attr}="${c.id}">${icConta(c)} ${esc(c.nome)}</button>`).join('')}</div>`;
    const h = hoje();
    const dataChips = [[h, 'Hoje'], [addDays(h, -1), 'Ontem']];
    const tituloSheet = F.fixa_id ? 'Editar (conta fixa)' : 'Editar lançamento';
    body.innerHTML = `
      <h2><span>${tituloSheet}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" aria-label="Fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="seg">${[['despesa', 'Despesa'], ['receita', 'Receita'], ['transferencia', 'Transferência']].map(([k, n]) => `<button class="${k} ${F.tipo === k ? 'on' : ''}" data-tipo="${k}">${n}</button>`).join('')}</div>
      <div class="amount-display"><div class="v num ${F.tipo} ${F.cents ? '' : 'zero'}" id="f-valor" ${F.id ? '' : 'data-ver="1"'}>${fmt(F.cents / 100)}</div></div>
      ${catsHtml}
      <div class="field-label"><span>${F.tipo === 'transferencia' ? 'De' : 'Conta'}</span></div>
      ${F.tipo === 'despesa' && listaCartoes().length ? contaChips(F.cartao ? null : F.conta_id, 'data-conta').replace('</div>', listaCartoes().map(c => `<button class="chip ${F.cartao === c.etiqueta ? 'on' : ''}" data-cartao="${esc(c.etiqueta)}">${logoCartao(c, 18) || '💳'} ${esc(c.nome)}</button>`).join('') + '</div>') : contaChips(F.conta_id, 'data-conta')}
      ${F.cartao ? `<div class="muted" style="font-size:12.5px;margin:-2px 2px 4px">${F.cartaoNovo ? `Compra no cartão: entra na fatura que vence em <b>${fmtCurto(vencDaCompra(listaCartoes().find(c => c.etiqueta === F.cartao), F.data))}</b>.` : `Compra no cartão ${esc(nomeCartao(F.cartao))}. A data abaixo é o vencimento da fatura.`}</div>` : ''}
      ${F.tipo === 'transferencia' ? `<div class="field-label"><span>Para</span></div>${contaChips(F.conta_destino_id, 'data-destino')}` : ''}
      <div class="field-label"><span>${F.cartao ? (F.cartaoNovo ? 'Data da compra' : 'Vencimento da fatura') : 'Data'}</span></div>
      <div class="chips wrap" style="padding-top:0;align-items:center">${dataChips.map(([d, n]) => `<button class="chip ${F.data === d ? 'on' : ''}" data-data="${d}">${n}</button>`).join('')}
        <input type="date" id="f-data" class="input" value="${F.data}" style="height:34px;width:auto;border-radius:99px;font-size:13.5px;padding:0 12px;${dataChips.some(([d]) => d === F.data) ? '' : 'border-color:var(--accent)'}">
        <button class="chip ${F.pago ? 'on' : ''}" data-act="pago" style="margin-left:auto;${F.cartao ? 'display:none' : ''}">${F.pago ? (F.tipo === 'receita' ? '✓ Recebido' : '✓ Pago') : (F.tipo === 'receita' ? 'A receber' : 'A pagar')}</button></div>
      ${S.casa && F.tipo === 'despesa' ? (() => { const on = F.casa === null ? casaAuto(F.categoria_id) : F.casa; return `<div class="cs-chip-row"><button class="chip ${on ? 'on' : ''}" data-act="casa">🏠 ${on ? 'Da casa' : 'É da casa?'}</button><span class="muted">${on ? `Aparece na casa para ${esc(S.casa.membros.filter(m => m.user_id !== S.casa.eu.user_id).map(m => m.nome.split(' ')[0]).join(', ') || 'os dois')}` : 'Só você vê'}</span></div>`; })() : ''}
      ${projLancHtml()}
      <input class="input" id="f-desc" placeholder="Descrição (ex.: ifood, posto, farmácia)" value="${esc(F.descricao)}" style="margin-top:10px" autocomplete="off">
      <div id="f-sug" class="sug">${F.sugInfo || ''}</div>
      ${F.showMore ? `
        <input class="input" id="f-tags" placeholder="Etiquetas, separadas por vírgula (ex.: viagem Natal)" value="${esc(F.etiquetas)}" style="margin-top:8px" autocomplete="off">
        <textarea class="input" id="f-obs" placeholder="Observação" style="margin-top:8px">${esc(F.observacao)}</textarea>
        <div style="display:flex;align-items:center;gap:12px;margin-top:8px">
          <label class="chip" style="cursor:pointer">${ICON.cam} ${F.comprovante_path || F.file ? 'Trocar comprovante' : 'Foto do comprovante'}<input type="file" id="f-foto" accept="image/*,application/pdf" capture="environment" hidden></label>
          <span id="f-foto-prev"></span>
        </div>` : `<button class="details-toggle" data-act="more">+ Etiquetas, observação e comprovante</button>`}
      <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map(k => `<button data-key="${k}">${k}</button>`).join('')}</div>
      <div class="btn-row">
        <button class="btn danger" data-act="apagar" style="flex:0 0 ${F.confirmDel ? '46%' : '30%'}">${F.confirmDel ? 'Toque p/ confirmar' : 'Apagar'}</button>
        <button class="btn" data-act="salvar" id="f-salvar">Salvar</button>
      </div>`;
    ligarLancSheet(body);
  }
  function ligarLancSheet(body) {
    if (F.comprovante_path || F.file) showFotoPrev(body);
    body.onclick = ev => onLancSheetClick(ev, body);
    const fi = $('#f-foto', body); if (fi) fi.onchange = () => { F.file = fi.files[0] || null; showFotoPrev(body); };
    const ffr = $('#f-frase', body);
    if (ffr) { let frT; const go2 = () => { const pos = ffr.selectionStart; aplicarFrase(ffr.value, body); const n = $('#f-frase', body); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } };
      ffr.oninput = () => { clearTimeout(frT); frT = setTimeout(go2, 450); };
      ffr.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); clearTimeout(frT); aplicarFrase(ffr.value, body); if (F && F.cents) $('#f-frase', body).blur(); } }; }
    const fdesc = $('#f-desc', body);
    let sugT; if (fdesc) fdesc.oninput = () => { clearTimeout(sugT); sugT = setTimeout(() => aplicarSugestao(body), 220); };
    const fd = $('#f-data', body); if (fd) fd.onchange = () => { syncForm(body); if (F.data > hoje()) F.pago = false; renderLancSheet(body); };
  }

  // ---------- LANÇAMENTO NOVO numa tela só: valor, categorias, conta e data em botões, teclado e Lançar, sem rolar ----------
  // F.pane troca só o miolo: null = teclado; 'conta', 'para', 'data' ou 'mais' (escrever, descrição, projeto, casa, etiquetas, foto).
  function lancResumo() {
    const cm = contaMap(), h = hoje(), b = (p, t, on = false) => `<button class="chip ${F.pane === p || on ? 'on' : ''}" data-pane="${p}" aria-expanded="${F.pane === p}">${t}</button>`;
    const c = F.cartao && listaCartoes().find(x => x.etiqueta === F.cartao), nomeC = id => cm[id] ? `${icConta(cm[id])} ${esc(cm[id].nome)}` : 'Escolher conta', pj = F.proj && pjPor(F.proj);
    const dia = F.data === h ? 'Hoje' : F.data === addDays(h, -1) ? 'Ontem' : fmtCurto(F.data), pend = F.pago || F.cartao ? '' : F.tipo === 'receita' ? ' · a receber' : ' · a pagar';
    const extra = pj && !temLado() ? '📁 ' + esc(pj.nome) : F.descricao ? '✍️ ' + esc(F.descricao.length > 14 ? F.descricao.slice(0, 13) + '…' : F.descricao) : '✍️ Detalhes';
    return `${F.tipo === 'transferencia' ? b('conta', `De ${nomeC(F.conta_id)}`) + b('para', `Para ${F.conta_destino_id ? nomeC(F.conta_destino_id) : 'qual conta?'}`) : b('conta', c ? `${logoCartao(c, 18) || '💳'} ${esc(c.nome)}` : nomeC(F.conta_id))}${b('data', `📅 ${dia}${pend}`)}${b('mais', extra)}`;
  }
  // "Todas": primeiro as categorias (Moradia, Alimentação…), depois as partes da que foi tocada. Dá para criar uma nova sem sair do lançamento.
  function catsTodasHtml() {
    const m = catMap(), want = F.tipo === 'receita' ? ['receita'] : ['despesa', 'neutro'], mae = F.catMae && m[F.catMae], sel = m[F.categoria_id], selT = sel && topCat(sel, m);
    const nova = onde => F.catNova ? `<div class="ct-nova"><input class="input" id="f-cat-nova" maxlength="40" placeholder="${mae ? `Ex.: ${esc((SUBS_SUGERIDAS[mae.nome] || ['Dogs'])[0])}` : 'Nome da categoria'}" autocomplete="off" enterkeyhint="done" aria-label="Nome da nova categoria"><button class="btn" data-act="cat-criar">Criar</button></div>` : onde;
    if (mae) {
      const subs = S.cats.filter(c => c.pai_id === mae.id && c.ativa), op = (c, n) => `<button class="lc-op ${F.categoria_id === c.id ? 'on' : ''}" data-cat="${c.id}" aria-pressed="${F.categoria_id === c.id}"><span>${esc(n)}</span></button>`;
      return `<div class="field-label"><span>${esc(mae.icone)} ${esc(mae.nome)}: qual?</span><button data-act="cats-less">Voltar</button></div><div class="lc-ops">${subs.map(c => op(c, c.nome)).join('')}${op(mae, `Só ${mae.nome}`)}</div>${nova(`<button class="linkbtn ct-mais" data-act="cat-nova">＋ Criar outra em ${esc(mae.nome)}</button>`)}`;
    }
    const tops = S.cats.filter(c => !c.pai_id && c.ativa && want.includes(c.tipo) && (recurso('obra') || !obraIds().has(c.id)));
    return `<div class="field-label"><span>Todas as categorias</span><button data-act="cats-less">Voltar</button></div><div class="catgrid">${tops.map(c => { const on = !!selT && selT.id === c.id; return `<button class="cat ${on ? 'on' : ''}" ${S.cats.some(x => x.pai_id === c.id && x.ativa) ? `data-mae="${c.id}"` : `data-cat="${c.id}"`} aria-pressed="${on}"><span class="e" style="background:${hexA(corCat(c), .18)}">${esc(c.icone)}</span><span class="l">${esc(c.nome.replace(/[^\s-]{13,}/g, w => { const k = /^tele/i.test(w) ? 8 : 7; return w.slice(0, k) + '\u00ad' + w.slice(k); }))}</span></button>`; }).join('')}</div>${nova('<button class="linkbtn ct-mais" data-act="cat-nova">＋ Criar categoria</button>')}`;
  }
  async function criarCatNoLanc(body) {
    const i = $('#f-cat-nova', body), nome = i && i.value.trim(), eu = F; if (!nome) return toast('Dê um nome');
    const mae = F.catMae ? S.cats.find(c => c.id === F.catMae) : null, irmas = S.cats.filter(c => (c.pai_id || null) === (mae ? mae.id : null)), achar = l => l.find(c => (c.pai_id || null) === (mae ? mae.id : null) && semAcento(c.nome) === semAcento(nome));
    let c = achar(irmas); const bt = $('[data-act="cat-criar"]', body); if (bt) bt.disabled = true;
    try {
      if (c && !c.ativa) return toast(`${c.nome} está desativada. Ative em ${emMais('Categorias', 'Organizar')}.`);
      if (!c) { await api.cats.save({ nome, icone: ICONE_SUB[nome] || (mae ? mae.icone : '🏷️'), ativa: true, tipo: mae ? mae.tipo : F.tipo === 'receita' ? 'receita' : 'despesa', cor: mae ? mae.cor : CORES[irmas.length % CORES.length], pai_id: mae ? mae.id : null, ordem: irmas.length + 1 }); S.cats = await api.cats.list(); c = achar(S.cats); toast(`${nome} criada`); }
      if (F !== eu || !c) return; // a janela foi fechada enquanto salvava
      syncForm(body); F.categoria_id = c.id; F.catManual = true; F.showAll = F.catNova = false; F.catMae = null; renderLancSheet(body);
    } catch (e) { toast('Não criou: ' + e.message); } finally { if (bt) bt.disabled = false; }
  }
  function renderLancNovo(body, contas) {
    const m = catMap(), h = hoje(), p = F.pane, nv = jeitoNovo(), obra = nv ? F.lado === 'obra' : S.caixa === 'obra', vCat = F.tipo !== 'transferencia' && !p;
    const dono = c => !nv || contaObra(c.id) === obra; // no "+" normal, as contas do controle separado ficam de fora
    const chipCat = c => { const v = catVisual(c.id, m), on = F.categoria_id === c.id; return `<button class="cat ${on ? 'on' : ''}" data-cat="${c.id}" aria-pressed="${on}"><span class="e" style="background:${hexA(v.cor, .18)}">${esc(c.icone || v.icone)}</span><span class="l">${esc(c.nome.replace(/, bares e lanchonetes$/, '').replace(/ de alimentos$/, ''))}</span></button>`; };
    const fora = nv && !obra || !recurso('obra') ? obraIds() : new Set(), sel = m[F.categoria_id];
    let cats = '';
    if (vCat && F.showAll) {
      cats = `<div class="lc-todas">${catsTodasHtml()}</div>`;
    } else if (vCat) {
      const idsO = obraIds(); let l = nv && obra ? S.cats.filter(c => c.ativa && idsO.has(c.id)).slice(0, 7) : catsOrdenadas(F.tipo).filter(c => !fora.has(c.id)).slice(0, 7);
      if (sel && !l.some(c => c.id === sel.id)) l = [sel, ...l.slice(0, 6)];
      if (!(nv && obra && l.length < 2)) cats = `<div class="catgrid">${l.map(chipCat).join('')}<button class="cat" data-act="cats-all"><span class="e" style="background:var(--card-2)">⋯</span><span class="l">Todas</span></button></div>`;
    }
    const conta = (attr, id) => contas.filter(c => (F.tipo === 'transferencia' || dono(c) || c.id === id) && !(attr === 'data-destino' && c.id === F.conta_id)).map(c => `<button class="lc-op ${id === c.id ? 'on' : ''}" ${attr}="${c.id}">${icConta(c)}<span>${esc(c.nome)}</span></button>`).join('');
    const cartoes = F.tipo === 'despesa' ? listaCartoes().filter(c => !nv || cartaoObra(c) === obra) : [];
    const casaOn = F.casa === null ? casaAuto(F.categoria_id) : F.casa;
    const miolo = F.showAll && vCat ? '' : p === 'conta' ? `<div class="lc-pane"><div class="field-label"><span>${F.tipo === 'transferencia' ? 'De qual conta' : F.tipo === 'receita' ? 'Em qual conta' : 'De onde saiu'}</span></div><div class="lc-ops">${conta('data-conta', F.cartao ? null : F.conta_id)}${cartoes.map(c => `<button class="lc-op ${F.cartao === c.etiqueta ? 'on' : ''}" data-cartao="${esc(c.etiqueta)}">${logoCartao(c, 22) || '💳'}<span>${esc(c.nome)}</span></button>`).join('')}</div></div>`
      : p === 'onde' ? ladoHtml()
      : p === 'para' ? `<div class="lc-pane"><div class="field-label"><span>Para qual conta</span></div><div class="lc-ops">${conta('data-destino', F.conta_destino_id)}</div></div>`
      : p === 'data' ? `<div class="lc-pane"><div class="field-label"><span>${F.cartao ? 'Dia da compra' : 'Dia'}</span></div><div class="chips wrap" style="padding-top:0">${[[h, 'Hoje'], [addDays(h, -1), 'Ontem'], [addDays(h, -2), 'Anteontem']].map(([d, n]) => `<button class="chip ${F.data === d ? 'on' : ''}" data-data="${d}">${n}</button>`).join('')}</div>
          <label class="field-label" for="f-data">Outro dia</label><input type="date" id="f-data" class="input" value="${F.data}">
          ${F.cartao ? '' : `<div class="field-label"><span>${F.tipo === 'receita' ? 'Já caiu?' : 'Já saiu da conta?'}</span></div><button class="chip ${F.pago ? 'on' : ''}" data-act="pago">${F.pago ? (F.tipo === 'receita' ? '✓ Recebido' : '✓ Pago') : (F.tipo === 'receita' ? 'A receber' : 'A pagar')}</button>`}</div>`
      : p === 'mais' ? `<div class="lc-pane"><label class="field-label" for="f-desc">Descrição</label><input class="input" id="f-desc" placeholder="Ex.: ifood, posto, farmácia" value="${esc(F.descricao)}" autocomplete="off"><div id="f-sug" class="sug">${F.sugInfo || ''}</div>
          <label class="field-label" for="f-frase">Ou escreva tudo de uma vez</label><input class="input frase" id="f-frase" placeholder="50 ifood ontem" value="${esc(F.frase || '')}" autocomplete="off" enterkeyhint="done">
          ${temLado() ? '' : projLancHtml()}
          ${S.casa && F.tipo === 'despesa' ? `<div class="cs-chip-row"><button class="chip ${casaOn ? 'on' : ''}" data-act="casa">🏠 ${casaOn ? 'Da casa' : 'É da casa?'}</button><span class="muted">${casaOn ? `Aparece na casa para ${esc(S.casa.membros.filter(x => x.user_id !== S.casa.eu.user_id).map(x => x.nome.split(' ')[0]).join(', ') || 'os dois')}` : 'Só você vê'}</span></div>` : ''}
          <label class="field-label" for="f-tags">Etiquetas e observação</label><input class="input" id="f-tags" placeholder="Separadas por vírgula (ex.: viagem Natal)" value="${esc(F.etiquetas)}" autocomplete="off">
          <textarea class="input" id="f-obs" placeholder="Observação" aria-label="Observação" style="margin-top:8px">${esc(F.observacao)}</textarea>
          <div class="lc-foto"><label class="chip" style="cursor:pointer">${ICON.cam} ${F.file ? 'Trocar comprovante' : 'Foto do comprovante'}<input type="file" id="f-foto" accept="image/*,application/pdf" capture="environment" hidden></label><span id="f-foto-prev"></span></div></div>`
      : `<div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'].map(k => `<button data-key="${k}" ${k === '⌫' ? 'aria-label="Apagar"' : ''}>${k}</button>`).join('')}</div>`;
    const dica = F.cartao ? `Entra na fatura que vence em <b>${fmtCurto(vencDaCompra(listaCartoes().find(c => c.etiqueta === F.cartao), F.data))}</b>` : F.dicaValor && !p ? '<span data-ver>4 5 0 = R$ 4,50 (os 2 últimos são centavos)</span>' : '';
    const rol = $('.lc-pane', body), y = rol && F._pane === p ? rol.scrollTop : 0; F._pane = p;
    body.innerHTML = `<div class="lc">
      <div class="lc-topo"><div class="seg">${[['despesa', 'Despesa'], ['receita', 'Receita'], ['transferencia', 'Transferir']].map(([k, n]) => `<button class="${k} ${F.tipo === k ? 'on' : ''}" data-tipo="${k}" aria-pressed="${F.tipo === k}">${n}</button>`).join('')}</div><button class="icon-btn" data-act="fechar" aria-label="Fechar">${ICON.x}</button></div>
      ${temLado() && F.tipo !== 'transferencia' ? (() => { const q = F.proj && pjPor(F.proj), pt = q && q.partes.find(x => x.id === F.parte); return `<button class="lc-lado ${q || obra ? 'on' : ''}" data-pane="onde" aria-expanded="${p === 'onde'}"><span>Para:</span> <b>${q ? `📁 ${esc(q.nome)}${pt ? ` · ${esc(pt.n)}` : ''}` : obra ? `${CXi()} ${esc(CX())}` : 'Meu'}</b> ▾</button>`; })() : ''}
      <button class="amount-display" data-act="teclado" aria-label="Valor"><span class="v num ${F.tipo} ${F.cents ? '' : 'zero'}" id="f-valor" ${F.id ? '' : 'data-ver="1"'}>${fmt(F.cents / 100)}</span></button>
      ${dica ? `<div class="lc-dica">${dica}</div>` : ''}
      ${cats}
      ${F.showAll && vCat ? '' : `<div class="chips lc-res" id="f-res">${lancResumo()}</div>`}
      ${miolo}
      <div class="btn-row">${p ? '<button class="btn ghost" data-act="teclado">Voltar</button>' : ''}<button class="btn" data-act="salvar" id="f-salvar">Lançar</button></div></div>`;
    ligarLancSheet(body); const n = $('.lc-pane', body); if (n && y) n.scrollTop = y;
  }

  // "50 ifood pierre", "120,50 posto itau ontem", "recebi 300 reembolso inter"
  function lerFrase(txt) {
    const h = hoje(), low = ' ' + semAcento(txt) + ' ';
    const r = { tipo: 'despesa', data: null, cents: 0, conta_id: null, cartao: null, resto: '' };
    let t = low;
    const mv = t.match(/(?:^|\s)(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?=\s|$)/);
    if (mv) { const v = parseMoney(mv[1]); if (v > 0) r.cents = Math.round(v * 100); t = t.replace(mv[0], ' '); }
    if (/\b(recebi|receb\w*|entrada|ganhei|salario|reembolso|rendimento|cashback)\b/.test(t) || /^\s*\+/.test(txt)) r.tipo = 'receita';
    t = t.replace(/\b(recebi|gastei|paguei|comprei|no|na|em|de|do|da|com|pelo|pela|cartao|conta)\b/g, ' ');
    if (/\banteontem\b/.test(t)) { r.data = addDays(h, -2); t = t.replace(/\banteontem\b/, ' '); }
    else if (/\bontem\b/.test(t)) { r.data = addDays(h, -1); t = t.replace(/\bontem\b/, ' '); }
    else if (/\bhoje\b/.test(t)) { r.data = h; t = t.replace(/\bhoje\b/, ' '); }
    const md = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (md) { const y = md[3] ? (md[3].length === 2 ? '20' + md[3] : md[3]) : h.slice(0, 4); r.data = `${y}-${pad(+md[2])}-${pad(+md[1])}`; t = t.replace(md[0], ' '); }
    // cartão: pelo nome ou pela etiqueta (cartao-pierre → pierre)
    for (const c of listaCartoes()) {
      const nomes = [semAcento(c.nome), (c.etiqueta || '').replace(/^cartao-/, ''), c.final].filter(Boolean).map(x => x.split(/\s+/)[0]);
      const hit = nomes.find(n => n.length >= 3 && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '')}\\b`).test(t));
      if (hit) { r.cartao = c.etiqueta; t = t.replace(new RegExp(`\\b${hit}\\w*\\b`), ' '); break; }
    }
    if (!r.cartao) {
      const apel = { mp: 'mercado pago', din: 'dinheiro', especie: 'dinheiro' };
      for (const c of S.contas.filter(x => x.ativa)) {
        const n = semAcento(c.nome), w1 = n.split(/[\s(]+/)[0];
        const alvo = [n, w1, ...Object.keys(apel).filter(k => apel[k] === n)].find(x => x && x.length >= 2 && new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, '')}\\b`).test(t));
        if (alvo) { r.conta_id = c.id; t = t.replace(new RegExp(`\\b${alvo.replace(/[.*+?^${}()|[\]\\]/g, '')}\\b`), ' '); break; }
      }
    }
    r.resto = t.replace(/\s+/g, ' ').trim();
    return r;
  }

  function aplicarFrase(txt, body) {
    if (!F) return;
    F.frase = txt;
    if (!txt.trim()) return;
    syncForm(body);
    const r = lerFrase(txt);
    F.tipo = r.tipo;
    if (r.cents) F.cents = r.cents;
    if (r.resto) { const orig = txt.split(/\s+/).filter(w => semAcento(w).length >= 2 && r.resto.split(' ').includes(semAcento(w))).join(' '); F.descricao = (orig || r.resto).replace(/^./, c => c.toUpperCase()); }
    F.data = r.data || hoje();
    if (r.tipo === 'despesa' && r.cartao) { const c = listaCartoes().find(x => x.etiqueta === r.cartao); if (c) { F.cartao = c.etiqueta; F.cartaoNovo = true; F.conta_id = c.conta_id; F.pago = false; if (F.data > hoje()) F.data = hoje(); } }
    else { F.cartao = null; F.cartaoNovo = false; if (r.conta_id) F.conta_id = r.conta_id; F.pago = F.data <= hoje(); }
    if (r.conta_id || r.cartao) F.contaManual = true;
    F.catManual = false;
    if (jeitoNovo() && (r.conta_id || r.cartao)) { F.lado = contaObra(F.conta_id) ? 'obra' : 'meu'; if (F.lado === 'obra') F.proj = F.parte = null; }
    const sg = !F.id && F.lado === 'obra' ? null : sugerir(F.descricao, F.tipo);
    if (sg) { F.categoria_id = sg.categoria_id; F.catAuto = true; if (!r.conta_id && !r.cartao && sg.conta_id && !(jeitoNovo() && contaObra(sg.conta_id)) && S.contas.some(c => c.id === sg.conta_id && c.ativa)) F.conta_id = sg.conta_id; }
    else if (F.lado === 'obra' && !F.id) { F.categoria_id = null; aplicarContaObra(); }
    else if (F.catAuto) { F.categoria_id = null; F.catAuto = false; }
    const cm = contaMap();
    F.sugInfo = `✍️ Entendi: <b>${F.tipo === 'receita' ? 'receita' : 'despesa'} ${fmt(F.cents / 100)}</b>${F.descricao ? ` · ${esc(F.descricao)}` : ''}${F.categoria_id ? ` · ${esc(catLabel(F.categoria_id))}` : ''} · ${F.cartao ? '💳 ' + esc(nomeCartao(F.cartao)) : esc(cm[F.conta_id]?.nome || '')}${F.data !== hoje() ? ` · ${fmtCurto(F.data)}` : ''}. Confira e toque em Lançar.`;
    renderLancSheet(body);
  }

  async function showFotoPrev(body) {
    const el = $('#f-foto-prev', body); if (!el) return;
    try {
      let url = F.file ? URL.createObjectURL(F.file) : await api.comprovante.url(F.comprovante_path);
      if ((F.file && F.file.type === 'application/pdf') || (!F.file && /\.pdf$/i.test(F.comprovante_path || ''))) el.innerHTML = `<a href="${url}" target="_blank" rel="noopener" class="chip">📄 Ver PDF</a>`;
      else el.innerHTML = `<a href="${url}" target="_blank" rel="noopener"><img class="photo-thumb" src="${url}" alt="Comprovante"></a>`;
    } catch (e) { el.textContent = 'Não consegui abrir o comprovante'; }
  }

  function updValor() {
    const el = $('#f-valor'); if (!el || !F) return;
    el.textContent = fmt(F.cents / 100);
    el.classList.toggle('zero', !F.cents);
  }

  function keypadKeys(ev) {
    if (!F) return;
    const tag = (ev.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (/^[0-9]$/.test(ev.key)) { pressKey(ev.key); ev.preventDefault(); }
    else if (ev.key === 'Backspace') { pressKey('⌫'); ev.preventDefault(); }
    else if (ev.key === 'Enter') { salvarLanc($('.sheet-body')); ev.preventDefault(); }
    else if (ev.key === 'Escape') closeSheet();
  }
  function pressKey(k) {
    if (k === '⌫') F.cents = Math.floor(F.cents / 10);
    else if (k === '00') F.cents = F.cents * 100;
    else F.cents = F.cents * 10 + Number(k);
    if (F.cents > 9999999999) F.cents = 9999999999;
    updValor();
  }

  function onLancSheetClick(ev, body) {
    const t = ev.target.closest('button'); if (!t || !F) return;
    if (t.dataset.key) { pressKey(t.dataset.key); return; }
    if (t.dataset.pane) { syncForm(body); F.pane = F.pane === t.dataset.pane ? null : t.dataset.pane; F.showAll = false; renderLancSheet(body); return; }
    if (t.dataset.cat) {
      F.categoria_id = t.dataset.cat; F.catManual = true; F.sugInfo = ''; const sg = $('#f-sug', body); if (sg) sg.innerHTML = '';
      syncForm(body); F.showAll = false; renderLancSheet(body); return;
    }
    if (t.dataset.mae) { syncForm(body); F.catMae = t.dataset.mae; F.catNova = false; renderLancSheet(body); return; }
    if (t.dataset.cartao) { syncForm(body); const c = listaCartoes().find(x => x.etiqueta === t.dataset.cartao); if (c) { if (F.cartao !== c.etiqueta) { F.cartaoNovo = !F.id || !F.cartaoOrig || F.cartaoNovo; if (F.cartaoNovo && F.data > hoje()) F.data = hoje(); } F.cartao = c.etiqueta; F.conta_id = c.conta_id; if (F.cartaoNovo) F.pago = false; F.contaManual = true; } F.pane = null; renderLancSheet(body); return; }
    if (t.dataset.conta && F.cartao) { syncForm(body); F.cartao = null; F.cartaoNovo = false; F.contaManual = true; F.conta_id = t.dataset.conta; F.pago = F.data <= hoje(); F.pane = null; aplicarContaObra(); renderLancSheet(body); return; }
    if (t.dataset.conta) { F.contaManual = true; F.conta_id = t.dataset.conta; if (F.conta_destino_id === F.conta_id) F.conta_destino_id = null; if (!F.id) { aplicarContaObra(); F.pane = F.tipo === 'transferencia' && !F.conta_destino_id ? 'para' : null; renderLancSheet(body); return; } if (aplicarContaObra()) { syncForm(body); renderLancSheet(body); return; } $$('[data-conta]', body).forEach(b => b.classList.toggle('on', b.dataset.conta === F.conta_id)); return; }
    if (t.dataset.destino) { F.conta_destino_id = t.dataset.destino; if (!F.id) { F.pane = null; renderLancSheet(body); return; } $$('[data-destino]', body).forEach(b => b.classList.toggle('on', b.dataset.destino === F.conta_destino_id)); return; }
    syncForm(body);
    if (t.dataset.tipo) { F.tipo = t.dataset.tipo; F.showAll = false; if (['conta', 'para', 'onde'].includes(F.pane)) F.pane = null; if (F.tipo !== 'despesa') F.parte = null; if (!F.id && F.tipo !== 'despesa' && F.cartao) { F.cartao = null; F.cartaoNovo = false; F.pago = F.data <= hoje(); } if (F.categoria_id) { const c = catMap()[F.categoria_id]; const tt = c && topCat(c).tipo; if (F.tipo === 'transferencia' || (F.tipo === 'receita') !== (tt === 'receita')) F.categoria_id = null; } if (!F.id && F.lado === 'obra') aplicarContaObra(); renderLancSheet(body); return; }
    if (t.dataset.lado && F.tipo === 'despesa' && !F.id && lig(pjPor(t.dataset.lado) || {}).it) { syncForm(body); const q = pjPor(t.dataset.lado), d = { v: F.cents / 100, t: F.descricao, d: F.data, onde: F.cartao ? 'c:' + F.cartao : F.conta_id && !contaObra(F.conta_id) ? F.conta_id : undefined }; return pjLancarSheet(q, d); }
    if (t.dataset.lado) { escolherLado(t.dataset.lado); renderLancSheet(body); return; }
    if (t.dataset.proj) { F.proj = F.proj === t.dataset.proj ? null : t.dataset.proj; F.parte = null; renderLancSheet(body); return; }
    if (t.dataset.parte) { F.parte = F.parte === t.dataset.parte ? null : t.dataset.parte; if (F.pane === 'onde' && F.parte) F.pane = null; renderLancSheet(body); return; }
    if (t.dataset.data) { F.data = t.dataset.data; F.pago = F.data <= hoje() ? F.pago : false; if (!F.id) F.pane = null; renderLancSheet(body); return; }
    switch (t.dataset.act) {
      case 'fechar': closeSheet(); break;
      case 'teclado': F.pane = null; F.showAll = false; renderLancSheet(body); break;
      case 'cats-all': F.showAll = true; F.catMae = null; F.catNova = false; renderLancSheet(body); break;
      case 'cats-less': if (F.catMae) F.catMae = null; else F.showAll = false; F.catNova = false; renderLancSheet(body); break;
      case 'cat-nova': { F.catNova = true; renderLancSheet(body); const i = $('#f-cat-nova', body); if (i) { i.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); criarCatNoLanc(body); } }; i.focus(); i.scrollIntoView({ block: 'center' }); } break; }
      case 'cat-criar': criarCatNoLanc(body); break;
      case 'more': F.showMore = true; renderLancSheet(body); break;
      case 'casa': { const on = F.casa === null ? casaAuto(F.categoria_id) : F.casa; F.casa = !on; renderLancSheet(body); break; }
      case 'pago': {
        if (!F.pago && F.data > hoje() && ehCompraCartao(F.etiquetas)) { toast('Compra de cartão: ela fica paga quando você toca em "Marcar fatura como paga".'); break; }
        const o = F.orig;
        if (F.pago && o && o.pago) {
          // desmarcar algo que já estava pago muda o saldo da conta: extrato do banco não deixa; o resto pede 2º toque
          if (o.origem === 'importacao') { toast('Este veio do extrato do banco: o dinheiro já saiu/entrou de verdade, então fica como pago.'); break; }
          if (!F.confDesp) { F.confDesp = true; toast(`Toque de novo para deixar como ${F.tipo === 'receita' ? 'a receber' : 'a pagar'}. Atenção: o saldo da conta muda.`); clearTimeout(F._cdT); F._cdT = setTimeout(() => { if (F) F.confDesp = false; }, 5000); break; }
          F.despOk = true;
        }
        F.pago = !F.pago; renderLancSheet(body); break;
      }
      case 'salvar': salvarLanc(body); break;
      case 'apagar':
        if (!F.confirmDel) { F.confirmDel = true; renderLancSheet(body); setTimeout(() => { if (F && F.confirmDel) { F.confirmDel = false; renderLancSheet(); } }, 3500); }
        else apagarLanc();
        break;
    }
  }

  async function salvarLanc(body) {
    syncForm(body);
    if (!F.cents) { toast('Digite o valor'); if (!F.id && (F.pane || F.showAll)) { F.pane = null; F.showAll = false; renderLancSheet(body); } return; }
    if (!F.conta_id) { toast('Escolha a conta'); return; }
    if (F.tipo === 'transferencia' && (!F.conta_destino_id || F.conta_destino_id === F.conta_id)) { toast('Escolha a conta de destino'); if (!F.id) { F.pane = 'para'; renderLancSheet(body); } return; }
    const btn = $('#f-salvar'); if (btn) { btn.disabled = true; btn.textContent = 'Salvando…'; }
    try {
      let categoria_id = F.tipo === 'transferencia' ? null : F.categoria_id;
      if (!categoria_id && F.tipo === 'despesa') categoria_id = S.cats.find(c => c.nome === 'A classificar' && !c.pai_id)?.id || null;
      let comprovante_path = F.comprovante_path || null;
      if (F.file && !(F.semFoto && netFora())) comprovante_path = await api.comprovante.upload(F.file);
      const payload = {
        tipo: F.tipo, valor: Math.round(F.cents) / 100, data: F.data, descricao: F.descricao.trim() || null,
        observacao: (F.observacao || '').trim() || null, conta_id: F.conta_id,
        conta_destino_id: F.tipo === 'transferencia' ? F.conta_destino_id : null, categoria_id, pago: F.pago && !(F.data > hoje() && ehCompraCartao(F.etiquetas)),
        etiquetas: (F.etiquetas || '').split(',').map(s => s.trim().replace(/^#/, '')).filter(x => x && x !== 'casa' && x !== 'nao-casa'), comprovante_path
      };
      // casa: sem casa ligada, mantém o que já estava; com casa, grava só se a escolha for diferente da categoria
      if (!S.casa || F.tipo !== 'despesa') payload.etiquetas.push(...(F.casaTags || []));
      else if (F.casa !== null) { const auto = casaAuto(categoria_id); if (F.casa && !auto) payload.etiquetas.push('casa'); else if (!F.casa && auto) payload.etiquetas.push('nao-casa'); }
      if (F.proj && (F.id || F.tipo !== 'transferencia')) payload.etiquetas.push('proj:' + F.proj, ...(F.parte ? ['parte:' + F.parte] : []), ...(F.plano && F.planoProj === F.proj && F.tipo === 'despesa' ? ['plano:' + F.plano] : []), ...(F.item && F.itemProj === F.proj && F.tipo === 'despesa' ? ['item:' + F.item] : []));
      if (F.tipo === 'despesa' && F.cartao) {
        const c = listaCartoes().find(x => x.etiqueta === F.cartao);
        if (c) {
          payload.conta_id = c.conta_id; if (F.cartaoNovo) payload.pago = false;
          payload.etiquetas = [...payload.etiquetas.filter(t => !/^cartao-/.test(t)), c.etiqueta];
          if (F.cartaoNovo) { payload.data = vencDaCompra(c, F.data); const nota = `Compra em ${F.data.split('-').reverse().join('/')}`; payload.observacao = payload.observacao ? (payload.observacao.includes('Compra em') ? payload.observacao : nota + ' · ' + payload.observacao) : nota; }
        }
      } else if (F.cartaoOrig && !F.cartao) payload.etiquetas = payload.etiquetas.filter(t => !/^cartao-/.test(t));
      if (F.id) payload.id = F.id;
      // proteção: algo já pago só volta a "a pagar" com confirmação; vindo do extrato do banco, nunca
      const orig = F.id && F.orig;
      if (orig && orig.pago && !payload.pago) {
        if (orig.origem === 'importacao') payload.pago = true;
        else if (!F.despOk) {
          F.despOk = true;
          if (btn) { btn.disabled = false; btn.textContent = 'Confirmar: deixar como não pago?'; btn.classList.add('confirmar'); }
          toast('Este lançamento estava pago. Salvar vai deixá-lo pendente e o saldo da conta muda. Toque em salvar de novo para confirmar.');
          return;
        }
      }
      const novo = !F.id, tipo = F.tipo, pagouItem = F.item && F.itemProj === F.proj && tipo === 'despesa' && { p: F.proj, i: F.item }, doItem = novo && tipo === 'despesa' && F.pjItem && F.pjItem.p === F.proj && F.pjItem;
      const junto = F.id && F.orig && !F.orig.pago && payload.pago ? holeriteJunto({ ...payload, id: F.id }) : [];
      const salvo = novo && api.net ? await api.lanc.guardar(payload, pagouItem) : await api.lanc.save(payload), naFila = !!(salvo && salvo._fila);
      for (const x of junto) await api.lanc.save({ id: x.id, pago: true });
      if (payload.descricao) S.dic.unshift({ descricao: payload.descricao, categoria_id: payload.categoria_id, conta_id: payload.conta_id, tipo: payload.tipo });
      if (!(jeitoNovo() && contaObra(payload.conta_id))) store.set('fin_last_conta', payload.conta_id);
      closeSheet();
      if (doItem && !naFila && !lig(pjPor(doItem.p) || {}).it) await pjItEditar({ id: doItem.p }, doItem.i, x => { x.k = true; });
      toast(naFila ? (novo ? `Sem internet: ${fmt(payload.valor)} guardado neste aparelho. Vai sozinho quando o sinal voltar.` : 'Alterações guardadas neste aparelho') : novo ? `${tipo === 'receita' ? 'Receita' : tipo === 'despesa' ? 'Gasto' : 'Transferência'} de ${fmt(payload.valor)} lançad${tipo === 'despesa' ? 'o' : 'a'}` : 'Alterações salvas');
      await refresh();
      if (pagouItem && !naFila && (payload.pago || ehCompraCartao(payload.etiquetas))) await itAbater(pagouItem.p, pagouItem.i);
    } catch (e) {
      console.error(e);
      if (ehRede(e) && F && !F.id && F.file) { F.semFoto = true; toast('Sem internet, a foto não vai agora. Toque em Lançar de novo para guardar sem ela.'); }
      else toast(ehRede(e) && F && F.id ? 'Sem internet: por enquanto só dá para lançar. Mude este quando o sinal voltar.' : 'Erro ao salvar: ' + (e.message || e));
      if (btn) { btn.disabled = false; btn.textContent = F && F.id ? 'Salvar' : 'Lançar'; }
    }
  }

  async function apagarLanc() {
    const all = [...S.atual, ...S.pend, ...(S.lancMes || []), ...(S.buscaRes || [])];
    const orig = all.find(l => l.id === F.id);
    try {
      await api.lanc.remove(F.id);
      closeSheet();
      await refresh();
      if (orig) toast('Lançamento apagado', 'Desfazer', async () => {
        const { id, criado_em, user_id, _fila, _erro, ...rest } = orig;
        await (_fila ? api.lanc.guardar(rest) : api.lanc.save(rest)); await refresh();
      });
    } catch (e) { toast('Erro ao apagar: ' + (e.message || e)); }
  }

  async function verFatura(tag, data) {
    let itens = [...new Map([...S.pend, ...S.atual, ...(S.lancMes || []), ...(S.cartAbertos || [])].filter(l => l.data === data && (l.etiquetas || []).includes(tag)).map(l => [l.id, l])).values()];
    if (!itens.length) { try { itens = (await api.lanc.porEtiqueta(tag)).filter(l => l.data === data); } catch (e) {} }
    itens.sort((a, b) => (diaCompra(b) || '').localeCompare(diaCompra(a) || '')); // compra mais recente primeiro; sem o dia, no fim
    S.extra = itens;
    const tot = itens.reduce((t, l) => t + (l.tipo === 'receita' ? -l.valor : +l.valor), 0);
    const pend = itens.some(l => !l.pago);
    const m = catMap(), cm = contaMap();
    openSheet(`<h2><span>💳 Fatura ${esc(nomeCartao(tag))}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:14px;margin-bottom:10px">Vence ${fmtCurto(data)} · ${itens.length} compra${itens.length > 1 ? 's' : ''} · <b class="num" style="color:var(--text)">${fmt(tot)}</b>. O dia de cada compra aparece embaixo do nome. Toque numa compra para editar.</div>
      <div class="list">${itens.map(l => itemLanc(l, { m, cm, fatura: true })).join('')}</div>
      ${pend ? `<button class="btn" data-act="pagar" style="margin-top:14px">Marcar fatura como paga</button>` : '<div class="badge ok" style="display:inline-block;margin-top:12px">Fatura paga</div>'}`, body => {
      body.onclick = ev => {
        const it = ev.target.closest('[data-action="editar"]');
        if (it) { ev.stopPropagation(); const id = it.dataset.id; closeSheet(true); editarPorId(id); return; }
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.act === 'fechar') closeSheet();
        if (b.dataset.act === 'pagar') { closeSheet(); pagarFatura(tag, data); }
      };
    });
  }

  async function pagarFatura(tag, data) {
    const ids = [...new Map([...S.pend, ...S.atual, ...(S.lancMes || []), ...(S.cartAbertos || [])].filter(l => !l.pago && l.data === data && (l.etiquetas || []).includes(tag)).map(l => [l.id, l])).keys()];
    if (!ids.length) return;
    try {
      await api.lanc.marcarPagos(ids, true);
      await refresh();
      toast(`Fatura ${nomeCartao(tag)} paga (${ids.length} compras)`, 'Desfazer', async () => { await api.lanc.marcarPagos(ids, false); await refresh(); });
    } catch (e) { toast('Erro: ' + (e.message || e)); }
  }

  // descontos do holerite (etiqueta "holerite") acompanham o salário: mesma data e mesma conta
  const holeriteJunto = l => !l || l.tipo === 'transferencia' ? [] : [...new Map([...(S.pend || []), ...(S.posPend || []), ...(S.atual || []), ...(S.lancMes || [])]
    .filter(x => x.id !== l.id && !x.pago && (x.etiquetas || []).includes('holerite') && x.data === l.data && x.conta_id === l.conta_id && ((l.etiquetas || []).includes('holerite') || (l.tipo === 'receita' && /sal[aá]rio/i.test(`${l.descricao || ''} ${catLabel(l.categoria_id)}`)))).map(x => [x.id, x])).values()];

  async function pagar(id) {
    const l = [...S.pend, ...S.atual, ...(S.lancMes || [])].find(x => x.id === id) || findLanc(id);
    if (!l) return;
    if (/^DUPLICADO:/i.test(l.observacao || '')) { try { await api.lanc.remove(id); toast(`${l.descricao || 'Lançamento'} era repetido e foi apagado.`); await refresh(); } catch (e) { toast('Erro: ' + e.message); } return; }
    try {
      const junto = holeriteJunto(l);
      await api.lanc.save({ id, pago: true });
      for (const x of junto) await api.lanc.save({ id: x.id, pago: true });
      await refresh();
      toast(`${l.descricao || 'Conta'} marcada como ${l.tipo === 'receita' ? 'recebida' : 'paga'}${junto.length ? ` (+ ${junto.length} desconto${junto.length > 1 ? 's' : ''} do holerite)` : ''}`, 'Desfazer', async () => { await api.lanc.save({ id, pago: false }); for (const x of junto) await api.lanc.save({ id: x.id, pago: false }); await refresh(); });
    } catch (e) { toast('Erro: ' + (e.message || e)); }
  }

  // =====================================================================
  // Formulário de conta fixa
  // =====================================================================
  const catOptions = (sel, tipo) => {
    const want = tipo === 'receita' ? ['receita'] : ['despesa', 'neutro'];
    return S.cats.filter(c => !c.pai_id && want.includes(c.tipo)).map(t => {
      const subs = S.cats.filter(c => c.pai_id === t.id);
      return `<optgroup label="${esc(t.icone + ' ' + t.nome)}"><option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.nome)} (geral)</option>${subs.map(s => `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${esc(s.nome)}</option>`).join('')}</optgroup>`;
    }).join('');
  };
  const contaOptions = sel => S.contas.filter(c => c.ativa || c.id === sel).map(c => `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.icone + ' ' + c.nome)}</option>`).join('');
  const switchRow = (id, label, on, hint = '') => `<div class="toggle"><div><div style="font-weight:550">${label}</div>${hint ? `<div class="muted" style="font-size:12.5px">${hint}</div>` : ''}</div><button class="switch ${on ? 'on' : ''}" id="${id}" type="button" aria-pressed="${on}"></button></div>`;
  const bindSwitches = body => $$('.switch', body).forEach(s => s.onclick = () => { s.classList.toggle('on'); s.setAttribute('aria-pressed', s.classList.contains('on')); });
  const isOn = (body, id) => $('#' + id, body).classList.contains('on');

  function abrirFixa(f) {
    if (!S.contas.length) { toast('Cadastre uma conta primeiro'); go('contas'); return; }
    const novo = !f;
    f = f || { tipo: 'despesa', descricao: '', valor: '', conta_id: (id => S.contas.some(c => c.id === id) ? id : S.contas[0].id)(store.get('fin_last_conta', null)), categoria_id: null, dia_vencimento: new Date().getDate(), inicio: `${mesDe(hoje())}-01`, fim: null, debito_auto: false, ativa: true };
    let tipo = f.tipo, confirmDel = false;
    const html = () => `
      <h2><span>${novo ? 'Nova conta fixa' : 'Editar conta fixa'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="seg">${[['despesa', 'Despesa'], ['receita', 'Receita']].map(([k, n]) => `<button class="${k} ${tipo === k ? 'on' : ''}" data-tipo="${k}" type="button">${n}</button>`).join('')}</div>
      <div class="field-label">Descrição</div><input class="input" id="x-desc" value="${esc(f.descricao)}" placeholder="Ex.: Aluguel, Vivo, Netflix">
      <div class="grid2"><div><div class="field-label">Valor</div><input class="input num" id="x-valor" inputmode="decimal" value="${moneyInput(f.valor)}" placeholder="0,00"></div>
        <div><div class="field-label">Dia do vencimento</div><input class="input" id="x-dia" type="number" min="1" max="31" value="${f.dia_vencimento}"></div></div>
      <div class="field-label">Categoria</div><select class="input" id="x-cat"><option value="">A classificar</option>${catOptions(f.categoria_id, tipo)}</select>
      <div class="field-label">Conta</div><select class="input" id="x-conta">${contaOptions(f.conta_id)}</select>
      <div class="grid2"><div><div class="field-label">Começa em</div><input class="input" id="x-ini" type="date" value="${f.inicio}"></div>
        <div><div class="field-label">Termina em (opcional)</div><input class="input" id="x-fim" type="date" value="${f.fim || ''}"></div></div>
      ${switchRow('x-auto', 'Débito automático', f.debito_auto, 'Só informativo por enquanto')}
      ${switchRow('x-ativa', 'Ativa', f.ativa, 'Pausada não gera novos meses')}
      <div class="btn-row">${novo ? '' : `<button class="btn danger" data-act="apagar" type="button" style="flex:0 0 ${confirmDel ? '46%' : '30%'}">${confirmDel ? 'Toque p/ confirmar' : 'Apagar'}</button>`}<button class="btn" data-act="salvar" type="button">Salvar</button></div>
      ${novo ? '' : '<div class="muted" style="font-size:12.5px;margin-top:10px">Mudanças de valor, conta ou categoria valem para os meses ainda não pagos a partir de hoje. Apagar remove os meses futuros não pagos.</div>'}`;
    const snapshot = body => ({ descricao: $('#x-desc', body).value, valor: $('#x-valor', body).value, dia_vencimento: $('#x-dia', body).value, categoria_id: $('#x-cat', body).value, conta_id: $('#x-conta', body).value, inicio: $('#x-ini', body).value, fim: $('#x-fim', body).value, debito_auto: isOn(body, 'x-auto'), ativa: isOn(body, 'x-ativa') });
    const draw = body => { body.innerHTML = html(); bindSwitches(body); };
    openSheet('', body => {
      draw(body);
      body.onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.tipo) { Object.assign(f, snapshot(body)); tipo = t.dataset.tipo; f.categoria_id = null; draw(body); return; }
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.act === 'apagar') {
          if (!confirmDel) { Object.assign(f, snapshot(body)); confirmDel = true; draw(body); return; }
          try { await api.lanc.apagarFuturosDaFixa(f.id, hoje()); await api.fixas.remove(f.id); closeSheet(); toast('Conta fixa apagada'); await refresh(); }
          catch (e) { toast('Erro: ' + e.message); }
          return;
        }
        if (t.dataset.act === 'salvar') {
          const s = snapshot(body);
          const valor = parseMoney(s.valor), dia = parseInt(s.dia_vencimento, 10);
          if (!s.descricao.trim()) return toast('Dê um nome para a conta fixa');
          if (!(valor > 0)) return toast('Valor inválido');
          if (!(dia >= 1 && dia <= 31)) return toast('Dia deve ser entre 1 e 31');
          if (!s.inicio) return toast('Informe quando começa');
          if (s.fim && s.fim < s.inicio) return toast('O fim é antes do início');
          const payload = { descricao: s.descricao.trim(), tipo, valor, dia_vencimento: dia, categoria_id: s.categoria_id || null, conta_id: s.conta_id, inicio: s.inicio, fim: s.fim || null, debito_auto: s.debito_auto, ativa: s.ativa };
          t.disabled = true; t.textContent = 'Salvando…';
          try {
            if (!novo) {
              payload.id = f.id;
              await api.fixas.save(payload);
              await api.lanc.atualizarFuturosDaFixa(f.id, { valor, descricao: payload.descricao, conta_id: payload.conta_id, categoria_id: payload.categoria_id, tipo }, hoje());
            } else await api.fixas.save(payload);
            const n = await api.gerarFixas(mesRange(addMeses(mesDe(hoje()), 1)).fim);
            closeSheet(); toast(novo ? `Conta fixa criada${n ? ` · ${n} mês(es) gerado(s)` : ''}` : 'Conta fixa atualizada');
            await refresh();
          } catch (e) { toast('Erro: ' + (e.message || e)); t.disabled = false; t.textContent = 'Salvar'; }
        }
      };
    });
  }

  // =====================================================================
  // Formulário de conta
  // =====================================================================
  function abrirConta(c) {
    const novo = !c;
    c = c || { nome: '', tipo: 'corrente', instituicao: '', cor: CORES[S.contas.length % CORES.length], icone: '🏦', saldo_inicial: 0, data_saldo_inicial: hoje(), incluir_no_total: true, ativa: true };
    let cor = c.cor, icone = c.icone, confirmDel = false, logoP = c.id ? (S.logos || {})[c.id] || null : null, logoEnv = false;
    const logoPrev = () => logoP && figUrl({ p: logoP }) ? `<span class="lg lg-img" style="width:52px;height:52px;background-image:url('${esc(figUrl({ p: logoP }))}')"></span>` : logoConta({ ...c, id: null }, 52);
    const html = () => `
      <h2><span>${novo ? 'Nova conta' : 'Editar conta'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="field-label">Nome</div><input class="input" id="c-nome" value="${esc(c.nome)}" placeholder="Ex.: Inter, Itaú, Carteira">
      <div class="grid2"><div><div class="field-label">Tipo</div><select class="input" id="c-tipo">${Object.entries(TIPOS_CONTA).map(([k, n]) => `<option value="${k}" ${c.tipo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div><div class="field-label">Banco/instituição</div><input class="input" id="c-inst" value="${esc(c.instituicao || '')}" placeholder="Opcional"></div></div>
      <div class="grid2"><div><div class="field-label">Saldo em</div><input class="input" id="c-data" type="date" value="${c.data_saldo_inicial}"></div>
        <div><div class="field-label">Saldo nessa data</div><input class="input num" id="c-saldo" inputmode="decimal" value="${moneyInput(c.saldo_inicial)}" placeholder="0,00"></div></div>
      <div class="muted" style="font-size:12.5px;margin:6px 2px 0">Lançamentos a partir dessa data mexem no saldo. Use negativo para cheque especial (ex.: -292,33).</div>
      <div class="field-label">Logo</div>
      <div class="ct-logo">${logoEnv ? '<div class="spinner"></div>' : logoPrev()}
        <label class="btn ghost ct-logo-b">${logoP ? 'Trocar foto' : 'Usar foto do logo'}<input id="c-logo" type="file" accept="image/*" hidden></label>
        ${logoP ? '<button class="btn-link" data-act="sem-logo" type="button">Tirar</button>' : ''}</div>
      <div class="faint" style="font-size:12px;margin:4px 2px 0;line-height:1.45">Dica: tire um print do logo no app do banco e recorte só o logo. O meio da foto vira o ícone.</div>
      <div class="field-label">Ícone</div><div class="swatches">${ICONES_CONTA.map(i => `<button class="swatch ${icone === i ? 'on' : ''}" data-icone="${i}" type="button" style="width:38px;height:38px;font-size:19px;background:var(--card)">${i}</button>`).join('')}</div>
      <div class="field-label">Cor</div><div class="swatches">${CORES.map(k => `<button class="swatch ${cor === k ? 'on' : ''}" data-cor="${k}" type="button" style="background:${k}"></button>`).join('')}</div>
      ${switchRow('c-total', 'Somar no saldo total', c.incluir_no_total, 'Desligue para investimentos ou contas de terceiros')}
      ${switchRow('c-ativa', 'Ativa', c.ativa)}
      <div class="btn-row">${novo ? '' : `<button class="btn danger" data-act="apagar" type="button" style="flex:0 0 ${confirmDel ? '46%' : '30%'}">${confirmDel ? 'Toque p/ confirmar' : 'Apagar'}</button>`}<button class="btn" data-act="salvar" type="button">Salvar</button></div>`;
    const snap = body => { c = { ...c, nome: $('#c-nome', body).value, tipo: $('#c-tipo', body).value, instituicao: $('#c-inst', body).value, data_saldo_inicial: $('#c-data', body).value, saldo_inicial: $('#c-saldo', body).value, incluir_no_total: isOn(body, 'c-total'), ativa: isOn(body, 'c-ativa') }; };
    const draw = body => {
      body.innerHTML = html(); bindSwitches(body);
      const inp = $('#c-logo', body);
      if (inp) inp.addEventListener('change', async () => {
        const f = inp.files[0]; if (!f || !/^image\//.test(f.type)) return;
        snap(body); logoEnv = true; draw(body);
        try { const b = await comprimirLogo(f); logoP = await api.figurinha.upload(b, 'logos'); S.figUrl = S.figUrl || {}; S.figUrl[logoP] = { u: URL.createObjectURL(b), exp: Date.now() + 50 * 60e3 }; }
        catch (e) { toast('Erro na foto: ' + e.message); }
        logoEnv = false; draw(body);
      });
    };
    const gravarLogo = async id => {
      if (!id || ((S.logos || {})[id] || null) === logoP) return;
      S.logos = { ...(S.logos || {}) }; if (logoP) S.logos[id] = logoP; else delete S.logos[id];
      try { await api.meta.set('logos', S.logos); } catch (e) { toast('Logo não salvo: ' + e.message); }
    };
    openSheet('', body => {
      draw(body);
      body.onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.icone) { snap(body); icone = t.dataset.icone; draw(body); return; }
        if (t.dataset.cor) { snap(body); cor = t.dataset.cor; draw(body); return; }
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.act === 'sem-logo') { snap(body); logoP = null; draw(body); return; }
        if (t.dataset.act === 'apagar') {
          if (!confirmDel) { snap(body); confirmDel = true; draw(body); return; }
          try { await api.contas.remove(c.id); closeSheet(); toast('Conta apagada'); await refresh(); }
          catch (e) { toast(/foreign key|violates/i.test(e.message) ? 'Essa conta tem lançamentos ou fixas. Desative em vez de apagar.' : 'Erro: ' + e.message); }
          return;
        }
        if (t.dataset.act === 'salvar') {
          snap(body);
          const saldo = c.saldo_inicial === '' ? 0 : parseMoney(c.saldo_inicial);
          if (!c.nome.trim()) return toast('Dê um nome para a conta');
          if (isNaN(saldo)) return toast('Saldo inválido');
          const payload = { nome: c.nome.trim(), tipo: c.tipo, instituicao: c.instituicao.trim() || null, cor, icone, saldo_inicial: saldo, data_saldo_inicial: c.data_saldo_inicial || hoje(), incluir_no_total: c.incluir_no_total, ativa: c.ativa };
          if (!novo) payload.id = c.id; else payload.ordem = S.contas.length;
          try { const r = await api.contas.save(payload); await gravarLogo(novo ? r && r.id : c.id); closeSheet(); toast(novo ? 'Conta criada' : 'Conta atualizada'); await refresh(); }
          catch (e) { toast('Erro: ' + e.message); }
        }
      };
    });
  }

  // =====================================================================
  // Formulário de categoria
  // =====================================================================
  function abrirCategoria(c, paiId) {
    const novo = !c;
    const pai = paiId ? S.cats.find(x => x.id === paiId) : (c && c.pai_id ? S.cats.find(x => x.id === c.pai_id) : null);
    c = c || { nome: '', tipo: pai ? pai.tipo : 'despesa', cor: pai ? pai.cor : CORES[0], icone: pai ? pai.icone : '🏷️', ativa: true, pai_id: paiId || null };
    let cor = c.cor, tipo = c.tipo, confirmDel = false;
    const html = () => `
      <h2><span>${novo ? (pai ? `Nova subcategoria de ${esc(pai.nome)}` : 'Nova categoria') : (pai ? `Subcategoria de ${esc(pai.nome)}` : 'Editar categoria')}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="grid2" style="grid-template-columns:80px 1fr"><div><div class="field-label">Ícone</div><input class="input" id="k-icone" value="${esc(c.icone)}" maxlength="4" style="text-align:center;font-size:20px"></div>
        <div><div class="field-label">Nome</div><input class="input" id="k-nome" value="${esc(c.nome)}" placeholder="Nome"></div></div>
      ${pai ? '' : `<div class="field-label">Tipo</div><div class="seg">${[['despesa', 'Despesa'], ['receita', 'Receita'], ['neutro', 'Não é gasto']].map(([k, n]) => `<button class="${k} ${tipo === k ? 'on' : ''}" data-tipo="${k}" type="button">${n}</button>`).join('')}</div>
      <div class="field-label">Cor</div><div class="swatches">${CORES.map(k => `<button class="swatch ${cor === k ? 'on' : ''}" data-cor="${k}" type="button" style="background:${k}"></button>`).join('')}</div>`}
      ${switchRow('k-ativa', 'Ativa', c.ativa, 'Inativa some da tela de lançar, mas o histórico fica')}
      <div class="btn-row">${novo ? '' : `<button class="btn danger" data-act="apagar" type="button" style="flex:0 0 ${confirmDel ? '46%' : '30%'}">${confirmDel ? 'Toque p/ confirmar' : 'Apagar'}</button>`}<button class="btn" data-act="salvar" type="button">Salvar</button></div>
      ${novo ? '' : '<div class="muted" style="font-size:12.5px;margin-top:10px">Apagar deixa os lançamentos dela como “A classificar”. Prefira desativar.</div>'}`;
    const snap = body => { c = { ...c, nome: $('#k-nome', body).value, icone: $('#k-icone', body).value, ativa: isOn(body, 'k-ativa') }; };
    const draw = body => { body.innerHTML = html(); bindSwitches(body); };
    openSheet('', body => {
      draw(body);
      body.onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.tipo) { snap(body); tipo = t.dataset.tipo; draw(body); return; }
        if (t.dataset.cor) { snap(body); cor = t.dataset.cor; draw(body); return; }
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.act === 'apagar') {
          if (!confirmDel) { snap(body); confirmDel = true; draw(body); return; }
          try { await api.cats.remove(c.id); closeSheet(); toast('Categoria apagada'); await refresh(); } catch (e) { toast('Erro: ' + e.message); }
          return;
        }
        if (t.dataset.act === 'salvar') {
          snap(body);
          if (!c.nome.trim()) return toast('Dê um nome');
          const payload = { nome: c.nome.trim(), icone: c.icone.trim() || '🏷️', ativa: c.ativa, tipo: pai ? pai.tipo : tipo, cor: pai ? pai.cor : cor, pai_id: pai ? pai.id : null };
          if (!novo) payload.id = c.id;
          else payload.ordem = S.cats.filter(x => (x.pai_id || null) === payload.pai_id).length + 1;
          try {
            await api.cats.save(payload);
            if (!pai && !novo) for (const s of S.cats.filter(x => x.pai_id === c.id && (x.tipo !== payload.tipo || x.cor !== payload.cor))) await api.cats.save({ id: s.id, tipo: payload.tipo, cor: payload.cor });
            closeSheet(); toast(novo ? 'Categoria criada' : 'Categoria atualizada'); await refresh();
          } catch (e) { toast(/duplicate|unique/i.test(e.message) ? 'Já existe uma com esse nome' : 'Erro: ' + e.message); }
        }
      };
    });
  }

  // =====================================================================
  // Escolher categoria para filtrar
  // =====================================================================
  function escolherCategoria() {
    const tops = S.cats.filter(c => !c.pai_id);
    const totMes = {};
    (usoDoMes(S.mes) || []).forEach(l => { const t = topCat(catMap()[l.categoria_id]); if (t && l.tipo !== 'transferencia') totMes[t.id] = (totMes[t.id] || 0) + +l.valor; });
    openSheet(`<h2><span>Ver por categoria</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="muted" style="font-size:13px;margin-bottom:8px">${Object.keys(totMes).length ? `Valores de ${nomeMes(S.mes)}. ` : ''}Toque na categoria ou numa subcategoria.</div>
      <div class="catlist">${tops.map(t => { const subs = S.cats.filter(c => c.pai_id === t.id); return `<div class="grp"><button class="grp-h" data-cat="${t.id}" style="width:100%;justify-content:space-between"><span>${esc(t.icone)} ${esc(t.nome)}</span><span class="num muted" style="font-weight:600">${totMes[t.id] ? fmt(totMes[t.id]) : ''}</span></button>${subs.length ? `<div class="subs">${subs.map(c => `<button class="chip" data-cat="${c.id}">${esc(c.nome)}</button>`).join('')}</div>` : ''}</div>`; }).join('')}</div>`, body => {
      body.onclick = ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.cat) { closeSheet(true); verCategoria(t.dataset.cat); }
      };
    });
  }
  function verCategoria(id) { abrirDetalhe('cat', id); }
  function verCategoriaLista(id) {
    S.filtroCat = id; S.filtro = 'todos'; S.busca = ''; S.buscaRes = null;
    if (S.view !== 'lancamentos' && S.view !== 'porcat') { S.mes = mesDe(hoje()); S.lancMes = S.atual; }
    go('lancamentos');
  }

  // =====================================================================
  // POR CATEGORIA: entradas e saídas do mês, pago x previsto
  // =====================================================================
  function resumoPorCategoria(lista) {
    const m = catMap(), ids = obraIds(), obraModo = S.caixa === 'obra';
    const grupos = { receita: {}, despesa: {} };
    lista.forEach(l => {
      if (l.tipo === 'transferencia' || !noCaixa(l, ids)) return;
      if (!obraModo && isNeutro(l, m)) return;
      const c = m[l.categoria_id];
      let key, nome, icone, cor, catId;
      if (obraModo) {
        const sub = c && c.pai_id ? c : null;
        key = sub ? sub.id : 'd:' + (l.descricao || 'Sem descrição').trim().toLowerCase();
        nome = sub ? sub.nome : (l.descricao || 'Sem descrição').trim(); icone = '🏗️'; cor = '#eab308'; catId = sub ? sub.id : null;
      } else {
        const t = topCat(c, m);
        key = t ? t.id : '_'; nome = t ? t.nome : 'A classificar'; icone = t ? t.icone : '❓'; cor = t ? t.cor : '#94a3b8'; catId = t ? t.id : null;
      }
      const g = grupos[l.tipo][key] || (grupos[l.tipo][key] = { key: l.tipo + ':' + key, nome, icone, cor, catId, pago: 0, prev: 0, n: 0, itens: [] });
      if (l.pago) g.pago += +l.valor; else g.prev += +l.valor;
      g.n++; g.itens.push(l);
    });
    const arr = o => Object.values(o).sort((a, b) => (b.pago + b.prev) - (a.pago + a.prev));
    const soma = (a, k) => a.reduce((t, g) => t + g[k], 0);
    const rec = arr(grupos.receita), desp = arr(grupos.despesa);
    return { rec, desp, recPago: soma(rec, 'pago'), recPrev: soma(rec, 'prev'), despPago: soma(desp, 'pago'), despPrev: soma(desp, 'prev') };
  }

  function linhasCategoria(arr, tipo, expansivel) {
    if (!arr.length) return `<div class="empty" style="padding:16px">Nada ${tipo === 'receita' ? 'a receber' : 'a pagar'} neste mês.</div>`;
    const max = Math.max(...arr.map(g => g.pago + g.prev)) || 1;
    const prevTxt = tipo === 'receita' ? 'a receber' : 'a pagar';
    const m = catMap(), cm = contaMap();
    return arr.map(g => {
      const tot = g.pago + g.prev;
      const aberto = expansivel && S.expand && S.expand.has(g.key);
      const attrs = expansivel && g.itens ? `role="button" data-action="expandir" data-k="${esc(g.key)}"` : '';
      const lista = aberto ? `<div class="cat-itens"><div class="list">${g.itens.map(l => itemLanc(l, { m, cm, showDate: true })).join('')}</div>${g.catId ? `<button class="linkbtn" data-action="ver-cat" data-id="${g.catId}" style="margin:8px 4px 4px">Abrir ${esc(g.nome)} com subcategorias →</button>` : ''}</div>` : '';
      return `<div class="bar-row ${attrs ? 'click' : ''}" ${attrs}><div style="font-size:19px">${esc(g.icone)}</div>
        <div><div class="n"><span>${esc(g.nome)}</span><span>${g.n} lanç. ${expansivel ? (aberto ? '▴' : '▾') : ''}</span></div>
          <div class="bar duo"><i style="width:${(g.pago / max * 100).toFixed(1)}%;background:${g.cor}"></i><i style="width:${(g.prev / max * 100).toFixed(1)}%;background:${hexA(g.cor, .35)}"></i></div>
          <div class="sub-vals">${g.pago ? `<span>${tipo === 'receita' ? 'recebido' : 'pago'} ${fmt(g.pago)}</span>` : ''}${g.prev ? `<span class="prev">${prevTxt} ${fmt(g.prev)}</span>` : ''}</div></div>
        <div class="num" style="font-weight:700;font-size:14px;${tipo === 'receita' ? 'color:var(--green)' : ''}">${fmt(tot)}</div></div>${lista}`;
    }).join('');
  }

  // Grupos (como no Pierre): mapa fixo de categoria-mãe -> grupo, pelo nome
  const GRUPOS = [
    ['Moradia', '🏠', '#6366f1', /moradia|telecom/i],
    ['Finanças', '💰', '#22c55e', /d[íi]vida|imposto|cons[óo]rcio|seguro|finan|investim/i],
    ['Diversão', '🎉', '#ec4899', /lazer|divers|entreten|aposta/i],
    ['Comida', '🍽️', '#ef4444', /aliment|comida/i],
    ['Compras e assinaturas', '🛍️', '#a855f7', /compra|digita|educa|cuidado/i],
    ['Transporte', '🚗', '#f59e0b', /transport/i],
    ['Saúde', '💚', '#10b981', /sa[úu]de/i],
    ['Pessoas', '👨‍👩‍👧', '#f97316', /pessoa|fam[íi]lia/i],
    ['Obra', '🏗️', '#eab308', /obra/i]
  ];
  const grupoDe = top => { const g = top && GRUPOS.find(x => x[3].test(top.nome)); return g ? { nome: g[0], icone: g[1], cor: g[2] } : { nome: 'Outros', icone: '📦', cor: '#94a3b8' }; };

  const FAT_ANT = '_fat';
  // duas categorias com a mesma cor se confundem no gráfico: a segunda ganha outra, sempre a mesma (o cadastro não muda)
  function corCat(t) {
    if (!t) return '#94a3b8';
    if (S._corBase !== S.cats) {
      const usadas = new Set(S.cats.filter(c => !c.pai_id).map(c => (c.cor || '').toLowerCase())), vistas = new Set(), livres = ['#14b8a6', '#84cc16', '#d946ef', '#b45309', '#2563eb', '#fb7185'].filter(x => !usadas.has(x)), out = {}, padrao = c => CATEGORIAS_PADRAO.some(p => p[0] === c.nome) ? 0 : 1; // as categorias padrão ficam com a cor de sempre
      S.cats.filter(c => !c.pai_id).sort((a, b) => padrao(a) - padrao(b)).forEach(c => { const k = (c.cor || '#64748b').toLowerCase(); out[c.id] = vistas.has(k) && livres.length ? livres.shift() : k; vistas.add(k); });
      S._cores = out; S._corBase = S.cats;
    }
    return S._cores[t.id] || t.cor || '#64748b';
  }

  // agrega o mês: nível 1 (categoria-mãe ou grupo) com nível 2 (subcategoria ou categoria)
  function agregarCategorias(lista, tipo, modo, opts = {}) {
    const m = catMap(), ids = obraIds(), obraModo = S.caixa === 'obra';
    const incluiObra = opts.soObra || S.caixa === 'tudo';
    const out = {};
    lista.forEach(l => {
      if (l.tipo !== tipo || isAjuste(l)) return;
      if (opts.soObra ? !isObra(l, ids) : !noCaixa(l, ids)) return;
      const fatAnt = !obraModo && !opts.soObra && tipo === 'despesa' && !isObra(l, ids) && (l.etiquetas || []).includes('fatura-paga'); // fatura antiga lançada inteira: é gasto, mas sem saber em quê
      if (!obraModo && !fatAnt && isNeutro(l, m) && !(incluiObra && isObra(l, ids))) return;
      const c = fatAnt ? null : m[l.categoria_id], t = topCat(c, m);
      let k1, n1, i1, c1, kind1, id1, k2, n2, i2, kind2, id2;
      if (fatAnt) { k1 = k2 = FAT_ANT; n1 = 'Fatura sem detalhe'; n2 = 'Cartão pago em um valor só'; i1 = i2 = '💳'; c1 = '#8d6e63'; kind1 = kind2 = id1 = id2 = null; }
      else if (modo === 'grupos' && tipo === 'despesa') {
        const g = grupoDe(t);
        k1 = 'g:' + g.nome; n1 = g.nome; i1 = g.icone; c1 = g.cor; kind1 = 'grupo'; id1 = g.nome;
        k2 = t ? t.id : '_'; n2 = t ? t.nome : 'A classificar'; i2 = t ? t.icone : '❓'; kind2 = t ? 'cat' : null; id2 = t ? t.id : null;
      } else {
        k1 = t ? t.id : '_'; n1 = t ? t.nome : 'A classificar'; i1 = t ? t.icone : '❓'; c1 = corCat(t); kind1 = t ? 'cat' : null; id1 = t ? t.id : null;
        const sub = c && c.pai_id ? c : null;
        k2 = sub ? sub.id : (t ? 'geral' : '_'); n2 = sub ? sub.nome : (t ? 'Geral' : 'Sem categoria'); i2 = sub ? (sub.icone || i1) : i1; kind2 = sub ? 'cat' : null; id2 = sub ? sub.id : null;
      }
      const g = out[k1] || (out[k1] = { key: tipo + ':' + modo + ':' + k1, nome: n1, icone: i1, cor: c1, kind: kind1, id: id1, pago: 0, prev: 0, subs: {} });
      const v = +l.valor;
      l.pago ? g.pago += v : g.prev += v;
      const sb = g.subs[k2] || (g.subs[k2] = { nome: n2, icone: i2, kind: kind2, id: id2, tot: 0, prev: 0 });
      sb.tot += v; if (!l.pago) sb.prev += v;
    });
    const arr = Object.values(out).map(g => ({ ...g, tot: g.pago + g.prev, subs: Object.values(g.subs).sort((x, y) => y.tot - x.tot) })).sort((x, y) => y.tot - x.tot);
    return { arr, tot: arr.reduce((t, g) => t + g.tot, 0), prev: arr.reduce((t, g) => t + g.prev, 0) };
  }

  const pct = (v, tot) => { if (!tot) return '0%'; const p = v / tot * 100; return (p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1).replace('.', ',').replace(',0', '') : p.toFixed(2).replace('.', ',')) + '%'; };
  const fmtCompacto = v => v >= 10000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : fmt(v);

  // ---------- gráficos de categoria (v2.46) ----------
  // junta as fatias pequenas em "Outras" para o desenho continuar legível
  function fatiasDe(arr, max = 7) {
    const xs = arr.filter(g => g.tot > 0.004);
    if (xs.length <= max) return xs;
    const resto = xs.slice(max - 1);
    return [...xs.slice(0, max - 1), { key: '_outras', nome: 'Outras', icone: '•••', cor: '#8b93a1', tot: resto.reduce((t, g) => t + g.tot, 0), n: resto.length }];
  }
  // rosca tocável: uma fatia por categoria; tocar mostra o valor no meio. g = de qual tela é a escolha (S.fatia[g])
  function rosca(arr, g, rotulo, extra = '', legenda = true) {
    const fs = fatiasDe(arr), tot = fs.reduce((t, x) => t + x.tot, 0), sel = fs.find(x => x.key === (S.fatia || {})[g]);
    const r = 80, C = 2 * Math.PI * r, gap = fs.length > 1 ? 2.5 : 0; let off = 0, segs = '', emo = '';
    fs.forEach(x => {
      const p = x.tot / tot, len = Math.max(p * C - gap, 1.2), ang = (off / C + p / 2) * 2 * Math.PI - Math.PI / 2, ap = sel && sel !== x;
      segs += `<circle r="${r}" cx="100" cy="100" fill="none" stroke="${x.cor}" stroke-width="${sel === x ? 36 : 32}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" ${ap ? 'opacity=".35"' : ''} data-action="fatia" data-g="${g}" data-k="${esc(x.key)}"><title>${esc(x.nome)}: ${fmt(x.tot)} (${pct(x.tot, tot)})</title></circle>`;
      if (p >= .07) emo += `<text x="${(100 + r * Math.cos(ang)).toFixed(1)}" y="${(100 + r * Math.sin(ang)).toFixed(1)}" ${ap ? 'opacity=".45"' : ''}>${esc(x.icone)}</text>`;
      off += p * C;
    });
    if (!tot) segs = `<circle r="${r}" cx="100" cy="100" fill="none" stroke="var(--card-2)" stroke-width="32"/>`;
    const meio = sel ? `<div class="ro-n">${esc(sel.nome)}</div><div class="num ring-v">${fmtCompacto(sel.tot)}</div><div class="muted">${pct(sel.tot, tot)}${sel.n && sel.key === '_outras' ? ` · ${sel.n} categorias` : ''}</div>`
      : `<div class="num ring-v">${fmtCompacto(tot)}</div><div class="muted">${rotulo}</div>${extra ? `<div class="faint ring-p">${extra}</div>` : ''}`;
    return `<div class="ring-wrap ro"><svg viewBox="0 0 200 200" class="anel" role="group" aria-label="${esc(rotulo)}"><g transform="rotate(-90 100 100)">${segs}</g><g class="ro-e" aria-hidden="true">${emo}</g></svg><div class="ring-c" aria-live="polite">${meio}</div></div>
      ${!legenda ? '' : `<div class="ro-leg">${fs.map(x => `<button class="${sel === x ? 'on' : ''}" aria-pressed="${sel === x}" data-action="fatia" data-g="${g}" data-k="${esc(x.key)}"><i style="background:${x.cor}"></i><span>${esc(x.nome)}</span><b class="num">${pct(x.tot, tot)}</b></button>`).join('')}</div>`}`;
  }
  // os 7 meses até "ate", pela data do gasto; lê 2 a mais porque a compra do fim do mês só aparece nas próximas faturas; busca mês a mês porque o banco devolve no máximo 1.000 linhas por vez
  async function carregarHist(ate) {
    if (S.pcHist && S.pcHist.ate === ate) return S.pcHist.p;
    const H = S.pcHist = { ate, lista: null };
    H.p = (async () => {
      try { H.lista = (await Promise.all(Array.from({ length: 9 }, (_, i) => { const { ini, fim } = mesRange(addMeses(ate, i - 6)); return api.lanc.range(ini, fim); }))).flat().map(comUso); }
      catch (e) { H.lista = []; toast('Erro ao carregar: ' + e.message); }
      return H.lista;
    })();
    return H.p;
  }
  const histAte = () => { const h = mesDe(hoje()); return S.mes > h || S.mes < addMeses(h, -6) ? S.mes : h; };
  const mesesHist = ate => Array.from({ length: 7 }, (_, i) => addMeses(ate, i - 6));
  // tira os meses vazios do começo (antes de a pessoa usar o app)
  const semVazios = (ms, tem) => { const i = ms.findIndex(tem); return i < 0 ? ms.slice(-1) : ms.slice(Math.min(i, ms.length - 1)); };
  const fmtCol = v => v < 0.005 ? '–' : DIN + (v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(Math.round(v)));
  // colunas por mês, empilhadas por partes [{cor, v, nome}]; tocar troca o mês
  function colunas(ms, partes, sel, media) {
    const tot = Object.fromEntries(ms.map(m => [m, partes(m).reduce((t, p) => t + p.v, 0)])), mx = Math.max(...Object.values(tot), media || 0, 1);
    return `<div class="co" style="grid-template-columns:repeat(${ms.length},minmax(0,1fr))">${media ? `<div class="co-md" style="bottom:${(24 + media / mx * 150).toFixed(1)}px"></div>` : ''}
      ${ms.map(m => `<button class="co-c ${m === sel ? 'on' : ''}" data-action="det-mes" data-m="${m}" aria-pressed="${m === sel}" aria-label="${nomeMes(m)}: ${fmt(tot[m])}"><em class="num">${fmtCol(tot[m])}</em><span class="co-p" style="height:${(tot[m] / mx * 150).toFixed(1)}px">${partes(m).filter(p => p.v > 0.004).map(p => `<i style="flex:${p.v.toFixed(2)};background:${p.cor}" title="${esc(p.nome)}: ${fmt(p.v)}"></i>`).join('')}</span><b>${MESES[+m.slice(5) - 1].slice(0, 3)}</b></button>`).join('')}</div>`;
  }
  // os até 3 meses anteriores ao escolhido em que o app já era usado (mês sem gasto na categoria conta como zero)
  const antesDe = (ms, sel, usado) => ms.filter(m => m < sel && usado(m)).slice(-3);
  // nome do lugar sem o que o banco e o app põem em volta ("Cartão Platinum: Tiptop Bar (2/3)" → "Tiptop Bar")
  const lugarDe = l => { const n = String(l.descricao || '').replace(/^cart[aã]o [^:]{2,20}:\s*/i, '').replace(/^(compra )?(no )?(d[eé]bito|cr[eé]dito)\s*-?\s*/i, '').replace(/\s*\([^)]*\)\s*$/g, '').replace(/\s+(parcela\s*)?\d{1,2}\s*\/\s*\d{1,2}$/i, '').trim(); return /[a-zà-ú]/.test(n) ? n : n.split(' ').map((w, i) => i && /^(DE|DO|DA|DOS|DAS|E)$/.test(w) ? w.toLowerCase() : w[0] ? w[0] + w.slice(1).toLowerCase() : w).join(' '); };
  function lugares(lista) {
    const m = catMap(), g = {};
    lista.forEach(l => { const n = lugarDe(l) || catLabel(l.categoria_id, m), k = semAcento(n), x = g[k] || (g[k] = { nome: n, v: 0, n: 0 }); x.v += +l.valor; x.n++; });
    return Object.values(g).sort((a, b) => b.v - a.v);
  }
  // ranking em barras deitadas: [{nome, v, det, icone, attrs}]
  function barrasH(xs, cor) {
    const mx = Math.max(...xs.map(x => x.v), 1);
    return `<div class="bh">${xs.map(x => `<${x.attrs ? 'button' : 'div'} class="bh-l" ${x.attrs || ''}><span class="bh-t"><span>${x.icone ? esc(x.icone) + ' ' : ''}${esc(x.nome)}${x.det ? ` <small>${x.det}</small>` : ''}</span><b class="num">${fmt(x.v)}</b></span><span class="bh-b"><i style="width:${Math.max(x.v / mx * 100, 1.5).toFixed(1)}%;background:${cor}"></i></span></${x.attrs ? 'button' : 'div'}>`).join('')}</div>`;
  }
  const vezes = n => `${n} ${n === 1 ? 'vez' : 'vezes'}`;

  // mês a mês: tudo empilhado, ou só a categoria tocada na rosca
  function graficoMeses(ms, A, arr, sel, tipo) {
    const f = (S.fatia || {}).pc, foco = f && f !== '_outras' && arr.find(g => g.key === f), val = m => (foco ? ((A[m].arr.find(g => g.key === foco.key) || {}).tot || 0) : A[m].tot);
    const soma = {}; ms.forEach(m => A[m].arr.forEach(g => { const x = soma[g.key] || (soma[g.key] = { key: g.key, nome: g.nome, cor: g.cor, tot: 0 }); x.tot += g.tot; }));
    const top = Object.values(soma).sort((a, b) => b.tot - a.tot).slice(0, 5), ks = new Set(top.map(x => x.key));
    const partes = m => foco ? [{ cor: foco.cor, v: val(m), nome: foco.nome }]
      : [{ cor: '#8b93a1', nome: 'Outras', v: A[m].arr.filter(g => !ks.has(g.key)).reduce((t, g) => t + g.tot, 0) }, ...[...top].reverse().map(t => ({ cor: t.cor, nome: t.nome, v: (A[m].arr.find(g => g.key === t.key) || {}).tot || 0 }))];
    const ant = antesDe(ms, sel, m => A[m].tot > 0.004), md = ant.length ? ant.reduce((t, m) => t + val(m), 0) / ant.length : 0, d = val(sel) - md, nm = nomeMes(sel).split(' ')[0];
    const frase = !md ? 'Ainda não há meses anteriores para comparar.' : `${nm.replace(/^./, c => c.toUpperCase())} está <b>${fmt(Math.abs(d))} ${d >= 0 ? 'acima' : 'abaixo'}</b> do normal (média de ${fmt(md)}).`;
    return `<div class="section-title">${foco ? `${esc(foco.icone)} ${esc(foco.nome)}, mês a mês` : 'Mês a mês'}</div><div class="card gr">
      <div class="gr-f">${frase}</div>${colunas(ms, partes, sel, md)}
      <div class="gr-leg">${foco ? `<button class="linkbtn" data-action="fatia" data-g="pc" data-k="${esc(foco.key)}">Ver todas as categorias</button>` : `${top.map(t => `<span><i style="background:${t.cor}"></i>${esc(t.nome)}</span>`).join('')}${Object.keys(soma).length > 5 ? '<span><i style="background:#8b93a1"></i>Outras</span>' : ''}`}${md ? '<span><i class="md"></i>média</span>' : ''}</div></div>`;
  }
  // o que subiu e o que desceu contra a média dos meses anteriores
  function graficoMudou(ms, A, sel) {
    const ant = antesDe(ms, sel, m => A[m].tot > 0.004); if (!ant.length) return '';
    const x = {}; [sel, ...ant].forEach(m => A[m].arr.forEach(g => { if (g.kind) x[g.key] = x[g.key] || { ...g, v: 0, md: 0 }; }));
    Object.values(x).forEach(g => { g.v = (A[sel].arr.find(y => y.key === g.key) || {}).tot || 0; g.md = ant.reduce((t, m) => t + ((A[m].arr.find(y => y.key === g.key) || {}).tot || 0), 0) / ant.length; g.d = g.v - g.md; });
    const xs = Object.values(x).filter(g => Math.abs(g.d) >= 20), up = xs.filter(g => g.d > 0).sort((a, b) => b.d - a.d).slice(0, 4), dn = xs.filter(g => g.d < 0).sort((a, b) => a.d - b.d).slice(0, 4);
    if (!up.length && !dn.length) return '';
    const mx = Math.max(...[...up, ...dn].map(g => Math.abs(g.d))), aberto = sel >= mesDe(hoje());
    const lin = g => `<button class="mu-l" data-action="abrir-det" data-kind="${g.kind}" data-id="${esc(g.id)}"><span class="mu-n"><i>${esc(g.icone)}</i><span>${esc(g.nome)}</span></span><span class="mu-b"><i class="${g.d > 0 ? 'up' : 'dn'}" style="width:${(Math.abs(g.d) / mx * 50).toFixed(1)}%"></i></span><b class="num">${g.d > 0 ? '+' : '−'} ${fmt(Math.abs(g.d))}</b></button>`;
    const semDet = [sel, ...ant].some(m => A[m].arr.some(g => g.key.endsWith(':' + FAT_ANT)));
    return `<div class="section-title">O que mudou</div><div class="card gr"><div class="gr-f">Comparado com a média ${ant.length > 1 ? `dos ${ant.length} meses anteriores` : 'do mês anterior'}${aberto ? '. O mês ainda não acabou, então o que está abaixo pode subir' : ''}.</div>
      <div class="mu-h" aria-hidden="true"><span></span><span><em>gastou menos</em><em>gastou mais</em></span><span></span></div>${up.map(lin).join('')}${dn.map(lin).join('')}
      ${semDet ? '<div class="faint gr-nota">Nos meses em que a fatura do cartão foi lançada em um valor só (“Fatura sem detalhe”), não dá para saber a categoria. Por isso esta comparação ainda é aproximada.</div>' : ''}</div>`;
  }
  // o gasto conta no mês da compra; este aviso diz quanto dele ainda vai sair da conta, e quando
  function naFatura(xs) {
    const ab = xs.filter(l => l._o && !l._o.pago); if (!ab.length) return '';
    const ks = [...new Set(ab.map(l => mesDe(l.venc)))].sort().map(k => nomeMes(k).split(' ')[0]), tot = ab.reduce((t, l) => t + +l.valor, 0);
    return `<button class="px" data-go="cartoes"><span>💳</span><span><b>${fmt(tot)} ainda ${ab.length > 1 ? 'vão' : 'vai'} sair da conta</b><small>${ks.length > 1 ? `Nas faturas de ${ks.slice(0, -1).join(', ')} e ${ks[ks.length - 1]}` : `Na fatura de ${ks[0]}`}. O gasto já está contado aqui.</small></span><em>Ver ›</em></button>`;
  }
  // diversão: quanto foi, como vem vindo e cada saída, no dia em que aconteceu
  function graficoDiversao(ms, lista, sel, totMes) {
    const m = catMap(), ids = obraIds(), t = S.cats.find(c => !c.pai_id && ehDiversao(c, m)); if (!t) return '';
    const xs = lista.filter(l => l.tipo === 'despesa' && !isAjuste(l) && noCaixa(l, ids) && ehDiversao(m[l.categoria_id], m)), nm = k => nomeMes(k).split(' ')[0];
    const val = k => xs.filter(l => mesDe(l.data) === k).reduce((s, l) => s + +l.valor, 0), v = val(sel), p = totMes ? v / totMes * 100 : 0, cor = corCat(t);
    if (!xs.length) return `<div class="section-title">🎉 Diversão</div><div class="card gr"><div class="gr-f">Nada em ${esc(t.nome)} ainda. Bares, passeios e viagens lançados nessa categoria aparecem aqui.</div></div>`;
    const ate = [hoje(), mesRange(sel).fim].sort()[1], idas = xs.filter(l => l.data <= ate).sort((x, y) => y.data.localeCompare(x.data)), vis = S.dvTodas ? idas : idas.slice(0, 5);
    const linha = l => { const k = mesDe(l.data), v2 = catVisual(l.categoria_id, m), fora = k !== sel;
      return `<button class="dv-l" data-action="${fora ? 'ir-mes' : 'abrir-det'}" data-m="${k}" data-kind="cat" data-id="${esc(l.categoria_id)}"><span class="dv-i" style="background:${hexA(cor, .2)}">${esc(v2.icone)}</span><span class="dv-m"><b>${esc(lugarDe(l) || v2.nome || 'Diversão')}</b><small>${fmtCurto(l.data)}${l._o && !l._o.pago ? ` · <u>sai na fatura de ${fmtCurto(l.venc)}</u>` : ''}</small></span><b class="num">${fmt(+l.valor)}</b></button>`; };
    return `<div class="section-title">🎉 Diversão</div><div class="card gr dv" style="--dv:${cor}"><div class="dv-top"><small>Em ${nm(sel)}</small><div class="dv-v num">${fmt(v)}</div>
      <div>${v ? `De cada R$ 100 gastos, <b>R$ ${p < 1 ? 'menos de 1' : Math.round(p)}</b> ${Math.round(p) <= 1 ? 'foi' : 'foram'} para se divertir.` : 'Nenhuma saída contada neste mês.'}</div></div>
      ${naFatura(xs.filter(l => mesDe(l.data) === sel))}
      ${ms.length > 1 ? colunas(ms, k => [{ cor, v: val(k), nome: 'Diversão' }], sel, 0) : ''}
      <div class="field-label" style="margin-top:16px">Suas últimas saídas</div>${vis.map(linha).join('')}
      ${idas.length > 5 ? `<button class="verdet" data-action="dv-todas">${S.dvTodas ? 'Mostrar menos' : `Mostrar as ${idas.length}`}</button>` : ''}
      <button class="btn ghost" data-action="abrir-det" data-kind="cat" data-id="${t.id}" style="margin-top:10px">Abrir Diversão</button></div>`;
  }

  // cartão grande do Painel: para onde o dinheiro foi, só com desenho e porcentagem (o valor aparece ao tocar)
  function cardOnde() {
    const R = agregarCategorias(S.usoAtual || [], 'despesa', 'cats'), fs = fatiasDe(R.arr, 6), r = 40, C = 2 * Math.PI * r; let off = 0;
    if (!R.tot) return `<button class="pq" data-action="ver-cat" data-id=""><span class="pq-t">📊 Para onde vai o dinheiro</span><small>Os gastos do mês aparecem aqui por categoria.</small></button>`;
    const segs = fs.map(x => { const L = x.tot / R.tot * C, el = `<circle r="${r}" cx="50" cy="50" fill="none" stroke="${x.cor}" stroke-width="18" stroke-dasharray="${Math.max(L - 1.6, .8).toFixed(2)} ${(C - Math.max(L - 1.6, .8)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off += L; return el; }).join('');
    const top = R.arr.filter(x => x.tot > 0.004).slice(0, 4);
    return `<button class="pq" data-action="ver-cat" data-id=""><span class="pq-t">📊 Para onde vai o dinheiro</span>
      <span class="pq-c"><span class="pq-r"><svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)">${segs}</g></svg><i>${esc(top[0].icone)}</i></span>
      <span class="pq-l">${top.map(x => `<span><i style="background:${x.cor}">${esc(x.icone)}</i><span>${esc(x.nome)}</span><b class="num">${pct(x.tot, R.tot)}</b></span>`).join('')}</span></span>
      <span class="pq-b">Ver todas as categorias ›</span></button>`;
  }

  // categorias em figurinhas: uma por categoria, toque abre
  function figCats(arr, tot, cmp, tipo) {
    return `<div class="fg">${arr.map(g => {
      const d = cmp && cmp(g), at = g.kind ? `data-action="abrir-det" data-kind="${g.kind}" data-id="${esc(g.id)}"` : '', T = at ? 'button' : 'div';
      const st = d == null || Math.abs(d) < 20 ? '' : `<small class="${(d > 0) === (tipo === 'receita') ? 'ok' : 'bad'}">${d > 0 ? '▲' : '▼'} R$ ${Math.round(Math.abs(d)).toLocaleString('pt-BR')} ${d > 0 ? 'a mais' : 'a menos'}</small>`;
      return `<${T} class="fg-c" ${at} style="--c:${g.cor}"><span class="fg-h"><i>${esc(g.icone)}</i><em class="num">${pct(g.tot, tot)}</em></span><span class="fg-n">${esc(g.nome)}</span><b class="num">${fmt(g.tot)}</b><span class="fg-b"><i style="width:${Math.max(g.tot / (tot || 1) * 100, 2).toFixed(1)}%"></i></span>${g.prev ? `<small>${fmt(g.prev)} ${tipo === 'receita' ? 'a receber' : 'a pagar'}</small>` : st}</${T}>`; }).join('')}</div>`;
  }

  function viewPorCategoria() {
    const tipo = S.pcTipo || 'despesa';
    const modo = tipo === 'receita' ? 'cats' : (S.pcModo || 'cats');
    const U = usoDoMes(S.mes), lm = U || [], R = agregarCategorias(lm, tipo, modo);
    // Pessoal: o Caixa da obra aparece à parte (não soma no gasto pessoal)
    const O = S.caixa === 'pessoal' ? agregarCategorias(lm, tipo, 'cats', { soObra: true }) : null;
    const obraCards = !jeitoNovo() && O && O.arr.length ? `<div class="section-title">${esc(CX())} · fora do pessoal</div>${figCats(O.arr, O.tot, null, tipo)}` : '';
    const rotulo = tipo === 'receita' ? 'entradas no mês' : 'gasto do mês';
    const H = S.pcHist && S.pcHist.ate === histAte() ? S.pcHist.lista : null;
    let graf = '<div class="loading" style="height:120px"><div class="spinner"></div></div>', cmp = null;
    if (H) {
      const todos = mesesHist(histAte()), A = {}; todos.forEach(x => { A[x] = agregarCategorias(H.filter(l => mesDe(l.data) === x), tipo, modo); });
      const ms = semVazios(todos, x => A[x].tot > 0.004 || x === S.mes);
      const gasto = tipo === 'despesa' && S.caixa !== 'obra', ant = antesDe(ms, S.mes, x => A[x].tot > 0.004);
      if (ant.length) cmp = g => g.kind ? g.tot - ant.reduce((t, x) => t + ((A[x].arr.find(y => y.key === g.key) || {}).tot || 0), 0) / ant.length : null;
      graf = (gasto ? graficoDiversao(ms, H, S.mes, R.tot) : '') + graficoMeses(ms, A, R.arr, S.mes, tipo) + (gasto ? graficoMudou(ms, A, S.mes) : '');
    }
    const cmN = contaMap(), idsN = obraIds(), inclui = tipo !== 'despesa' || S.caixa === 'obra' ? [] : [lm.some(l => l.tipo === 'despesa' && contaBenef(cmN[l.conta_id]) && noCaixa(l, idsN)) && 'o que foi pago com iFood/benefício', lm.some(l => l.tipo === 'despesa' && (l.etiquetas || []).includes('holerite')) && 'os descontos do salário'].filter(Boolean);
    const sel = R.arr.find(g => g.key === (S.fatia || {}).pc), um = R.arr[0];
    return `${topbar('Categorias', 'Para onde o dinheiro foi', '', S.pcVolta || 'lancamentos')}
      ${abasLanc('cat')}
      ${caixaSeg()}
      <div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="mes-ant" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(S.mes)}</div>
        <button class="icon-btn" data-action="mes-prox" aria-label="Próximo mês" style="border:0;background:var(--card-2)">${ICON.next}</button>
      </div>
      <div class="chips" style="justify-content:center;margin-top:10px">${[['despesa', 'Saídas'], ['receita', 'Entradas']].map(([k, n]) => `<button class="chip ${tipo === k ? 'on' : ''}" data-action="pc-tipo" data-t="${k}">${n}</button>`).join('')}</div>
      ${!U ? '<div class="loading" style="height:40vh"><div class="spinner"></div></div>' : `      <div class="card gr ro-card">${rosca(R.arr, 'pc', rotulo, R.prev ? `${fmt(R.prev)} ainda ${tipo === 'receita' ? 'vai entrar' : 'a pagar'}` : '', false)}
        ${sel && sel.kind ? `<button class="btn" data-action="abrir-det" data-kind="${sel.kind}" data-id="${esc(sel.id)}">Abrir ${esc(sel.nome)} ›</button>` : um && tipo === 'despesa' ? `<div class="ro-fr">${esc(um.icone)} <b>${esc(um.nome)}</b> foi o que mais pesou: ${pct(um.tot, R.tot)} do mês.<br><small>Toque nas cores para ver cada uma.</small></div>` : ''}</div>
      <div class="section-title">${tipo === 'receita' ? 'Todas as entradas' : modo === 'grupos' ? 'Grupos com gasto no mês' : 'Com gasto no mês'}</div>
      ${tipo === 'despesa' ? `<div class="seg pill-seg" style="margin-bottom:12px">${[['cats', 'Uma por uma'], ['grupos', 'Em grupos']].map(([k, n]) => `<button class="${modo === k ? 'on' : ''}" data-action="pc-modo" data-m="${k}">${n}</button>`).join('')}</div>` : ''}
      ${R.arr.length ? figCats(R.arr, R.tot, cmp, tipo) : `<div class="card empty"><div class="e">📭</div>Nada ${tipo === 'receita' ? 'entrou' : 'gasto'} neste mês.</div>`}
      <button class="btn ghost" data-go="categorias" style="margin-top:12px">🏷️ Ver todas ou criar categoria</button>
      ${graf}
      ${obraCards}
      <div class="faint" style="font-size:12px;line-height:1.5;margin:14px 4px">Toque numa categoria para ver as subcategorias, os lugares e cada gasto. As setas comparam com a média dos 3 meses anteriores.<br><b>Compra no cartão conta no dia em que você comprou</b> (parcelada, uma parcela por mês). O dinheiro sai quando a fatura vence: isso fica em A pagar e em Cartões.${inclui.length ? ` Aqui entra também ${inclui.join(' e ')}, por isso o total pode ser maior que o do Resumo do mês.` : ''}${S.caixa === 'pessoal' && O && O.arr.length ? ` ${esc(CX())} aparece à parte e não soma no total.` : ''}</div>`}`;
  }

  // ---------- Tela de detalhe da categoria / grupo ----------
  function resolverDetalhe(d) {
    const m = catMap();
    if (d.kind === 'grupo') {
      const tops = S.cats.filter(c => !c.pai_id && grupoDe(c).nome === d.id);
      const g = GRUPOS.find(x => x[0] === d.id) || ['Outros', '📦', '#94a3b8'];
      const ids = new Set(); tops.forEach(t => { ids.add(t.id); S.cats.filter(c => c.pai_id === t.id).forEach(c => ids.add(c.id)); });
      return { nome: g[0], icone: g[1], cor: g[2], ids, tipo: 'despesa', nivel2: tops.map(t => ({ kind: 'cat', id: t.id, nome: t.nome, icone: t.icone, ids: new Set([t.id, ...S.cats.filter(c => c.pai_id === t.id).map(c => c.id)]) })), rot2: 'Categorias' };
    }
    const c = m[d.id]; if (!c) return null;
    const t = topCat(c, m);
    const subs = c.pai_id ? [] : S.cats.filter(x => x.pai_id === c.id);
    const ids = new Set([c.id, ...subs.map(x => x.id)]);
    return { nome: c.nome, pai: c.pai_id ? t.nome : null, icone: c.icone || t.icone, cor: corCat(t), ids, tipo: t.tipo === 'receita' ? 'receita' : 'despesa', cat: c,
      nivel2: subs.length ? [{ kind: null, id: c.id, nome: 'Geral', icone: c.icone, ids: new Set([c.id]) }, ...subs.map(x => ({ kind: 'cat', id: x.id, nome: x.nome, icone: x.icone || c.icone, ids: new Set([x.id]) }))] : [], rot2: 'Subcategorias' };
  }

  async function carregarDetalhe() {
    const d = S.det, ate = d.ate;
    d.hist = await carregarHist(ate);
  }

  async function abrirDetalhe(kind, id) {
    const volta = S.view === 'catdet' ? (S.det && S.det.volta) : S.view;
    if (!['lancamentos', 'porcat', 'catdet'].includes(S.view)) { S.mes = mesDe(hoje()); S.lancMes = S.atual; }
    const pilha = S.view === 'catdet' && S.det ? [...(S.det.pilha || []), { kind: S.det.kind, id: S.det.id }] : [];
    S.det = { kind, id, all: false, volta: volta || 'porcat', ate: S.mes > mesDe(hoje()) ? S.mes : mesDe(hoje()), pilha, hist: null };
    if (S.mes < addMeses(S.det.ate, -6)) S.det.ate = S.mes;
    S.view = 'catdet'; history.replaceState(null, '', '#porcat'); render(); window.scrollTo(0, 0);
    await carregarDetalhe(); if (S.view === 'catdet') render();
  }

  function viewDetalhe() {
    const d = S.det, R = d && resolverDetalhe(d);
    if (!R) { S.view = 'porcat'; return viewPorCategoria(); }
    const back = `<button class="icon-btn" data-action="det-voltar" aria-label="Voltar">${ICON.back}</button>`;
    const edit = d.kind === 'cat' ? `<button class="icon-btn" data-action="editar-cat" data-id="${d.id}" aria-label="Editar categoria">✏️</button>` : '';
    const head = `<header class="topbar"><div style="display:flex;align-items:center;gap:10px;min-width:0">${back}<div style="min-width:0"><h1>${esc(R.icone)} ${esc(R.nome)}</h1>${R.pai ? `<div class="sub">${esc(R.pai)}</div>` : ''}</div></div><div style="display:flex;gap:8px">${edit}</div></header>`;
    if (!d.hist) return head + '<div class="loading" style="height:40vh"><div class="spinner"></div></div>';
    const ids = obraIds(), obraModo = S.caixa === 'obra';
    const doTipo = d.hist.filter(l => l.tipo === R.tipo && !isAjuste(l) && R.ids.has(l.categoria_id) && (obraModo || d.kind !== 'grupo' || noCaixa(l, ids)));
    const meses = mesesHist(d.ate);
    const porMes = Object.fromEntries(meses.map(x => [x, 0]));
    doTipo.forEach(l => { const k = l.data.slice(0, 7); if (k in porMes) porMes[k] += +l.valor; });
    const sel = S.mes;
    const doMes = doTipo.filter(l => l.data.slice(0, 7) === sel);
    const tot = doMes.reduce((t, l) => t + +l.valor, 0), prev = doMes.filter(l => !l.pago).reduce((t, l) => t + +l.valor, 0);
    const ms = semVazios(meses, x => porMes[x] > 0.004 || x === sel), usados = new Set(d.hist.map(l => mesDe(l.data))), ant = antesDe(meses, sel, x => usados.has(x)), md = ant.length ? ant.reduce((t, x) => t + porMes[x], 0) / ant.length : 0;
    const frase = md && Math.abs(tot - md) >= 1 ? `<div class="gr-f">${fmt(Math.abs(tot - md))} ${tot >= md ? 'acima' : 'abaixo'} da média ${ant.length > 1 ? `dos ${ant.length} meses anteriores` : 'do mês anterior'} (${fmt(md)}).</div>` : '';
    const rows = R.nivel2.map(n => ({ ...n, v: doMes.filter(l => n.ids.has(l.categoria_id)).reduce((t, l) => t + +l.valor, 0) })).filter(n => n.v).sort((a, b) => b.v - a.v);
    const subs = rows.length > 1 || (rows.length && rows[0].kind) ? `<div class="section-title">${R.rot2}</div><div class="card gr">${barrasH(rows.map(n => ({ nome: n.nome, icone: n.icone, v: n.v, det: pct(n.v, tot), attrs: n.kind ? `data-action="abrir-det" data-kind="${n.kind}" data-id="${n.id}"` : '' })), R.cor)}</div>` : '';
    const lg = lugares(doMes), onde = lg.length > 1 ? `<div class="section-title">${R.tipo === 'receita' ? 'De onde veio' : 'Onde você mais gastou'}</div><div class="card gr">${barrasH(lg.slice(0, 5).map(x => ({ ...x, det: vezes(x.n) })), R.cor)}</div>` : '';
    const ord = [...doMes].sort((a, b) => b.data.localeCompare(a.data));
    const mostra = d.all ? ord : ord.slice(0, 8);
    const m = catMap(), cm = contaMap();
    const corpo = ord.length ? `<div class="list">${mostra.map(l => itemLanc(l, { m, cm, showDate: true })).join('')}</div>${ord.length > mostra.length ? `<button class="btn ghost-btn" data-action="det-todos">Ver todos lançamentos (${ord.length})</button>` : ''}` : '<div class="card empty">Nenhum lançamento neste mês.</div>';
    return `${head}
      <div class="det-tot"><div class="num det-v">${fmt(tot)}</div><div class="muted">${R.tipo === 'receita' ? 'Entradas' : 'Gastos'} em ${nomeMes(sel)}${prev ? ` · ${fmt(prev)} ${R.tipo === 'receita' ? 'a receber' : 'a pagar'}` : ''}</div></div>
      <div class="card gr" style="margin-top:12px">${frase}${colunas(ms, x => [{ cor: R.cor, v: porMes[x], nome: R.nome }], sel, md)}${md ? '<div class="gr-leg"><span><i class="md"></i>média</span></div>' : ''}</div>
      ${naFatura(doMes)}
      ${subs}${onde}
      <div class="section-title">Lançamentos</div>${corpo}`;
  }

  // =====================================================================
  // FECHAR MÊS: saldo real x calculado por conta, no último dia do mês
  // =====================================================================
  function mesParaFechar() {
    const h = hoje(), dia = Number(h.slice(8)), fimMes = Number(mesRange(mesDe(h)).fim.slice(8));
    if (dia >= fimMes - 1) return mesDe(h);
    if (dia <= 10) return addMeses(mesDe(h), -1);
    return null;
  }

  async function carregarFechar() {
    const F = S.fech, data = mesRange(F.mes).fim, key = F.mes;
    F.calc = 'carregando';
    try {
      const depois = (await api.lanc.range(addDays(data, 1), '2100-12-31')).filter(l => l.pago);
      const calc = {};
      S.contas.filter(c => c.ativa).forEach(c => {
        let v = S.saldos[c.id] || 0;
        depois.forEach(l => {
          if (l.data < (c.data_saldo_inicial || '0000')) return;
          if (l.conta_id === c.id) v -= l.tipo === 'receita' ? +l.valor : -l.valor;
          else if (l.conta_destino_id === c.id && l.tipo === 'transferencia') v -= +l.valor;
        });
        calc[c.id] = Math.round(v * 100) / 100;
      });
      if (S.fech && S.fech.mes === key) { S.fech.calc = calc; S.fech.real = S.fech.real || {}; }
    } catch (e) { if (S.fech) S.fech.calc = {}; toast('Erro ao calcular: ' + e.message); }
    if (S.view === 'fechar') render();
  }

  function viewFechar() {
    const h = hoje();
    if (!S.fech) S.fech = { mes: mesParaFechar() || mesDe(h), calc: null, ajuste: true };
    const F = S.fech, data = mesRange(F.mes).fim, feito = (S.fechamentos || {})[F.mes];
    const titulo = topbar('Fechar mês', 'Saldo real de cada conta no último dia', '', 'mais');
    const nav = `<div class="monthnav card" style="padding:8px">
        <button class="icon-btn" data-action="fe-mes" data-n="-1" aria-label="Mês anterior" style="border:0;background:var(--card-2)">${ICON.back}</button>
        <div class="m">${nomeMes(F.mes).replace(/^./, c => c.toUpperCase())}</div>
        <button class="icon-btn" data-action="fe-mes" data-n="1" aria-label="Próximo mês" style="border:0;background:var(--card-2)" ${F.mes >= mesDe(h) ? 'disabled' : ''}>${ICON.next}</button></div>`;
    const hist = Object.keys(S.fechamentos || {}).sort().reverse().map(k => {
      const f = S.fechamentos[k], dif = Object.values(f.contas || {}).reduce((t, c) => t + (c.real - c.calc), 0);
      return `<div class="item" role="button" data-action="fe-ver" data-m="${k}"><div class="avatar" style="background:var(--card-2)">🧾</div><div class="main"><div class="title">${nomeMes(k).replace(/^./, c => c.toUpperCase())}</div><div class="meta">fechado em ${fmtCurto(f.em.slice(0, 10))} · saldo final ${fmt(Object.values(f.contas || {}).reduce((t, c) => t + c.real, 0))}</div></div><div class="right"><div class="amount num ${Math.abs(dif) < 0.005 ? '' : 'neg'}">${Math.abs(dif) < 0.005 ? 'bateu' : (dif > 0 ? '+' : '−') + ' ' + fmt(Math.abs(dif))}</div></div></div>`;
    }).join('');
    const histHtml = hist ? `<div class="section-title">Meses fechados</div><div class="list">${hist}</div>` : '';
    if (F.mes === mesDe(h) && Number(h.slice(8)) < Number(data.slice(8)) - 1)
      return `${titulo}${nav}<div class="card empty" style="padding:20px;margin-top:12px">${nomeMes(F.mes)} ainda não terminou. Dá para fechar a partir de ${fmtCurto(addDays(data, -1))}.</div>${histHtml}`;
    if (!F.calc || F.calc === 'carregando') return `${titulo}${nav}<div class="loading" style="height:30vh"><div class="spinner"></div></div>`;
    const contas = S.contas.filter(c => c.ativa);
    const linhas = contas.map(c => {
      const calc = F.calc[c.id] || 0, salvo = feito && feito.contas && feito.contas[c.id];
      const real = F.real[c.id] != null ? F.real[c.id] : (salvo ? salvo.real : calc);
      const dif = Math.round((real - calc) * 100) / 100;
      return `<div class="fe-row" data-conta="${c.id}">
        <div class="fe-n"><span>${icConta(c)} ${esc(c.nome)}</span><small>pelo app: ${fmt(calc)}</small></div>
        <input class="fe-in num" inputmode="decimal" data-conta="${c.id}" data-calc="${calc}" value="${String(real.toFixed(2)).replace('.', ',')}" aria-label="Saldo real ${esc(c.nome)}">
        <div class="fe-d num ${Math.abs(dif) < 0.005 ? 'ok' : 'neg'}" data-dif="${c.id}">${Math.abs(dif) < 0.005 ? '✓ bateu' : (dif > 0 ? '+ ' : '− ') + fmt(Math.abs(dif))}</div>
      </div>`;
    }).join('');
    return `${titulo}${nav}
      <div class="card" style="margin-top:12px">
        <div class="muted" style="font-size:13px;margin-bottom:8px">Digite o saldo que o banco mostra em <b>${fmtCurto(data)}</b>. A diferença é o que falta lançar (ou foi lançado a mais).${feito ? ` <b>Já fechado em ${fmtCurto(feito.em.slice(0, 10))}</b>; dá para refazer.` : ''}</div>
        ${linhas}
        <div class="fe-tot"><span>Diferença total</span><b class="num" id="fe-tot">—</b></div>
        <label class="fe-chk"><input type="checkbox" id="fe-ajuste" ${F.ajuste ? 'checked' : ''}> Lançar a diferença como ajuste "a identificar" em ${fmtCurto(data)}, para ${nomeMes(addMeses(F.mes, 1))} começar com o saldo certo. Quando achar o que faltou, apague o ajuste e lance o certo.</label>
        <button class="btn" data-action="fe-salvar" style="margin-top:12px">Fechar ${nomeMes(F.mes)}</button>
      </div>
      ${histHtml}`;
  }

  function mountFechar() {
    const F = S.fech;
    if (F && !F.calc && !(F.mes === mesDe(hoje()) && Number(hoje().slice(8)) < Number(mesRange(F.mes).fim.slice(8)) - 1)) { carregarFechar(); return; }
    const atualiza = () => {
      let tot = 0;
      $$('.fe-in').forEach(inp => {
        const v = parseMoney(inp.value), calc = +inp.dataset.calc, id = inp.dataset.conta;
        if (!isNaN(v)) F.real[id] = v;
        const dif = isNaN(v) ? 0 : Math.round((v - calc) * 100) / 100; tot += dif;
        const el = $(`[data-dif="${id}"]`);
        if (el) { el.className = 'fe-d num ' + (Math.abs(dif) < 0.005 ? 'ok' : 'neg'); el.textContent = isNaN(v) ? '?' : Math.abs(dif) < 0.005 ? '✓ bateu' : (dif > 0 ? '+ ' : '− ') + fmt(Math.abs(dif)); }
      });
      const t = $('#fe-tot'); if (t) t.textContent = Math.abs(tot) < 0.005 ? 'tudo bateu' : (tot > 0 ? '+ ' : '− ') + fmt(Math.abs(tot));
    };
    $$('.fe-in').forEach(inp => { inp.addEventListener('input', atualiza); inp.addEventListener('focus', () => inp.select()); });
    const chk = $('#fe-ajuste'); if (chk) chk.addEventListener('change', () => { F.ajuste = chk.checked; });
    atualiza();
  }

  async function salvarFechamento() {
    const F = S.fech, data = mesRange(F.mes).fim, m = catMap();
    const contas = S.contas.filter(c => c.ativa), reg = {};
    for (const c of contas) {
      const calc = F.calc[c.id] || 0, real = F.real[c.id] != null ? F.real[c.id] : calc;
      if (isNaN(real)) { toast(`Confira o valor de ${c.nome}`); return; }
      reg[c.id] = { nome: c.nome, calc, real: Math.round(real * 100) / 100 };
    }
    const catAcerto = S.cats.find(c => c.nome === 'Acerto de saldo'), topObra = ctrlCat();
    try {
      if (F.ajuste) {
        for (const c of contas) {
          const dif = Math.round((reg[c.id].real - reg[c.id].calc) * 100) / 100;
          if (Math.abs(dif) < 0.01) continue;
          await api.lanc.save({ tipo: dif > 0 ? 'receita' : 'despesa', valor: Math.abs(dif), data, pago: true, conta_id: c.id, conta_destino_id: null,
            categoria_id: contaObra(c.id) && topObra ? topObra.id : (catAcerto ? catAcerto.id : null),
            descricao: `Ajuste do fechamento de ${nomeMes(F.mes)} (a identificar)`,
            observacao: `Pelo app ${fmt(reg[c.id].calc)}, no banco ${fmt(reg[c.id].real)}. Quando achar o que faltou, apague este ajuste e lance o certo.`,
            etiquetas: ['acerto', 'a-identificar', `fechamento-${F.mes}`], origem: 'manual' });
        }
      }
      const todos = { ...(S.fechamentos || {}), [F.mes]: { data, em: new Date().toISOString(), contas: reg, ajuste: !!F.ajuste } };
      await api.meta.set('fechamentos', todos);
      S.fechamentos = todos;
      const dif = Object.values(reg).reduce((t, c) => t + (c.real - c.calc), 0);
      toast(Math.abs(dif) < 0.005 ? `${nomeMes(F.mes)} fechado: tudo bateu ✓` : `${nomeMes(F.mes)} fechado. Diferença de ${fmt(Math.abs(dif))}${F.ajuste ? ' lançada como ajuste a identificar' : ''}.`);
      S.fech.calc = null; S.fech.real = {};
      await refresh();
    } catch (e) { toast('Erro ao fechar: ' + (e.message || e)); }
  }

  // =====================================================================
  // PREVISÃO MÊS A MÊS
  // =====================================================================
  const MESES_PREV = 6;
  async function carregarPrevisao() {
    const h = hoje(), ate = mesRange(addMeses(mesDe(h), MESES_PREV - 1)).fim;
    try { S.prev = { pend: await api.lanc.pendentes(ate) }; } catch (e) { S.prev = { pend: [] }; toast('Erro ao carregar: ' + e.message); }
    if (S.view === 'previsao') render();
  }

  function calcPrevisao() {
    const h = hoje(), mes0 = mesDe(h), cm = contaMap(), ids = obraIds(), m = catMap();
    const meses = Array.from({ length: MESES_PREV }, (_, i) => addMeses(mes0, i));
    const conta = id => noTotal(cm[id]);
    const doModo = l => noCaixa(l, ids);
    // itens reais pendentes
    const itens = [];
    (S.prev.pend || []).forEach(l => {
      if (!doModo(l) || isAjuste(l)) return;
      if (l.tipo === 'transferencia') { const v = (conta(l.conta_destino_id) ? 1 : 0) - (conta(l.conta_id) ? 1 : 0); if (v && S.caixa !== 'obra') itens.push({ ...l, sinal: v, mes: l.data < h ? mes0 : l.data.slice(0, 7) }); return; }
      if (!conta(l.conta_id)) return;
      itens.push({ ...l, sinal: l.tipo === 'receita' ? 1 : -1, mes: l.data < h ? mes0 : l.data.slice(0, 7) });
    });
    // fixas projetadas nos meses que ainda não foram gerados
    S.fixas.filter(f => f.ativa).forEach(f => {
      const ult = f.gerada_ate ? mesDe(f.gerada_ate) : addMeses(mes0, -1);
      meses.forEach(mm => {
        if (mm <= ult || mm < mesDe(f.inicio) || (f.fim && mm > mesDe(f.fim))) return;
        const l = { id: 'fx:' + f.id + ':' + mm, virtual: true, fixa_id: f.id, tipo: f.tipo, valor: +f.valor, data: diaNoMes(mm, f.dia_vencimento), descricao: f.descricao, conta_id: f.conta_id, categoria_id: f.categoria_id, etiquetas: [], pago: false };
        if (!doModo(l) || !conta(l.conta_id)) return;
        itens.push({ ...l, sinal: f.tipo === 'receita' ? 1 : -1, mes: mm });
      });
    });
    const P = calcPainel();
    let saldo = P.saldoTotal;
    return meses.map(mm => {
      const its = itens.filter(x => x.mes === mm).sort((a, b) => a.data.localeCompare(b.data));
      const ent = its.filter(x => x.sinal > 0).reduce((t, x) => t + +x.valor, 0);
      const sai = its.filter(x => x.sinal < 0).reduce((t, x) => t + +x.valor, 0);
      const ini = saldo; saldo = ini + ent - sai;
      return { mes: mm, ini, ent, sai, fim: saldo, itens: its };
    });
  }

  function viewPrevisao() {
    const titulo = topbar('Previsão', 'Como cada mês começa e termina', '', S.maisG ? 'mais' : 'painel');
    if (S.caixa === 'obra') return semPrevObra(titulo);
    if (!S.prev) return titulo + caixaSeg() + '<div class="loading" style="height:40vh"><div class="spinner"></div></div>';
    const R = calcPrevisao(), h = hoje(), mes0 = mesDe(h);
    const sel = R.find(x => x.mes === S.prevMes) || R[0];
    const max = Math.max(...R.map(x => Math.max(Math.abs(x.fim), x.ent, x.sai)), 1);
    const linhas = R.map(x => `
      <button class="prow ${x.mes === sel.mes ? 'on' : ''}" data-action="prev-mes" data-m="${x.mes}">
        <div class="prow-m">${MESES[+x.mes.slice(5) - 1].slice(0, 3)}<small>${x.mes.slice(2, 4)}</small></div>
        <div class="prow-b">
          <div class="prow-l"><span class="pos">+${fmt(x.ent)}</span><span class="neg">−${fmt(x.sai)}</span></div>
          <div class="bar"><i style="width:${(Math.max(x.fim, 0) / max * 100).toFixed(1)}%;background:${x.fim < 0 ? 'var(--red)' : 'var(--green)'}"></i></div>
        </div>
        <div class="prow-v num ${x.fim < 0 ? 'neg' : ''}">${fmt(x.fim)}</div>
      </button>`).join('');
    const m = catMap(), cm = contaMap();
    const lista = cs => cs.length ? `<div class="list">${agruparFaturas(cs.filter(x => !x.virtual)).concat(cs.filter(x => x.virtual)).sort((a, b) => a.data.localeCompare(b.data)).map(x => x.virtual
      ? `<div class="item" role="button" data-action="editar-fixa" data-id="${x.fixa_id}">${avLanc(x, m, cm)}<div class="main"><div class="title">${esc(x.descricao)}</div><div class="meta">${fmtCurto(x.data)} · fixa (prevista) · ${esc(cm[x.conta_id]?.nome || '?')}</div></div><div class="right"><div class="amount num ${x.tipo === 'receita' ? 'pos' : ''}">${fmtSigned(x.valor, x.tipo)}</div></div></div>`
      : itemOuFatura(x, { m, cm, showDate: true })).join('')}</div>` : '<div class="card empty" style="padding:18px">Nada previsto.</div>';
    const ent = sel.itens.filter(x => x.sinal > 0), sai = sel.itens.filter(x => x.sinal < 0);
    const atual = sel.mes === mes0;
    const diasRest = atual ? Number(mesRange(mes0).fim.slice(8)) - Number(h.slice(8)) + 1 : Number(mesRange(sel.mes).fim.slice(8));
    const margem = atual ? sel.fim : sel.ent - sel.sai;
    const porDia = margem > 0 ? margem / diasRest : 0;
    const negFut = R.find(x => x.fim < 0);
    return `${titulo}${caixaSeg()}
      <div class="card prev-hero">
        <div class="k">Margem livre de ${nomeMes(sel.mes)}</div>
        <div class="v num ${margem < 0 ? 'neg' : ''}">${fmt(margem)}</div>
        <div class="muted" style="font-size:13.5px">${margem > 0 ? `Dá para gastar cerca de <b>${fmt(porDia)} por dia</b> (${diasRest} dias) além do previsto${atual ? '' : ', sem mexer no saldo que já tem'}.` : atual ? 'Sem margem: o previsto já passa do que você tem.' : 'As saídas previstas do mês passam das entradas.'}</div>
        <div class="prev-grid">
          <div><span>${atual ? 'Saldo hoje' : 'Começa com'}</span><b class="num">${fmt(sel.ini)}</b></div>
          <div><span>Entradas previstas</span><b class="num pos">+${fmt(sel.ent)}</b></div>
          <div><span>Saídas previstas</span><b class="num neg">−${fmt(sel.sai)}</b></div>
        </div>
        <div class="forecast" style="margin-top:10px"><span>Termina ${nomeMes(sel.mes)} com </span><b class="num ${sel.fim < 0 ? 'neg' : ''}">${fmt(sel.fim)}</b></div>
        ${negFut ? `<div class="neg" style="font-size:12.5px;margin-top:6px">Atenção: ${nomeMes(negFut.mes)} termina negativo (${fmt(negFut.fim)}).</div>` : ''}
      </div>
      <div class="section-title">Próximos ${MESES_PREV} meses</div>
      <div class="card" style="padding:6px 10px">${linhas}</div>
      <div class="section-title">Entradas de ${nomeMes(sel.mes)} · ${fmt(sel.ent)}</div>${lista(ent)}
      <div class="section-title">Saídas de ${nomeMes(sel.mes)} · ${fmt(sel.sai)}</div>${lista(sai)}
      <div class="faint" style="font-size:12px;margin:12px 4px">Conta só o que está lançado como "a pagar/a receber", as faturas dos cartões e as contas fixas dos próximos meses. Gastos do dia a dia não entram: a sobra é o que fica para eles. ${S.caixa === 'pessoal' ? 'Sem caixa: a obra fica de fora.' : ''}</div>`;
  }

  // =====================================================================
  // CARTÕES
  // =====================================================================
  function painelCartoes() {
    const cs = listaCartoes().filter(c => S.caixa === 'tudo' || (S.caixa === 'obra') === cartaoObra(c)); if (!cs.length) return '';
    const Rs = cs.map(c => ({ c, R: resumoCartao(c) }));
    const totProx = Rs.reduce((t, x) => t + (x.R.atual ? x.R.atual.tot : 0), 0);
    const h = hoje();
    return `<div class="section-title">Seus cartões · ${fmt(totProx)} <button data-go="cartoes">Ver tudo</button></div>
      <div class="ct-grid">${Rs.map(({ c, R }) => { const f = R.atual, pct = c.limite ? Math.min(R.usado / c.limite * 100, 100) : null; return `
        <button class="ct-c cc-mini ${cartaoObra(c) ? 'obra' : ''}" ${f ? `data-action="ver-fatura" data-tag="${esc(c.etiqueta)}" data-data="${f.data}"` : 'data-go="cartoes"'}>
          <span class="ct-n"><i class="cc-dot" style="background:${c.cor || '#888'}"></i>${esc(c.nome)}${c.final ? ` <span class="faint">•${esc(c.final)}</span>` : ''}</span>
          <b class="num">${fmt(f ? f.tot : 0)}</b>
          <small>${f ? `${f.data < h ? '<span class="neg">venceu</span>' : 'vence'} ${fmtCurto(f.data)} · ${f.fechada ? 'fechada' : 'aberta'}` : 'sem fatura em aberto'}</small>
          ${pct != null ? `<span class="cc-uso"><i style="width:${pct.toFixed(1)}%;background:${pct >= 80 ? 'var(--cruz)' : (c.cor || '#fff')}"></i></span><small>limite usado ${Math.round(pct)}% de ${fmtK(c.limite)}</small>` : ''}
        </button>`; }).join('')}</div>`;
  }

  // custo dos cartões mês a mês (pelo vencimento): passado pelo histórico, futuro pelas compras em aberto
  const fmtK = v => DIN + (v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : Math.round(v).toLocaleString('pt-BR'));
  function custoCartoesMeses() {
    const todos = [...new Map([...(S.hist || []), ...(S.atual || []), ...(S.cartAbertos || [])].map(l => [l.id, l])).values()].filter(l => tagCartao(l));
    const g = {};
    todos.forEach(l => {
      const k = tagCartao(l) + '|' + l.data.slice(0, 7), pg = (l.etiquetas || []).includes('fatura-paga');
      const x = g[k] || (g[k] = { mes: l.data.slice(0, 7), compras: 0, nc: 0, pagto: 0 });
      const v = l.tipo === 'receita' ? -l.valor : +l.valor;
      if (pg) x.pagto += v; else { x.compras += v; x.nc++; }
    });
    const porMes = {};
    Object.values(g).forEach(x => { porMes[x.mes] = (porMes[x.mes] || 0) + (x.nc ? x.compras : x.pagto); });
    return porMes;
  }

  function catsFatura(c, data, max = 4) {
    const m = catMap(), itens = (S.cartAbertos || []).filter(l => (l.etiquetas || []).includes(c.etiqueta) && l.data === data && l.tipo === 'despesa');
    if (!itens.length) return '';
    const por = {};
    itens.forEach(l => { const top = m[l.categoria_id] && m[l.categoria_id].pai_id ? m[l.categoria_id].pai_id : l.categoria_id; por[top] = (por[top] || 0) + +l.valor; });
    const tot = Object.values(por).reduce((a, b) => a + b, 0) || 1;
    const lista = Object.entries(por).sort((a, b) => b[1] - a[1]);
    const mostra = lista.slice(0, max), resto = lista.slice(max).reduce((t, x) => t + x[1], 0);
    return `<div class="field-label" style="margin-top:14px">No que foi gasto (fatura de ${fmtCurto(data)})</div><div class="cc-cats">${mostra.map(([id, v]) => { const cv = catVisual(id, m); return `
      <div class="cc-cat"><span class="cc-ci">${cv.icone}</span><span class="cc-cn">${esc((m[id] || {}).nome || 'Sem categoria')}</span><span class="cc-cb"><i style="width:${(v / tot * 100).toFixed(1)}%;background:${cv.cor}"></i></span><b class="num">${fmt(v)}</b></div>`; }).join('')}${resto > 0.004 ? `<div class="cc-cat"><span class="cc-ci">➕</span><span class="cc-cn">Outras</span><span class="cc-cb"><i style="width:${(resto / tot * 100).toFixed(1)}%;background:#666"></i></span><b class="num">${fmt(resto)}</b></div>` : ''}</div>`;
  }

  function resumoCartoes(cs) {
    if (!cs.length) return '';
    const h = hoje(), mes0 = mesDe(h);
    const Rs = cs.map(c => ({ c, R: resumoCartao(c) }));
    const prox = Rs.filter(x => x.R.atual).map(x => ({ c: x.c, f: x.R.atual })).sort((a, b) => a.f.data.localeCompare(b.f.data));
    const totProx = prox.reduce((t, x) => t + x.f.tot, 0), totAberto = Rs.reduce((t, x) => t + x.R.usado, 0);
    const lim = Rs.filter(x => x.c.limite != null).reduce((t, x) => t + +x.c.limite, 0), usadoLim = Rs.filter(x => x.c.limite != null).reduce((t, x) => t + x.R.usado, 0);
    const porMes = custoCartoesMeses();
    const meses = [-3, -2, -1, 0, 1, 2].map(i => addMeses(mes0, i)).map(mm => ({ mm, v: porMes[mm] || 0 }));
    const maxV = Math.max(...meses.map(x => x.v), 1);
    const passados = meses.filter(x => x.mm < mes0 && x.v > 0), media = passados.length ? passados.reduce((t, x) => t + x.v, 0) / passados.length : 0;
    const barras = meses.map(x => `<div class="cc-bar ${x.mm === mes0 ? 'atual' : x.mm > mes0 ? 'futuro' : ''}"><span class="cc-bv num">${x.v ? fmtK(x.v) : '–'}</span><i style="height:${Math.max(x.v / maxV * 100, x.v ? 4 : 0).toFixed(1)}%"></i><span class="cc-bm">${nomeMes(x.mm).slice(0, 3)}</span></div>`).join('');
    return `<div class="cc-resumo">
        <div class="cc-k">Próximas faturas (todos os cartões)</div>
        <div class="cc-v num">${fmt(totProx)}</div>
        <div class="cc-s">${prox.length ? `a primeira vence ${fmtCurto(prox[0].f.data)} (${esc(prox[0].c.nome)})` : 'nada em aberto'}${totAberto > totProx + 0.004 ? ` · ${fmt(totAberto)} com parcelas futuras` : ''}</div>
        ${lim ? `<div class="cc-lim"><span>Limite usado <b class="num">${fmt(usadoLim)}</b> de ${fmt(lim)}</span><b class="num">${Math.round(usadoLim / lim * 100)}%</b></div><div class="bar"><i style="width:${Math.min(usadoLim / lim * 100, 100).toFixed(1)}%;background:${usadoLim / lim >= .8 ? 'var(--cruz)' : '#fff'}"></i></div>` : ''}
      </div>
      ${prox.length ? `<div class="section-title">Vencimentos</div><div class="list">${prox.map(x => `
        <div class="item" role="button" data-action="ver-fatura" data-tag="${esc(x.c.etiqueta)}" data-data="${x.f.data}">
          ${avLogo(logoCartao(x.c, 44), hexA(x.c.cor, .22), '💳')}
          <div class="main"><div class="title">${esc(x.c.nome)}${x.c.final ? ` <span class="faint">•${esc(x.c.final)}</span>` : ''}</div><div class="meta">vence ${fmtCurto(x.f.data)} · ${x.f.fechada ? 'fechada' : `fecha ${fmtCurto(x.f.fech)}`} · ${x.f.n} compra${x.f.n > 1 ? 's' : ''}${x.f.atrasada ? ' · <span class="neg">atrasada</span>' : ''}</div></div>
          <div class="right"><div class="amount num">${fmt(x.f.tot)}</div><button class="pay-btn" data-action="pagar-fatura" data-tag="${esc(x.c.etiqueta)}" data-data="${x.f.data}">Marcar paga</button></div></div>`).join('')}</div>` : ''}
      <div class="section-title">Custo dos cartões por mês</div>
      <div class="card cc-chart"><div class="cc-bars">${barras}</div>
        <div class="faint" style="font-size:11.5px;margin-top:8px">Pela data de vencimento. Meses à frente mostram só o que já está lançado (parcelas e compras feitas).${media ? ` Média dos últimos meses: <b>${fmt(media)}</b>.` : ''}</div></div>`;
  }

  function viewCartoes() {
    const cs = listaCartoes(), cm = contaMap();
    const add = `<button class="icon-btn" data-action="novo-cartao" aria-label="Novo cartão">${ICON.plus}</button>`;
    const aviso = S.erroCartoes ? `<div class="alert red" style="margin-top:8px"><span class="ico">⚠️</span><span class="t">Não consegui salvar os cartões: ${esc(S.erroCartoes)}</span></div>` : S.semTabelaCartoes && !api.demo ? `<div class="alert" style="margin-top:8px"><span class="ico">ℹ️</span><span class="t">Mostrando os cartões pelas compras lançadas. Limite e fechamento ficam disponíveis quando o cadastro de cartões for ativado.</span></div>` : '';
    const tile = c => {
      const R = resumoCartao(c), f = R.atual;
      const usoPct = c.limite ? Math.min(R.usado / c.limite * 100, 100) : 0;
      const prox = R.faturas.slice(f ? 1 : 0);
      return `<div class="ccard">
        <div class="ccard-top cc-face" style="--cc:${c.cor || '#334155'}">
          <div class="ccard-h"><div class="cc-marca">${logoCartao(c, 34)}<div><div class="ccard-n">${esc(c.nome)}</div><div class="ccard-s">paga pela conta ${esc(cm[c.conta_id]?.nome || '?')}</div></div></div>
            <button class="icon-btn ccard-ed" data-action="editar-cartao" data-tag="${esc(c.etiqueta)}" aria-label="Editar cartão">✏️</button></div>
          <div class="cc-row"><span class="cc-chip"></span><span class="cc-nfc">)))</span>${c.final ? `<span class="cc-num num">•••• ${esc(c.final)}</span>` : ''}</div>
          <div class="cc-band">${bandeiraSvg(c)}</div>
          <div class="ccard-k">${f ? (f.fechada ? 'Fatura fechada' : 'Fatura atual (aberta)') : 'Fatura atual'}</div>
          <div class="ccard-v num">${fmt(f ? f.tot : 0)}</div>
          <div class="ccard-s">${f ? `vence ${fmtCurto(f.data)} · ${f.fechada ? 'fechou' : 'fecha'} ${fmtCurto(f.fech)} · ${f.n} compra${f.n > 1 ? 's' : ''}${f.atrasada ? ' · <b>atrasada</b>' : ''}` : 'Nada em aberto'}</div>
        </div>
        <div class="ccard-body">
          ${c.limite != null ? `<div class="ccard-lim"><span>Disponível <b class="num">${fmt(R.disponivel)}</b></span><span class="muted">de ${fmt(c.limite)}</span></div>
            <div class="bar"><i style="width:${usoPct.toFixed(1)}%;background:${c.cor}"></i></div>
            <div class="faint" style="font-size:12px;margin-top:4px">Usado ${fmt(R.usado)} (todas as faturas em aberto, inclusive parcelas)</div>`
          : `<button class="linkbtn" data-action="editar-cartao" data-tag="${esc(c.etiqueta)}" style="padding:2px 0">Informar o limite para ver o disponível →</button><div class="faint" style="font-size:12px;margin-top:2px">Em aberto: ${fmt(R.usado)}</div>`}
          ${f ? catsFatura(c, f.data) : ''}
          <div class="btn-row" style="margin-top:12px">
            ${f ? `<button class="btn ghost" data-action="ver-fatura" data-tag="${esc(c.etiqueta)}" data-data="${f.data}">Ver compras</button>` : ''}
            <button class="btn ghost" data-action="nova-compra" data-tag="${esc(c.etiqueta)}">+ Compra</button>
          </div>
          ${prox.length ? `<div class="field-label" style="margin-top:14px">Próximas faturas</div><div class="list">${prox.map(x => `
            <div class="item" role="button" data-action="ver-fatura" data-tag="${esc(c.etiqueta)}" data-data="${x.data}">
              <div class="avatar" style="background:var(--card-2)">🧾</div>
              <div class="main"><div class="title">${nomeMes(x.data.slice(0, 7)).replace(/^./, m => m.toUpperCase())}</div><div class="meta">vence ${fmtCurto(x.data)} · ${x.n} lançamento${x.n > 1 ? 's' : ''}</div></div>
              <div class="right"><div class="amount num">${fmt(x.tot)}</div></div></div>`).join('')}</div>` : ''}
        </div></div>`;
    };
    const csP = cs.filter(c => !cartaoObra(c)), csO = cs.filter(cartaoObra);
    const nv = jeitoNovo(), deObra = nv && S.caixa === 'obra';
    if (deObra) return `${topbar('Cartões', `Só os de ${esc(CX())}`, '', 'caixaobra')}${aviso}${csO.map(tile).join('') || '<div class="card empty">Nenhum cartão deste controle.</div>'}`;
    const tiles = csP.map(tile).join('') + (csO.length && !nv ? `<div class="section-title">🏗️ Cartão da obra</div><div class="faint" style="font-size:12px;margin:0 4px">Pago pelo Inter, com o dinheiro do caixa da obra. Fica fora dos seus gastos e do total lá de cima.</div>` + csO.map(tile).join('') : '');
    return `${topbar('Cartões', 'Quanto os cartões custam e quando vencem', S.semTabelaCartoes && !api.demo ? '' : add)}${aviso}${resumoCartoes(csP)}
      ${tiles ? '<div class="section-title">Cartão por cartão</div>' + tiles : `<div class="card empty"><div class="e">💳</div>Nenhum cartão ainda.</div>`}
      <div class="faint" style="font-size:12px;margin:12px 4px">Cada compra entra como "a pagar" na conta que paga a fatura, com a data do vencimento. Ao pagar, toque em "Ver compras" → "Marcar fatura como paga".</div>`;
  }

  function abrirCartao(c) {
    if (S.semTabelaCartoes && !api.demo) { toast('O cadastro de cartões ainda não foi ativado no banco.'); return; }
    const novo = !c || !c.id;
    const base = c || {};
    const contas = S.contas.filter(x => x.ativa);
    let st = { nome: base.nome || '', final: base.final || '', conta_id: base.conta_id || (contas.find(x => /ita[uú]/i.test(x.nome)) || contas[0] || {}).id, dia_vencimento: base.dia_vencimento || 10, dia_fechamento: base.dia_fechamento || 3, limite: base.limite != null ? moneyInput(base.limite) : '', cor: base.cor || CORES[0], banco: base.banco || '', bandeira: base.bandeira || '' };
    const html = () => `
      <h2><span>${novo ? 'Novo cartão' : 'Editar cartão'}</span>${olhoBtn()}<button class="icon-btn" data-act="fechar" style="width:34px;height:34px">${ICON.x}</button></h2>
      <div class="grid2"><div><div class="field-label">Nome</div><input class="input" id="k-nome" value="${esc(st.nome)}" placeholder="Ex.: Platinum"></div>
        <div><div class="field-label">4 últimos dígitos</div><input class="input num" id="k-final" value="${esc(st.final)}" inputmode="numeric" maxlength="4" placeholder="Opcional"></div></div>
      <div class="field-label">Conta que paga a fatura</div>
      <div class="chips" style="padding-top:0">${contas.map(x => `<button class="chip ${st.conta_id === x.id ? 'on' : ''}" data-kconta="${x.id}" type="button">${esc(x.icone)} ${esc(x.nome)}</button>`).join('')}</div>
      <div class="grid2"><div><div class="field-label">Dia do vencimento</div><input class="input num" id="k-venc" type="number" min="1" max="31" value="${st.dia_vencimento}"></div>
        <div><div class="field-label">Dia do fechamento</div><input class="input num" id="k-fech" type="number" min="1" max="31" value="${st.dia_fechamento}"></div></div>
      <div class="field-label">Limite total</div><input class="input num" id="k-lim" inputmode="decimal" value="${esc(st.limite)}" placeholder="Ex.: 5.000,00">
      <div class="muted" style="font-size:12.5px;margin:6px 2px 0">Compras feitas a partir do dia do fechamento caem na fatura seguinte. Não guardamos o número completo do cartão.</div>
      <div class="field-label">Banco do cartão (logo)</div>
      <div class="chips" style="padding-top:0"><button class="chip ${!st.banco ? 'on' : ''}" data-kbanco="" type="button">Automático</button>${BANCOS_CARTAO.map(b => `<button class="chip ${st.banco === b ? 'on' : ''}" data-kbanco="${b}" type="button">${logoConta({ nome: b }, 18)} ${b}</button>`).join('')}<button class="chip ${st.banco === '-' ? 'on' : ''}" data-kbanco="-" type="button">Sem logo</button></div>
      <div class="field-label">Bandeira</div>
      <div class="chips" style="padding-top:0"><button class="chip ${!st.bandeira ? 'on' : ''}" data-kband="" type="button">Automática</button>${Object.entries(BANDEIRAS).map(([k, b]) => `<button class="chip ${st.bandeira === k ? 'on' : ''}" data-kband="${k}" type="button">${b.n}</button>`).join('')}<button class="chip ${st.bandeira === '-' ? 'on' : ''}" data-kband="-" type="button">Não sei</button></div>
      <div class="field-label">Cor</div><div class="swatches">${CORES.map(k => `<button class="swatch ${st.cor === k ? 'on' : ''}" data-cor="${k}" type="button" style="background:${k}"></button>`).join('')}</div>
      <div class="cc-prev ccard-top cc-face" style="--cc:${st.cor}"><div class="ccard-h"><div class="cc-marca">${logoCartao({ ...st, nome: st.nome || 'Cartão' }, 30)}<div class="ccard-n">${esc(st.nome || 'Seu cartão')}</div></div></div><div class="cc-row"><span class="cc-chip"></span><span class="cc-nfc">)))</span>${st.final ? `<span class="cc-num num">•••• ${esc(st.final)}</span>` : ''}</div><div class="cc-band">${bandeiraSvg(st)}</div></div>
      <div class="btn-row"><button class="btn" data-act="salvar" type="button">Salvar</button></div>`;
    const snap = body => { st = { ...st, nome: $('#k-nome', body).value, final: $('#k-final', body).value.trim(), dia_vencimento: +$('#k-venc', body).value, dia_fechamento: +$('#k-fech', body).value, limite: $('#k-lim', body).value }; };
    openSheet('', body => {
      body.innerHTML = html();
      body.onclick = async ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.act === 'fechar') return closeSheet();
        if (t.dataset.kconta) { snap(body); st.conta_id = t.dataset.kconta; body.innerHTML = html(); return; }
        if (t.dataset.cor) { snap(body); st.cor = t.dataset.cor; body.innerHTML = html(); return; }
        if (t.dataset.kbanco != null) { snap(body); st.banco = t.dataset.kbanco; body.innerHTML = html(); return; }
        if (t.dataset.kband != null) { snap(body); st.bandeira = t.dataset.kband; body.innerHTML = html(); return; }
        if (t.dataset.act === 'salvar') {
          snap(body);
          if (!st.nome.trim()) return toast('Dê um nome para o cartão');
          if (st.final && !/^\d{4}$/.test(st.final)) return toast('Use só os 4 últimos dígitos');
          if (!(st.dia_vencimento >= 1 && st.dia_vencimento <= 31) || !(st.dia_fechamento >= 1 && st.dia_fechamento <= 31)) return toast('Dias entre 1 e 31');
          const limite = st.limite === '' ? null : parseMoney(st.limite);
          if (limite != null && (isNaN(limite) || limite < 0)) return toast('Limite inválido');
          const etiqueta = base.etiqueta || 'cartao-' + semAcento(st.nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          const payload = { nome: st.nome.trim(), final: st.final || null, etiqueta, conta_id: st.conta_id, dia_vencimento: st.dia_vencimento, dia_fechamento: st.dia_fechamento, limite, cor: st.cor, ativo: true, banco: st.banco || null, bandeira: st.bandeira || null };
          if (!novo) payload.id = base.id; else payload.ordem = (S.cartoes || []).length + 1;
          try { await api.cartoes.save(payload); closeSheet(); toast(novo ? 'Cartão salvo' : 'Cartão atualizado'); await refresh(); }
          catch (e) { toast('Erro: ' + e.message); }
        }
      };
    });
  }

  // =====================================================================
  // Atalhos de onboarding
  // =====================================================================
  async function criarContasSugeridas() {
    const sug = [['Inter', 'corrente', '🟠', '#f97316'], ['Itaú', 'corrente', '🔵', '#3b82f6'], ['Mercado Pago', 'carteira', '🟡', '#06b6d4'], ['Dinheiro', 'dinheiro', '💵', '#22c55e']];
    try {
      for (let i = 0; i < sug.length; i++) { const [nome, tipo, icone, cor] = sug[i]; await api.contas.save({ nome, tipo, icone, cor, instituicao: nome === 'Dinheiro' ? null : nome, saldo_inicial: 0, data_saldo_inicial: hoje(), incluir_no_total: true, ativa: true, ordem: i }); }
      toast('Contas criadas. Ajuste o saldo de cada uma.');
      await refresh(); go('contas');
    } catch (e) { toast('Erro: ' + e.message); }
  }
  async function criarFixasSugeridas() {
    const conta = S.contas.find(c => /ita[uú]/i.test(c.nome)) || S.contas[0];
    const cat = n => S.cats.find(c => c.nome === n)?.id || null;
    const sug = [['Vivo', 1271.90, 7, 'Celular', true], ['Apple iCloud', 129.90, 7, 'Apple e iCloud', true], ['Apple', 5.90, 10, 'Apple e iCloud', true], ['Seguro de vida', 77.15, 10, 'Vida', true]];
    try {
      for (const [descricao, valor, dia, catn, auto] of sug) await api.fixas.save({ descricao, tipo: 'despesa', valor, conta_id: conta.id, categoria_id: cat(catn), dia_vencimento: dia, inicio: `${mesDe(hoje())}-01`, fim: null, debito_auto: auto, ativa: true });
      await api.gerarFixas(mesRange(addMeses(mesDe(hoje()), 1)).fim);
      toast(`Fixas criadas na conta ${conta.nome}. Confira conta e dia.`);
      await refresh(); go('fixas');
    } catch (e) { toast('Erro: ' + e.message); }
  }

  // =====================================================================
  // Eventos globais
  // =====================================================================
  const findLanc = id => { const x = [...S.atual, ...S.pend, ...(S.lancMes || []), ...(S.buscaRes || []), ...(S.extra || []), ...((S.det && S.det.hist) || []), ...(S.cartAbertos || []), ...((S.prev && S.prev.pend) || []), ...Object.values(S.fxCache || {}).flat(), ...Object.values(S.apCache || {}).flat()].find(l => l.id === id); return x && x._o || x; };
  async function editarPorId(id) {
    let l = findLanc(id);
    if (!l) { try { l = await api.lanc.get(id); } catch (e) { l = null; } }
    if (l) abrirLancamento(l); else toast('Não achei esse lançamento. Atualize a tela.');
  }

  document.addEventListener('click', async ev => {
    if (ev.target.closest('#sheet-root') || !document.body.contains(ev.target)) return;
    const goEl = ev.target.closest('[data-go]');
    if (goEl) { if (goEl.dataset.go === 'lancamentos' && jeitoNovo() && goEl.closest('#nav')) { S.filtro = 'todos'; S.filtroCat = S.filtroConta = null; } go(goEl.dataset.go === 'mais' && goEl.closest('#nav') ? 'mais-' : goEl.dataset.go); return; }
    const a = ev.target.closest('[data-action]'); if (!a) return;
    const id = a.dataset.id;
    if (/^(ln|go)-/.test(a.dataset.action)) { lnAcao(a); return; }
    if (/^(hu|as)-/.test(a.dataset.action)) { huAcao(a); return; }
    if (/^(pj-|pl-(novo|abrir)$|bx-|jeito$)/.test(a.dataset.action)) { pjAcao(a); return; }
    switch (a.dataset.action) {
      case 'novo': abrirLancamento(); break;
      case 'editar': editarPorId(id); break;
      case 'ver-fatura': verFatura(a.dataset.tag, a.dataset.data); break;
      case 'expandir': { const k = a.dataset.k; S.expand = S.expand || new Set(); S.expand.has(k) ? S.expand.delete(k) : S.expand.add(k); render(); break; }
      case 'editar-cat-atual': abrirCategoria(S.cats.find(c => c.id === S.filtroCat)); break;
      case 'abrir-det': abrirDetalhe(a.dataset.kind, id); break;
      case 'prev-mes': S.prevMes = a.dataset.m; render(); break;
      case 'fe-mes': { const nm = addMeses(S.fech.mes, +a.dataset.n); if (nm > mesDe(hoje())) break; S.fech = { mes: nm, calc: null, ajuste: S.fech.ajuste }; render(); break; }
      case 'rat-mes': S.ratMes = addMeses(S.ratMes || mesDe(hoje()), +a.dataset.n); render(); break;
      case 'rat-pago': a.disabled = true; try { await marcarRateioPago(a.dataset.id); } catch (e) { toast('Erro: ' + e.message); a.disabled = false; } break;
      case 'rat-desfaz': try { await desfazerRateio(a.dataset.id); } catch (e) { toast('Erro: ' + e.message); } break;
      case 'rat-editar': S.ratEdit = JSON.parse(JSON.stringify(cfgRateio().pessoas)); render(); break;
      case 'rat-cancelar': S.ratEdit = null; render(); break;
      case 'rat-add': ratLer(); S.ratEdit.push({ id: uuid(), nome: '', valor: 130, tel: '' }); render(); break;
      case 'rat-rem': ratLer(); S.ratEdit.splice(+a.dataset.i, 1); render(); break;
      case 'rat-salvar': {
        ratLer();
        const pessoas = S.ratEdit.filter(x => x.nome.trim()).map(x => ({ ...x, nome: x.nome.trim(), valor: Math.round((parseMoney(x.valor) || 0) * 100) / 100 }));
        try { await salvarRateio({ ...cfgRateio(), pessoas }); S.ratEdit = null; toast('Participantes salvos'); render(); } catch (e) { toast('Erro: ' + e.message); }
        break;
      }
      case 'fe-ver': S.fech = { mes: a.dataset.m, calc: null, ajuste: S.fech ? S.fech.ajuste : true }; render(); window.scrollTo(0, 0); break;
      case 'fe-salvar': a.disabled = true; await salvarFechamento(); break;
      case 'av-add': {
        const cat = $('#av-cat').value, texto = $('#av-txt').value.trim().replace(/^#/, ''), lim = parseMoney($('#av-lim').value);
        if (!cat && !texto) { toast('Escolha a categoria ou escreva um nome'); break; }
        if (!(lim > 0)) { toast('Digite o valor limite'); break; }
        try { await salvarAvisos([...(S.avisosReg || []), { id: uuid(), cat: cat || null, texto: cat ? null : texto, limite: lim }]); toast('Aviso criado'); } catch (e) { toast('Erro: ' + e.message); }
        break;
      }
      case 'av-del': try { await salvarAvisos((S.avisosReg || []).filter(r => r.id !== a.dataset.id)); } catch (e) { toast('Erro: ' + e.message); } break;
      case 'fx-mes': S.fxMes = addMeses(S.fxMes || mesDe(hoje()), +a.dataset.n); render(); window.scrollTo(0, 0); break;
      case 'fx-cadastro': S.fxCadastro = !S.fxCadastro; render(); break;
      case 'fx-porcat': { const mm = S.fxMes || mesDe(hoje()); S.mes = mm; S.lancMes = mm === mesDe(hoje()) ? S.atual : (S.fxCache && S.fxCache[mm]) || []; S.filtroCat = null; go('porcat'); break; }
      case 'novo-cartao': abrirCartao(null); break;
      case 'editar-cartao': abrirCartao(listaCartoes().find(c => c.etiqueta === a.dataset.tag)); break;
      case 'nova-compra': abrirLancamento(null, { cartao: a.dataset.tag }); break;
      case 'pc-tipo': S.pcTipo = a.dataset.t; S.fatia = { ...S.fatia, pc: null }; render(); break;
      case 'abas-cat': if (S.view !== 'porcat') { if ((S.per || 'mes') !== 'mes' || !S.lancMes) { S.mes = mesDe(hoje()); S.lancMes = S.atual; } S.filtroCat = null; go('porcat'); } break;
      case 'dv-todas': S.dvTodas = !S.dvTodas; render(); break;
      case 'ir-mes': { S.mes = a.dataset.m; if (S.view === 'catdet' && S.det) { S.det.ate = S.mes > S.det.ate ? S.mes : S.det.ate; S.det.hist = null; S.det.all = false; } render(); const mm = S.mes, { ini, fim } = mesRange(mm); const xs = mm === mesDe(hoje()) ? S.atual : await api.lanc.range(ini, fim); if (S.mes === mm) S.lancMes = xs; if (S.view === 'catdet') await carregarDetalhe(); render(); window.scrollTo(0, 0); break; }
      case 'fatia': { const { g, k } = a.dataset; S.fatia = { ...S.fatia, [g]: (S.fatia || {})[g] === k ? null : k }; render(); break; }
      case 'pc-modo': S.pcModo = a.dataset.m; S.fatia = { ...S.fatia, pc: null }; render(); break;
      case 'lc-fut': S.lcFut = !S.lcFut; renderLancList(); break;
      case 'boas-banco': { const B = S.boasBancos || (S.boasBancos = new Set()); const n = a.dataset.n; B.has(n) ? B.delete(n) : B.add(n); render(); break; }
      case 'boas-contas': a.disabled = true; await boasCriarContas(); break;
      case 'boas-passo': S.boasPasso = +a.dataset.p; render(); window.scrollTo(0, 0); break;
      case 'boas-fim': store.set('fin_boas', 1); S.boasPasso = 1; go('painel'); break;
      case 'rec-trocar': trocarRecurso(a.dataset.k); break;
      case 'jg-aba': S.jgAba = a.dataset.a; render(); break;
      case 'jg-trofeu': trofeuSheet(+a.dataset.i); break;
      case 'jg-arte': arteSheet(+a.dataset.i); break;
      case 'det-todos': S.det.all = true; render(); break;
      case 'det-mes': { const mm = a.dataset.m; if (mm === S.mes) break; S.mes = mm; if (S.det) S.det.all = false; S.lancMes = null; render(); const { ini, fim } = mesRange(mm); const xs = mm === mesDe(hoje()) ? S.atual : await api.lanc.range(ini, fim); if (S.mes === mm) { S.lancMes = xs; if (S.view === 'lancamentos') render(); } break; }
      case 'det-voltar': { const pl = S.det && S.det.pilha; if (pl && pl.length) { const prev = pl.pop(); S.det = { ...S.det, kind: prev.kind, id: prev.id, all: false, pilha: pl }; render(); window.scrollTo(0, 0); } else go((S.det && S.det.volta) || 'porcat'); break; }
      case 'pagar': {
        ev.stopPropagation();
        if (S.pagConf !== id) {
          S.pagConf = id; clearTimeout(S._pagConfT);
          const lx = findLanc(id), rec = lx && lx.tipo === 'receita';
          a.classList.add('confirmar');
          a.textContent = lx && lx.data > hoje() ? `${rec ? 'Recebeu' : 'Pagar'} antes de ${fmtCurto(lx.data)}?` : (rec ? 'Confirmar recebido?' : 'Confirmar pagamento?');
          S._pagConfT = setTimeout(() => { S.pagConf = null; render(); }, 5000);
          break;
        }
        S.pagConf = null; clearTimeout(S._pagConfT);
        pagar(id); break;
      }
      case 'pagar-fatura': {
        ev.stopPropagation();
        const k = a.dataset.tag + '|' + a.dataset.data;
        if (S.fatConf !== k) {
          // 1º toque só pede confirmação (evita marcar a fatura paga sem querer, antes do vencimento)
          S.fatConf = k; clearTimeout(S._fatConfT);
          $$('[data-action="pagar-fatura"]').forEach(x => { if (x.dataset.tag + '|' + x.dataset.data === k) { x.classList.add('confirmar'); x.textContent = a.dataset.data > hoje() ? `Pagar antes de ${fmtCurto(a.dataset.data)}?` : 'Confirmar pagamento?'; } });
          S._fatConfT = setTimeout(() => { S.fatConf = null; render(); }, 5000);
          break;
        }
        S.fatConf = null; clearTimeout(S._fatConfT);
        pagarFatura(a.dataset.tag, a.dataset.data); break;
      }
      case 'refresh': a.style.transform = 'rotate(180deg)'; await refresh(); toast('Atualizado'); break;
      case 'ap-mes': S.apMes = a.dataset.m; render(); break;
      case 'ap-lado': S.apLado = a.dataset.l; renderLancList(); break;
      case 'ap-fluxo': S.apFluxo = !S.apFluxo; renderLancList(); break;
      case 'ver-pendentes': S.filtro = 'pendentes'; S.filtroConta = null; S.filtroCat = null; S.busca = ''; S.apMes = a.dataset.m || null; { const R = a.dataset.l ? null : apLados(apMes()); S.apLado = a.dataset.l || (R && !R.pagar.atr && R.receber.atr ? 'receber' : 'pagar'); } go('lancamentos'); break;
      case 'ver-classificar': S.filtro = 'classificar'; S.mes = mesDe(hoje()); S.lancMes = S.atual; go('lancamentos'); break;
      case 'ver-conta': abrirExtrato(id); break;
      case 'cx-conta': abrirExtrato(id, S.cx && S.cx.mes); break;
      case 'cx-mes': { S.cx.mes = addMeses(S.cx.mes, +a.dataset.n); S.cx.lista = null; render(); carregarConta(); break; }
      case 'cx-conferir': conferirConta(); break;
      case 'cx-voltar': go(S.cx && S.cx.volta && S.cx.volta !== 'conta' ? S.cx.volta : 'contas'); break;
      case 'limpar-conta': S.filtroConta = null; render(); break;
      case 'limpar-cat': S.filtroCat = null; render(); break;
      case 'ver-cat': if (id) verCategoria(id); else { if (S.view !== 'lancamentos' && S.view !== 'porcat') { S.mes = mesDe(hoje()); S.lancMes = S.atual; } S.filtroCat = null; go('porcat'); } break;
      case 'caixa': if (jeitoNovo()) { go(a.dataset.c === 'obra' ? 'caixaobra' : 'painel'); break; } S.caixa = a.dataset.c; store.set('fin_caixa', S.caixa); S.filtroCat = null; render(); break;
      case 'buscar': S.busca = a.dataset.q; S.filtroCat = null; S.mes = mesDe(hoje()); S.lancMes = S.atual; go('lancamentos'); try { S.buscaRes = await runSearch(S.busca); } catch (e) {} render(); break;
      case 'filtro': S.filtro = a.dataset.f; render(); break;
      case 'per': {
        const np = a.dataset.p;
        if (np === 'mes') { const ref = S.per === 'custom' ? (S.perFim || hoje()) : (S.perRef || hoje()); if (mesDe(ref) !== S.mes) { S.mes = mesDe(ref); S.lancMes = S.mes === mesDe(hoje()) ? S.atual : null; if (!S.lancMes) { const { ini, fim } = mesRange(S.mes); S.per = np; render(); S.lancMes = await api.lanc.range(ini, fim); render(); break; } } }
        else if (np !== 'custom') { const m0 = mesDe(hoje()); S.perRef = S.mes === m0 ? hoje() : (S.mes < m0 ? mesRange(S.mes).fim : mesRange(S.mes).ini); }
        else if (!S.perIni) { S.perIni = addDays(hoje(), -6); S.perFim = hoje(); }
        S.per = np; S.lancPer = null; render(); break;
      }
      case 'mes-ant': mudarMes(-1); break;
      case 'mes-prox': mudarMes(1); break;
      case 'nova-fixa': abrirFixa(); break;
      case 'editar-fixa': abrirFixa(S.fixas.find(f => f.id === id)); break;
      case 'nova-conta': abrirConta(); break;
      case 'editar-conta': abrirConta(S.contas.find(c => c.id === id)); break;
      case 'nova-cat': abrirCategoria(null, null); break;
      case 'nova-sub': abrirCategoria(null, id); break;
      case 'sub-sug': subSugestoes(id); break;
      case 'editar-cat': abrirCategoria(S.cats.find(c => c.id === id)); break;
      case 'criar-contas-sugeridas': criarContasSugeridas(); break;
      case 'criar-fixas-sugeridas': criarFixasSugeridas(); break;
      case 'tema': {
        const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = t; store.set('fin_theme', t);
        try { localStorage.setItem('fin_theme', t); } catch (e) {}
        $('meta[name=theme-color]').content = t === 'dark' ? '#0b0d12' : '#f4f5fa';
        render(); break;
      }
      case 'fig-rem': removerFigurinha(+a.dataset.i); break;
      case 'rm-ir': S.rmMes = S.mes || mesDe(hoje()); S.rmAba = 'feito'; S.rmOpen = null; go('mes'); break;
      case 'trocar-marca': store.set('fin_marca', BICHIM && recurso('vasco') ? 'vasco' : 'bichim'); location.reload(); break;
      case 'trocar-visual': store.set('fin_visual', store.get('fin_visual', 'limpo') === 'limpo' ? 'completo' : 'limpo'); toast(store.get('fin_visual') === 'limpo' ? 'Painel limpo ligado' : 'Painel completo ligado'); render(); break;
      case 'fgts-editar': editarFgts(); break;
      case 'orc-editar': orcEditar(id); break;
      case 'orc-grupo': orcGrupo(a.dataset.k); break;
      case 'trocar-senha': S.ready = false; S.recovery = true; S.primeira = false; renderLogin(); break;
      case 'orc-lado': S.orcLado = a.dataset.l; render(); break;
      case 'orc-ctrl': orcCtrlEditar(id); break;
      case 'ct-sug': ctLer(); S.ctrlEd.nome = a.dataset.v; S.ctrlEd.curto = ''; if (a.dataset.ic) S.ctrlEd.ic = a.dataset.ic; render(); break;
      case 'ct-ic': ctLer(); S.ctrlEd.ic = a.dataset.v; render(); break;
      case 'ct-conta': ctLer(); { const c = S.ctrlEd.contas, i = c.indexOf(id); i >= 0 ? c.splice(i, 1) : c.push(id); } render(); break;
      case 'ct-salvar': salvarControle(a); break;
      case 'ct-partes': criarPartes(a); break;
      case 'exportar': exportar(a.dataset.t, a); break;
      case 'est-ver': verEstranhos(); break;
      case 'meta-nova': metaNova(a.dataset.p); break;
      case 'casa-criar': casaCriarSheet(false); break;
      case 'casa-entrar': casaCriarSheet(true); break;
      case 'casa-config': casaConfig(); break;
      case 'casa-mes': S.casaMes = addMeses(S.casaMes || mesDe(hoje()), +a.dataset.d); S.casaCatAberta = null; render(); break;
      case 'casa-cat': S.casaCatAberta = S.casaCatAberta === a.dataset.k ? null : a.dataset.k; render(); break;
      case 'meta-abrir': metaAbrir(id); break;
      case 'colchao': { const r = metaReserva(); if (r) metaAbrir(r.id); else metaNova('reserva'); break; }
      case 'imp-conta': S.impConta = id; S.imp = null; go('importar'); break;
      case 'bc-sync': carregarBanco(true); break;
      case 'bc-conferir': conferirBanco(a.dataset.acc); break;
      case 'bc-conferir-cartao': conferirCartao(a.dataset.acc).catch(e => toast('Erro: ' + (e.message || e))); break;
      case 'imp-cancelar': S.imp = null; render(); break;
      case 'imp-salvar': salvarImp(a); break;
      case 'imp-desfazer': desfazerImp(a.dataset.l); break;
      case 'imp-regra': { const r = S.imp && S.imp.rows[+a.dataset.i]; if (r) novaRegra(chaveRegra(r.desc), r.cat || ''); break; }
      case 'regra-nova': novaRegra(); break;
      case 'regra-tirar': { const l = (S.regras || []).slice(); l.splice(+a.dataset.k, 1); salvarRegras(l, 'Regra tirada'); break; }
      case 'orc-sugerir': orcSugerir(); break;
      case 'cons-editar': editarConsorcio(); break;
      case 'rm-mes': S.rmMes = addMeses(S.rmMes || mesDe(hoje()), +a.dataset.n); S.rmOpen = null; render(); break;
      case 'rm-aba': S.rmAba = a.dataset.a; S.rmOpen = null; render(); break;
      case 'rm-graf': { const mm = S.rmMes || mesDe(hoje()); S.pcTipo = 'despesa'; S.mes = mm; S.lancMes = mm === mesDe(hoje()) ? S.atual : (S.rmCache && S.rmCache[mm]) || []; S.filtroCat = null; go('porcat'); break; }
      case 'rm-abrir': { S.rmOpen = S.rmOpen || new Set(); const k = a.dataset.k; S.rmOpen.has(k) ? S.rmOpen.delete(k) : S.rmOpen.add(k); render(); break; }
      case 'sp-mes': S.spMes = addMeses(S.spMes || mesDe(hoje()), +a.dataset.n); S.spCat = null; render(); break;
      case 'sp-ir': if (a.dataset.m !== (S.spMes || mesDe(hoje()))) { S.spMes = a.dataset.m; S.spCat = null; render(); } break;
      case 'sp-cat': S.spCat = S.spCat === a.dataset.k ? null : a.dataset.k; render(); if (S.spCat) setTimeout(() => { const t = [...document.querySelectorAll('.section-title')].pop(); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); break;
      case 'sp-filtro': S.spFiltro = S.spFiltro === a.dataset.f && a.dataset.f !== 'tudo' ? 'tudo' : a.dataset.f; S.spCat = null; render(); break;
      case 'sp-trocar': ev.stopPropagation(); trocarLado(id); break;
      case 'ag-mes': S.agMes = addMeses(S.agMes || mesDe(hoje()), +a.dataset.n); S.agDia = null; render(); break;
      case 'mt-lig': { const c = cfgPainel(), k = a.dataset.k; c.off = c.off.includes(k) ? c.off.filter(x => x !== k) : [...c.off, k]; if (!c.off.includes(k)) { c.ordem = c.ordem.filter(x => x !== k); const on = c.ordem.filter(x => !c.off.includes(x)); const ult = on[on.length - 1]; c.ordem.splice(ult ? c.ordem.indexOf(ult) + 1 : 0, 0, k); } salvarPainel(c); break; }
      case 'mt-mover': { const c = cfgPainel(), k = a.dataset.k, on = c.ordem.filter(x => !c.off.includes(x)), i = on.indexOf(k), j = i + +a.dataset.n; if (j < 0 || j >= on.length) break; [on[i], on[j]] = [on[j], on[i]]; c.ordem = [...on, ...c.ordem.filter(x => c.off.includes(x))]; salvarPainel(c); break; }
      case 'mt-todos': salvarPainel({ ordem: cfgPainel().ordem, off: [] }); toast('Tudo no Painel'); break;
      case 'mt-simples': salvarPainel({ ordem: ['saldo', 'fluxo', 'apagar', 'areceber', 'cartoes', 'obra', 'ifood', ...cfgPainel().ordem.filter(k => !['saldo', 'fluxo', 'apagar', 'areceber', 'cartoes', 'obra', 'ifood'].includes(k))], off: cfgPainel().ordem.filter(k => !['saldo', 'fluxo', 'apagar', 'areceber', 'cartoes', 'obra', 'ifood'].includes(k)) }); toast('Painel só com o essencial'); break;
      case 'mt-padrao': salvarPainel(PAINEL_PADRAO); toast('Painel no padrão'); break;
      case 'pb-cats': S.pbCatsTodas = !S.pbCatsTodas; render(); break;
      case 'pb-mais': S.pbMais = !S.pbMais; if (!S.pbMais) S.pbAberto = null; render(); break;
      case 'pb-abrir': S.apMes = null; S.pbAberto = S.pbAberto === a.dataset.k ? null : a.dataset.k; render(); break;
      case 'pb-jeito': salvarPainel({ ...cfgPainel(), jeito: a.dataset.j }); toast(a.dataset.j === 'completo' ? 'Painel completo' : 'Painel resumido'); break;
      case 'pb-dia': S.agMes = mesDe(a.dataset.d); S.agDia = a.dataset.d; go('agenda'); break;
      case 'ag-dia': S.agDia = S.agDia === a.dataset.d ? null : a.dataset.d; render(); break;
      case 'ag-ics': exportarAgenda(a); break;
      case 'sair': {
        const n = api.net ? api.net.fila().length : 0;
        if (n && !S._sairOk) { S._sairOk = true; setTimeout(() => { S._sairOk = false; }, 6000); toast(`${n} lançamento${n > 1 ? 's ainda não foram enviados' : ' ainda não foi enviado'}. ${n > 1 ? 'Eles esperam' : 'Ele espera'} aqui até você entrar de novo. Toque em Sair outra vez.`); break; }
        await api.signOut(); break;
      }
      case 'net-ver': netSheet(); break;
      case 'aviso-cel': avisoSheet(); break;
      case 'trava': travaTrocar(); break;
      case 'apagar-conta': apagarContaSheet(); break;
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('.item[data-action]')) ev.target.click();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.ready && !$('#sheet-root').innerHTML) refresh(); });

  // tema salvo como string pura (não JSON) para o script inline do <head>
  try { const t = localStorage.getItem('fin_theme'); if (t && t.startsWith('"')) localStorage.setItem('fin_theme', JSON.parse(t)); } catch (e) {}
  if (document.documentElement.dataset.theme === 'light') $('meta[name=theme-color]').content = '#f4f5fa';

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  if (api.net) netLigar();
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.ir === 'agenda' && S.ready) { closeSheet(true); S.agMes = null; S.agDia = null; go('agenda'); } });
  boot().then(() => { if (S.ready && api.net && api.net.fila().length) netTentar(); });
})();
