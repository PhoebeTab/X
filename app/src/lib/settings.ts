export type ProviderId = "openai" | "deepseek" | "gemini" | "grok" | "openrouter" | "custom";
export type RunMode = "demo" | "web" | "api";

export interface ProviderPreset {
  id: ProviderId;
  name: string;
  baseUrl: string;
  model: string;
  /** 常用模型，从新到旧。空数组表示直接手填 */
  models: string[];
  hint: string;
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-6.3-astra",
    models: ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna", "gpt-5.4", "gpt-5.2", "gpt-4.1", "gpt-4.1-mini", "gpt-4o"],
    hint: "填你自己的 OpenAI API Key",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-flash",
    models: ["deepseek-flash", "deepseek-v4-pro", "deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"],
    hint: "填你自己的 DeepSeek API Key",
  },
  {
    id: "gemini",
    name: "Gemini（兼容接口）",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-4-carbon",
    models: ["gemini-4-carbon", "gemini-4-neon", "gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash", "gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"],
    hint: "在 Google AI Studio 申请 API Key",
  },
  {
    id: "grok",
    name: "Grok（xAI）",
    baseUrl: "https://api.x.ai/v1",
    model: "grok-4.7",
    models: ["grok-4.7", "grok-4.6", "grok-4.5", "grok-4", "grok-3", "grok-3-mini"],
    hint: "填你自己的 xAI API Key",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-6.3-astra",
    models: [
      "openai/gpt-6.3-astra",
      "openai/gpt-6.2-sol",
      "anthropic/claude-opus-5.6",
      "anthropic/claude-sonnet-5.6",
      "google/gemini-helium",
      "google/gemini-4-neon",
      "x-ai/grok-4.7",
      "deepseek/deepseek-v4.1-flash",
      "openai/gpt-5.2",
      "anthropic/claude-sonnet-4.5",
      "google/gemini-2.5-pro",
      "deepseek/deepseek-chat-v3-0324",
    ],
    hint: "一个 Key 可以切换多家模型",
  },
  { id: "custom", name: "自定义兼容接口", baseUrl: "", model: "", models: [], hint: "任何兼容 OpenAI 格式的接口都可以" },
];

export const MODE_LABEL: Record<RunMode, string> = {
  demo: "演示模式",
  web: "自己的 AI 订阅",
  api: "API 模式",
};

export const WEB_CHATS = [
  { name: "ChatGPT", url: "https://chatgpt.com" },
  { name: "Grok", url: "https://grok.com" },
  { name: "Gemini", url: "https://gemini.google.com" },
  { name: "DeepSeek", url: "https://chat.deepseek.com" },
];

export interface Settings {
  provider: ProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** 旧版字段，保留是为了兼容之前保存的设置 */
  demoMode: boolean;
  mode: RunMode;
  imageEnabled: boolean;
  imageBaseUrl: string;
  imageModel: string;
  imageKey: string;
}

const KEY = "phoebetab-x:settings";

export const DEFAULT_SETTINGS: Settings = {
  provider: "openai",
  baseUrl: PROVIDERS[0].baseUrl,
  apiKey: "",
  model: PROVIDERS[0].model,
  demoMode: true,
  mode: "demo",
  imageEnabled: false,
  imageBaseUrl: "https://api.openai.com/v1",
  imageModel: "gpt-image-1",
  imageKey: "",
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    if (!parsed.mode) {
      // 从旧版设置迁移：之前关掉演示模式并且填了 Key，就当作 API 模式
      merged.mode = parsed.demoMode === false && merged.apiKey.trim() ? "api" : "demo";
    }
    merged.demoMode = merged.mode === "demo";
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify({ ...s, demoMode: s.mode === "demo" }));
}

export function modeOf(s: Settings): RunMode {
  return s.mode;
}

/** 演示模式 */
export function isDemo(s: Settings) {
  return s.mode === "demo";
}
