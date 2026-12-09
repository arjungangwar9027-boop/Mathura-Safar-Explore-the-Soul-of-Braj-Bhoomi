import { KeyRound, Lock, LogOut, RefreshCw, RotateCcw, Save, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, AuthExpiredError } from '../services/api.ts';
import type { UserProfile } from '../types/braj.ts';

interface ProfileViewProps {
  user: UserProfile | null;
  token: string | null;
  savedCount: number;
  tripCount: number;
  suggestionCount: number;
  hasPendingOfflineSync: boolean;
  isSyncing: boolean;
  onOpenAuth: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onTriggerSync: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSessionExpired: (message?: string) => void;
}

export function ProfileView({
  user,
  token,
  savedCount,
  tripCount,
  suggestionCount,
  hasPendingOfflineSync,
  isSyncing,
  onOpenAuth,
  onUserUpdated,
  onTriggerSync,
  onResetDemo,
  onSignOut,
  onSessionExpired,
}: ProfileViewProps) {
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [homeBase, setHomeBase] = useState(user?.preferred_home_base || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setBio(user.bio || '');
      setHomeBase(user.preferred_home_base || 'GLA University / Mathura');
    }
  }, [user]);

  if (!user || !token) {
    return (
      <div className="rounded-[12px] bg-white border border-[#EFEBE4] p-10 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#F7F4EB] flex items-center justify-center text-[#C85A32]">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-semibold text-[#1F1A17]">
          Account Profile &amp; Sync Settings
        </h1>
        <p className="text-sm text-[#6B5E54] max-w-md mx-auto">
          Sign in to manage your personal profile, update your password, inspect trip counts, or synchronize offline changes.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-5 py-2.5 transition-colors"
        >
          Sign In / Demo Student Login
        </button>
      </div>
    );
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await api.updateProfile(token, {
        name,
        email: user?.is_demo ? undefined : email,
        bio,
        preferred_home_base: homeBase,
      });
      onUserUpdated(res.user);
      setProfileMsg(res.message);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onSessionExpired(err.message);
        return;
      }
      setProfileMsg((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingPassword(true);
    setPasswordMsg(null);
    try {
      const res = await api.updatePassword(token, {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg(res.message);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onSessionExpired(err.message);
        return;
      }
      setPasswordMsg((err as Error).message);
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Activity Metrics */}
      <section className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#F7F4EB] border border-[#EFEBE4] flex items-center justify-center text-[#C85A32]">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-[#1F1A17]">{user.name}</h1>
              <p className="text-xs text-[#6B5E54]">
                {user.email} · Role: <span className="font-semibold">{user.role}</span>
                {user.is_demo ? ' · Public Demo Account' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTriggerSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {isSyncing
                  ? 'Syncing...'
                  : hasPendingOfflineSync
                    ? 'Sync Pending Offline Changes'
                    : 'Sync Offline Cache Now'}
              </span>
            </button>

            {user.is_demo && user.user_id === 'user_101' && (
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFEBE4] bg-white hover:bg-[#F7F4EB] text-[#1F1A17] px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo Data</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 px-3.5 py-2 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#EFEBE4]">
          <div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#1F1A17]">
              {savedCount}
            </div>
            <div className="text-xs text-[#6B5E54]">Saved Places</div>
          </div>
          <div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#1F1A17]">
              {tripCount}
            </div>
            <div className="text-xs text-[#6B5E54]">Personal Trip Plans</div>
          </div>
          <div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-[#1F1A17]">
              {suggestionCount}
            </div>
            <div className="text-xs text-[#6B5E54]">Place Suggestions</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <section className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#1F1A17]">Profile Details</h2>

          {profileMsg && (
            <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3.5 py-2.5 text-xs text-[#1F1A17]">
              {profileMsg}
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                disabled={user.is_demo}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] disabled:opacity-60 focus:outline-none focus:border-[#C85A32]"
              />
              {user.is_demo && (
                <p className="text-[11px] text-[#8D7F73] mt-1">
                  Email is locked on the shared public demo student account.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Preferred Home Base / Starting Hub
              </label>
              <input
                type="text"
                value={homeBase}
                onChange={(e) => setHomeBase(e.target.value)}
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                Short Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C85A32] hover:bg-[#B34A23] text-white text-xs font-semibold px-4 py-2.5 transition-colors disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? 'Updating...' : 'Save Profile'}</span>
            </button>
          </form>
        </section>

        {/* Password Management */}
        <section className="rounded-[12px] bg-white border border-[#EFEBE4] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C85A32]" />
            <h2 className="text-lg font-semibold text-[#1F1A17]">Account Security</h2>
          </div>

          {user.is_demo ? (
            <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] p-4 text-xs text-[#4A3F37] leading-relaxed">
              Password changes are disabled on the shared public demo student account (<span className="font-mono">user_101</span>) so other visitors and evaluators can sign in seamlessly. Create your own personal account via Sign Up to test password updates.
            </div>
          ) : (
            <form onSubmit={handlePasswordSave} className="space-y-3.5">
              {passwordMsg && (
                <div className="rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3.5 py-2.5 text-xs text-[#1F1A17]">
                  {passwordMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3F37] mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#EFEBE4] bg-[#FCFBF7] px-3 py-2 text-sm text-[#1F1A17] focus:outline-none focus:border-[#C85A32]"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1F1A17] hover:bg-[#3A302B] text-white text-xs font-semibold px-4 py-2.5 transition-colors disabled:opacity-60"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{savingPassword ? 'Updating...' : 'Change Password'}</span>
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
