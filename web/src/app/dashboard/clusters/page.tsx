import React from 'react';
import { DatabasesView } from '../../../components/databases-view';

export default function ClustersPage() {
  return (
    <DatabasesView
      title="MongoDB Deployments"
      subtitle="Managed MongoDB 7 instances running on dedicated Database Mart VPS infrastructure."
      engineFilter="MONGODB"
    />
  );
}
