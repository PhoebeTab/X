import { useCallback, useEffect, useRef, useState } from "react";
import { chat, LLMError, type ChatMessage } from "../lib/llm";
import { loadJSON, saveJSON } from "../lib/storage";
import { sleep } from "../lib/util";
import { useSettings } from "./SettingsContext";

export interface StepState {
  output: string;
  updatedAt?: number;
  demo?: boolean;
}

export interface ProjectState<I> {
  inputs: I;
  steps: Record<string, StepState>;
  current: string;
}

export function useProject<I extends object>(key: string, defaults: I, firstStep: string) {
  const [state, setState] = useState<ProjectState<I>>(() => {
    const saved = loadJSON<ProjectState<I>>(key, { inputs: defaults, steps: {}, current: firstStep });
    // 以后新增的输入项，用默认值补上，避免旧存档里缺字段
    return { ...saved, inputs: { ...defaults, ...(saved.inputs ?? {}) } };
  });
  useEffect(() => {
    saveJSON(key, state);
  }, [key, state]);

  const setInputs = (patch: Partial<I>) => setState((s) => ({ ...s, inputs: { ...s.inputs, ...patch } }));
  const setOutput = (id: string, output: string, demo?: boolean) =>
    setState((s) => ({ ...s, steps: { ...s.steps, [id]: { output, updatedAt: Date.now(), demo: demo ?? s.steps[id]?.demo } } }));
  const setCurrent = (id: string) => setState((s) => ({ ...s, current: id }));
  const reset = () => setState({ inputs: defaults, steps: {}, current: firstStep });
  return { state, setInputs, setOutput, setCurrent, reset };
}

export function useRunner() {
  const { settings, demo, web } = useSettings();
  const [running, setRunning] = useState<string | null>(null);
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (id: string, prompt: string, demoText: () => string, onDone: (text: string, isDemo: boolean) => void) => {
      setError("");
      setRunning(id);
      setStreamText("");
      try {
        if (web) {
          setError("现在用的是「你自己的 AI 订阅」模式。先点「一键复制本步提示词」，去聊天窗口拿到回复，再贴回下面的框里。");
          return;
        }
        if (demo) {
          const full = demoText();
          // 演示模式也模拟一下边写边出的样子
          const chunks = 24;
          for (let k = 1; k <= chunks; k++) {
            await sleep(35);
            setStreamText(full.slice(0, Math.ceil((full.length * k) / chunks)));
          }
          onDone(full, true);
        } else {
          const messages: ChatMessage[] = [
            {
              role: "system",
              content:
                "你是一位擅长写中文短篇故事的写作助手。请严格按用户给出的要求完成任务，直接输出结果，不要寒暄。输出使用简体中文，不要使用破折号式的长横线。",
            },
            { role: "user", content: prompt },
          ];
          abortRef.current = new AbortController();
          const text = await chat(settings, messages, (full) => setStreamText(full), abortRef.current.signal);
          onDone(text.trim(), false);
        }
      } catch (e) {
        if ((e as Error).name === "AbortError") setError("已停止。");
        else if (e instanceof LLMError) setError(e.message);
        else setError("出了点问题：" + ((e as Error).message || "未知错误"));
      } finally {
        setRunning(null);
        setStreamText("");
      }
    },
    [demo, settings],
  );

  const stop = () => abortRef.current?.abort();
  return { running, streamText, error, setError, run, stop, demo };
}
