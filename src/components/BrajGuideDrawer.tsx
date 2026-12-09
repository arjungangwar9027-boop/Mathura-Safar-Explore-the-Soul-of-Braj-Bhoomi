import { ArrowRight, BookOpen, Loader2, Send, X } from 'lucide-react';
import { useState } from 'react';
import { BRAJ_ITINERARIES, BRAJ_PLACES } from '../data/brajData.ts';
import { api, NetworkOfflineError } from '../services/api.ts';
import type { Place } from '../types/braj.ts';
import { HeritageImage } from './HeritageImage.tsx';

interface BrajGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPlace: (place: Place) => void;
}

interface GuideMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
  places?: Place[];
}

const QUICK_PROMPTS = [
  'Plan a 1-day weekend trip from GLA University',
  'What should I know before Govardhan Parikrama?',
  'Explain Fogla Ashram booking warning',
  'Which Dwadash Vans are near Mathura & Vrindavan?',
];

export function BrajGuideDrawer({ isOpen, onClose, onSelectPlace }: BrajGuideDrawerProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<GuideMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Ask me about Braj Mandal temples, Govardhan Parikrama, Dwadash Vans, student weekend plans from GLA University, or accommodation booking cautions. Every answer is grounded strictly in our verified database.',
    },
  ]);

  if (!isOpen) return null;

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!trimmed || loading) return;

    const userMsg: GuideMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.askBrajGuide(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          mode: res.mode,
          places: res.referenced_places,
        },
      ]);
    } catch (err) {
      if (err instanceof NetworkOfflineError) {
        // Offline client synthesis fallback using embedded catalog
        const q = trimmed.toLowerCase();
        const matches = BRAJ_PLACES.filter((p) =>
          `${p.name} ${p.area} ${p.category} ${p.description}`.toLowerCase().includes(q.split(' ')[0] || '')
        ).slice(0, 4);
        const relatedPlaces = matches.length > 0 ? matches : BRAJ_PLACES.slice(0, 3);
        const it = BRAJ_ITINERARIES[0];
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            mode: 'offline-catalog-fallback',
            text:
              `Offline Catalog Reference:\n` +
              relatedPlaces
                .map(
                  (p) =>
                    `• ${p.name} (${p.area} · ${p.verification_status}): ${p.timings_info}.`
                )
                .join('\n') +
              `\n\nTip: Check "${it.title}" inside Plan Your Braj Yatra. Details marked "Not confirmed – check locally" should be verified on-site.`,
            places: relatedPlaces,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: (err as Error).message || 'Could not retrieve guide response.',
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1F1A17]/40 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-[#FCFBF7] border-l border-[#EFEBE4] h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEBE4] bg-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-[#C85A32]" />
            <div>
              <h2 className="text-lg font-semibold text-[#1F1A17]">Ask Braj Guide</h2>
              <p className="text-xs text-[#6B5E54]">
                Grounded strictly in Mathura Safar’s 82+ verified records
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#6B5E54] hover:text-[#1F1A17] hover:bg-[#F7F4EB]"
            aria-label="Close Ask Braj Guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Suggested Questions */}
        <div className="px-5 py-3 border-b border-[#EFEBE4] bg-[#F7F4EB]/70">
          <p className="text-[11px] font-medium text-[#6B5E54] mb-2">Suggested questions:</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitQuestion(prompt)}
                className="text-left text-xs px-2.5 py-1.5 rounded-lg bg-white border border-[#EFEBE4] text-[#4A3F37] hover:border-[#C85A32] hover:text-[#B34A23] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[90%] rounded-[12px] px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#C85A32] text-white'
                    : 'bg-white border border-[#EFEBE4] text-[#1F1A17]'
                }`}
              >
                {msg.text}
              </div>

              {msg.places && msg.places.length > 0 && (
                <div className="mt-2 w-full max-w-[90%] space-y-1.5">
                  <p className="text-[11px] font-medium text-[#6B5E54]">
                    Referenced destinations:
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {msg.places.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPlace(p);
                          onClose();
                        }}
                        className="flex items-center justify-between text-left px-3 py-2 rounded-lg bg-white border border-[#EFEBE4] hover:border-[#C85A32] transition-colors gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-9 rounded overflow-hidden shrink-0 border border-[#EFEBE4]">
                            <HeritageImage
                              src={p.image_url}
                              alt={p.name}
                              title={p.name}
                              category={p.category}
                              imageType={p.image_type}
                              compact
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#1F1A17] truncate">
                              {p.name}
                            </div>
                            <div className="text-[11px] text-[#6B5E54] truncate">
                              {p.area} · {p.verification_status}
                            </div>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#6B5E54]">
              <Loader2 className="w-4 h-4 animate-spin text-[#C85A32]" />
              <span>Consulting verified Braj Mandal database...</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="p-4 border-t border-[#EFEBE4] bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about Vrindavan timings, Parikrama, Gokul..."
            className="flex-1 rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3.5 py-2.5 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50 transition-colors"
            aria-label="Send question"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
