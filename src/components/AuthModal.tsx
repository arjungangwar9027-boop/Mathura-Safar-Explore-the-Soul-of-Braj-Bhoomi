import { X, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, NetworkOfflineError } from '../services/api.ts';
import type { UserProfile } from '../types/braj.ts';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile, token: string, offlineDemo?: boolean) => void | Promise<void>;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeBase, setHomeBase] = useState('GLA University / Chaumuhan, Mathura');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setLoading(false);
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setHomeBase('GLA University / Chaumuhan, Mathura');
      setError(null);
      setLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (tab === 'signup') {
      if (!name.trim()) {
        setError('Please enter your full display name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      if (tab === 'signin') {
        const res = await api.login({ email: trimmedEmail, password });
        await onSuccess(res.user, res.token);
      } else {
        const res = await api.signup({
          name: name.trim(),
          email: trimmedEmail,
          password,
          preferred_home_base: homeBase.trim() || 'GLA University / Mathura',
        });
        await onSuccess(res.user, res.token);
      }
      setName('');
      setEmail('');
      setPassword('');
      onClose();
    } catch (err) {
      if (err instanceof NetworkOfflineError) {
        setError('Server is currently offline. Use the Public Demo Student login or try again when connected.');
      } else {
        setError((err as Error).message || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setLoading(true);
    try {
      const res = await api.demoLogin();
      await onSuccess(res.user, res.token);
      onClose();
    } catch (err) {
      if (err instanceof NetworkOfflineError) {
        const fallbackDemoUser: UserProfile = {
          user_id: 'user_101',
          name: 'Arjun – GLA Student',
          email: 'arjun.gla@mathurasafar.in',
          bio: 'B.Tech student at GLA University, Mathura exploring Braj Bhoomi heritage circuits on weekends.',
          preferred_home_base: 'GLA University / Chaumuhan, Mathura',
          role: 'student',
          is_demo: true,
        };
        await onSuccess(fallbackDemoUser, 'offline-demo-session', true);
        onClose();
      } else {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-[12px] bg-white border border-[#EFEBE4] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEBE4] bg-[#FCFBF7]">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-[#1F1A17]">
              {tab === 'signin' ? 'Sign In to Mathura Safar' : 'Create Student / Pilgrim Account'}
            </h2>
            <p className="text-xs text-[#6B5E54] mt-0.5">
              Save places, clone Braj itineraries, and sync trips across devices
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#6B5E54] hover:text-[#1F1A17] hover:bg-[#EFEBE4]/50 transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F7F4EB] border border-[#EFEBE4]">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'signin'
                  ? 'bg-white text-[#1F1A17] shadow-sm'
                  : 'text-[#6B5E54] hover:text-[#1F1A17]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'signup'
                  ? 'bg-white text-[#1F1A17] shadow-sm'
                  : 'text-[#6B5E54] hover:text-[#1F1A17]'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Priya Sharma"
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Password {tab === 'signup' && <span className="text-[#8D7F73]">(min 8 chars)</span>}
              </label>
              <input
                type="password"
                required
                autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                minLength={tab === 'signup' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            {tab === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  Starting Hub / Campus
                </label>
                <input
                  type="text"
                  value={homeBase}
                  onChange={(e) => setHomeBase(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white font-semibold text-sm py-2.5 px-4 transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : tab === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#EFEBE4]">
            <p className="text-xs text-[#6B5E54] mb-2.5">
              Quick preview for evaluators &amp; GLA students (standard student role):
            </p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#DAA520] bg-[#DAA520]/10 hover:bg-[#DAA520]/20 text-[#6F4E00] font-semibold text-sm py-2.5 px-4 transition-colors"
            >
              <Zap className="w-4 h-4 text-[#B8860B]" />
              <span>Public Demo Student Login (Arjun)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
