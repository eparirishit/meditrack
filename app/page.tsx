'use client';

import { useAuth } from '@/hooks/use-auth';
import AuthPage from '@/components/AuthPage';
import Dashboard from '@/components/Dashboard';
import DashboardSkeleton from '@/components/DashboardSkeleton';

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return <DashboardSkeleton label="Loading MediTrack" />;
  }

  if (!user) {
    return <AuthPage />;
  }

  return <Dashboard key={user.uid} />;
}
