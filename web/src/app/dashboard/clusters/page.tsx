import React from 'react';
import { DatabasesView } from '../../../components/databases-view';

export default function ClustersPage() {
  return (
    <DatabasesView
      title="MongoDB Clusters"
      subtitle="Managed MongoDB clusters orchestrated via MongoDB Atlas."
      providerFilter="mongodb-atlas"
    />
  );
}
