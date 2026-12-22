import type { CodeSnippet } from '@cloudbase/ui';

export interface DocPageData {
  slug: string;
  section: string;
  title: string;
  summary: string;
  body: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
  snippets?: { title: string; items: CodeSnippet[] };
}

function multiLangProvision(provider: string, name: string, region: string, plan: string): CodeSnippet[] {
  return [
    {
      language: 'javascript',
      label: 'JavaScript',
      code: `const res = await fetch("https://api.databaseorbit.example/v1/databases", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.CLOUDBASE_API_KEY,
    "Idempotency-Key": "deploy-${name}-01"
  },
  body: JSON.stringify({
    provider: "${provider}",
    name: "${name}",
    region: "${region}",
    plan: "${plan}"
  })
});
const { data } = await res.json();
console.log("Job:", data.job.id, "Status:", data.instance.status);`,
    },
    {
      language: 'typescript',
      label: 'TypeScript',
      code: `interface ProvisionResponse {
  data: { instance: { id: string; status: string }; job: { id: string } };
}

const res = await fetch("https://api.databaseorbit.example/v1/databases", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.CLOUDBASE_API_KEY ?? "",
    "Idempotency-Key": "deploy-${name}-01",
  },
  body: JSON.stringify({
    provider: "${provider}",
    name: "${name}",
    region: "${region}",
    plan: "${plan}",
  }),
});
const payload: ProvisionResponse = await res.json();
console.log(payload.data.job.id);`,
    },
    {
      language: 'python',
      label: 'Python',
      code: `import os, requests

response = requests.post(
    "https://api.databaseorbit.example/v1/databases",
    headers={
        "X-API-Key": os.environ["CLOUDBASE_API_KEY"],
        "Idempotency-Key": "deploy-${name}-01",
    },
    json={
        "provider": "${provider}",
        "name": "${name}",
        "region": "${region}",
        "plan": "${plan}",
    },
    timeout=15,
)
response.raise_for_status()
data = response.json()["data"]
print(data["job"]["id"], data["instance"]["status"])`,
    },
    {
      language: 'php',
      label: 'PHP',
      code: `<?php
$ch = curl_init("https://api.databaseorbit.example/v1/databases");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Content-Type: application/json",
        "X-API-Key: " . getenv("CLOUDBASE_API_KEY"),
        "Idempotency-Key: deploy-${name}-01",
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "provider" => "${provider}",
        "name" => "${name}",
        "region" => "${region}",
        "plan" => "${plan}",
    ]),
]);
$result = json_decode(curl_exec($ch), true);
echo $result["data"]["job"]["id"] . PHP_EOL;`,
    },
  ];
}

