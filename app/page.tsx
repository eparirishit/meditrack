'use client';

import { useAuth } from '@/hooks/use-auth';
import AuthPage from '@/components/AuthPage';
import Dashboard from '@/components/Dashboard';
import { Center } from '@astryxdesign/core/Center';
import { Spinner } from '@astryxdesign/core/Spinner';

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Center minHeight="100dvh">
        <Spinner size="lg" label="Loading MediTrack" />
      </Center>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return <Dashboard key={user.uid} />;
}
