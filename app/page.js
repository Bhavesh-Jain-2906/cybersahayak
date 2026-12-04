'use client';

import React from 'react';
import Sidebar from '@/components/sidebar/Sidebar';
import ChatArea from '@/components/chat/ChatArea';
import DashboardView from '@/components/dashboard/DashboardView';
import ScannerView from '@/components/scanner/ScannerView';
import AwarenessView from '@/components/awareness/AwarenessView';
import QuizView from '@/components/quiz/QuizView';
import ResourcesView from '@/components/resources/ResourcesView';
import AdminConsoleView from '@/components/admin/AdminConsoleView';
import SettingsModal from '@/components/modals/SettingsModal';
import DeleteConversationModal from '@/components/modals/DeleteConversationModal';
import AuthScreen from '@/components/auth/AuthScreen';
import UpdatePasswordView from '@/components/auth/UpdatePasswordView';
import BlackHoleBackground from '@/components/chat/BlackHoleBackground';
import { useChat } from '@/context/ChatContext';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { activeView } = useChat();
  const { user, loading, isRecoveryMode, isAdmin } = useAuth();

  // Loading state while checking auth session (with fallback styles)
  if (loading) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-screen w-full bg-black text-white"
        style={{ backgroundColor: '#030612', color: '#ffffff' }}
      >
        <div className="text-lg font-bold tracking-tight text-purple-300 mb-2 animate-pulse">
          Connor
        </div>
        <div className="text-sm text-purple-200/80">
          <span>Verifying Connor secure session...</span>
        </div>
      </div>
    );
  }

  // If in Supabase password-recovery flow, display Update Password view
  if (isRecoveryMode) {
    return <UpdatePasswordView />;
  }

  // If not authenticated, require login/registration
  if (!user) {
    return <AuthScreen />;
  }

  // Authenticated application
  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-white dark:bg-[#050507] text-slate-900 dark:text-slate-100 selection:bg-purple-500/20 dark:selection:bg-purple-600/30 selection:text-purple-950 dark:selection:text-purple-100">
      {/* Full-viewport Purple Noir black-hole video spans behind both Sidebar & Chat on the main AI view */}
      {activeView === 'chat' && <BlackHoleBackground />}

      {/* Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 flex flex-col h-full overflow-hidden">
        {activeView === 'chat' && <ChatArea />}
        {activeView === 'dashboard' && <DashboardView />}
        {activeView === 'scanner' && <ScannerView />}
        {activeView === 'awareness' && <AwarenessView />}
        {activeView === 'quiz' && <QuizView />}
        {activeView === 'resources' && <ResourcesView />}
        {activeView === 'admin' && isAdmin && <AdminConsoleView />}
      </main>

      {/* Settings & Profile Modal */}
      <SettingsModal />

      {/* Centered Delete Chat Confirmation Modal */}
      <DeleteConversationModal />
    </div>
  );
}
