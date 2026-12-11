// Literal client copy, checked against both server HTML and hydrated section text.
export const copyContract = [
  { section: ".memory-section", texts: [
    "PALCO — MULHERES QUE TRANSBORDAM",
    "O primeiro encontro Transbordo nasceu com o desejo de criar um espaço onde mulheres pudessem se reencontrar, compartilhar suas histórias e transbordar sua essência.",
    "Mas o encontro foi apenas o começo.",
    "Palco — Lidiane transbordando",
    "Precisa ocupar o seu lugar.",
    "Cada detalhe preparado com muito carinho.",
    "Honrando histórias que inspiram.",
  ] },
  { section: ".proof-section", texts: ["Construído por mulheres", "Uma comunidade que cresce, conecta e transforma histórias."] },
  { section: ".moments-section", texts: ["O primeiro encontro abriu a história. Os Momentos Transbordo de julho, agosto e setembro fortaleceram os laços e deram continuidade à comunidade."] },
  { section: ".moments-timeline", texts: ["17/06 - JUNHO", "22/07 - JULHO", "Momento Transbordo", "09/08 — AGOSTO", "Pequenas ações, grandes transformações", "23/09 — SETEMBRO", "Pare de se esconder: assuma o seu lugar"] },
  { section: ".latest-moment-panel", texts: [
    "Transbordo",
    "Um evento gratuito, realizado com propósito para inspirar, conectar e transformar a vida de outras mulheres. Realizado pelas mulheres da Comunidade Transbordo.",
    "Você não precisa enfrentar tudo sozinha",
    "Por Érica Paro e Elaine Bianor.",
    "Mulheres transbordando",
    "Duas mulheres, um propósito: transbordar e transformar vidas.",
  ] },
  { section: ".essence-section", texts: [
    "NOSSA ESSÊNCIA EM MOVIMENTO",
    "Onde mulheres se encontram, histórias se conectam e vidas transbordam.",
    "Cada momento fortalece laços, desperta possibilidades e transforma conexões em experiências que vão além dos eventos.",
  ] },
  { section: ".inside-section", texts: [
    "INSIDE TRANSBORDO",
    "O Momento termina. A conexão continua.",
    "O INSIDE nasceu para transformar encontros em conexões reais.",
  ] },
  { section: ".inside-gallery-section", texts: [
    "Porque comunidade não é apenas estar juntas em um momento. É criar pontes, fortalecer umas às outras e transbordar além do Momento.",
    "Quem transborda, cresce.",
  ] },
  { section: ".stage-section", texts: [
    "Histórias que também transbordam.",
    "Quando aquilo que carregamos deixa de ser apenas nosso e começa a alcançar outras mulheres, acontece o Transbordo.",
    "Nenhuma dessas mulheres está aqui por acaso. Cada uma representa uma forma diferente de transbordar.",
  ] },
  { section: ".lidiane-section", texts: [
    "Prazer, sou Lidiane!",
    "Empreendedora há 12 anos, idealizadora da Alquimia Feminina e da Comunidade Transbordo.",
    "Minha trajetória é feita de sonhos, desafios, conquistas e transformações. Ao longo desses anos, aprendi que empreender vai muito além de construir um negócio. É também reconhecer nosso valor, superar medos e ter coragem de ocupar nosso lugar.",
    "A Alquimia Feminina nasceu da minha própria transformação, mas ganhou um propósito maior quando percebi que minha caminhada poderia inspirar e abrir caminhos para outras mulheres.",
    "Hoje, meu desejo é criar conexões verdadeiras, fortalecer o empreendedorismo feminino e gerar oportunidades para que mais mulheres reconheçam sua força e seu potencial.",
    "Alquimia Feminina — A arte da transformação.",
    "Comunidade Transbordo — Quem transborda, cresce!",
  ] },
  { section: ".impact-section", texts: [
    "Você não precisa empreender sozinha.",
    "A Comunidade Transbordo nasceu para conectar mulheres, fortalecer sonhos e transformar apoio em oportunidades reais.",
    "Aqui acreditamos que cada mulher tem sua própria história, seus talentos e seu potencial e que quando nos unimos, compartilhamos experiências, abrimos portas e crescemos juntas.",
    "Porque quem transborda, cresce!",
  ] },
];

export const removedCopy = [
  "O 1º Transbordo nasceu", "Conversas que despertam. Conexões que transformam.",
  "A força do Transbordo aparece nos detalhes.", "Histórias reais ganhando voz.",
  "Mulheres ocupando o seu lugar.", "Cuidado desde a chegada.", "Pequenos gestos que ficam.",
  "Uma comunidade validada pela presença de quem escolhe crescer junto.",
  "Mulheres que fizeram acontecer e transbordaram juntas.",
  "Mulheres compartilhando o palco e a caminhada.", "Lidiane no centro das conexões do evento.",
  "Do primeiro encontro às conexões que continuam.", "As conversas seguem tecendo novas conexões.",
  "Conversas em dupla, escuta e novas histórias compartilhadas.", "Voz confirmada", "Insights",
  "Bem Casadinhos", "A experiência também mora nos detalhes, nas pausas e nas conversas.",
];

export const normalizeCopy = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase();
