"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { defaultEditorConfig, mergeEditorConfig, type SectionKey, type SiteEditorConfig } from "./editor-config";
import { compressImageFile } from "./image-tools";
import { readPublishedConfig, sameConfig } from "./editor-publication";
import imageDimensions from "./image-dimensions.json";

type Countdown = {
  dias: number;
  horas: number;
  min: number;
  seg: number;
};

type LenisInstance = {
  raf: (time: number) => void;
  destroy?: () => void;
};

type LenisConstructor = new (options: {
  duration: number;
  easing: (t: number) => number;
  smoothWheel: boolean;
}) => LenisInstance;

type EditableTextTag = "span" | "p" | "strong" | "h2" | "h3" | "small" | "blockquote";

type EditableTextProps = {
  as?: EditableTextTag;
  className?: string;
  enabled: boolean;
  multiline?: boolean;
  value: string;
  label: string;
  onChange: (value: string) => void;
};

function EditableText({
  as: Tag = "span",
  className,
  enabled,
  multiline = false,
  value,
  label,
  onChange,
}: EditableTextProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!multiline && event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  };

  if (!enabled) {
    return <Tag className={className}>{value}</Tag>;
  }

  return (
    <Tag
      className={["inline-edit-target", className].filter(Boolean).join(" ")}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={`Editar ${label}`}
      data-edit-label={label}
      onBlur={(event) => onChange((multiline ? event.currentTarget.innerText : event.currentTarget.textContent ?? "").trim())}
      onKeyDown={handleKeyDown}
    >
      {value}
    </Tag>
  );
}

type EditableImageProps = {
  enabled: boolean;
  src: string;
  alt: string;
  className?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  decoding?: "async" | "auto" | "sync";
  label: string;
  style?: CSSProperties;
  onChange: (value: string) => void;
};