export const DOC_PAGES: DocPageData[] = [
  {
    slug: 'introduction',
    section: 'Fundamentals',
    title: 'Introduction',
    summary: 'Architectural overview of Database Orbit’s multi-provider control plane and isolated external data planes.',
    body: [
      {
        heading: 'Control Plane vs External Data Plane',
        paragraphs: [
          'Database Orbit separates infrastructure orchestration from database hosting. The Database Orbit control plane manages authentication, organization workspaces, RBAC, USD subscriptions and PDF invoicing, usage metering, idempotent provisioning jobs and audit logs.',
          'External infrastructure providers (MongoDB Atlas, Supabase, Amazon RDS and Cloudflare R2) run the actual database instances, storage volumes, replication and provider-managed backups.',
        ],
      },
      {
        heading: 'Honest Capability Enforcement',
        paragraphs: [
          'Every provider adapter registers an explicit capability manifest. Database Orbit validates every API request against the selected provider’s actual capabilities and never claims a deployment or backup succeeded before the provider confirms completion.',
        ],
      },
    ],
  },
  {
    slug: 'getting-started',
    section: 'Fundamentals',
    title: 'Getting Started',
    summary: 'Create an account, activate a subscription, generate a scoped API key and request your first database deployment.',
    body: [
      {
        heading: 'Step-by-Step Workflow',
        paragraphs: ['Follow these steps to provision infrastructure through the console or Developer API:'],
        bullets: [
          '1. Register an account via /auth/sign-up or POST /v1/auth/register.',
          '2. Enable an active USD subscription in Billing (/dashboard/billing).',
          '3. Confirm an enabled, configured provider via GET /v1/providers.',
          '4. Create a scoped API key in /dashboard/api-keys with databases:read and databases:write.',
          '5. Submit POST /v1/databases with an Idempotency-Key header and poll GET /v1/provisioning/jobs/:id.',
        ],
      },
    ],
    snippets: { title: 'Provision a Database', items: multiLangProvision('mongodb-atlas', 'production-database', 'us-east', 'growth') },
  },
  {
    slug: 'authentication',
    section: 'Fundamentals',
    title: 'Authentication',
    summary: 'Authenticate using session Bearer tokens (with TOTP MFA support) or scoped organization API keys.',
    body: [
      {
        heading: 'Session Authentication & Refresh Rotation',
        paragraphs: [
          'Browser and interactive clients authenticate via POST /v1/auth/login. Short-lived HS256 access tokens are passed in Authorization: Bearer <token>, while opaque refresh tokens rotate on every POST /v1/auth/refresh call.',
          'Accounts with MFA enabled receive { mfaRequired: true, mfaChallenge } and must complete login with a 6-digit TOTP code or single-use recovery code.',
        ],
      },
      {
        heading: 'Tenant Context',
        paragraphs: [
          'Session requests targeting organization resources include X-Organization-Id: <orgId>. API keys are permanently bound to a single organization and automatically enforce tenant isolation.',
        ],
      },
    ],
    snippets: {
      title: 'Authenticate via REST API',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "dev@company.com", password: process.env.CB_PASSWORD })
});
const { data } = await res.json();`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "dev@company.com", password: process.env.CB_PASSWORD }),
});
const { data }: { data: { accessToken: string } } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests
res = requests.post(
    "https://api.databaseorbit.example/v1/auth/login",
    json={"email": "dev@company.com", "password": os.environ["CB_PASSWORD"]},
)
token = res.json()["data"]["accessToken"]`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.example/v1/auth/login");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Content-Type: application/json"],
    CURLOPT_POSTFIELDS => json_encode(["email" => "dev@company.com", "password" => getenv("CB_PASSWORD")]),
]);
$token = json_decode(curl_exec($ch), true)["data"]["accessToken"];`,
        },
      ],
    },
  },
  {
    slug: 'api-reference',
    section: 'Developer API',
    title: 'API Reference',
    summary: 'Base URL, response envelopes, pagination, rate limiting and core endpoints.',
    body: [
      {
        heading: 'Base URL & Envelope',
        paragraphs: [
          'The configurable production base URL follows https://api.<your-domain>/v1. Every response returns { data, meta: { requestId, pagination? } } and errors return { error: { code, message, details? }, meta: { requestId } }.',
          'Interactive OpenAPI / Swagger documentation is served directly from the API server at /docs.',
        ],
      },
      {
        heading: 'Core Endpoints',
        paragraphs: ['All endpoints enforce authentication, rate limiting, input validation and tenant isolation:'],
        bullets: [
          'POST /v1/auth/register · POST /v1/auth/login · POST /v1/auth/refresh',
          'GET /v1/databases · POST /v1/databases · GET /v1/databases/:id · PATCH /v1/databases/:id · DELETE /v1/databases/:id',
          'GET /v1/providers · GET /v1/providers/:code',
          'GET /v1/databases/:id/backups · POST /v1/databases/:id/backups · POST /v1/databases/:id/backups/:backupId/restore',
          'GET /v1/usage · GET /v1/usage/summary',
          'GET /v1/billing/subscription · GET /v1/billing/invoices',
        ],
      },
    ],
    snippets: {
      title: 'List Deployments',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/databases?page=1&limit=20", {
  method: "GET",
  headers: {
    "Accept": "application/json",
    "X-API-Key": process.env.CLOUDBASE_API_KEY
  }
});
const { data, meta } = await res.json();
console.log(data, meta.pagination);`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/databases?page=1&limit=20", {
  method: "GET",
  headers: {
    Accept: "application/json",
    "X-API-Key": process.env.CLOUDBASE_API_KEY ?? "",
  },
});
const { data, meta }: { data: Array<{ id: string; name: string; status: string }>; meta: { requestId: string } } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests

