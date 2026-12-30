# Finanças

Sistema pessoal de finanças. Site estático (Cloudflare) + Supabase (login, banco e comprovantes).

- `index.html`, `app.js`, `app.css`: o app (JS puro, sem build).
- `config.js`: URL do Supabase e chave publicável (pode ser pública; a segurança vem do login + RLS). Nunca coloque a service_role aqui.
- `supabase/`: migrações SQL na ordem aplicada.
- Abra com `?demo` para testar com dados de exemplo salvos só no navegador.
- Endereço antigo, até a troca acabar: a `main` também vai para o GitHub Pages (workflow "pages build and deployment").
- Endereço do app: https://bichim.vitorcmartins82.workers.dev. Tudo que entra na `main` vai sozinho para a Cloudflare; `wrangler.jsonc` publica a mesma pasta como Worker `bichim`, sem build (`npx wrangler deploy`). `.assetsignore` diz o que não vai para o site.