function EditableImage({
  enabled,
  src,
  alt,
  className,
  loading = "lazy",
  fetchPriority,
  decoding = "async",
  label,
  style,
  onChange,
}: EditableImageProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      onChange(await compressImageFile(file));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível trocar a imagem.");
    } finally {
      setBusy(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const image = (
    // The inline editor accepts local uploads and data URLs, which are not compatible with Next image optimization.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={src}
      alt={alt}
      width={(imageDimensions as Record<string, { width: number; height: number }>)[src]?.width}
      height={(imageDimensions as Record<string, { width: number; height: number }>)[src]?.height}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding={decoding}
      style={style}
    />
  );

  if (!enabled) {
    return image;
  }

  return (
    <label className="editable-image-shell" data-edit-label={label}>
      {image}
      <span className="editable-image-badge">{busy ? "Preparando..." : "Trocar foto"}</span>
      {error ? <span className="editable-image-error">{error}</span> : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label={`Trocar ${label}`}
        onChange={(event) => handleFile(event.target.files?.[0])}
      />
    </label>
  );
}

type SiteHomeProps = {
  editorMode?: boolean;
  editorConfig?: SiteEditorConfig;
  onEditorConfigChange?: (config: SiteEditorConfig) => void;
  editorToolbar?: ReactNode;
};

declare global {
  interface Window {
    Lenis?: LenisConstructor;
  }
}

const eventDate = new Date("2026-10-31T16:00:00-03:00");
const introDurationMs = 900;
const SITE_URL = "https://comunidade-transbordo.vercel.app";
const SITE_NAME = "Comunidade Transbordo Alquimia Feminina";
const SITE_DESCRIPTION =
  "Participe do 2º Encontro Transbordo Alquimia Feminina em Porangaba: uma tarde de histórias, conexões, comunidade e crescimento entre mulheres.";
const OG_IMAGE_URL = `${SITE_URL}/og.png`;
const EVENT_URL = "https://www.sympla.com.br/evento/2-encontro-transbordo-alquimia-feminina/3585786";
const TICKETS_URL = "https://www.sympla.com.br/meus-ingressos";
const COMMUNITY_GROUP_URL = "https://chat.whatsapp.com/J2aVC1luR381ARWDt9cSfa";

type StageItem = {
  id: string;
  name: string;
  role: string;
  status: string;
  text: string;
  image: string;
  alt: string;
  position: string;
  mediaType?: "logo";
};

const socialProofMessages = [
  "Histórias, presença e conexões entre mulheres.",
  "A comunidade segue crescendo para o próximo Transbordo.",
  "Inscrições abertas pelo Sympla para o 2º Encontro.",
];

const timeline = [
  {
    editorId: "0",
    month: "17/06 - JUNHO",
    date: "Momento Transbordo",
    title: "Nossa história começou aqui.",
    body: "O primeiro momento deu origem à comunidade e abriu caminho para que novas conexões continuassem depois do evento principal.",
    image: "/transbordo/primeiro-encontro-transbordo.jpeg",
    alt: "Lidiane de colete rosa com as participantes do primeiro Encontro Transbordo",
  },
  {
    editorId: "july",
    month: "22/07 - JULHO",
    date: "Momento Transbordo",
    title: "Conexões que continuam.",
    body: "O Momento Transbordo de julho deu continuidade à nossa história, aproximando mulheres e fortalecendo os laços da comunidade.",
    image: "/transbordo/momento-julho-atualizado.jpeg",
    alt: "Mulheres reunidas no Momento Transbordo de julho, com Lidiane ao centro",
  },
  {
    editorId: "1",
    month: "09/08 — AGOSTO",
    date: "Momento Transbordo",
    title: "Pequenas ações, grandes transformações",
    body: "O momento de agosto fortaleceu a roda com escuta, acolhimento e continuidade entre mulheres da comunidade.",
    image: "/transbordo/momento-comunidade-agosto-circulo.jpeg",
    alt: "Mulheres reunidas no segundo momento da Comunidade Transbordo",
  },
  {
    editorId: "2",
    month: "23/09 — SETEMBRO",
    date: "Momento Transbordo",
    title: "Pare de se esconder: assuma o seu lugar",
    body: "O Momento Transbordo de setembro convidou as mulheres a reconhecer sua força e assumir o seu lugar na comunidade.",
    image: "/transbordo/momento-comunidade-setembro-circulo.jpeg",
    alt: "Mulheres reunidas no terceiro momento da Comunidade Transbordo",
  },
];

const latestMomentHighlights = [
  {
    src: "/transbordo/momento-setembro-card.jpeg",
    label: "Palestra",
    title: "Você não precisa enfrentar tudo sozinha",
    alt: "Arte da palestra Você não precisa enfrentar tudo sozinha com Érica Paro e Elaine Bianor",
  },
  {
    src: "/transbordo/momento-setembro-mulheres-palco.jpeg",
    label: "Partilha",
    title: "Mulheres transbordando",
    alt: "Mulheres compartilhando o palco durante o evento Transbordo",
  },
  {
    src: "/transbordo/momento-setembro-marcas.jpeg",
    label: "Marcas",
    title: "Apoios que também transbordaram.",
    alt: "Apresentação das marcas apoiadoras no evento Transbordo",
  },
  {
    src: "/transbordo/momento-setembro-conexao.jpeg",
    label: "Conexões",
    title: "Duas mulheres, um propósito: transbordar e transformar vidas.",
    alt: "Lidiane ao lado de participante durante conexão do evento Transbordo",
  },
];

// Preserve saved editor IDs when removing a photo from the gallery.
const insideGallery = [
  { src: "/transbordo/inside-01.jpeg", alt: "Duas mulheres em um encontro de conexão do INSIDE" },
  { src: "/transbordo/inside-02.jpeg", alt: "Duas mulheres sorrindo em uma mesa durante conexão do INSIDE" },
  { src: "/transbordo/inside-03.jpeg", alt: "Duas mulheres em chamada online durante conexão do INSIDE" },
  { src: "/transbordo/inside-04.jpeg", alt: "Duas mulheres em selfie durante conexão do INSIDE" },
  { src: "/transbordo/inside-05.jpeg", alt: "Duas mulheres reunidas em uma mesa de café" },
  { src: "/transbordo/inside-06.jpeg", alt: "Duas mulheres compartilhando um lanche durante encontro de conexão" },
  { src: "/transbordo/inside-07.jpeg", alt: "Duas mulheres em uma mesa durante momento de escuta" },
  { src: "/transbordo/inside-08.jpeg", alt: "Duas mulheres em encontro da Comunidade Transbordo" },
  { src: "/transbordo/inside-09.jpeg", alt: "Duas mulheres em chamada online durante o INSIDE" },
  { src: "/transbordo/inside-10.jpeg", alt: "Duas mulheres sorrindo em chamada online" },
  { src: "/transbordo/inside-11.jpeg", alt: "Duas mulheres sentadas em um espaço iluminado" },
  { src: "/transbordo/inside-12.jpeg", alt: "Duas mulheres em encontro ao ar livre no Rancho" },
  { src: "/transbordo/inside-conexao-outubro-2026.jpeg", alt: "Duas mulheres sorrindo em uma selfie durante uma conexão do INSIDE" },
].map((item, editorId) => ({ ...item, editorId })).filter(item => item.editorId !== 6);

const supporters = [
  { editorId: 0, name: "Festa no Ar", image: "/transbordo/apoio-festa-no-ar.jpeg" },
  { editorId: 1, name: "Mayara Chinen", image: "/transbordo/apoio-mayara-chinen.jpeg" },
  { editorId: 2, name: "Érica Paro", image: "/transbordo/apoio-erica-paro.jpeg" },
  // Keep the original editor IDs after removing a partner, so saved logos do not shift.
  { editorId: 4, name: "Colcha de Retalho", image: "/transbordo/apoio-colcha-retalho.jpeg" },
  { editorId: 5, name: "Pam Bertin Podoterapeuta", image: "/transbordo/apoio-pam-bertin.jpeg" },
  { editorId: 6, name: "Cá Corrêa Studio", image: "/transbordo/apoio-ca-correa.jpeg" },
  { editorId: 7, name: "Rancho Polparia", image: "/transbordo/apoio-rancho-polparia.jpeg" },
  { editorId: 8, name: "Vijaya Holística", image: "/transbordo/apoio-vijaya-holistica.jpeg" },
  { editorId: 9, name: "Doçuras da Juh", image: "/transbordo/apoio-docuras-juh.jpeg" },
];

const essences = [
  {
    icon: "lotus",
    title: "Se reencontrar",
    body: "Reconhecer a própria história, lembrar do que sustenta a sua caminhada e voltar para si com mais clareza.",
  },
  {
    icon: "users",
    title: "Compartilhar",
    body: "Transformar vivências, negócios, aprendizados e conversas em apoio real para outras mulheres.",
  },
  {
    icon: "diamond",
    title: "Transbordar",
    body: "Deixar que aquilo que já existe em você ganhe presença, voz e movimento no mundo.",
  },
];

const pillars = [
  {
    title: "Histórias reais",
    text: "Conversas e conteúdos compartilhados por mulheres com diferentes trajetórias.",
  },
  {
    title: "Conexões",
    text: "Um ambiente pensado para aproximação, troca e novas relações.",
  },
  {
    title: "Experiência",
    text: "Momentos que vão além do palco: ambiente, café, conversas e convivência.",
  },
];

const stage: StageItem[] = [
  {
    id: "maria-jose",
    name: "Maria José",
    role: "Mulher de Propósito",
    status: "Convidada especial",
    text: "Quando Deus te chama para um propósito.",
    image: "/transbordo/speaker-maria-jose-confirmada.jpeg",
    alt: "Retrato de Maria José, convidada especial do 2º Encontro Transbordo",
    position: "center 40%",
  },
  {
    id: "vania-vijaya",
    name: "Vânia Vijaya",
    role: "Massoterapeuta • Vijaya Holística",
    status: "Convidada especial",
    text: "Cuidar de si também é se reencontrar.",
    image: "/transbordo/speaker-vania-vijaya-confirmada.jpeg",
    alt: "Retrato de Vânia Vijaya, convidada especial do 2º Encontro Transbordo",
    position: "center 40%",
  },
  {
    id: "mayara-chinen",
    name: "Mayara Chinen",
    role: "Especialista em PNL",
    status: "Convidada especial",
    text: "Mude sua mente, transforme seus caminhos.",
    image: "/transbordo/speaker-mayara-chinen-confirmada.jpeg",
    alt: "Retrato de Mayara Chinen, convidada especial do 2º Encontro Transbordo",
    position: "center 42%",
  },
  {
    id: "camila-correa",
    name: "Camila Corrêa",
    role: "Empreendedora • Studio Ca Corrêa",
    status: "Convidada especial",
    text: "Quando você decide acreditar em você.",
    image: "/transbordo/speaker-camila-correa-confirmada.jpeg",
    alt: "Retrato de Camila Corrêa, convidada especial do 2º Encontro Transbordo",
    position: "center 42%",
  },
  {
    id: "juscelina-melo",
    name: "Juscelina Melo",
    role: "Empreendedora • Doçuras da Juh",
    status: "Convidada especial",
    text: "Da coragem de começar ao sonho de crescer.",
    image: "/transbordo/speaker-juscelina-melo-confirmada.jpeg",
    alt: "Retrato de Juscelina Melo, convidada especial do 2º Encontro Transbordo",
    position: "center 40%",
  },
  {
    id: "erica-paro",
    name: "Érica Paro",
    role: "Psicanalista",
    status: "Convidada especial",
    text: "Pare de se esconder: assuma o seu lugar.",
    image: "/transbordo/speaker-erica-paro.jpeg",
    alt: "Retrato de Érica Paro, convidada especial do 2º Encontro Transbordo",
    position: "center 36%",
  },
  {
    id: "vanessa-brito",
    name: "Vanessa Brito",
    role: "Empreendedora • Rancho Polparia",
    status: "Convidada especial",
    text: "Por trás de um negócio, existe uma mulher que decidiu não desistir.",
    image: "/transbordo/speaker-vanessa-brito-confirmada.jpeg",
    alt: "Retrato de Vanessa Brito, convidada especial do 2º Encontro Transbordo",
    position: "center 42%",
  },
];

const communityValues = [
  {
    name: "Presença",
    text: "Um espaço para compartilhar a própria história, ser ouvida e reconhecer o seu lugar.",
  },
  {
    name: "Continuidade",
    text: "O Transbordo aproximou mulheres que antes caminhavam sozinhas. A conexão continuou depois do encontro.",
  },
  {
    name: "Propósito",
    text: "Negócios, presença e coragem encontram espaço em uma comunidade construída por mulheres.",
  },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: "pt-BR",
      description: SITE_DESCRIPTION,
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/transbordo/logo-comunidade-transbordo.jpeg`,
      sameAs: [COMMUNITY_GROUP_URL],
    },
    {
      "@type": "Event",
      "@id": `${SITE_URL}/#evento`,
      name: "2º Encontro Transbordo Alquimia Feminina",
      description: SITE_DESCRIPTION,
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      startDate: "2026-10-31T16:00:00-03:00",
      image: [OG_IMAGE_URL, `${SITE_URL}/transbordo/primeiro-encontro-transbordo.jpeg`],
      url: SITE_URL,
      offers: {
        "@type": "Offer",
        url: EVENT_URL,
        price: "29.90",
        priceCurrency: "BRL",
        availability: "https://schema.org/InStock",
      },
      location: {
        "@type": "Place",
        name: "Centro Cultural de Porangaba",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Porangaba",
          addressRegion: "SP",
          addressCountry: "BR",
        },
      },
      organizer: {
        "@id": `${SITE_URL}/#organization`,
      },
      performer: stage.map((item) => ({
        "@type": "Person",
        name: item.name,
        description: `${item.role}. ${item.text}`,
        image: `${SITE_URL}${item.image}`,
      })),
    },
  ],
};

function getCountdown(): Countdown {
  const distance = Math.max(eventDate.getTime() - Date.now(), 0);
  const dias = Math.floor(distance / (1000 * 60 * 60 * 24));
  const horas = Math.floor((distance / (1000 * 60 * 60)) % 24);
  const min = Math.floor((distance / (1000 * 60)) % 60);
  const seg = Math.floor((distance / 1000) % 60);

  return { dias, horas, min, seg };
}

function pad(value: number) {
  return value.toString().padStart(2, "0");
}

type IconName = "arrow" | "bag" | "calendar" | "clock" | "diamond" | "heart" | "lock" | "lotus" | "map" | "quote" | "users" | "whatsapp";

const editableIconOptions: IconName[] = ["lotus", "users", "diamond", "heart", "calendar", "clock", "map", "quote", "bag", "whatsapp"];

