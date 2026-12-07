import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MessageCircle, X } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  isGreeting?: boolean;
  isError?: boolean;
}

const INITIAL_GREETING: ChatMessage = {
  id: "greeting",
  role: "model",
  text: "안녕하세요!  무엇이든 물어보세요.",
  isGreeting: true,
};

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  // Auto-scroll to bottom when opening or receiving new messages / loading indicator
  useEffect(() => {
    if (!isOpen) return;
    const list = listRef.current;
    if (list) {
      list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    }
  }, [isOpen, messages, isLoading]);

  // Focus input when opening and allow Escape key to close
  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const history = messages
      .filter((m) => !m.isGreeting && !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      });

      let data: { reply?: unknown; error?: unknown } = {};
      try {
        data = (await response.json()) as { reply?: unknown; error?: unknown };
      } catch {
        data = {};
      }

      if (!response.ok || typeof data.reply !== "string" || !data.reply.trim()) {
        const errText =
          typeof data.error === "string" && data.error.trim()
            ? data.error.trim()
            : "답변을 가져오는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            role: "model",
            text: errText,
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "model",
          text: data.reply as string,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: "model",
          text: "네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      if (isComposingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      e.preventDefault();
      void sendMessage();
    }
  }

  return (
    <>
      {isOpen && (
        <section
          id="eco-chatbot-panel"
          className="cb-panel"
          role="dialog"
          aria-label="안내 챗봇"
        >
          <div className="cb-header">
            <h2 className="cb-title">
              <MessageCircle size={18} aria-hidden="true" />
              <span>챗봇</span>
            </h2>
            <button
              type="button"
              className="cb-close"
              aria-label="챗봇 닫기"
              onClick={() => setIsOpen(false)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div ref={listRef} className="cb-messages" aria-live="polite">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`cb-row ${msg.role === "user" ? "user" : "bot"}`}
              >
                <div className={`cb-bubble${msg.isError ? " error" : ""}`}>{msg.text}</div>
              </div>
            ))}

            {isLoading && (
              <div className="cb-row bot" role="status">
                <div className="cb-bubble loading">답변을 준비하고 있어요…</div>
              </div>
            )}
          </div>

          <form className="cb-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="cb-input"
              placeholder="질문을 입력하세요"
              aria-label="질문 입력"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={() => {
                isComposingRef.current = false;
              }}
              maxLength={1000}
            />
            <button
              type="submit"
              className="cb-send"
              disabled={isLoading || !input.trim()}
            >
              전송
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="cb-fab"
        aria-expanded={isOpen}
        aria-controls="eco-chatbot-panel"
        aria-label={isOpen ? "챗봇 닫기" : "챗봇 열기"}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <MessageCircle size={18} aria-hidden="true" />
        <span>챗봇</span>
      </button>
    </>
  );
}
