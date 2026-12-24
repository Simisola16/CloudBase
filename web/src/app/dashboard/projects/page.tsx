import React from 'react';
import { DatabasesView } from '../../../components/databases-view';

export default function ProjectsPage() {
  return (
    <DatabasesView
      title="PostgreSQL & SQL Projects"
      subtitle="Managed PostgreSQL 16 and MySQL 8.0 instances running on Database Mart VPS infrastructure."
      engineFilter="POSTGRESQL"
    />
  );
}
