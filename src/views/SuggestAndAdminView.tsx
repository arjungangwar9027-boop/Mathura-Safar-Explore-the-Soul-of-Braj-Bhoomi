import { CheckCircle2, Lock, Plus, Send, ShieldCheck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, AuthExpiredError } from '../services/api.ts';
import type { AdminAuditLog, Place, PlaceSuggestion, UserProfile } from '../types/braj.ts';

interface SuggestAndAdminViewProps {
  user: UserProfile | null;
  token: string | null;
  suggestions: PlaceSuggestion[];
  allPlaces: Place[];
  onOpenAuth: () => void;
  onSubmitSuggestion: (payload: {
    name: string;
    hindi_name?: string;
    area?: string;
    district?: string;
    state?: string;
    category?: string;
    description?: string;
    source_url?: string;
    note: string;
  }) => Promise<void>;
  onPlacesRefresh: () => Promise<void>;
  onSessionExpired: (message?: string) => void;
}

export function SuggestAndAdminView({
  user,
  token,
  suggestions,
  allPlaces,
  onOpenAuth,
  onSubmitSuggestion,
  onPlacesRefresh,
  onSessionExpired,
}: SuggestAndAdminViewProps) {
  const [name, setName] = useState('');
  const [hindiName, setHindiName] = useState('');
  const [area, setArea] = useState('Mathura City');
  const [district, setDistrict] = useState('Mathura');
  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [category, setCategory] = useState('Temples & Ashrams');
  const [sourceUrl, setSourceUrl] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  // Admin-only state (strictly guarded by server-verified user.role === 'admin')
  const [adminSuggestions, setAdminSuggestions] = useState<PlaceSuggestion[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [adminStatusMsg, setAdminStatusMsg] = useState<string | null>(null);
  const [editPlaceId, setEditPlaceId] = useState<number>(allPlaces[0]?.id || 1);
  const [editVerification, setEditVerification] = useState<
    'Verified' | 'Partially Verified' | 'Information Not Verified'
  >('Verified');
  const [editTimings, setEditTimings] = useState('');

  const isVerifiedAdmin = Boolean(user && user.role === 'admin' && token);

  useEffect(() => {
    if (!isVerifiedAdmin || !token) {
      setAdminSuggestions([]);
      setAuditLogs([]);
      return;
    }

    api
      .adminGetSuggestions(token)
      .then((res) => setAdminSuggestions(res.suggestions || []))
      .catch((err) => {
        if (err instanceof AuthExpiredError) {
          onSessionExpired(err.message);
        }
      });

    api
      .adminGetAuditLogs(token)
      .then((res) => setAuditLogs(res.logs || []))
      .catch((err) => {
        if (err instanceof AuthExpiredError) {
          onSessionExpired(err.message);
        }
      });
  }, [isVerifiedAdmin, token, onSessionExpired]);

  useEffect(() => {
    const p = allPlaces.find((item) => item.id === editPlaceId);
    if (p) {
      setEditVerification(p.verification_status);
      setEditTimings(p.timings_info);
    }
  }, [editPlaceId, allPlaces]);

  if (!user) {
    return (
      <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#F7F4EB] flex items-center justify-center text-[#C85A32]">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-semibold text-[#1F1A17]">
          Suggest a Braj Heritage Destination
        </h1>
        <p className="text-sm text-[#6B5E54] max-w-md mx-auto">
          Sign in or use the Public Demo Student Login to suggest an unmapped temple, sacred kund, or local Braj eatery for curatorial verification.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-5 py-2.5 transition-colors"
        >
          Sign In to Contribute
        </button>
      </div>
    );
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      await onSubmitSuggestion({
        name,
        hindi_name: hindiName || undefined,
        area,
        district,
        state: stateName,
        category,
        source_url: sourceUrl || undefined,
        note,
      });
      setName('');
      setHindiName('');
      setSourceUrl('');
      setNote('');
      setSubmitMessage('Suggestion recorded and queued for review.');
    } catch (err) {
      setSubmitMessage((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminApprove(sug: PlaceSuggestion) {
    if (!token) return;
    try {
      await api.adminApproveSuggestionToPlace(token, sug.id, {
        name: sug.name,
        area: sug.area || 'Mathura City',
        category: sug.category || 'Cultural Heritage',
        description: sug.note,
      });
      setAdminStatusMsg(`Approved and published "${sug.name}" to the catalog.`);
      const [sugs, logs] = await Promise.all([
        api.adminGetSuggestions(token),
        api.adminGetAuditLogs(token),
      ]);
      setAdminSuggestions(sugs.suggestions);
      setAuditLogs(logs.logs);
      await onPlacesRefresh();
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onSessionExpired(err.message);
        return;
      }
      setAdminStatusMsg((err as Error).message);
    }
  }

  async function handleAdminReject(sugId: number) {
    if (!token) return;
    try {
      await api.adminUpdateSuggestionStatus(token, sugId, {
        status: 'rejected',
        admin_feedback: 'Requires clearer location details or verifiable reference.',
      });
      const [sugs, logs] = await Promise.all([
        api.adminGetSuggestions(token),
        api.adminGetAuditLogs(token),
      ]);
      setAdminSuggestions(sugs.suggestions);
      setAuditLogs(logs.logs);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onSessionExpired(err.message);
        return;
      }
      setAdminStatusMsg((err as Error).message);
    }
  }

  async function handleAdminUpdatePlace(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await api.adminUpdatePlace(token, editPlaceId, {
        verification_status: editVerification,
        timings_info: editTimings,
      });
      setAdminStatusMsg(`Updated destination #${editPlaceId}.`);
      const logs = await api.adminGetAuditLogs(token);
      setAuditLogs(logs.logs);
      await onPlacesRefresh();
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onSessionExpired(err.message);
        return;
      }
      setAdminStatusMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Suggestion Form */}
        <section className="lg:col-span-6 rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-5">
          <div>
            <h1 className="text-2xl font-semibold text-[#1F1A17]">
              Suggest a Braj Place
            </h1>
            <p className="text-xs text-[#6B5E54] mt-1">
              Help expand Mathura Safar with authentic temples, kunds, Dwadash Vans, or local eateries.
            </p>
          </div>

          {submitMessage && (
            <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3.5 py-2.5 text-xs text-[#1F1A17]">
              {submitMessage}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Place Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Shri Dauji Kund, Barsana"
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  Hindi Name (Optional)
                </label>
                <input
                  type="text"
                  value={hindiName}
                  onChange={(e) => setHindiName(e.target.value)}
                  placeholder="Optional Devanagari name"
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  Area / Town
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-xs text-[#1F1A17]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-2.5 py-2 text-xs text-[#1F1A17]"
                >
                  <option>Temples &amp; Ashrams</option>
                  <option>Cultural Heritage</option>
                  <option>Historical Ghats</option>
                  <option>Sacred Kunds &amp; Sarovars</option>
                  <option>Dwadash Van &amp; Sacred Groves</option>
                  <option>Food, Sweets &amp; Street Eats</option>
                  <option>Hotels, Guest Houses &amp; Dharamshalas</option>
                  <option>Nature, Vans &amp; Parikrama</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Reference URL (Optional)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://mathura.nic.in/..."
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Field Notes &amp; Historical Context *
              </label>
              <textarea
                required
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe exact landmark approach, timings observed on-site, or why it matters to Braj pilgrims..."
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-5 py-2.5 transition-colors disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Suggestion'}</span>
            </button>
          </form>
        </section>

        {/* Personal Contribution History */}
        <section className="lg:col-span-6 rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-[#1F1A17]">
              My Contribution History
            </h2>
            <p className="text-xs text-[#6B5E54] mt-0.5 tabular-nums">
              {suggestions.length} submitted place suggestion(s)
            </p>
          </div>

          {suggestions.length === 0 ? (
            <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] p-6 text-xs text-[#6B5E54]">
              You have not submitted any place suggestions yet. Use the form on the left to contribute a verified Braj landmark.
            </div>
          ) : (
            <div className="divide-y divide-[#EFEBE4] border border-[#EFEBE4] rounded-lg overflow-hidden">
              {suggestions.map((s) => (
                <div key={s.id} className="p-4 space-y-1.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1F1A17]">{s.name}</h3>
                    <span
                      className={`text-[11px] font-semibold ${
                        s.status === 'approved'
                          ? 'text-emerald-700'
                          : s.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {s.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B5E54]">
                    {s.area || 'Mathura'} · {s.category || 'Heritage'}
                  </p>
                  <p className="text-xs text-[#4A3F37]">{s.note}</p>
                  {s.admin_feedback && (
                    <p className="text-[11px] text-[#6B5E54] pt-1">
                      Curator feedback: {s.admin_feedback}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Server-Verified Admin Moderation Panel (ONLY rendered when user.role === 'admin' from server JWT) */}
      {isVerifiedAdmin && (
        <section className="rounded-[12px] bg-white border border-[#C85A32]/40 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#C85A32]" />
              <div>
                <h2 className="text-xl font-semibold text-[#1F1A17]">
                  Admin Moderation &amp; Verification Console
                </h2>
                <p className="text-xs text-[#6B5E54]">
                  Authenticated via server-verified admin JWT ({user.email})
                </p>
              </div>
            </div>
          </div>

          {adminStatusMsg && (
            <div className="rounded-lg bg-[#FCFBF7] border border-[#EFEBE4] px-4 py-2.5 text-xs text-[#1F1A17]">
              {adminStatusMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-sm font-semibold text-[#1F1A17]">
                Community Suggestion Queue ({adminSuggestions.length})
              </h3>
              <div className="divide-y divide-[#EFEBE4] border border-[#EFEBE4] rounded-lg overflow-hidden">
                {adminSuggestions.map((sug) => (
                  <div key={sug.id} className="p-4 space-y-2 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#1F1A17]">{sug.name}</div>
                        <div className="text-[11px] text-[#6B5E54]">
                          By {sug.user_name || sug.user_id} · {sug.area || 'Mathura'} ·{' '}
                          {sug.status}
                        </div>
                      </div>
                      {sug.status === 'pending_review' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdminApprove(sug)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold px-2.5 py-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve &amp; Publish</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminReject(sug.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold px-2.5 py-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-[#4A3F37]">{sug.note}</p>
                  </div>
                ))}
                {adminSuggestions.length === 0 && (
                  <div className="p-4 text-xs text-[#6B5E54]">No suggestions in queue.</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleAdminUpdatePlace}
                className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] p-4 space-y-3"
              >
                <h3 className="text-sm font-semibold text-[#1F1A17] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#C85A32]" />
                  <span>Verify / Update Catalog Place</span>
                </h3>

                <select
                  value={editPlaceId}
                  onChange={(e) => setEditPlaceId(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                >
                  {allPlaces.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={editVerification}
                  onChange={(e) =>
                    setEditVerification(e.target.value as typeof editVerification)
                  }
                  className="w-full rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                >
                  <option value="Verified">Verified</option>
                  <option value="Partially Verified">Partially Verified</option>
                  <option value="Information Not Verified">Information Not Verified</option>
                </select>

                <input
                  type="text"
                  value={editTimings}
                  onChange={(e) => setEditTimings(e.target.value)}
                  placeholder="Verified timings string..."
                  className="w-full rounded-lg border border-[#EFEBE4] bg-white px-2.5 py-2 text-xs text-[#1F1A17]"
                />

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold py-2"
                >
                  Update Place Record
                </button>
              </form>

              <div className="rounded-lg border border-[#EFEBE4] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#1F1A17]">
                  Recent Admin Audit Logs
                </h3>
                <div className="max-h-52 overflow-y-auto divide-y divide-[#EFEBE4] text-xs">
                  {auditLogs.map((log) => (
                    <div key={log.log_id} className="py-2">
                      <div className="font-mono text-[11px] font-semibold text-[#B34A23]">
                        {log.action} · {log.target_type} #{log.target_id}
                      </div>
                      <div className="text-[#4A3F37]">{log.details}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
