import React from 'react';
import { DatabasesView } from '../../../components/databases-view';

export default function ProjectsPage() {
  return (
    <DatabasesView
      title="Backend & PostgreSQL Projects"
      subtitle="Managed platform projects backed by Supabase."
      providerFilter="supabase"
    />
  );
}