function isIconName(value: string): value is IconName {
  return editableIconOptions.includes(value as IconName) || ["arrow", "lock"].includes(value);
}

function Icon({ name }: { name: IconName }) {
  if (name === "arrow") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M5 12h14M14 7l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "calendar") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 3v4M16 3v4M3 10h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "bag") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M6.5 8.5h11l1 11.5h-13l1-11.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "lock") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === "clock") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 7v5l3 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "diamond") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="m3 8 4-5h10l4 5-9 13L3 8Z M3 8h18 M7 3l5 18 5-18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "heart") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "lotus") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M12 20c-4-3-6-7-5-11 3 1 5 3 5 6 0-4 2-7 5-9 2 5 0 10-5 14Z M7 11c-2 0-4 1-5 2 2 4 5 6 10 7 M17 11c2 0 4 1 5 2-2 4-5 6-10 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "map") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  if (name === "quote") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M10 6H5a2 2 0 0 0-2 2v5h5c0 3-1 4-3 5M21 6h-5a2 2 0 0 0-2 2v5h5c0 3-1 4-3 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === "whatsapp") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
        <path d="M5.4 18.8 6.5 15A7.1 7.1 0 1 1 9 17.4l-3.6 1.4Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.3 8.7c.2-.5.4-.6.8-.6h.5c.2 0 .4.1.5.4l.7 1.6c.1.3 0 .5-.2.7l-.4.5c.7 1.2 1.6 2.1 2.9 2.8l.5-.5c.2-.2.5-.3.8-.1l1.5.7c.3.1.4.3.4.6v.5c0 .5-.2.7-.6.9-.5.2-1.4.3-2.6-.2-2.9-1.1-5.1-3.3-6.2-6.1-.4-1.1-.2-1.9 0-2.2Z" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 20c0-4 2.5-7 6-7s6 3 6 7M16 6a3 3 0 0 1 0 6M17 14c2.5.5 4 2.6 4 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function useCountdown() {
  const [countdown, setCountdown] = useState<Countdown>({ dias: 0, horas: 0, min: 0, seg: 0 });

  useEffect(() => {
    const interval = window.setInterval(() => setCountdown(getCountdown()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  return countdown;
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    document.head.appendChild(script);
  });
}

export function SiteHome({ editorMode = false, editorConfig, onEditorConfigChange, editorToolbar }: SiteHomeProps = {}) {
  const countdown = useCountdown();
  const [introProgress, setIntroProgress] = useState(0);
  const [introPhase, setIntroPhase] = useState<"playing" | "leaving" | "done">(editorMode ? "done" : "playing");
  const [socialProofIndex, setSocialProofIndex] = useState(0);
  const [socialProofVisible, setSocialProofVisible] = useState(false);
  const [publicSiteConfig, setPublicSiteConfig] = useState<SiteEditorConfig>(defaultEditorConfig);
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);
  const closeMobileMenu = () => {
    if (!editorMode && mobileMenuRef.current) mobileMenuRef.current.open = false;
  };
  const siteConfig = editorMode ? editorConfig ?? defaultEditorConfig : publicSiteConfig;
  const EVENT_URL = "/checkout";
  const WHATSAPP_URL = siteConfig.event.whatsappUrl || defaultEditorConfig.event.whatsappUrl;
  const COMMUNITY_GROUP_URL = siteConfig.event.groupUrl || defaultEditorConfig.event.groupUrl;
  const sectionEnabled = (key: SectionKey) => siteConfig.sections[key] !== false;
  const updateSiteConfig = (next: SiteEditorConfig) => {
    if (editorMode) {
      onEditorConfigChange?.(next);
      return;
    }

    setPublicSiteConfig(next);
  };
  const updateContent = (key: string, value: string) => {
    updateSiteConfig({
      ...siteConfig,
      content: {
        ...siteConfig.content,
        [key]: value,
      },
    });
  };
  const updateImageField = (key: keyof SiteEditorConfig["images"], value: string) => {
    updateSiteConfig({
      ...siteConfig,
      images: {
        ...siteConfig.images,
        [key]: value,
      },
    });
  };
  const updateExtraImage = (key: string, value: string) => {
    updateSiteConfig({
      ...siteConfig,
      extraImages: {
        ...siteConfig.extraImages,
        [key]: value,
      },
    });
  };
  const updateGroup = <K extends keyof SiteEditorConfig>(key: K, value: Partial<SiteEditorConfig[K]>) => {
    updateSiteConfig({
      ...siteConfig,
      [key]: {
        ...(siteConfig[key] as Record<string, unknown>),
        ...(value as Record<string, unknown>),
      },
    });
  };
  const getText = (key: string, fallback: string) => siteConfig.content[key] ?? fallback;
  const getImage = (key: string, fallback: string) => siteConfig.extraImages[key] ?? fallback;
  const E = ({
    id,
    children,
    as = "span",
    className,
    multiline,
  }: {
    id: string;
    children: string;
    as?: EditableTextTag;
    className?: string;
    multiline?: boolean;
  }) => (
    <EditableText
      as={as}
      enabled={editorMode}
      value={getText(id, children)}
      label={id}
      className={className}
      multiline={multiline}
      onChange={(value) => updateContent(id, value)}
    />
  );
  const editableImage = (
    id: string,
    src: string,
    alt: string,
    label: string,
    props: Omit<EditableImageProps, "enabled" | "src" | "alt" | "label" | "onChange"> = {},
  ) => (
    <EditableImage
      {...props}
      enabled={editorMode}
      src={getImage(id, src)}
      alt={alt}
      label={label}
      onChange={(value) => updateExtraImage(id, value)}
    />
  );
  const editableIcon = (id: string, fallback: IconName, label: string) => {
    const saved = getText(id, fallback);
    const current = isIconName(saved) ? saved : fallback;

    if (!editorMode) {
      return <Icon name={current} />;
    }

    return (
      <button
        type="button"
        className="editable-icon-shell"
        data-edit-label={label}
        aria-label={`Trocar ${label}`}
        onClick={() => {
          const index = editableIconOptions.indexOf(current);
          const next = editableIconOptions[(index + 1) % editableIconOptions.length] ?? fallback;
          updateContent(id, next);
        }}
      >
        <Icon name={current} />
        <span>Trocar</span>
      </button>
    );
  };
  const configImage = (
    key: keyof SiteEditorConfig["images"],
    alt: string,
    label: string,
    props: Omit<EditableImageProps, "enabled" | "src" | "alt" | "label" | "onChange"> = {},
  ) => (
    <EditableImage
      {...props}
      enabled={editorMode}
      src={siteConfig.images[key]}
      alt={alt}
      label={label}
      onChange={(value) => updateImageField(key, value)}
    />
  );
  const themeVars = useMemo(
    () => ({
      "--editor-pink": siteConfig.theme.primaryPink,
      "--editor-pink-deep": siteConfig.theme.deepPink,
      "--editor-gold": siteConfig.theme.gold,
      "--editor-bg": siteConfig.theme.background,
      "--editor-ink": siteConfig.theme.ink,
    }) as CSSProperties,
    [siteConfig.theme],
  );
  const countItems = useMemo(
    () => [
      { label: "mulheres no 1º momento", value: 30, suffix: "+" },
      { label: "momentos da comunidade", value: 3, suffix: "" },
      { label: "novo encontro presencial", value: 2, suffix: "º" },
    ],
    [],
  );

  useEffect(() => {
    const menu = mobileMenuRef.current;
    const dismissOutside = (event: PointerEvent) => {
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    const dismissWithEscape = (event: globalThis.KeyboardEvent) => {
      if (menu?.open && event.key === "Escape") {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 1151px)");
    const closeOnDesktop = () => { if (desktop.matches && menu) menu.open = false; };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissWithEscape);
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissWithEscape);
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, []);

  useEffect(() => {
    if (editorMode) {
      return;
    }

    if (window.location.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) {
      window.location.replace(`https:${window.location.href.slice(window.location.protocol.length)}`);
    }
  }, [editorMode]);

  useEffect(() => {
    if (editorMode) {
      return;
    }

    const controller = new AbortController();
    let loading = false;
    const refresh = async () => {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try {
        const config = mergeEditorConfig(await readPublishedConfig(controller.signal));
        if (!controller.signal.aborted) {
          setPublicSiteConfig((current) => sameConfig(current, config) ? current : config);
        }
      } catch {
        // Retain the last valid content during a temporary network failure.
      } finally {
        loading = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [editorMode]);

  useEffect(() => {
    if (editorMode) {
      return;
    }

    const body = JSON.stringify({ path: window.location.pathname });
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/view", new Blob([body], { type: "application/json" }));
      return;
    }

    fetch("/api/analytics/view", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  }, [editorMode]);

  useEffect(() => {
    if (editorMode) {
      document.body.classList.remove("intro-lock");
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduceMotion ? 1 : introDurationMs;
    let animationFrame = 0;
    let exitTimer = 0;
    let lastProgress = -1;
    const start = performance.now();

    document.body.classList.add("intro-lock");

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const nextProgress = Math.min(100, Math.floor(progress * 100));

      if (nextProgress !== lastProgress) {
        lastProgress = nextProgress;
        setIntroProgress(nextProgress);
      }

      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(tick);
        return;
      }

      setIntroProgress(100);
      setIntroPhase("leaving");
      exitTimer = window.setTimeout(
        () => {
          setIntroPhase("done");
          document.body.classList.remove("intro-lock");
        },
        reduceMotion ? 100 : 300,
      );
    };

    animationFrame = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.clearTimeout(exitTimer);
      document.body.classList.remove("intro-lock");
    };
  }, [editorMode]);

  useEffect(() => {
    if (editorMode) {
      return;
    }

    if (introPhase !== "done") {
      const hideTimer = window.setTimeout(() => setSocialProofVisible(false), 0);
      return () => window.clearTimeout(hideTimer);
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let hideTimer = 0;

    const showMessage = () => {
      window.clearTimeout(hideTimer);
      setSocialProofVisible(true);

      if (!reduceMotion) {
        hideTimer = window.setTimeout(() => setSocialProofVisible(false), 5600);
      }
    };

    showMessage();
    const interval = window.setInterval(() => {
      setSocialProofIndex((current) => (current + 1) % socialProofMessages.length);
      showMessage();
    }, reduceMotion ? 14000 : 9800);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(hideTimer);
    };
  }, [introPhase, editorMode]);

  useEffect(() => {
    if (editorMode) {
      document.documentElement.classList.add("reduced-motion");
      const root = document.querySelector<HTMLElement>(".site-shell") ?? document.body;
      root.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
      return () => document.documentElement.classList.remove("reduced-motion");
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const root = document.querySelector<HTMLElement>(".site-shell") ?? document.body;
    const timelineElement = root.querySelector<HTMLElement>(".timeline");

    if (reduceMotion) {
      document.documentElement.classList.add("reduced-motion");
    } else {
      document.documentElement.classList.add("motion-ready");
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );

    root.querySelectorAll("[data-reveal]").forEach((item) => {
      revealObserver.observe(item);
    });

    const milestoneObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-reached");
          }
        });
      },
      { threshold: 0.42, rootMargin: "0px 0px -22% 0px" },
    );

    root.querySelectorAll(".timeline-item").forEach((item) => {
      milestoneObserver.observe(item);
    });

    const counterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          const element = entry.target as HTMLElement;
          const target = Number(element.dataset.value ?? "0");
          const suffix = element.dataset.suffix ?? "";
          const start = performance.now();
          const duration = reduceMotion ? 1 : 1200;

          const tick = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            element.textContent = `${Math.round(target * eased)}${suffix}`;

            if (progress < 1) {
              window.requestAnimationFrame(tick);
            }
          };

          window.requestAnimationFrame(tick);
          counterObserver.unobserve(element);
        });
      },
      { threshold: 0.45 },
    );

    root.querySelectorAll(".stat-value").forEach((item) => {
      counterObserver.observe(item);
    });

    let frame = 0;
    let lenis: LenisInstance | undefined;
    let cancelled = false;
    const parallaxItems = Array.from(root.querySelectorAll<HTMLElement>("[data-parallax]"));

    const updateParallax = () => {
      if (reduceMotion) {
        return;
      }

      const viewport = window.innerHeight;
      parallaxItems.forEach((item) => {
        const speed = Number(item.dataset.parallax ?? "18");
        const rect = item.getBoundingClientRect();
        const progress = (viewport - rect.top) / (viewport + rect.height) - 0.5;
        item.style.setProperty("--parallax-y", `${Math.max(-1, Math.min(1, progress)) * speed}px`);
      });

      if (timelineElement) {
        const rect = timelineElement.getBoundingClientRect();
        const start = viewport * 0.78;
        const end = viewport * 0.28 - rect.height;
        const rawProgress = (start - rect.top) / (start - end);
        const progress = Math.max(0, Math.min(1, rawProgress));
        timelineElement.style.setProperty("--timeline-progress", progress.toFixed(3));
      }
    };

    const onScroll = () => window.requestAnimationFrame(updateParallax);
    updateParallax();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    if (!reduceMotion && !coarsePointer) {
      loadScript("https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js")
        .then(() => {
          if (cancelled || !window.Lenis) {
            return;
          }

          lenis = new window.Lenis({
            duration: 1.15,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            smoothWheel: true,
          });

          const raf = (time: number) => {
            lenis?.raf(time);
            updateParallax();
            frame = window.requestAnimationFrame(raf);
          };

          frame = window.requestAnimationFrame(raf);
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      revealObserver.disconnect();
      milestoneObserver.disconnect();
      counterObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.documentElement.classList.remove("motion-ready", "reduced-motion");
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
      lenis?.destroy?.();
    };
  }, [editorMode]);

  return (
    <main
      className={`site-shell ${editorMode ? "site-editor-mode" : ""} ${introPhase !== "done" ? "has-cinematic-intro" : "is-intro-complete"}`}
      style={themeVars}
      onClickCapture={(event) => {
        if (!editorMode || (event.target as HTMLElement).closest(".inline-editor-toolbar")) {
          return;
        }

        const target = event.target as HTMLElement;
        if (target.closest("a")) {
          event.preventDefault();
        }
      }}
    >
      {editorToolbar}
      {!editorMode ? <a className="skip-link" href="#hero-title">Pular para o conteudo</a> : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {introPhase !== "done" ? (
        <section
          className={`cinematic-intro cinematic-intro-${introPhase}`}
          aria-label={`Carregando experiência Transbordo: ${introProgress}%`}
          aria-live="polite"
          style={{ "--intro-progress": `${introProgress}%` } as CSSProperties}
        >
          <div className="intro-frame" aria-hidden="true" />
          <div className="intro-lockup">
            <div className="intro-logo-shell">
              {configImage("logo", "Comunidade Transbordo Alquimia Feminina", "logo da abertura")}
            </div>
            <div className="intro-progress-row">
              <span>{String(introProgress).padStart(2, "0")}</span>
              <div className="intro-progress-track">
                <div className="intro-progress-fill" />
              </div>
              <span>100</span>
            </div>
          </div>
          <p className="intro-wordmark" aria-hidden="true">transbordo</p>
        </section>
      ) : null}
      <header className="site-header" aria-label="Navegação principal">
        <a className="brand-mark" href="#top" aria-label="Comunidade Transbordo">
          {configImage("logo", "", "logo da comunidade")}
          {E({ id: "nav.brand", children: "Comunidade Transbordo" })}
        </a>
        <nav className="desktop-navigation" aria-label="Seções do site">
          <a href="#top">{E({ id: "nav.home", children: "Início" })}</a>
          <a href="#comunidade">{E({ id: "nav.community", children: "A Comunidade" })}</a>
          <a href="#momentos">{E({ id: "nav.moments", children: "Momentos" })}</a>
          <a href="#palco">{E({ id: "nav.stage", children: "Palco" })}</a>
          <a href="#evento">{E({ id: "nav.event", children: "Evento" })}</a>
        </nav>
        <a className="nav-icon-button" href={TICKETS_URL} target="_blank" rel="noopener noreferrer" aria-label="Ver meus ingressos no Sympla" title="Meus ingressos">
          <Icon name="bag" />
        </a>
        <a className="nav-icon-button nav-private-button" href="/editor" aria-label="Abrir área privada do site" title="Área privada">
          <Icon name="lock" />
        </a>
        <a className="nav-group-cta" href={COMMUNITY_GROUP_URL} target="_blank" rel="noopener noreferrer" aria-label="Entrar no grupo da Comunidade Transbordo no WhatsApp">
          <Icon name="whatsapp" />
          {E({ id: "nav.groupCta", children: "Grupo WhatsApp" })}
        </a>
        <a className="nav-cta" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
          <span className="nav-cta-desktop">{E({ id: "nav.ticketCta", children: `Inscrição ${siteConfig.event.price}` })}</span>
          <span className="nav-cta-mobile">{E({ id: "nav.mobileTicketCta", children: "Inscrição" })}</span>
          <Icon name="arrow" />
        </a>
        <details className="mobile-menu" ref={mobileMenuRef}>
          <summary title="Menu de navegação">Menu</summary>
          <div className="mobile-menu-panel">
            <nav aria-label="Seções do site no celular">
              <a href="#top" onClick={closeMobileMenu}>{E({ id: "nav.home", children: "Início" })}</a>
              <a href="#comunidade" onClick={closeMobileMenu}>{E({ id: "nav.community", children: "A Comunidade" })}</a>
              <a href="#momentos" onClick={closeMobileMenu}>{E({ id: "nav.moments", children: "Momentos" })}</a>
              <a href="#palco" onClick={closeMobileMenu}>{E({ id: "nav.stage", children: "Palco" })}</a>
              <a href="#evento" onClick={closeMobileMenu}>{E({ id: "nav.event", children: "Evento" })}</a>
            </nav>
            <div className="mobile-menu-actions">
              <a href={TICKETS_URL} onClick={closeMobileMenu} target="_blank" rel="noopener noreferrer"><Icon name="bag" /> Meus ingressos</a>
              <a href={COMMUNITY_GROUP_URL} onClick={closeMobileMenu} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" /> {E({ id: "nav.groupCta", children: "Grupo WhatsApp" })}</a>
              <a href="/editor" onClick={closeMobileMenu}><Icon name="lock" /> Área privada</a>
            </div>
          </div>
        </details>
      </header>

      <section className="hero hero-reference" id="top">
        <div className="hero-copy-area">
          {configImage("logo", "Comunidade Transbordo Alquimia Feminina", "logo principal", {
            className: "hero-brand-lockup",
            loading: "eager",
            fetchPriority: "high",
            decoding: "async",
          })}
          <div className="mobile-hero-composition" aria-label="Registros da Comunidade Transbordo">
            <figure className="mobile-hero-photo-main">
              {configImage("heroMain", "Mulheres reunidas no primeiro encontro da Comunidade Transbordo", "foto principal do topo", {
                loading: "eager",
                fetchPriority: "high",
                decoding: "async",
              })}
            </figure>
            <div className="mobile-hero-logo" aria-hidden="true">
              {configImage("logo", "", "logo sobre a foto")}
            </div>
            <div className="mobile-hero-badge">
              {E({ id: "hero.mobileBadgeNumber", children: "30+", as: "span" })}
              {E({ id: "hero.mobileBadgeText", children: "mulheres reunidas", as: "strong" })}
            </div>
          </div>
          <p className="eyebrow" data-reveal="clip">
            <EditableText
              enabled={editorMode}
              value={siteConfig.hero.eyebrow}
              label="etiqueta do topo"
              onChange={(value) => updateGroup("hero", { eyebrow: value })}
            />
          </p>
          <h1 id="hero-title" tabIndex={-1} data-reveal="rise">
            {siteConfig.hero.titleLines.map((line, index) => (
              <EditableText
                as="span"
                className={index === siteConfig.hero.titleLines.length - 1 ? "h-line marked-word" : "h-line"}
                enabled={editorMode}
                key={`${line}-${index}`}
                label={`linha ${index + 1} do titulo principal`}
                value={line}
                onChange={(value) => {
                  const titleLines = [...siteConfig.hero.titleLines];
                  titleLines[index] = value;
                  updateGroup("hero", { titleLines });
                }}
              />
            ))}
          </h1>
          <p className="hero-copy" data-reveal="left">
            <EditableText
              enabled={editorMode}
              multiline
              value={siteConfig.hero.copy}
              label="texto do topo"
              onChange={(value) => updateGroup("hero", { copy: value })}
            />
          </p>
          <div className="event-strip" data-reveal="rise">
            <span>
              <Icon name="calendar" />
              <EditableText enabled={editorMode} value={siteConfig.event.date} label="data do evento" onChange={(value) => updateGroup("event", { date: value })} />
            </span>
            <span>
              <Icon name="clock" />
              <EditableText enabled={editorMode} value={siteConfig.event.time} label="horario do evento" onChange={(value) => updateGroup("event", { time: value })} />
            </span>
            <span>
              <Icon name="map" />
              <EditableText enabled={editorMode} value={siteConfig.event.location} label="local do evento" onChange={(value) => updateGroup("event", { location: value })} />
            </span>
          </div>
          <div className="hero-actions" data-reveal="rise">
            <a className="button button-primary button-price" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
              {E({ id: "cta.primary", children: "Faça sua inscrição", as: "span" })}
              <EditableText as="strong" enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
              <Icon name="arrow" />
            </a>
            <a className="button button-link" href="#comunidade">
              {E({ id: "cta.secondaryCommunity", children: "Conheça a comunidade" })}
            </a>
          </div>
        </div>

        <div className="hero-visual" data-parallax="22" aria-label="Registros da Comunidade Transbordo">
          <div className="visual-stage" aria-hidden="true" />
          <div className="visual-logo float-soft" aria-hidden="true">
            {configImage("logo", "", "logo flutuante do topo")}
          </div>
          <figure className="visual-card visual-card-main">
            {configImage("heroMain", "Mulheres reunidas no primeiro encontro Transbordo Alquimia Feminina", "foto principal do topo", {
              loading: "eager",
              fetchPriority: "high",
              decoding: "async",
            })}
          </figure>
          <div className="proof-pill float-soft">
            {E({ id: "hero.proofNumber", children: "30+", as: "span" })}
            {E({ id: "hero.proofText", children: "mulheres reunidas em comunidade", as: "strong" })}
          </div>
          <div className="countdown-panel" aria-label="Contagem regressiva para o encontro">
            {Object.entries(countdown).map(([label, value]) => (
              <span key={label}>
                <strong>{pad(value)}</strong>
                <small>{label}</small>
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="manifesto-section community-story" id="comunidade" hidden={!sectionEnabled("community")}>
        <div className="story-copy" data-reveal="left">
          <p className="eyebrow">
            <EditableText enabled={editorMode} value={siteConfig.community.eyebrow} label="etiqueta da comunidade" onChange={(value) => updateGroup("community", { eyebrow: value })} />
          </p>
          <EditableText as="h2" enabled={editorMode} multiline value={siteConfig.community.title} label="titulo da comunidade" onChange={(value) => updateGroup("community", { title: value })} />
          <p>
            <EditableText enabled={editorMode} multiline value={siteConfig.community.body} label="texto da comunidade" onChange={(value) => updateGroup("community", { body: value })} />
          </p>
        </div>
        <div className="story-collage" data-reveal="right" data-parallax="12">
          {configImage("communityA", "Lidiane e mulheres reunidas na Comunidade Transbordo", "imagem da comunidade 1")}
          {configImage("communityB", "Grupo de mulheres da Comunidade Transbordo", "imagem da comunidade 2")}
          {configImage("communityC", "Registro de mulheres no segundo momento da Comunidade Transbordo", "imagem da comunidade 3")}
        </div>
      </section>

      <section className="film-section" data-reveal="scale" hidden={!sectionEnabled("film")}>
        {configImage("film", "Público acompanhando uma palestra da Comunidade Transbordo", "foto do movimento Transbordo")}
        <div className="film-caption">
          <h2>{E({ id: "film.title", children: "Conheça o movimento Transbordo" })}</h2>
          <p>{E({ id: "film.body", children: "Momentos presenciais, conexões reais e uma comunidade que continua entre os encontros.", multiline: true })}</p>
        </div>
      </section>

      <section className="memory-section" id="registros" hidden={!sectionEnabled("memory")}>
        <div className="memory-heading" data-reveal="left">
          <p className="eyebrow">{E({ id: "memory.eyebrow", children: "Registros do encontro" })}</p>
          <h2>{E({ id: "memory.title", children: "PALCO — MULHERES QUE TRANSBORDAM" })}</h2>
          <p>
            {E({
              id: "memory.v3.body",
              children:
                "O primeiro encontro Transbordo nasceu com o desejo de criar um espaço onde mulheres pudessem se reencontrar, compartilhar suas histórias e transbordar sua essência.",
              multiline: true,
            })}
          </p>
          <p>{E({ id: "memory.bodyEnd", children: "Mas o encontro foi apenas o começo." })}</p>
        </div>
        <div className="memory-grid" data-reveal="rise">
          <figure className="memory-card memory-card-large">
            {editableImage("memory.0.image", "/transbordo/registro-palco-transbordo.jpg", "Mulher falando no palco durante o encontro Transbordo", "foto registro 1", { loading: "lazy" })}
            <figcaption>
              {E({ id: "memory.0.label", children: "Palco", as: "span" })}
              {E({ id: "memory.0.title", children: "Palco — Lidiane transbordando", as: "strong" })}
            </figcaption>
          </figure>
          <figure className="memory-card memory-card-tall">
            {editableImage("memory.1.image", "/transbordo/registro-presenca-feminina.jpg", "Participante sentada ao lado de materiais do encontro", "foto registro 2", { loading: "lazy" })}
            <figcaption>
              {E({ id: "memory.1.label", children: "Presença", as: "span" })}
              {E({ id: "memory.v2.1.title", children: "Precisa ocupar o seu lugar.", as: "strong" })}
            </figcaption>
          </figure>
          <figure className="memory-card">
            {editableImage("memory.2.image", "/transbordo/registro-crachas-transbordo.jpeg", "Crachás das participantes preparados para o Transbordo", "foto registro 3", { loading: "lazy" })}
            <figcaption>
              {E({ id: "memory.2.label", children: "Acolhimento", as: "span" })}
              {E({ id: "memory.2.title", children: "Cada detalhe preparado com muito carinho.", as: "strong" })}
            </figcaption>
          </figure>
          <figure className="memory-card">
            {editableImage("memory.3.image", "/transbordo/registro-trofeus-transbordo.jpeg", "Troféus pink em formato de flor de lótus sobre a mesa do Transbordo", "foto registro 4", { loading: "lazy" })}
            <figcaption>
              {E({ id: "memory.3.label", children: "Detalhes", as: "span" })}
              {E({ id: "memory.3.title", children: "Honrando histórias que inspiram.", as: "strong" })}
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="proof-section" id="depoimentos" hidden={!sectionEnabled("proof")}>
        <div className="section-heading-block narrow" data-reveal="rise">
          <p className="eyebrow">{E({ id: "proof.eyebrow", children: "Construído por mulheres" })}</p>
          <h2>
            {E({ id: "proof.v2.title", children: "Uma comunidade que cresce, conecta e transforma histórias.", multiline: true })}
          </h2>
        </div>
        <div className="testimonial-row">
          {communityValues.map((testimonial, index) => (
            <article
              className={index === 1 ? "testimonial-card is-active" : "testimonial-card"}
              data-reveal={index === 1 ? "scale" : "rise"}
              key={testimonial.name}
            >
              <p>{E({ id: `proof.v2.${index}.text`, children: testimonial.text, multiline: true })}</p>
              {E({ id: `proof.v2.${index}.name`, children: testimonial.name, as: "strong" })}
            </article>
          ))}
        </div>
      </section>

      <section className="essence-section" hidden={!sectionEnabled("essence")}>
        <div className="section-heading-block" data-reveal="rise">
          <h2>{E({ id: "essence.v2.title", children: "NOSSA ESSÊNCIA EM MOVIMENTO" })}</h2>
          <p className="section-lead">
            {E({
              id: "essence.v2.lead",
              children:
                "Onde mulheres se encontram, histórias se conectam e vidas transbordam.",
              multiline: true,
            })}
          </p>
          <p>{E({ id: "essence.body", children: "Cada momento fortalece laços, desperta possibilidades e transforma conexões em experiências que vão além dos eventos.", multiline: true })}</p>
        </div>
        <div className="essence-grid">
          {essences.map((item, index) => (
            <article className="essence-card" data-reveal={index === 1 ? "scale" : "rise"} key={item.title}>
              <span className="essence-icon">
                {editableIcon(`essence.${index}.icon`, item.icon as IconName, `icone essencia ${index + 1}`)}
              </span>
              <h3>{E({ id: `essence.${index}.title`, children: item.title })}</h3>
              <p>{E({ id: `essence.${index}.body`, children: item.body, multiline: true })}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        {E({ id: "marquee.text", children: "Reencontre-se - Compartilhe - Transborde - Quem transborda, cresce -", as: "span" })}
      </div>

      <section className="timeline-section moments-section" id="momentos" hidden={!sectionEnabled("moments")}>
        <div className="section-heading-block narrow" data-reveal="rise">
          <p className="eyebrow">{E({ id: "moments.eyebrow", children: "Momentos da comunidade" })}</p>
          <h2>{E({ id: "moments.v2.title", children: "Momentos que já vivemos juntas.", multiline: true })}</h2>
          <p>
            {E({
              id: "moments.v2.body",
              children:
                "O primeiro encontro abriu a história. Os Momentos Transbordo de julho, agosto e setembro fortaleceram os laços e deram continuidade à comunidade.",
              multiline: true,
            })}
          </p>
        </div>
        <div className="moments-layout">
          <div className="timeline moments-timeline">
            {timeline.map((item, index) => (
              <article className="timeline-item" data-moment={item.editorId} data-reveal={index % 2 === 0 ? "left" : "right"} key={item.month}>
                <div className="timeline-date">
                  {E({ id: `timeline.v2.${item.editorId}.date`, children: item.date, as: "strong" })}
                  {E({ id: `timeline.v2.${item.editorId}.month`, children: item.month, as: "span" })}
                </div>
                {editableImage(`timeline.${item.editorId}.image`, item.image, item.alt, `foto momento ${index + 1}`, { loading: index === 0 ? "eager" : "lazy" })}
                {["1", "2"].includes(item.editorId) && <p className="eyebrow">Palestra:</p>}
                <h3>{E({ id: `timeline.v2.${item.editorId}.title`, children: item.title })}</h3>
                <p>{E({ id: `timeline.v2.${item.editorId}.body`, children: item.body, multiline: true })}</p>
              </article>
            ))}
          </div>
          <aside className="community-access-card" data-reveal="right">
            {E({ id: "access.kicker", children: "Como participar", as: "span", className: "access-kicker" })}
            <h3>{E({ id: "access.title", children: "O 2º Encontro é a porta de entrada da comunidade." })}</h3>
            <p>
              {E({
                id: "access.body",
                children:
                  "Para fazer parte da Comunidade Transbordo, a mulher precisa estar presente no Encontro. É ali que Lidiane acolhe, orienta e entende quem deseja caminhar com a comunidade.",
                multiline: true,
              })}
            </p>
            <a className="button button-primary button-price" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
              {E({ id: "access.primaryCta", children: "Quero estar no encontro", as: "span" })}
              <EditableText as="strong" enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
              <Icon name="arrow" />
            </a>
            <a className="button button-community" href={COMMUNITY_GROUP_URL} target="_blank" rel="noopener noreferrer" aria-label="Entrar no grupo da Comunidade Transbordo no WhatsApp">
              <Icon name="whatsapp" />
              {E({ id: "access.groupCta", children: "Entrar no grupo da comunidade" })}
            </a>
          </aside>
        </div>
        <div className="latest-moment-panel" data-reveal="rise">
          <div className="latest-moment-copy">
            <p className="eyebrow">{E({ id: "latest.eyebrow", children: "Palestra de 16 de setembro" })}</p>
            <h3>{E({ id: "latest.title", children: "Transbordo" })}</h3>
            <p>
              {E({
                id: "latest.v2.body",
                children:
                  "Um evento gratuito, realizado com propósito para inspirar, conectar e transformar a vida de outras mulheres. Realizado pelas mulheres da Comunidade Transbordo.",
                multiline: true,
              })}
            </p>
            <p>{E({ id: "latest.v2.history", children: "Registro da palestra gratuita de 16/09/2026, às 19h, no Centro Cultural de Porangaba.", multiline: true })}</p>
            <div className="latest-moment-notes" aria-label="Temas do último momento">
              {["Palestra", "Marcas", "Partilha", "Acolhimento"].map((note, index) => (
                <span key={note}>{E({ id: `latest.note.${index}`, children: note })}</span>
              ))}
            </div>
          </div>
          <div className="latest-moment-gallery" aria-label="Registros curados do último momento Transbordo">
            {latestMomentHighlights.map((item, index) => (
              <figure key={item.src} className={index === 0 ? "latest-moment-feature" : "latest-moment-card"}>
                {editableImage(`latest.${index}.image`, item.src, item.alt, `foto ultimo momento ${index + 1}`, { loading: "lazy", decoding: "async" })}
                <figcaption>
                  {E({ id: `latest.v2.${index}.label`, children: item.label, as: "span" })}
                  {E({ id: `latest.v2.${index}.title`, children: item.title, as: "strong" })}
                  {index === 0 && <p>{E({ id: "latest.speakers", children: "Por Érica Paro e Elaine Bianor." })}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="inside-section inside-gallery-section inside-unified" aria-label="Conexões INSIDE" hidden={!sectionEnabled("inside")}>
        <div className="inside-gallery-heading" data-reveal="left">
          <p className="eyebrow">{E({ id: "inside.v2.eyebrow", children: "INSIDE TRANSBORDO" })}</p>
          <h2>{E({ id: "inside.v3.title", children: "O Momento termina. A conexão continua." })}</h2>
          <p>
            {E({
              id: "inside.v3.body",
              children:
                "O INSIDE nasceu para transformar encontros em conexões reais.",
              multiline: true,
            })}
          </p>
          <p>{E({ id: "inside.v3.community", children: "Porque comunidade não é apenas estar juntas em um momento. É criar pontes, fortalecer umas às outras e transbordar além do Momento.", multiline: true })}</p>
          <p className="inside-closing">{E({ id: "inside.v3.closing", children: "Quem transborda, cresce." })}</p>
        </div>
        <div className="inside-gallery-grid" hidden={!sectionEnabled("insideGallery")}>
          {insideGallery.map((item, index) => (
            <figure className="inside-tile" data-reveal="rise" key={item.src}>
              {editableImage(`insideGallery.${item.editorId}.image`, item.src, item.alt, `foto INSIDE ${index + 1}`, { loading: "lazy", decoding: "async" })}
            </figure>
          ))}
        </div>
      </section>

      <section className="stage-section" id="palco" hidden={!sectionEnabled("stage")}>
        <div className="section-heading-block" data-reveal="rise">
          <p className="eyebrow">{E({ id: "stage.v2.eyebrow", children: "Convidadas especiais" })}</p>
          <h2>{E({ id: "stage.title", children: "Histórias que também transbordam." })}</h2>
          <p>
            {E({
              id: "stage.v2.body",
              children:
                "Quando aquilo que carregamos deixa de ser apenas nosso e começa a alcançar outras mulheres, acontece o Transbordo.",
              multiline: true,
            })}
          </p>
          <p>{E({ id: "stage.bodyEnd", children: "Nenhuma dessas mulheres está aqui por acaso. Cada uma representa uma forma diferente de transbordar.", multiline: true })}</p>
        </div>
        <div className="stage-grid">
          {stage.map((item, index) => (
            <article className={`stage-card${item.mediaType === "logo" ? " stage-card-logo" : ""}`} data-reveal={index % 3 === 1 ? "scale" : "rise"} key={item.id}>
              <figure className="stage-media">
                {editableImage(`stage.${item.id}.image`, item.image, item.alt, `foto palestrante ${item.name}`, {
                  loading: index < 2 ? "eager" : "lazy",
                  decoding: "async",
                  style: { "--speaker-position": item.position } as CSSProperties,
                })}
                {editorMode || getText(`stage.v2.${item.id}.status`, item.status).trim() ? (
                  <EditableText
                    as="span"
                    className="status"
                    enabled={editorMode}
                    value={getText(`stage.v2.${item.id}.status`, item.status)}
                    label={`etiqueta de ${item.name}`}
                    onChange={(value) => updateContent(`stage.v2.${item.id}.status`, value)}
                  />
                ) : null}
              </figure>
              <div className="stage-body">
                <h3>{E({ id: `stage.${item.id}.name`, children: item.name })}</h3>
                <p className="role">{E({ id: `stage.${item.id}.role`, children: item.role })}</p>
                <p>{E({ id: `stage.${item.id}.text`, children: item.text, multiline: true })}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="stage-conversion" data-reveal="rise">
          <div>
            <p>{E({ id: "stage.conversionBody", children: "Uma tarde para ouvir, compartilhar e também fazer parte.", multiline: true })}</p>
            {E({ id: "stage.conversionText", children: "Garanta sua participação no 2º Encontro Transbordo - Alquimia Feminina.", as: "span" })}
          </div>
          <a className="button button-primary button-price" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Quero participar por R$ 29,90 no Sympla">
            {E({ id: "stage.primaryCta", children: "Quero participar", as: "span" })}
            <EditableText as="strong" enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
            <Icon name="arrow" />
          </a>
        </div>
      </section>

      <section className="lidiane-section" id="lidiane" hidden={!sectionEnabled("lidiane")}>
        <figure className="lidiane-portrait" data-reveal="left">
          {editableImage(
            "lidiane.image",
            "/transbordo/lidiane-santos.jpeg",
            "Retrato institucional de Lidiane Santos, idealizadora da Alquimia Feminina e da Comunidade Transbordo",
            "foto de Lidiane Santos",
            { loading: "lazy", decoding: "async" },
          )}
        </figure>
        <div className="lidiane-copy" data-reveal="right">
          <p className="eyebrow">{E({ id: "lidiane.eyebrow", children: "Idealizadora" })}</p>
          <h2>{E({ id: "lidiane.title", children: "Prazer, sou Lidiane!" })}</h2>
          <p className="lidiane-role">
            {E({
              id: "lidiane.role",
              children: "Empreendedora há 12 anos, idealizadora da Alquimia Feminina e da Comunidade Transbordo.",
            })}
          </p>
          <div className="lidiane-bio">
            <p>{E({ id: "lidiane.bio.0", children: "Minha trajetória é feita de sonhos, desafios, conquistas e transformações. Ao longo desses anos, aprendi que empreender vai muito além de construir um negócio. É também reconhecer nosso valor, superar medos e ter coragem de ocupar nosso lugar.", multiline: true })}</p>
            <p>
              {E({
                id: "lidiane.bio.1",
                children:
                  "A Alquimia Feminina nasceu da minha própria transformação, mas ganhou um propósito maior quando percebi que minha caminhada poderia inspirar e abrir caminhos para outras mulheres.",
                multiline: true,
              })}
            </p>
            <p>
              {E({
                id: "lidiane.bio.2",
                children:
                  "Hoje, meu desejo é criar conexões verdadeiras, fortalecer o empreendedorismo feminino e gerar oportunidades para que mais mulheres reconheçam sua força e seu potencial.",
                multiline: true,
              })}
            </p>
            <p>{E({ id: "lidiane.bio.3", children: "Alquimia Feminina — A arte da transformação.", multiline: true })}</p>
            <p>{E({ id: "lidiane.bio.4", children: "Comunidade Transbordo — Quem transborda, cresce!", multiline: true })}</p>
          </div>
        </div>
      </section>

      <section className="supporters-section" aria-label="Apoiadores do 2º Encontro Transbordo" hidden={!sectionEnabled("supporters")}>
        <div className="supporters-heading" data-reveal="rise">
          <p className="eyebrow">{E({ id: "supporters.eyebrow", children: "Marcas que apoiam" })}</p>
          <h2>{E({ id: "supporters.title", children: "Apoios que ajudam o encontro a transbordar." })}</h2>
          <p>
            {E({
              id: "supporters.body",
              children: "Negócios e profissionais que fortalecem esta edição com presença, cuidado, serviços e colaboração.",
              multiline: true,
            })}
          </p>
        </div>
        <div className="supporters-grid">
          {supporters.map((supporter, index) => (
            <figure className="supporter-card" data-reveal="rise" key={supporter.name}>
              {editableImage(`supporter.${supporter.editorId}.image`, supporter.image, `Marca apoiadora ${supporter.name}`, `logo marca ${index + 1}`, { loading: "lazy", decoding: "async" })}
              <figcaption>{E({ id: `supporter.${supporter.editorId}.name`, children: supporter.name })}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="impact-section" hidden={!sectionEnabled("impact")}>
        <div className="impact-content">
          <p>{E({ id: "impact.kicker", children: "A experiência" })}</p>
          <h2>{E({ id: "impact.v2.title", children: "Você não precisa empreender sozinha." })}</h2>
          <p className="impact-lead">
            {E({
              id: "impact.lead",
              children:
                "A Comunidade Transbordo nasceu para conectar mulheres, fortalecer sonhos e transformar apoio em oportunidades reais.",
              multiline: true,
            })}
          </p>
          <p className="impact-lead">{E({ id: "impact.communityBody", children: "Aqui acreditamos que cada mulher tem sua própria história, seus talentos e seu potencial e que quando nos unimos, compartilhamos experiências, abrimos portas e crescemos juntas.", multiline: true })}</p>
          <p className="impact-closing">{E({ id: "impact.communityClosing", children: "Porque quem transborda, cresce!" })}</p>
        </div>
        <div className="impact-visual" data-reveal="scale" aria-label="Presença e conexão da Comunidade Transbordo">
          {editableImage("impact.image", "/transbordo/inside-rancho-polparia.jpeg", "Duas mulheres juntas em frente à barraca do Rancho Polparia", "foto experiencia", { loading: "lazy" })}
        </div>
        <div className="impact-words" aria-label="Temas do encontro">
          {["Histórias", "Conversas", "Sabores", "Acolhimento", "Presença", "Convivência", "Comunidade"].map((word, index) => (
            <span key={word}>{E({ id: `impact.word.${index}`, children: word })}</span>
          ))}
        </div>
      </section>

      <section className="experience-section" hidden={!sectionEnabled("experience")}>
        <div className="experience-intro" data-reveal="rise">
          <div>
            <p className="eyebrow">{E({ id: "experience.eyebrow", children: "O que você vai viver" })}</p>
            <h2>{E({ id: "experience.title", children: "Uma tarde para chegar, se conectar e sair com novas possibilidades.", multiline: true })}</h2>
          </div>
        </div>
        <div className="pillars-grid">
          {pillars.map((pillar, index) => (
            <article className="pillar" data-reveal={index % 2 === 0 ? "left" : "right"} key={pillar.title}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3>{E({ id: `pillar.${index}.title`, children: pillar.title })}</h3>
                <p>{E({ id: `pillar.${index}.text`, children: pillar.text, multiline: true })}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="event-section split-section" id="evento" hidden={!sectionEnabled("event")}>
        <div className="event-card" id="inscricao" data-reveal="left">
          <p className="eyebrow">{E({ id: "event.eyebrow", children: "Informações do evento" })}</p>
          <h2>
            <EditableText enabled={editorMode} value={siteConfig.event.title} label="titulo do evento" onChange={(value) => updateGroup("event", { title: value })} />
          </h2>
          <dl>
            <div>
              <dt><Icon name="calendar" /> {E({ id: "event.label.date", children: "Data" })}</dt>
              <dd><EditableText enabled={editorMode} value={siteConfig.event.date} label="data do evento" onChange={(value) => updateGroup("event", { date: value })} /></dd>
            </div>
            <div>
              <dt><Icon name="clock" /> {E({ id: "event.label.time", children: "Horário" })}</dt>
              <dd><EditableText enabled={editorMode} value={siteConfig.event.time} label="horario do evento" onChange={(value) => updateGroup("event", { time: value })} /></dd>
            </div>
            <div>
              <dt><Icon name="map" /> {E({ id: "event.label.location", children: "Local" })}</dt>
              <dd><EditableText enabled={editorMode} value={siteConfig.event.location} label="local do evento" onChange={(value) => updateGroup("event", { location: value })} /></dd>
            </div>
          </dl>
          <a className="button button-primary button-price button-mega" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
            {E({ id: "event.primaryCta", children: "Faça sua inscrição", as: "span" })}
            <EditableText as="strong" enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
            <Icon name="arrow" />
          </a>
          <p className="microcopy">
            {E({ id: "event.microcopyPrefix", children: "Valor de inscrição:" })}{" "}
            <EditableText enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />.{" "}
            {E({ id: "event.microcopySuffix", children: "Inscrição oficial pela Sympla." })}
          </p>
          <div className="whatsapp-contact">
            <p>{E({ id: "event.whatsappText", children: "Ficou com alguma dúvida? Fale conosco pelo WhatsApp.", multiline: true })}</p>
            <a className="button whatsapp-button" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Falar pelo WhatsApp sobre o 2º Encontro Transbordo">
              {E({ id: "event.whatsappCta", children: "Falar pelo WhatsApp" })}
            </a>
            <a className="button whatsapp-button community-group-button" href={COMMUNITY_GROUP_URL} target="_blank" rel="noopener noreferrer" aria-label="Entrar no grupo da Comunidade Transbordo no WhatsApp">
              {E({ id: "event.groupCta", children: "Entrar no grupo da comunidade" })}
            </a>
          </div>
        </div>
        <div className="event-side event-side-clean" data-reveal="right">
          <div className="stats-panel">
            {countItems.map((item) => (
              <div className="stat" key={item.label}>
                <strong className="stat-value" data-value={item.value} data-suffix={item.suffix}>
                  0{item.suffix}
                </strong>
                <span>{E({ id: `stats.${item.value}.${item.suffix}.label`, children: item.label })}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="final-section" hidden={!sectionEnabled("final")}>
        {configImage("final", "Mulheres reunidas no primeiro encontro Transbordo Alquimia Feminina", "foto final")}
        <div className="final-copy" data-reveal="rise">
          <p className="eyebrow">
            <EditableText enabled={editorMode} value={siteConfig.final.eyebrow} label="etiqueta final" onChange={(value) => updateGroup("final", { eyebrow: value })} />
          </p>
          <h2>
            <EditableText enabled={editorMode} multiline value={siteConfig.final.title} label="titulo final" onChange={(value) => updateGroup("final", { title: value })} />
          </h2>
          <p>
            <EditableText enabled={editorMode} multiline value={siteConfig.final.details} label="detalhes finais" onChange={(value) => updateGroup("final", { details: value })} />
          </p>
          <a className="button button-primary button-price button-mega" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
            {E({ id: "final.primaryCta", children: "Faça sua inscrição", as: "span" })}
            <EditableText as="strong" enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
            <Icon name="arrow" />
          </a>
          <div className="final-support">
            {E({ id: "final.supportTitle", children: "Ficou com alguma dúvida?", as: "span" })}
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
              {E({ id: "final.whatsappLink", children: "Fale conosco pelo WhatsApp." })}
            </a>
            <a href={COMMUNITY_GROUP_URL} target="_blank" rel="noopener noreferrer">
              {E({ id: "final.groupLink", children: "Entrar no grupo da comunidade." })}
            </a>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        {configImage("logo", "Comunidade Transbordo Alquimia Feminina", "logo do rodape")}
        <nav aria-label="Navegação de encerramento">
          <a href="#top">{E({ id: "footer.home", children: "Início" })}</a>
          <a href="#comunidade">{E({ id: "footer.community", children: "A Comunidade" })}</a>
          <a href="#momentos">{E({ id: "footer.moments", children: "Momentos" })}</a>
          <a href="#palco">{E({ id: "footer.stage", children: "Palco" })}</a>
          <a href="#evento">{E({ id: "footer.event", children: "Evento" })}</a>
        </nav>
        <a className="footer-cta" href={EVENT_URL} target="_blank" rel="noopener noreferrer" aria-label="Faça sua inscrição por R$ 29,90 no Sympla">
          {E({ id: "footer.ticketPrefix", children: "Inscrição" })}{" "}
          <EditableText enabled={editorMode} value={siteConfig.event.price} label="preco do evento" onChange={(value) => updateGroup("event", { price: value })} />
          <Icon name="arrow" />
        </a>
      </footer>

      <div className={`floating-whatsapp ${socialProofVisible ? "is-visible" : ""}`} aria-live="polite">
        <div className="floating-whatsapp-toast">
          {E({ id: "floating.kicker", children: "Movimento Transbordo", as: "span" })}
          {E({ id: `socialProof.${socialProofIndex}`, children: socialProofMessages[socialProofIndex], as: "strong" })}
        </div>
        <a className="floating-whatsapp-button" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Falar pelo WhatsApp sobre o 2º Encontro Transbordo">
          <Icon name="whatsapp" />
        </a>
      </div>
    </main>
  );
}

export default function Home() {
  return <SiteHome />;
}
