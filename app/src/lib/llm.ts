import type { Settings } from "./settings";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class LLMError extends Error {}

function endpoint(base: string, path: string) {
  const b = base.trim().replace(/\/+$/, "");
  if (!b) throw new LLMError("还没填接口地址（Base URL），去模型设置里补一下吧。");
  return b + path;
}

function friendlyStatus(status: number, detail: string) {
  const tail = detail ? "（" + detail.slice(0, 160) + "）" : "";
  if (status === 401 || status === 403) return "API Key 好像不对，或者没有这个模型的权限。去模型设置里检查一下。" + tail;
  if (status === 404) return "接口地址或模型名没找到。看看 Base URL 和模型名有没有写错。" + tail;
  if (status === 429) return "请求太频繁，或者额度用完了。稍等一会儿再试。" + tail;
  if (status >= 500) return "对方服务器出错了，稍后再试一次。" + tail;
  return "请求失败，状态码 " + status + "。" + tail;
}

async function readError(res: Response) {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      return String(j?.error?.message ?? j?.message ?? text);
    } catch {
      return text;
    }
  } catch {
    return "";
  }
}

/**
 * 调用 OpenAI 兼容的 /chat/completions。
 * 优先用流式输出，边生成边显示；如果对方不支持流式，就退回一次性返回。
 */
export async function chat(
  s: Settings,
  messages: ChatMessage[],
  onDelta?: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  if (!s.apiKey.trim()) throw new LLMError("还没填 API Key。可以先用演示模式看看效果，或者去模型设置里填上自己的 Key。");
  let res: Response;
  try {
    res = await fetch(endpoint(s.baseUrl, "/chat/completions"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + s.apiKey.trim(),
      },
      body: JSON.stringify({ model: s.model.trim(), messages, stream: true }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new LLMError("连不上这个接口。可能是网络问题，也可能是这个接口不允许网页直接调用。可以先复制完整提示词，去聊天窗口里用。");
  }
  if (!res.ok) throw new LLMError(friendlyStatus(res.status, await readError(res)));

  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/event-stream") || !res.body) {
    const j = await res.json();
    const text = j?.choices?.[0]?.message?.content ?? "";
    if (!text) throw new LLMError("接口返回了空内容，换个模型或者再试一次看看。");
    onDelta?.(text);
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const j = JSON.parse(data);
        const delta = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.message?.content ?? "";
        if (delta) {
          full += delta;
          onDelta?.(full);
        }
      } catch {
        // 跳过不完整的片段
      }
    }
  }
  if (!full) throw new LLMError("接口没有返回内容，换个模型或者再试一次看看。");
  return full;
}

/** 可选的生图调用，兼容 OpenAI 格式的 /images/generations，返回图片地址或 data URL */
export async function generateImage(s: Settings, prompt: string, size: string): Promise<string> {
  const key = (s.imageKey || s.apiKey).trim();
  if (!key) throw new LLMError("生图接口还没填 Key。");
  let res: Response;
  try {
    res = await fetch(endpoint(s.imageBaseUrl || s.baseUrl, "/images/generations"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({ model: s.imageModel.trim(), prompt, size, n: 1 }),
    });
  } catch {
    throw new LLMError("连不上生图接口。可以先复制封面提示词，交给会画图的 AI。");
  }
  if (!res.ok) throw new LLMError(friendlyStatus(res.status, await readError(res)));
  const j = await res.json();
  const item = j?.data?.[0];
  if (item?.b64_json) return "data:image/png;base64," + item.b64_json;
  if (item?.url) return item.url;
  throw new LLMError("生图接口没有返回图片。");
}
