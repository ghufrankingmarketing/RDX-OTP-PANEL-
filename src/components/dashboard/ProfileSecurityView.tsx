import React, {useCallback, useEffect, useState} from 'react';
import {CheckCircle2, Loader2, Shield, Trash2} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {apiRequest, formatDateTime} from '../../lib/api';
import type {ActiveSession, LoginHistoryRow, UserProfile} from '../../types';

export function ProfileView() {
  const {user, token, updateUser, pushToast} = useApp();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [saving, setSaving] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const res = await apiRequest<{user: UserProfile}>('/api/profile', {
        method: 'PATCH',
        token,
        body: {fullName},
      });
      updateUser(res.user);
      pushToast('success', 'Profile updated successfully.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!token) return;
    setVerifyingEmail(true);
    try {
      await apiRequest('/api/profile/verify-email', {method: 'POST', token});
      const me = await apiRequest<{user: UserProfile}>('/api/auth/me', {token});
      updateUser(me.user);
      pushToast('success', 'Email marked as verified.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifyingEmail(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
        <h2 className="font-display text-lg font-bold text-slate-950">Edit Profile</h2>
        <p className="mt-1 text-xs text-slate-500">Update your display name and verify your primary email address.</p>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Username</label>
              <input
                type="text"
                disabled
                value={`@${user?.username || ''}`}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
        <h2 className="font-display text-lg font-bold text-slate-950">Email Verification</h2>
        <p className="mt-1 text-xs text-slate-500">
          Verified email addresses receive account security alerts and deposit status updates.
        </p>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Status</span>
            {user?.email_verified === 1 ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Verified
              </span>
            ) : (
              <span className="text-xs font-semibold text-amber-700">Unverified</span>
            )}
          </div>
          <p className="mt-2 truncate text-sm font-medium text-slate-900">{user?.email}</p>
          {user?.email_verified !== 1 && (
            <button
              type="button"
              disabled={verifyingEmail}
              onClick={handleVerifyEmail}
              className="mt-4 w-full rounded-xl bg-blue-700 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {verifyingEmail ? 'Verifying...' : 'Verify Email Now'}
            </button>
          )}
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Member since {user?.created_at ? formatDateTime(user.created_at) : '—'}
        </p>
      </div>
    </div>
  );
}

export function SecurityView() {
  const {user, token, updateUser, pushToast} = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [history, setHistory] = useState<LoginHistoryRow[]>([]);
  const [loadingSess, setLoadingSess] = useState(true);

  const loadSecurity = useCallback(async () => {
    if (!token) return;
    setLoadingSess(true);
    try {
      const res = await apiRequest<{sessions: ActiveSession[]; loginHistory: LoginHistoryRow[]}>(
        '/api/security/sessions',
        {token},
      );
      setSessions(res.sessions);
      setHistory(res.loginHistory);
    } finally {
      setLoadingSess(false);
    }
  }, [token]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setChangingPass(true);
    try {
      await apiRequest('/api/profile/change-password', {
        method: 'POST',
        token,
        body: {currentPassword, newPassword, confirmPassword},
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast('success', 'Password changed successfully.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setChangingPass(false);
    }
  };

  const toggleSetting = async (field: 'twoFactorEnabled' | 'loginAlerts', value: boolean) => {
    if (!token) return;
    try {
      const res = await apiRequest<{user: UserProfile}>('/api/profile', {
        method: 'PATCH',
        token,
        body: {[field]: value},
      });
      updateUser(res.user);
      pushToast('success', 'Security preference updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const revokeSession = async (id: number) => {
    if (!token) return;
    await apiRequest(`/api/security/sessions/${id}/revoke`, {method: 'POST', token});
    await loadSecurity();
    pushToast('info', 'Session signed out.');
  };

  const revokeOtherSessions = async () => {
    if (!token) return;
    await apiRequest('/api/security/sessions/revoke-others', {method: 'POST', token});
    await loadSecurity();
    pushToast('info', 'All other active sessions signed out.');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Change Password */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-slate-950">Change Password</h2>
          <form onSubmit={handlePasswordChange} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={changingPass}
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {changingPass ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Account Security Preferences */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-lg font-bold text-slate-950">Account Security Settings</h2>
          </div>

          <div className="mt-5 space-y-4">
            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Login Security Alerts</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Receive notifications when new devices sign into your account.
                </p>
              </div>
              <input
                type="checkbox"
                checked={user?.login_alerts === 1}
                onChange={(e) => toggleSetting('loginAlerts', e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">Enhanced Session Protection</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Require strict session validation on sensitive wallet operations.
                </p>
              </div>
              <input
                type="checkbox"
                checked={user?.two_factor_enabled === 1}
                onChange={(e) => toggleSetting('twoFactorEnabled', e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950">Active Sessions</h2>
            <p className="text-xs text-slate-500">Devices currently signed into your RDX OTP PANEL account.</p>
          </div>
          <button
            type="button"
            onClick={revokeOtherSessions}
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Logout Other Sessions
          </button>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {loadingSess ? (
            <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {s.device_label}{' '}
                    {s.isCurrent && <span className="ml-1.5 text-xs font-semibold text-blue-700">(Current)</span>}
                  </p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    IP {s.ip_address} · Last active {formatDateTime(s.last_active_at)}
                  </p>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSession(s.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Login History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-bold text-slate-950">Login History</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 text-slate-800">{h.device_label}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{h.ip_address}</td>
                  <td className="px-4 py-3 text-xs font-semibold capitalize">
                    <span className={h.status === 'success' ? 'text-emerald-700' : 'text-red-700'}>{h.status}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    {formatDateTime(h.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
