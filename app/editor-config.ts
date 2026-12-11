export type ThemeConfig = {
  primaryPink: string;
  deepPink: string;
  gold: string;
  background: string;
  ink: string;
};

export type SectionKey =
  | "community"
  | "film"
  | "memory"
  | "proof"
  | "essence"
  | "moments"
  | "journey"
  | "inside"
  | "insideGallery"
  | "stage"
  | "lidiane"
  | "supporters"
  | "impact"
  | "experience"
  | "event"
  | "final";

export type SiteEditorConfig = {
  theme: ThemeConfig;
  hero: {
    eyebrow: string;
    titleLines: string[];
    copy: string;
  };
  community: {
    eyebrow: string;
    title: string;
    body: string;
    quote: string;
  };
  event: {
    title: string;
    date: string;
    time: string;
    location: string;
    price: string;
    ticketUrl: string;
    whatsappUrl: string;
    groupUrl: string;
  };
  final: {
    eyebrow: string;
    title: string;
    details: string;
  };
  content: Record<string, string>;
  extraImages: Record<string, string>;
  images: {
    logo: string;
    heroMain: string;
    heroSmall: string;
    communityA: string;
    communityB: string;
    communityC: string;
    film: string;
    final: string;
  };
  sections: Record<SectionKey, boolean>;
};

