# Comunidade Transbordo: site com editor visual para uma comunidade de eventos

Site da Comunidade Transbordo – Alquimia Feminina (cliente real), com um **editor visual próprio**: a organizadora altera textos, imagens, cores, links e seções no próprio site, sem depender de um desenvolvedor, e acompanha quantas pessoas clicam para comprar o ingresso.

**No ar:** https://comunidade-transbordo.vercel.app

![Página inicial](docs/screenshot-desktop.png)

## O problema

A comunidade organiza encontros presenciais, vende os ingressos no Sympla e reúne as participantes num grupo de WhatsApp. A organizadora precisava de:

- um site que apresentasse a comunidade, os encontros, as convidadas e os apoiadores;
- poder atualizar sozinha o conteúdo de cada edição;
- saber se o site estava levando as pessoas à compra.

## A solução

| Para quem visita | Para quem organiza |
| --- | --- |
| Página com a comunidade, momentos dos encontros, palco das convidadas, apoiadores e contagem regressiva | Login em `/editor`; depois disso, o próprio site fica editável |
| Botões para o grupo e para inscrição pelo WhatsApp | Edição de textos, imagens, botões e ícones direto na página |
| Compra do ingresso pelo Sympla, via o redirecionador `/checkout` | Painel de ajustes: cores, destinos dos links, visibilidade das seções |
| | Métricas: carregamentos da página e cliques para o checkout |
| | Aviso de alterações não salvas; fotos comprimidas no navegador antes de enviar (até 1200 px e 420 KB) |

## Arquitetura

```
Navegador ──▶ Vercel (Next.js 16) ──proxy com lista de rotas permitidas──▶ Cloudflare Worker ──▶ D1 (SQLite)
                    │                                                        │
                    └─ páginas e imagens                                     └─ editor, sessões e métricas
```

| Camada | Tecnologias |
| --- | --- |
| Interface | React 19, TypeScript, Tailwind CSS 4 |
| Aplicação | vinext (App Router compatível com Next.js sobre Vite) num Cloudflare Worker |
| Dados | Cloudflare D1 com esquema e migrações em Drizzle |
| Publicação | Vercel: front-end em Next.js 16 e proxy para o Worker, que segue como fonte dos dados |
| Qualidade | `node:test` com SQLite em memória, ESLint com `jsx-a11y`, auditorias com Playwright e axe-core |

## Segurança

- Sessão assinada com HMAC em cookie `HttpOnly`, `Secure` e `SameSite=Lax`.
- Limite de tentativas de login (bloqueio de 15 minutos).
- Alterações vindas de outra origem são recusadas (CSRF).
- Validação de entrada, limite de tamanho do corpo das requisições e da configuração (2 MB).
- O proxy da Vercel só repassa as rotas e os métodos previstos, remove parâmetros de consulta e desliga o cache. Coberto por testes em [`deploy/vercel/tests`](deploy/vercel/tests).
- As credenciais do editor ficam em segredos do servidor. Sem `EDITOR_PASSWORD` configurado, o login fica fechado.

## Como rodar

Requisito: Node.js 22.13 ou mais recente.

```bash
npm ci
npm run build
npx wrangler d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_site_editor_content.sql
npm run dev
```

Segredos do servidor, sem prefixo público e nunca versionados:

| Variável | Uso |
| --- | --- |
| `EDITOR_ALLOWED_EMAILS` | E-mails autorizados a editar, separados por vírgula |
| `EDITOR_PASSWORD` | Senha do editor |
| `EDITOR_SESSION_SECRET` | Chave das sessões (opcional; se faltar, uma chave aleatória é gerada e guardada no D1) |
| `TRANSBORDO_BACKEND_URL` | Endereço do Worker usado pelo proxy da Vercel |

Validação: `npm run lint`, `npm run typecheck` e `npm test`.

## O que as métricas significam

O painel conta carregamentos da página e acessos ao `/checkout`. Recarregamentos e automações também entram na contagem: não são pessoas únicas nem vendas confirmadas. A venda acontece no Sympla.

## Créditos

Projeto desenvolvido para a Comunidade Transbordo – Alquimia Feminina e exibido com autorização. A marca, os textos e as fotos pertencem à comunidade e às pessoas retratadas.

Nesta versão pública, as credenciais e o endereço do servidor foram retirados do código e passaram a vir de configuração.
