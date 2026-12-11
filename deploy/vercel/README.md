# Comunidade Transbordo na Vercel

Este pacote publica a interface atual em Next.js. Os arquivos visuais sao copiados
do projeto original pelo comando `node scripts/prepare-vercel.mjs`, executado na
raiz do projeto. Nao edite as copias geradas em `outputs/vercel-site`.

## Dados e editor

O backend existente (endereço definido em `TRANSBORDO_BACKEND_URL`)
continua sendo a origem dos dados do editor, sessoes e contadores. A Vercel recebe
as chamadas no proprio dominio e encaminha apenas as rotas conhecidas. Nenhuma
senha, token de plataforma ou banco local acompanha este pacote. Nao foi criado
um novo banco nem contratado um servico pago.

Nao desative o backend anterior: isso interromperia a edicao e as metricas.
O site publico continua renderizando o conteudo padrao se a API estiver fora do
ar; configuracoes salvas so estao disponiveis quando o backend responde.
Os acessos continuam compartilhados com o endereco antigo. Nao representam
pessoas unicas nem confirmacao de compra. A autenticacao do editor permanece
com as credenciais existentes; a senha curta atual deve ser substituida na origem.

## Publicacao

1. Execute `node scripts/prepare-vercel.mjs` na raiz.
2. Em `outputs/vercel-site`, execute `npm ci`, `npm test` e `npm run build`.
3. Publique essa pasta com o CLI autenticado da Vercel, no projeto correto.
4. Verifique a home, `/editor`, as APIs, `/checkout`, `robots.txt` e `sitemap.xml`.

O endereco canonico padrao e `https://comunidadetransbordo.com.br`.
Para outro dominio, defina `NEXT_PUBLIC_SITE_URL` ao executar o preparador.
O pacote nao inclui arquivos de autenticacao do CLI, `.env`, banco D1 local,
backups, caches ou dados de navegacao.
