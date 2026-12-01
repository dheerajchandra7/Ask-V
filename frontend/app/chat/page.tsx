"use client";

import { useRouter } from "next/navigation";
import { KeyboardEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { createSupabaseBrowserClient } from "@/lib/supabase";

type Source = {
  source: "college" | "web";
  metadata: Record<string, string>;
  content: string;
};
type Message = { id: string; role: "user" | "assistant"; content: string; sources?: Source[] };
type Conversation = { id: string; title: string };

const suggestions = [
  "What are the admission procedures?",
  "What courses are offered?",
  "What facilities are available?",
  "Where can I find the academic calendar?",
];

export default function ChatPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const [userEmail, setUserEmail] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [searchMode, setSearchMode] = useState<"college" | "hybrid">("college");
  const [streaming, setStreaming] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const followLatestRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  async function authHeaders() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push("/");
      throw new Error("Not authenticated");
    }
    return {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    };
  }

  async function loadConversations() {
    try {
      const headers = await authHeaders();
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/conversations`, { headers });
      if (!response.ok) throw new Error("Could not load conversations");
      const data = await response.json();
      setConversations(data.conversations || []);
    } catch {
      setConversations([]);
    }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email || ""));
    loadConversations();
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const container = messagesRef.current;
    if (!container || !followLatestRef.current) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [messages]);

  function handleMessagesScroll() {
    const container = messagesRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const atBottom = distanceFromBottom < 80;
    followLatestRef.current = atBottom;
    setShowScrollBottom(!atBottom);
  }

  function scrollToLatest() {
    const container = messagesRef.current;
    if (!container) return;
    followLatestRef.current = true;
    setShowScrollBottom(false);
    container.scrollTo({
      top: container.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }

  async function openConversation(id: string) {
    const headers = await authHeaders();
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/conversations/${id}`, { headers });
    if (!response.ok) return;
    const data = await response.json();
    setConversationId(id);
    setMessages(data.messages.map((item: { id: string; role: "user" | "assistant"; content: string }) => ({
      id: item.id,
      role: item.role,
      content: item.content,
    })).filter((item: Message) => item.role === "user" || item.role === "assistant"));
    followLatestRef.current = true;
    window.requestAnimationFrame(scrollToLatest);
  }

  function newChat() {
    abortRef.current?.abort();
    setStreaming(false);
    setConversationId(null);
    setMessages([]);
    followLatestRef.current = true;
    setShowScrollBottom(false);
  }

  async function deleteConversation(id: string) {
    if (!confirm("Delete this conversation?")) return;
    const headers = await authHeaders();
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/conversations/${id}`, { method: "DELETE", headers });
    if (conversationId === id) newChat();
    await loadConversations();
  }

  async function send(messageText = input) {
    const text = messageText.trim();
    if (!text || streaming) return;
    setInput("");
    setStreaming(true);
    const userMessage: Message = { id: crypto.randomUUID(), role: "user", content: text };
    const assistantMessage: Message = { id: crypto.randomUUID(), role: "assistant", content: "" };
    setMessages((current) => [...current, userMessage, assistantMessage]);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const headers = await authHeaders();
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/chat/stream`, {
        method: "POST",
        headers,
        body: JSON.stringify({ conversation_id: conversationId, message: text, search_mode: searchMode }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error("Unable to start the assistant.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() || "";
        for (const block of blocks) {
          const eventLine = block.split("\n").find((line) => line.startsWith("event: "));
          const dataLine = block.split("\n").find((line) => line.startsWith("data: "));
          if (!eventLine || !dataLine) continue;
          const event = eventLine.slice(7);
          const data = JSON.parse(dataLine.slice(6));
          if (event === "meta") setConversationId(data.conversation_id);
          if (event === "sources") {
            setMessages((current) => current.map((item, index) =>
              index === current.length - 1 ? { ...item, sources: data.sources } : item
            ));
          }
          if (event === "token") {
            setMessages((current) => current.map((item, index) =>
              index === current.length - 1 ? { ...item, content: item.content + data.text } : item
            ));
          }
          if (event === "done") await loadConversations();
          if (event === "error") throw new Error(data.message);
        }
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setMessages((current) => current.map((item, index) =>
        index === current.length - 1 ? { ...item, content: "I could not complete this response. Please try again." } : item
      ));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <main className="chat-shell">
      <aside className="sidebar">
        <div className="sidebar-head"><div className="brand-mark">CA</div><strong>College AI</strong></div>
        <button className="new-chat" onClick={newChat}>+ New chat</button>
        <div className="conversation-list">
          {conversations.map((conversation) => (
            <div key={conversation.id} style={{ position: "relative" }}>
              <button className={`conversation-item ${conversationId === conversation.id ? "active" : ""}`} onClick={() => openConversation(conversation.id)}>
                {conversation.title}
              </button>
              <button aria-label="Delete conversation" className="link-button" style={{ position: "absolute", right: 8, top: 8 }} onClick={() => deleteConversation(conversation.id)}>×</button>
            </div>
          ))}
        </div>
        <div className="profile">
          <span className="profile-email">{userEmail || "Signed in"}</span>
          <button className="link-button" onClick={logout}>Logout</button>
        </div>
      </aside>

      <section className="chat-main" data-lenis-prevent>
        <header className="chat-header">
          <h2>College Information Assistant</h2>
          <select className="mode-select" value={searchMode} onChange={(event) => setSearchMode(event.target.value as "college" | "hybrid")} aria-label="Search mode">
            <option value="college">College knowledge</option>
            <option value="hybrid">College + web search</option>
          </select>
        </header>

        <div className="messages" ref={messagesRef} onScroll={handleMessagesScroll} data-lenis-prevent>
          {messages.length === 0 ? (
            <div className="welcome">
              <h1>How can I help you today?</h1>
              <p>Ask about admissions, courses, campus facilities, academics, or college resources.</p>
              <div className="suggestions">
                {suggestions.map((suggestion) => (
                  <button className="suggestion" key={suggestion} onClick={() => send(suggestion)}>{suggestion}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-column">
              {messages.map((message) => (
                <article className={`message ${message.role}`} key={message.id}>
                  <div className="avatar">{message.role === "user" ? "YOU" : "AI"}</div>
                  <div className="message-body">
                    <ReactMarkdown>{message.content || (streaming ? "Thinking..." : "")}</ReactMarkdown>
                    {message.sources && message.sources.length > 0 && (
                      <div className="sources">
                        {message.sources.map((source, index) => {
                          const url = source.metadata.url;
                          const title = source.metadata.title || source.metadata.source || `Source ${index + 1}`;
                          return url ? (
                            <a className="source-link" href={url} target="_blank" rel="noreferrer" key={`${url}-${index}`}>{title}</a>
                          ) : (
                            <span className="source-link" key={`${title}-${index}`}>{title}</span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="composer-wrap">
          {showScrollBottom && (
            <button className="scroll-bottom" type="button" onClick={scrollToLatest}>
              Scroll to latest
            </button>
          )}
          <div className="composer">
            <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={onKeyDown} placeholder="Ask about the college..." aria-label="Message" />
            <button className="send-button" onClick={() => send()} disabled={streaming || !input.trim()} aria-label="Send message">↑</button>
          </div>
        </div>
      </section>
    </main>
  );
}