res = requests.get(
    "https://api.databaseorbit.example/v1/databases",
    params={"page": 1, "limit": 20},
    headers={"X-API-Key": os.environ["CLOUDBASE_API_KEY"]},
)
payload = res.json()
print(payload["data"])`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.example/v1/databases?page=1&limit=20");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Accept: application/json",
        "X-API-Key: " . getenv("CLOUDBASE_API_KEY"),
    ],
]);
$response = json_decode(curl_exec($ch), true);
print_r($response["data"]);`,
        },
      ],
    },
  },
  {
    slug: 'mongodb-integration',
    section: 'Providers',
    title: 'MongoDB Integration',
    summary: 'Provision and operate MongoDB Atlas clusters through the official Administration API v2.',
    body: [
      {
        heading: 'Service Account Architecture',
        paragraphs: [
          'Database Orbit authenticates to MongoDB Atlas using OAuth 2.0 Service Account credentials stored encrypted via AES-256-GCM. Each Database Orbit organization maps to an isolated Atlas Project (group).',
          'Dedicated tiers (M10 and above) support cloud backup snapshots and automated restores. Database users and CIDR network access lists are managed directly via /v1/databases/:id/users and /v1/databases/:id/network-access.',
        ],
      },
    ],
    snippets: { title: 'Create a MongoDB Atlas Cluster', items: multiLangProvision('mongodb-atlas', 'orders-mongodb', 'us-east', 'growth') },
  },
  {
    slug: 'postgresql-integration',
    section: 'Providers',
    title: 'PostgreSQL Integration',
    summary: 'Managed PostgreSQL via Supabase projects and Amazon RDS instances.',
    body: [
      {
        heading: 'Supabase vs Amazon RDS Semantics',
        paragraphs: [
          'Supabase provisions PostgreSQL as a platform-managed project (including REST API, Auth and Realtime endpoints). Amazon RDS provisions standalone encrypted PostgreSQL or MySQL instances with VPC security groups, DB snapshots and point-in-time recovery.',
        ],
      },
    ],
    snippets: { title: 'Create a PostgreSQL Deployment', items: multiLangProvision('supabase', 'core-postgres', 'us-east', 'growth') },
  },
  {
    slug: 'storage-integration',
    section: 'Providers',
    title: 'Storage Integration',
    summary: 'S3-compatible object storage backed by Cloudflare R2 with presigned access URLs.',
    body: [
      {
        heading: 'Bucket Isolation & Presigned URLs',
        paragraphs: [
          'Database Orbit prefixes every bucket at the provider with an organization identifier to guarantee namespace isolation. Clients request short-lived presigned PUT/GET URLs (capped at 1 hour) without ever receiving R2 account credentials.',
        ],
      },
    ],
    snippets: {
      title: 'Request Presigned Upload URL',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/storage/buckets/BUCKET_ID/upload-url", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.CLOUDBASE_API_KEY },
  body: JSON.stringify({ key: "exports/report.csv", contentType: "text/csv" })
});
const { data } = await res.json();
// PUT binary file directly to data.url`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.example/v1/storage/buckets/BUCKET_ID/upload-url", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.CLOUDBASE_API_KEY ?? "" },
  body: JSON.stringify({ key: "exports/report.csv", contentType: "text/csv" }),
});
const { data }: { data: { url: string; expiresIn: number } } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests
res = requests.post(
    "https://api.databaseorbit.example/v1/storage/buckets/BUCKET_ID/upload-url",
    headers={"X-API-Key": os.environ["CLOUDBASE_API_KEY"]},
    json={"key": "exports/report.csv", "contentType": "text/csv"},
)
upload_url = res.json()["data"]["url"]`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.example/v1/storage/buckets/BUCKET_ID/upload-url");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Content-Type: application/json", "X-API-Key: " . getenv("CLOUDBASE_API_KEY")],
    CURLOPT_POSTFIELDS => json_encode(["key" => "exports/report.csv", "contentType" => "text/csv"]),
]);
$url = json_decode(curl_exec($ch), true)["data"]["url"];`,
        },
      ],
    },
  },
  {
    slug: 'database-provisioning',
    section: 'Operations',
    title: 'Database Provisioning',
    summary: 'Lifecycle states, BullMQ asynchronous execution, idempotency and reconciliation.',
    body: [
      {
        heading: 'Job States & Idempotency',
        paragraphs: [
          'Provisioning jobs move through PENDING, QUEUED, PROVISIONING, ACTIVE, UPDATING, DELETING, FAILED and SUSPENDED. Supply an Idempotency-Key header so retried API calls collapse safely into the original job.',
          'Database Orbit polls the external provider until it confirms readiness and periodically reconciles records against provider state.',
        ],
      },
    ],
  },
  {
    slug: 'connection-management',
    section: 'Operations',
    title: 'Connection Management',
    summary: 'Retrieve connection metadata, manage database users and rotate credentials safely.',
    body: [
      {
        heading: 'Zero Credential Leakage',
        paragraphs: [
          'GET /v1/databases/:id/connection returns hostnames, ports and credential-free URIs. Newly created database user passwords and rotated passwords are returned exactly once at creation/rotation time.',
        ],
      },
    ],
  },
  {
    slug: 'api-keys',
    section: 'Operations',
    title: 'API Keys',
    summary: 'Issue least-privilege scoped API keys for CI/CD and backend automation.',
    body: [
      {
        heading: 'Permission Scopes',
        paragraphs: ['API keys are hashed with SHA-256 and never displayed again after initial creation. Available scopes:'],
        bullets: [
          'databases:read, databases:write, databases:delete',
          'backups:read, backups:write',
          'storage:read, storage:write',
          'usage:read, billing:read, providers:read',
        ],
      },
    ],
  },
  {
    slug: 'usage-and-billing',
    section: 'Operations',
    title: 'Usage and Billing',
    summary: 'USD subscriptions, idempotent metering, budget limits and estimated vs finalized charges.',
    body: [
      {
        heading: 'Billing Ledger & Reconciliation',
        paragraphs: [
          'Estimated mid-period usage is displayed separately from finalized invoice charges. Metering writes deterministic idempotency keys per resource and hour to prevent double charging.',
        ],
      },
    ],
  },
  {
    slug: 'error-handling',
    section: 'Developer API',
    title: 'Error Handling',
    summary: 'Structured error codes, HTTP statuses and request ID tracing.',
    body: [
      {
        heading: 'Error Envelope & Standard Codes',
        paragraphs: ['Every error includes an X-Request-Id header and meta.requestId for support diagnostics:'],
        bullets: [
          'VALIDATION_FAILED (400) — invalid payload or missing destructive confirmation',
          'UNAUTHENTICATED (401) — expired token or revoked API key',
          'PAYMENT_REQUIRED / PLAN_LIMIT_REACHED (402) — active subscription or quota required',
          'FORBIDDEN (403) — insufficient role, scope or cross-tenant access attempt',
          'PROVIDER_UNCONFIGURED / CAPABILITY_UNSUPPORTED (409) — provider awaiting credentials or unsupported operation',
          'RATE_LIMITED (429) — request throttle exceeded',
        ],
      },
    ],
  },
  {
    slug: 'webhooks',
    section: 'Developer API',
    title: 'Webhooks',
    summary: 'Cryptographically verified payment webhooks, server-side charge verification, PDF invoices and idempotent deduplication.',
    body: [
      {
        heading: 'Verified Payment State Transitions',
        paragraphs: [
          'Database Orbit never trusts frontend checkout state as proof of payment. Every card capture and webhook event is verified cryptographically server-side, deduplicated via a unique WebhookEvent record, posted to an immutable USD billing ledger, and accompanied by a downloadable PDF invoice delivered automatically to your billing email.',
        ],
      },
    ],
  },
  {
    slug: 'sdk-guides',
    section: 'Developer API',
    title: 'SDK Guides',
    summary: 'Idiomatic client integration patterns in JavaScript, TypeScript, Python and PHP.',
    body: [
      {
        heading: 'Recommended Client Patterns',
        paragraphs: [
          'Always attach an Idempotency-Key on mutating requests, handle 429/503 responses with exponential backoff, store API keys in a dedicated secret manager and poll GET /v1/provisioning/jobs/:id rather than assuming immediate readiness.',
        ],
      },
    ],
    snippets: { title: 'Poll Job Readiness', items: multiLangProvision('aws-rds', 'ledger-postgres', 'us-east', 'business') },
  },
];

export function findDocPage(slug: string): DocPageData | undefined {
  return DOC_PAGES.find((p) => p.slug === slug);
}
