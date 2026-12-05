'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import ViewHeader from '@/components/layout/ViewHeader';

export default function AdminConsoleView() {
  const { session, user: currentAdmin } = useAuth();

  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalConversations: 0,
    totalMessages: 0,
    securityStatus: 'RLS Active & Isolated',
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState(null);
  const [promoteConfirmUser, setPromoteConfirmUser] = useState(null);

  // Form states for adding user
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('user');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Feedback alerts
  const [feedback, setFeedback] = useState({ type: null, message: '' });

  const buildAuthHeaders = useCallback(() => {
    const headers = { 'Content-Type': 'application/json' };
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session]);

  // Fetch users & metrics from Admin API
  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await fetch('/api/admin/users', { headers: buildAuthHeaders() });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to fetch admin metrics.');
      }

      setUsers(data.users || []);
      setStats(
        data.stats || {
          totalUsers: (data.users || []).length,
          totalConversations: 0,
          totalMessages: 0,
          securityStatus: 'RLS Active',
        }
      );
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Error communicating with database.' });
    } finally {
      setLoading(false);
    }
  }, [buildAuthHeaders]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  // Handle adding user
  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) {
      setFeedback({ type: 'error', message: 'Name, email, and password are required.' });
      return;
    }

    if (newPassword.trim().length < 6) {
      setFeedback({ type: 'error', message: 'Password must be at least 6 characters long.' });
      return;
    }

    setFormSubmitting(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword.trim(),
          role: newRole,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create user.');
      }

      setFeedback({ type: 'success', message: data.message || 'User added successfully!' });
      setIsAddModalOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      fetchAdminData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle promoting citizen user to Administrator
  const handlePromoteUser = async (targetUser) => {
    if (!targetUser?.id) return;

    setFormSubmitting(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          userId: targetUser.id,
          role: 'admin',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to promote user to Administrator.');
      }

      setPromoteConfirmUser(null);
      await fetchAdminData();
      setFeedback({
        type: 'success',
        message: data.message || `${targetUser.name || targetUser.email} promoted to Administrator.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle removing user
  const handleDeleteUser = async (userId) => {
    if (!userId) return;

    setFormSubmitting(true);
    setFeedback({ type: null, message: '' });

    try {
      const res = await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to remove user.');
      }

      setDeleteConfirmUser(null);
      await fetchAdminData();
      setFeedback({ type: 'success', message: data.message || 'User removed from database.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setFormSubmitting(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      u.name.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      u.id.includes(q)
    );
  });

  return (
    <div className="flex flex-col h-full overflow-hidden bg-gradient-to-b from-white via-[#FCF9FF] to-purple-50/45 dark:bg-none dark:bg-black text-slate-900 dark:text-slate-100">
      <ViewHeader
        title="System Administrator Console"
        subtitle="Live PostgreSQL User Directory & Security Administration"
      />

      <div className="flex-1 overflow-y-auto p-4 md:p-8 scrollbar-thin">
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          {/* Header Banner (Black & Purple Noir + Red SUPER ADMIN Badge) */}
          <div className="rounded-2xl bg-gradient-to-r from-white via-[#FDF2F8] to-purple-50 dark:from-[#160D28] dark:via-[#0D0916] dark:to-[#07060C] border border-pink-200/80 dark:border-purple-500/30 p-6 backdrop-blur-md shadow-[0_6px_24px_rgba(168,85,247,0.1)] dark:shadow-[0_12px_36px_rgba(88,28,135,0.22)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Database Administrator Hub
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/40">
                  SUPER ADMIN
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-purple-200/75 mt-0.5">
                Direct database management of registered users, admin promotions, conversation threads, and RLS policies.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <button
                onClick={fetchAdminData}
                disabled={loading}
                className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white hover:bg-purple-50 dark:bg-[#0B0914] dark:hover:bg-purple-500/15 border border-purple-200 dark:border-white/15 text-purple-900 dark:text-purple-200 text-xs font-semibold transition-all disabled:opacity-50"
                title="Refresh database records"
              >
                <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
              </button>

              <button
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center px-4 py-2 rounded-xl bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#7E22CE] hover:from-[#DB2777] hover:to-[#6D28D9] dark:from-purple-600 dark:to-purple-700 dark:hover:from-purple-500 dark:hover:to-purple-600 text-white text-xs font-semibold shadow-[0_6px_18px_rgba(168,85,247,0.3)] dark:shadow-[0_0_20px_rgba(147,51,234,0.35)] transition-all"
              >
                <span>Add New User</span>
              </button>
            </div>
          </div>

          {/* Toast Notification */}
          {feedback.message && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 animate-fade-in ${
                feedback.type === 'error'
                  ? 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/35 text-red-800 dark:text-red-300'
                  : 'bg-purple-50 dark:bg-purple-500/15 border-purple-200 dark:border-purple-400/35 text-purple-900 dark:text-purple-200'
              }`}
            >
              <span>{feedback.message}</span>
              <button
                onClick={() => setFeedback({ type: null, message: '' })}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-300 dark:hover:text-white shrink-0"
              >
                Close
              </button>
            </div>
          )}

          {/* Database Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-xl bg-white/95 dark:bg-[#0B0914] border border-purple-200/80 dark:border-purple-500/20 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300/75">
                Total Users
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {stats.totalUsers}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
                Registered in PostgreSQL
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white/95 dark:bg-[#0B0914] border border-purple-200/80 dark:border-purple-500/20 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300/75">
                Conversations
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {stats.totalConversations}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
                Isolated threads logged
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white/95 dark:bg-[#0B0914] border border-purple-200/80 dark:border-purple-500/20 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300/75">
                Total Messages
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {stats.totalMessages}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
                Audited & saved
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white/95 dark:bg-[#0B0914] border border-purple-200/80 dark:border-purple-500/20 shadow-sm dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <div className="text-xs font-medium text-slate-500 dark:text-purple-300/75">
                Security Engine
              </div>
              <div className="mt-2 text-base font-bold text-[#9333EA] dark:text-purple-400 truncate">
                RLS Enforced
              </div>
              <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
                Zero leak cross-tenant isolation
              </div>
            </div>
          </div>

          {/* User Management Section */}
          <div className="rounded-2xl bg-white/95 dark:bg-[#0B0914] border border-purple-200/80 dark:border-white/10 shadow-[0_6px_22px_rgba(168,85,247,0.08)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.65)] overflow-hidden">
            {/* Table Search & Controls */}
            <div className="p-4 md:p-5 border-b border-purple-200/70 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-sm md:text-base text-slate-900 dark:text-white">
                  Database User Accounts
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Manage citizen credentials, admin promotions, and permissions
                </p>
              </div>

              <div className="w-full sm:w-64">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full px-3 py-1.5 text-xs rounded-xl bg-purple-50/50 dark:bg-[#06050B] border border-purple-200/80 dark:border-white/15 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-400/35 dark:focus:ring-1 dark:focus:ring-purple-400/60"
                />
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-purple-50/70 dark:bg-[#120D1F]/90 border-b border-purple-200/70 dark:border-white/10 text-slate-500 dark:text-purple-300/75 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 hidden md:table-cell">User ID (UUID)</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Registered Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100/80 dark:divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400 dark:text-zinc-400">
                        Loading database records...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400 dark:text-zinc-400">
                        No user accounts match your search query.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isThisAdmin = Boolean(
                        u.isAdmin ||
                        u.role === 'admin' ||
                        (currentAdmin?.id && u.id === currentAdmin.id)
                      );
                      const initial = (u.name || u.email || 'U').trim().charAt(0).toUpperCase();
                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-purple-50/60 dark:hover:bg-purple-500/10 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                  isThisAdmin
                                    ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/40'
                                    : 'bg-purple-100/90 dark:bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-400/30'
                                }`}
                              >
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                                  {u.email}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isThisAdmin
                                  ? 'bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 border border-red-300 dark:border-red-500/35'
                                  : 'bg-purple-100/80 dark:bg-purple-500/15 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-400/25'
                              }`}
                            >
                              {isThisAdmin ? 'Administrator' : 'Citizen / User'}
                            </span>
                          </td>

                          <td className="py-3 px-4 hidden md:table-cell font-mono text-[11px] text-slate-400 dark:text-zinc-500">
                            {u.id}
                          </td>

                          <td className="py-3 px-4 hidden sm:table-cell text-slate-500 dark:text-zinc-400">
                            {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'Active'}
                          </td>

                          <td className="py-3 px-4 text-right">
                            {isThisAdmin ? (
                              <span className="text-[11px] text-slate-400 dark:text-zinc-500 italic">
                                Protected
                              </span>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPromoteConfirmUser(u)}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/25 border border-purple-300 dark:border-purple-400/35 font-medium transition-all"
                                  title="Promote user to Administrator"
                                >
                                  <span>Promote to Admin</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmUser(u)}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-red-500 hover:text-red-400 hover:bg-red-500/10 border border-red-500/25 transition-all"
                                  title="Remove user from database"
                                >
                                  <span>Remove</span>
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL 1: Add New User */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => !formSubmitting && setIsAddModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0914] border border-purple-200 dark:border-purple-500/35 p-6 shadow-2xl dark:shadow-[0_20px_50px_rgba(88,28,135,0.45)] relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 border-b border-purple-100 dark:border-white/10 pb-3">
              <h3 className="font-semibold text-slate-900 dark:text-white text-base">
                Register New User in Database
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleAddUser} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-purple-200 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Ramesh Patel"
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 dark:bg-[#06050B] border border-purple-200 dark:border-white/15 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-purple-200 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="ramesh@example.com"
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 dark:bg-[#06050B] border border-purple-200 dark:border-white/15 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-purple-200 mb-1">
                  Initial Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter secure password"
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 dark:bg-[#06050B] border border-purple-200 dark:border-white/15 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-purple-200 mb-1">
                  Assigned Role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-purple-50/40 dark:bg-[#06050B] border border-purple-200 dark:border-white/15 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="user">Citizen / User</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="pt-3 flex gap-2 justify-end border-t border-purple-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 font-medium hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#7E22CE] hover:from-[#A855F7] hover:to-[#6D28D9] text-white font-semibold shadow-sm transition-all disabled:opacity-50"
                >
                  {formSubmitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Promote User to Admin Confirmation */}
      {promoteConfirmUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => !formSubmitting && setPromoteConfirmUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0914] border border-purple-300 dark:border-purple-500/40 p-6 shadow-2xl dark:shadow-[0_20px_50px_rgba(88,28,135,0.45)] relative text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-purple-800 dark:text-purple-300 mb-3 font-semibold text-sm">
              Promote User to Administrator
            </div>

            <p className="text-slate-600 dark:text-zinc-300 leading-relaxed mb-3">
              Promote <strong className="text-slate-900 dark:text-white">{promoteConfirmUser.name}</strong> (
              <span className="text-purple-700 dark:text-purple-300">{promoteConfirmUser.email}</span>) to System Administrator?
            </p>

            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-400/30 text-purple-900 dark:text-purple-200 mb-4 leading-relaxed">
              <strong>Permissions Granted:</strong> They will gain access to the System Administrator Console to view user accounts, create users, remove citizen accounts, and promote users.
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                disabled={formSubmitting}
                onClick={() => setPromoteConfirmUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 font-medium hover:bg-slate-200 dark:hover:bg-white/15 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={formSubmitting}
                onClick={() => handlePromoteUser(promoteConfirmUser)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#9333EA] to-[#7E22CE] hover:from-[#A855F7] hover:to-[#6D28D9] text-white font-semibold transition-all disabled:opacity-50"
              >
                {formSubmitting ? 'Promoting...' : 'Confirm Promote'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Delete Confirmation */}
      {deleteConfirmUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={() => !formSubmitting && setDeleteConfirmUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B0914] border border-red-300 dark:border-red-500/40 p-6 shadow-2xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.75)] relative text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-red-600 dark:text-red-400 mb-3 font-semibold text-sm">
              Confirm User Deletion from Database
            </div>

            <p className="text-slate-600 dark:text-zinc-300 leading-relaxed mb-3">
              Are you sure you want to permanently delete{' '}
              <strong className="text-slate-900 dark:text-white">{deleteConfirmUser.name}</strong> (
              <span className="text-purple-700 dark:text-purple-300">{deleteConfirmUser.email}</span>)?
            </p>

            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 text-red-800 dark:text-red-300 mb-4">
              <strong>Action Impact:</strong> This will delete their profile and permanently wipe all their conversations and AI messages via PostgreSQL cascade.
            </div>

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                disabled={formSubmitting}
                onClick={() => setDeleteConfirmUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-zinc-300 font-medium hover:bg-slate-200 dark:hover:bg-white/15 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={formSubmitting}
                onClick={() => handleDeleteUser(deleteConfirmUser.id)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold transition-all disabled:opacity-50"
              >
                {formSubmitting ? 'Removing...' : 'Yes, Remove from Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