export const defaultEditorConfig: SiteEditorConfig = {
  theme: {
    primaryPink: "#EF1798",
    deepPink: "#A3005E",
    gold: "#C9A35A",
    background: "#EF1798",
    ink: "#170B12",
  },
  hero: {
    eyebrow: "2º Encontro",
    titleLines: ["Um espaço para se", "reencontrar,", "compartilhar e", "transbordar."],
    copy:
      "Uma tarde de histórias, conexões e experiências entre mulheres que decidiram ocupar seu espaço, fortalecer seus caminhos e crescer juntas.",
  },
  community: {
    eyebrow: "Um espaço para se reencontrar, compartilhar e transbordar.",
    title: "Conheça a Comunidade Transbordo",
    body:
      "Aqui, mulheres se aproximam para falar de história, negócio, fé, coragem e crescimento. A ideia não é parecer pronta. É caminhar junto e permitir que a própria essência ocupe espaço.",
    quote: "O encontro pode terminar. Mas a conexão continua.",
  },
  event: {
    title: "2º Encontro Transbordo Alquimia Feminina",
    date: "31 de outubro de 2026",
    time: "16h",
    location: "Centro Cultural de Porangaba - SP",
    price: "R$ 29,90",
    ticketUrl: "https://www.sympla.com.br/evento/2-encontro-transbordo-alquimia-feminina/3585786",
    whatsappUrl:
      "https://wa.me/5515997362947",
    groupUrl: "https://chat.whatsapp.com/J2aVC1luR381ARWDt9cSfa",
  },
  final: {
    eyebrow: "2º Encontro Transbordo",
    title: "Talvez seja hora de você também fazer parte dessa história.",
    details: "31 de outubro de 2026 • 16h\nCentro Cultural de Porangaba - SP",
  },
  content: {},
  extraImages: {},
  images: {
    logo: "/transbordo/logo-comunidade-transbordo.jpeg",
    heroMain: "/transbordo/primeiro-encontro-transbordo.jpeg",
    heroSmall: "/transbordo/grupo-momento-comunidade.jpeg",
    communityA: "/transbordo/comunidade-grupo-atualizado.jpeg",
    communityB: "/transbordo/grupo-momento-comunidade.jpeg",
    communityC: "/transbordo/momento-comunidade-agosto-circulo.jpeg",
    film: "/transbordo/registro-publico-palestra.jpg",
    final: "/transbordo/primeiro-encontro-composite.jpeg",
  },
  sections: {
    community: true,
    film: true,
    memory: true,
    proof: true,
    essence: true,
    moments: true,
    journey: true,
    inside: true,
    insideGallery: true,
    stage: true,
    lidiane: true,
    supporters: true,
    impact: true,
    experience: true,
    event: true,
    final: true,
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function mergeObject<T extends Record<string, unknown>>(base: T, input: unknown): T {
  if (!isRecord(input)) {
    return structuredClone(base);
  }

  if (Object.keys(base).length === 0) {
    return Object.fromEntries(Object.entries(input).filter(([key, value]) =>
      !["__proto__", "constructor", "prototype"].includes(key) && typeof value === "string",
    )) as T;
  }

  return Object.entries(base).reduce((result, [key, value]) => {
    const nextValue = input[key];

    if (Array.isArray(value)) {
      result[key as keyof T] = (Array.isArray(nextValue) && nextValue.length > 0 && nextValue.every((item) => typeof item === "string") ? nextValue.slice(0, 8) : value) as T[keyof T];
      return result;
    }

    if (isRecord(value)) {
      result[key as keyof T] = mergeObject(value, nextValue) as T[keyof T];
      return result;
    }

    result[key as keyof T] = (typeof nextValue === typeof value ? nextValue : value) as T[keyof T];
    return result;
  }, { ...base });
}

export function mergeEditorConfig(input: unknown): SiteEditorConfig {
  const config = mergeObject(defaultEditorConfig as unknown as Record<string, unknown>, input) as SiteEditorConfig;
  if (config.hero.titleLines.join(" ").replace(/\s+/g, " ").trim() === "Um espaço para se reencontrar e transbordar.") {
    config.hero.titleLines = [...defaultEditorConfig.hero.titleLines];
  }
  const legacyTheme = { primaryPink: "#f01498", deepPink: "#8f005d", gold: "#ff4eb8", background: "#fff7fb", ink: "#211920" };
  // Migrate only the complete old preset, never individually chosen brand colors.
  if (Object.entries(legacyTheme).every(([key, value]) => config.theme[key as keyof ThemeConfig].toLowerCase() === value)) {
    config.theme = { ...defaultEditorConfig.theme };
  }
  const previousOfficialTheme = { primaryPink: "#ef1798", deepPink: "#c2187a", gold: "#c9a35a", background: "#f8f4ef", ink: "#3b332f" };
  if (Object.entries(previousOfficialTheme).every(([key, value]) => config.theme[key as keyof ThemeConfig].toLowerCase() === value)) {
    config.theme = { ...defaultEditorConfig.theme };
  }
  const lightTheme = { primaryPink: "#ef1798", deepPink: "#3b332f", gold: "#c9a35a", background: "#f8f4ef", ink: "#3b332f" };
  if (Object.entries(lightTheme).every(([key, value]) => config.theme[key as keyof ThemeConfig].toLowerCase() === value)) {
    config.theme = { ...defaultEditorConfig.theme };
  }
  const saturatedTheme = { primaryPink: "#ef1798", deepPink: "#a3005e", gold: "#c9a35a", background: "#d00078", ink: "#ffffff" };
  if (Object.entries(saturatedTheme).every(([key, value]) => config.theme[key as keyof ThemeConfig].toLowerCase() === value)) {
    config.theme = { ...defaultEditorConfig.theme };
  }
  if (/^https:\/\/wa\.me\/5515996175799(?:\?|$)/.test(config.event.whatsappUrl)) {
    config.event.whatsappUrl = defaultEditorConfig.event.whatsappUrl;
  }
  if (config.images.communityA === "/transbordo/primeiro-encontro-transbordo.jpeg") {
    config.images.communityA = defaultEditorConfig.images.communityA;
  }
  for (const key of Object.keys(config.theme) as Array<keyof ThemeConfig>) {
    if (!/^#[0-9a-f]{6}$/i.test(config.theme[key])) config.theme[key] = defaultEditorConfig.theme[key];
  }
  const legacyCommunity = {
    eyebrow: "O Transbordo continua",
    title: "O que começou como um encontro se tornou uma comunidade.",
    quote: "Quando uma mulher transborda, ela abre caminho para que outras também cresçam.",
  };
  for (const key of Object.keys(legacyCommunity) as Array<keyof typeof legacyCommunity>) {
    if (config.community[key] === legacyCommunity[key]) config.community[key] = defaultEditorConfig.community[key];
  }
  for (const key of ["ticketUrl", "whatsappUrl", "groupUrl"] as const) {
    if (!isHttpsUrl(config.event[key])) config.event[key] = defaultEditorConfig.event[key];
  }
  for (const key of Object.keys(config.images) as Array<keyof SiteEditorConfig["images"]>) {
    if (!isImageSource(config.images[key])) config.images[key] = defaultEditorConfig.images[key];
  }
  config.extraImages = Object.fromEntries(Object.entries(config.extraImages).filter(([, value]) => isImageSource(value)));
  if (config.extraImages["timeline.0.image"] === "/transbordo/comunidade-grupo-atualizado.jpeg") {
    config.extraImages["timeline.0.image"] = "/transbordo/primeiro-encontro-transbordo.jpeg";
  }
  if (config.extraImages["impact.image"] === "/transbordo/registro-mesa-afeto.jpg") {
    config.extraImages["impact.image"] = "/transbordo/inside-rancho-polparia.jpeg";
  }
  return config;
}

function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isImageSource(value: string) {
  return /^\/(?!\/)[^\\\s]*$/.test(value) || isHttpsUrl(value) || /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}
