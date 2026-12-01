import { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Send, Bot, User as UserIcon, Zap,
  RefreshCw, ShieldCheck,
  BarChart3, Users, MessageSquare, Plus, Trash2, Search,
  Clock
} from 'lucide-react';
import { api } from '@/services/api';
import { Badge } from '@/components/shared';
import type { AIAssistantStatus, AIChatSessionSummary } from '@/types';

interface DisplayMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_called?: string;
  tool_arguments?: Record<string, any>;
  structured_data?: any;
  model_used?: string;
  isError?: boolean;
  intent?: string;
}

const QUICK_PROMPTS = [
  'Which students are weak in reasoning?',
  'Who is placement ready?',
  "Summarize this cohort's performance",
  'Which students need urgent intervention?',
  'Show coding pass rate and language mix',
  'Audit assessment malpractice',
];

const WELCOME_MESSAGE: DisplayMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hello! I am your **CareerForge AI Assistant** powered by **Gemma 12B**. I can query real student performance, topic mastery, placement readiness predictions, and anti-malpractice telemetry across your authorized cohorts. How can I help you today?',
  model_used: 'gemma4:12b-mlx',
  intent: 'conversational',
};

export default function TrainerAIAssistantPage() {
  const [sessions, setSessions] = useState<AIChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [sessionSearch, setSessionSearch] = useState('');
  const [messages, setMessages] = useState<DisplayMessage[]>([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Gemma 12B is formulating response...');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [status, setStatus] = useState<AIAssistantStatus | null>(null);
  const [statusChecking, setStatusChecking] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkStatus();
    loadSessions();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const checkStatus = async () => {
    setStatusChecking(true);
    try {
      const s = await api.getAIAssistantStatus();
      setStatus(s);
    } catch {
      setStatus({ available: false, provider: 'ollama', model: 'gemma4:12b-mlx' });
    } finally {
      setStatusChecking(false);
    }
  };

  const loadSessions = async () => {
    try {
      const sessList = await api.getTrainerChatSessions();
      setSessions(sessList);
    } catch (err) {
      console.error('Failed to load chat sessions:', err);
    }
  };

  const handleSelectSession = async (sessionId: number) => {
    if (activeSessionId === sessionId) return;
    setActiveSessionId(sessionId);
    setLoadingHistory(true);
    try {
      const detail = await api.getTrainerChatSession(sessionId);
      if (detail.messages && detail.messages.length > 0) {
        const loaded: DisplayMessage[] = detail.messages.map((m) => ({
          id: `m-${m.id}`,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          tool_called: m.tool_name || undefined,
          structured_data: m.tool_result_metadata || undefined,
        }));
        setMessages(loaded);
      } else {
        setMessages([WELCOME_MESSAGE]);
      }
    } catch (err) {
      console.error('Failed to load chat history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([WELCOME_MESSAGE]);
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: number) => {
    e.stopPropagation();
    try {
      await api.deleteTrainerChatSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const promptToSend = customPrompt || inputValue;
    if (!promptToSend.trim() || loading) return;

    const userMsg: DisplayMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptToSend,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!customPrompt) setInputValue('');
    setLoading(true);

    try {
      setLoadingMessage('Consulting Gemma 12B model with database tools...');

      const chatHistory = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.sendAIAssistantChat(
        promptToSend,
        chatHistory as any,
        activeSessionId || undefined,
      );

      if (res.session_id && activeSessionId !== res.session_id) {
        setActiveSessionId(res.session_id);
        loadSessions();
      }

      const assistantMsg: DisplayMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        tool_called: res.tool_called,
        tool_arguments: res.tool_arguments,
        structured_data: res.structured_data,
        model_used: res.model_used,
        intent: res.intent,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('Failed to send trainer chat:', err);
      const errorMsg: DisplayMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: 'I encountered an error querying the placement database or Gemma model. Please ensure the backend and Ollama services are active.',
        isError: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(sessionSearch.toLowerCase())
  );

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] space-y-3">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-accent-soft border border-accent/40 flex items-center justify-center text-accent">
            <Sparkles size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-primary">
                AI Trainer Cohort Intelligence Assistant
              </h1>
              <Badge variant="success" className="text-[10px] px-1.5 py-0">
                Gemma 12B Grounded
              </Badge>
            </div>
            <p className="text-xs text-secondary-text">
              Direct database analytics for student intervention, topic mastery, and placement telemetry.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-secondary border border-border">
            <div className={`w-2 h-2 rounded-full ${status?.available ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            <span className="text-secondary-text font-medium">
              {status?.available ? 'Gemma 12B Active' : 'Gemma Local Service'}
            </span>
          </div>

          <button
            onClick={checkStatus}
            disabled={statusChecking}
            title="Refresh status"
            className="p-2 rounded-lg bg-secondary hover:bg-secondary/80 text-secondary-text hover:text-primary border border-border transition-colors"
          >
            <RefreshCw size={14} className={statusChecking ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Main Dual-Pane Container */}
      <div className="flex-1 flex gap-4 overflow-hidden min-h-0">
        {/* Left Sidebar: Recent Chats */}
        <div className="w-72 shrink-0 bg-card border border-border rounded-xl flex flex-col overflow-hidden shadow-sm">
          {/* Sidebar Top: New Chat button & Search */}
          <div className="p-3.5 border-b border-border space-y-2.5">
            <button
              onClick={handleNewChat}
              className="w-full py-2 px-3 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Plus size={14} />
              New Conversation
            </button>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-2.5 text-muted-text" />
              <input
                type="text"
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-secondary border border-border text-[11px] text-primary placeholder:text-muted-text focus:outline-none focus:border-accent transition"
              />
            </div>
          </div>

          {/* Chat Sessions List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            <div className="px-2 py-1 text-[10px] font-semibold text-muted-text uppercase tracking-wider">
              Recent Conversations ({sessions.length})
            </div>

            {filteredSessions.length === 0 ? (
              <div className="p-4 text-center text-xs text-secondary-text">
                {sessions.length === 0
                  ? 'No saved conversations yet. Start asking questions!'
                  : 'No matching chats found.'}
              </div>
            ) : (
              filteredSessions.map((sess) => {
                const isActive = sess.id === activeSessionId;
                const formattedDate = new Date(sess.updated_at || sess.created_at).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric' }
                );

                return (
                  <div
                    key={sess.id}
                    onClick={() => handleSelectSession(sess.id)}
                    className={`group relative p-2.5 rounded-lg cursor-pointer transition flex items-start justify-between gap-2 text-xs ${
                      isActive
                        ? 'bg-accent-soft border border-accent/40 text-primary font-medium'
                        : 'hover:bg-secondary border border-transparent text-secondary-text hover:text-primary'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <MessageSquare
                        size={14}
                        className={`shrink-0 mt-0.5 ${isActive ? 'text-accent' : 'text-muted-text'}`}
                      />
                      <div className="min-w-0">
                        <div className="font-medium truncate">{sess.title}</div>
                        <div className="text-[10px] text-muted-text flex items-center gap-1.5 mt-0.5">
                          <Clock size={10} />
                          <span>{formattedDate}</span>
                          {sess.message_count !== undefined && (
                            <>
                              <span>•</span>
                              <span>{sess.message_count} msgs</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => handleDeleteSession(e, sess.id)}
                      title="Delete chat"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-red-500/10 text-muted-text hover:text-red-500 transition shrink-0"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Conversation & Input */}
        <div className="flex-1 flex flex-col bg-card border border-border rounded-xl overflow-hidden min-h-0 shadow-sm">
          {/* Quick Prompts Bar */}
          <div className="p-2.5 border-b border-border flex items-center gap-2 overflow-x-auto text-xs bg-secondary/30">
            <span className="text-secondary-text font-semibold flex items-center gap-1 shrink-0 text-[11px]">
              <Zap size={13} className="text-accent" /> Prompts:
            </span>
            {QUICK_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(prompt)}
                disabled={loading}
                className="px-2.5 py-1 rounded-lg bg-card hover:bg-secondary text-secondary-text hover:text-primary border border-border transition whitespace-nowrap text-[11px]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Messages Log */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {loadingHistory ? (
              <div className="h-full flex items-center justify-center text-xs text-secondary-text gap-2">
                <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                Loading conversation history...
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-7 h-7 rounded-lg bg-accent-soft border border-accent/30 flex items-center justify-center text-accent shrink-0 mt-0.5">
                      <Bot size={15} />
                    </div>
                  )}

                  <div
                    className={`max-w-2xl rounded-xl p-3.5 text-xs leading-relaxed space-y-2.5 ${
                      msg.role === 'user'
                        ? 'bg-accent text-white rounded-tr-none shadow-sm'
                        : msg.isError
                        ? 'bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-300 border border-red-500/30 rounded-tl-none'
                        : 'bg-card border border-border text-primary rounded-tl-none shadow-sm'
                    }`}
                  >
                    {/* Tool Execution Badge */}
                    {msg.tool_called && (
                      <div className="flex items-center gap-1.5 p-2 rounded-lg bg-secondary border border-border text-[11px] text-accent">
                        <Zap size={12} className="text-accent" />
                        <span>
                          Executed Backend Tool:{' '}
                          <code className="font-mono font-bold">{msg.tool_called}</code>
                        </span>
                      </div>
                    )}

                    {/* Structured Visual Cards */}
                    {msg.structured_data && (
                      <StructuredDataRenderer data={msg.structured_data} tool={msg.tool_called} />
                    )}

                    {/* Markdown Content */}
                    <div className="whitespace-pre-line prose prose-sm dark:prose-invert max-w-none">
                      {msg.content}
                    </div>

                    {msg.model_used && msg.role === 'assistant' && !msg.isError && (
                      <div className="text-[10px] text-muted-text pt-1 flex items-center justify-between border-t border-border">
                        <span>Engine: {msg.model_used}</span>
                        {msg.tool_called || msg.structured_data || msg.intent === 'data_query' ? (
                          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400" title="Direct database analytics grounding">
                            <ShieldCheck size={11} /> Grounded on Database
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-accent" title="Conversational response">
                            <Sparkles size={11} /> Conversational Response
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-secondary-text shrink-0 mt-1">
                      <UserIcon size={16} />
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex gap-3.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-accent-soft border border-accent/30 flex items-center justify-center text-accent shrink-0">
                  <Bot size={15} />
                </div>
                <div className="bg-card border border-border p-3.5 rounded-xl rounded-tl-none text-xs text-secondary-text flex items-center gap-3">
                  <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                  <span>{loadingMessage}</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div className="p-3 border-t border-border bg-card">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="relative"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask Gemma about weak topics, student performance, readiness predictions, or malpractice..."
                disabled={loading}
                className="w-full pl-4 pr-12 py-3 rounded-lg bg-secondary border border-border focus:border-accent focus:outline-none text-xs text-primary placeholder:text-muted-text transition"
              />
              <button
                type="submit"
                disabled={loading || !inputValue.trim()}
                className="absolute right-2 top-2 p-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white disabled:opacity-40 transition shadow-sm"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders structured backend JSON into rich UI cards alongside Gemma's explanation.
 */
function StructuredDataRenderer({ data }: { data: any; tool?: string }) {
  if (!data || typeof data !== 'object') return null;

  // 1. Single student performance profile
  if (data.student_name && data.readiness_score !== undefined && !data.batch_names && data.total_students === undefined) {
    return (
      <div className="p-3.5 rounded-xl bg-secondary border border-border space-y-3 text-xs">
        <div className="flex justify-between items-center border-b border-border pb-2">
          <div>
            <div className="font-bold text-sm text-primary flex items-center gap-2">
              <UserIcon size={14} className="text-accent" />
              {data.student_name}
            </div>
            {data.batch_name && (
              <div className="text-[10px] text-secondary-text">{data.batch_name}</div>
            )}
          </div>
          <Badge variant={data.readiness_score >= 75 ? 'success' : data.readiness_score < 55 ? 'error' : 'warning'}>
            Readiness: {data.readiness_score}%
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
          <div className="p-2 rounded-lg bg-card border border-border">
            <div className="font-bold text-accent">{data.aptitude_score}%</div>
            <div className="text-[9px] text-muted-text uppercase">Aptitude</div>
          </div>
          <div className="p-2 rounded-lg bg-card border border-border">
            <div className="font-bold text-accent">{data.coding_score}%</div>
            <div className="text-[9px] text-muted-text uppercase">Coding</div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Cohort overview
  if (data.batch_name && data.total_students !== undefined) {
    return (
      <div className="p-3.5 rounded-xl bg-secondary border border-border space-y-3 text-xs">
        <div className="flex justify-between items-center border-b border-border pb-2">
          <div className="font-bold text-sm text-primary flex items-center gap-2">
            <Users size={14} className="text-accent" />
            {data.batch_name}
          </div>
          <Badge variant="info">{data.total_students} Students</Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="p-2 rounded-lg bg-card border border-border">
            <div className="font-bold text-accent">{data.average_readiness}%</div>
            <div className="text-[9px] text-muted-text uppercase">Avg Readiness</div>
          </div>
          <div className="p-2 rounded-lg bg-card border border-border">
            <div className="font-bold text-emerald-600 dark:text-emerald-400">{data.placement_ready_count}</div>
            <div className="text-[9px] text-muted-text uppercase">Ready</div>
          </div>
          <div className="p-2 rounded-lg bg-card border border-border">
            <div className="font-bold text-red-600 dark:text-red-400">{data.at_risk_count}</div>
            <div className="text-[9px] text-muted-text uppercase">At Risk</div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Weak students list
  if (Array.isArray(data.weak_students) || Array.isArray(data.at_risk_students)) {
    const list = data.weak_students || data.at_risk_students;
    return (
      <div className="p-3.5 rounded-xl bg-secondary border border-border space-y-2 text-xs">
        <div className="font-bold text-primary flex items-center gap-2 pb-1 border-b border-border">
          <BarChart3 size={14} className="text-amber-600 dark:text-amber-400" />
          Students Requiring Academic Attention ({list.length})
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {list.map((s: any, idx: number) => (
            <div key={idx} className="p-2 rounded-lg bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-medium text-primary">{s.name || s.student_name}</span>
                {s.batch_name && <span className="text-[10px] text-muted-text ml-2">({s.batch_name})</span>}
              </div>
              <span className="text-red-600 dark:text-red-400 font-mono font-bold">
                {s.readiness_score || s.score}%
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
