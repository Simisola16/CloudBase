import type { CodeSnippet } from '@cloudbase/ui';

export interface DocPageData {
  slug: string;
  section: string;
  title: string;
  summary: string;
  body: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
  snippets?: { title: string; items: CodeSnippet[] };
}

function multiLangVpsOrder(label: string, planCode: string, osCode: string, region: string): CodeSnippet[] {
  return [
    {
      language: 'javascript',
      label: 'JavaScript',
      code: `const res = await fetch("https://api.databaseorbit.com/v1/vps", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY
  },
  body: JSON.stringify({
    label: "${label}",
    planCode: "${planCode}",
    osCode: "${osCode}",
    region: "${region}",
    username: "administrator"
  })
});
const { data } = await res.json();
console.log("Server ID:", data.id, "Status:", data.status);`,
    },
    {
      language: 'typescript',
      label: 'TypeScript',
      code: `interface VpsOrderResponse {
  data: { id: string; label: string; status: string; mainIp: string | null };
}

const res = await fetch("https://api.databaseorbit.com/v1/vps", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY ?? "",
  },
  body: JSON.stringify({
    label: "${label}",
    planCode: "${planCode}",
    osCode: "${osCode}",
    region: "${region}",
    username: "administrator",
  }),
});
const payload: VpsOrderResponse = await res.json();
console.log(payload.data.id, payload.data.status);`,
    },
    {
      language: 'python',
      label: 'Python',
      code: `import os, requests

response = requests.post(
    "https://api.databaseorbit.com/v1/vps",
    headers={
        "X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"],
    },
    json={
        "label": "${label}",
        "planCode": "${planCode}",
        "osCode": "${osCode}",
        "region": "${region}",
        "username": "administrator",
    },
    timeout=15,
)
response.raise_for_status()
data = response.json()["data"]
print(data["id"], data["status"])`,
    },
    {
      language: 'php',
      label: 'PHP',
      code: `<?php
$ch = curl_init("https://api.databaseorbit.com/v1/vps");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Content-Type: application/json",
        "X-API-Key: " . getenv("DATABASE_ORBIT_API_KEY"),
    ],
    CURLOPT_POSTFIELDS => json_encode([
        "label" => "${label}",
        "planCode" => "${planCode}",
        "osCode" => "${osCode}",
        "region" => "${region}",
        "username" => "administrator",
    ]),
]);
$result = json_decode(curl_exec($ch), true);
echo $result["data"]["id"] . PHP_EOL;`,
    },
  ];
}

export const DOC_PAGES: DocPageData[] = [
  {
    slug: 'introduction',
    section: 'Fundamentals',
    title: 'Introduction',
    summary: 'Overview of Database Orbit’s automated Linux & Windows Cloud VPS control plane.',
    body: [
      {
        heading: 'Automated Cloud VPS Platform',
        paragraphs: [
          'Database Orbit provides a unified control plane for launching, securing, operating, and billing dedicated Linux and licensed Windows Server Cloud VPS instances across global data centers.',
          'Every Cloud VPS ships with dedicated vCPU cores (4 to 16 cores), up to 64 GB RAM, up to 1,800 GB fast SSD storage, unmetered network port speeds up to 900 Mbps, a dedicated public IPv4 address, custom login credentials, and flat monthly USD billing.',
        ],
      },
      {
        heading: 'Control Plane Security & Transparency',
        paragraphs: [
          'Server credentials and MFA secrets are encrypted at rest with AES-256-GCM. Company teams collaborate via isolated workspaces with role-based access control, email-invite password onboarding, scoped API keys, and immutable audit logs.',
        ],
      },
    ],
  },
  {
    slug: 'getting-started',
    section: 'Fundamentals',
    title: 'Getting Started',
    summary: 'Create an account, deploy your first Linux or Windows Cloud VPS, and connect via SSH or RDP.',
    body: [
      {
        heading: 'Step-by-Step Deployment Guide',
        paragraphs: ['Launch your first dedicated Cloud VPS in just a few minutes:'],
        bullets: [
          '1. Register and verify your email address at /auth/sign-up.',
          '2. Open Dashboard → Servers (VPS) → Deploy Cloud VPS (/dashboard/vps/new).',
          '3. Select your Cloud VPS tier (Cloud Core 4 up to Cloud Ultra 16), operating system (Linux or Windows Server), and global data center region.',
          '4. Set your custom login username (default: administrator) and strong password, or generate one automatically.',
          '5. Complete encrypted USD card checkout. Once running, copy your dedicated IPv4 address and connect via SSH (port 22) or Windows RDP (port 3389).',
        ],
      },
    ],
    snippets: {
      title: 'Deploy a Linux Cloud VPS via API',
      items: multiLangVpsOrder('prod-web-01', 'vps-core-16', 'ubuntu-24.04', 'us-east'),
    },
  },
  {
    slug: 'authentication',
    section: 'Fundamentals',
    title: 'Authentication',
    summary: 'Authenticate using session Bearer tokens (with Google Authenticator MFA) or scoped organization API keys.',
    body: [
      {
        heading: 'Session Authentication & Refresh Rotation',
        paragraphs: [
          'Browser and interactive clients authenticate via POST /v1/auth/login. Short-lived HS256 access tokens are passed in Authorization: Bearer <token>, while httpOnly refresh tokens rotate automatically via POST /v1/auth/refresh.',
          'Accounts with Google Authenticator MFA enabled receive { mfaRequired: true, mfaChallenge } and complete login with a 6-digit TOTP code or single-use recovery code.',
        ],
      },
      {
        heading: 'Organization Workspace Isolation',
        paragraphs: [
          'Session requests targeting organization servers include X-Organization-Id: <orgId>. Scoped API keys are permanently bound to one organization and enforce strict tenant isolation.',
        ],
      },
    ],
    snippets: {
      title: 'Authenticate via REST API',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "dev@company.com", password: process.env.DBO_PASSWORD })
});
const { data } = await res.json();`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "dev@company.com", password: process.env.DBO_PASSWORD }),
});
const { data }: { data: { accessToken: string } } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests
res = requests.post(
    "https://api.databaseorbit.com/v1/auth/login",
    json={"email": "dev@company.com", "password": os.environ["DBO_PASSWORD"]},
)
token = res.json()["data"]["accessToken"]`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.com/v1/auth/login");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Content-Type: application/json"],
    CURLOPT_POSTFIELDS => json_encode(["email" => "dev@company.com", "password" => getenv("DBO_PASSWORD")]),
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
    summary: 'Base URL, response envelopes, rate limiting, and core Cloud VPS REST endpoints.',
    body: [
      {
        heading: 'Base URL & Envelope',
        paragraphs: [
          'The production API base URL is https://api.databaseorbit.com/v1. Every response returns { data, meta: { requestId } } and errors return { error: { code, message, details? }, meta: { requestId } }.',
        ],
      },
      {
        heading: 'Core Cloud VPS Endpoints',
        paragraphs: ['All endpoints enforce authentication, rate limiting, input validation, and workspace isolation:'],
        bullets: [
          'GET /v1/vps/catalog — Live Cloud VPS plans, Linux/Windows OS images, and regions',
          'GET /v1/vps — List all Cloud VPS instances in your workspace',
          'GET /v1/vps/:id — Inspect live server state, specs, IPv4, and renewal date',
          'GET /v1/vps/:id/credentials — Audited retrieval of encrypted SSH/RDP credentials',
          'POST /v1/vps/:id/actions — Execute start, stop, reboot, or reinstall OS',
          'PATCH /v1/vps/:id — Rename server label or toggle monthly auto-renewal',
          'GET /v1/billing/invoices — List paid USD invoices and download PDF receipts',
        ],
      },
    ],
    snippets: {
      title: 'List Cloud VPS Servers',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/vps", {
  method: "GET",
  headers: {
    "Accept": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY
  }
});
const { data } = await res.json();
console.log(data);`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/vps", {
  method: "GET",
  headers: {
    Accept: "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY ?? "",
  },
});
const { data }: { data: Array<{ id: string; label: string; status: string; mainIp: string | null }> } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests

res = requests.get(
    "https://api.databaseorbit.com/v1/vps",
    headers={"X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"]},
)
print(res.json()["data"])`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.com/v1/vps");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [
        "Accept: application/json",
        "X-API-Key: " . getenv("DATABASE_ORBIT_API_KEY"),
    ],
]);
$response = json_decode(curl_exec($ch), true);
print_r($response["data"]);`,
        },
      ],
    },
  },
  {
    slug: 'linux-vps-guide',
    section: 'Cloud VPS',
    title: 'Linux Cloud VPS & SSH Guide',
    summary: 'Deploy Ubuntu, Debian, Rocky Linux, or AlmaLinux servers and connect via SSH.',
    body: [
      {
        heading: 'Connecting via SSH',
        paragraphs: [
          'Linux Cloud VPS instances typically boot in 1–5 minutes with SSH enabled on port 22 and your custom username (default: administrator) configured with sudo privileges.',
          'Open any server in Dashboard → Servers (VPS), click Reveal Credentials to copy your password, and connect with ssh administrator@<your-server-ip>.',
        ],
      },
    ],
    snippets: {
      title: 'Order a Linux Cloud VPS',
      items: multiLangVpsOrder('api-ubuntu-01', 'vps-core-16', 'ubuntu-24.04', 'us-east'),
    },
  },
  {
    slug: 'windows-vps-guide',
    section: 'Cloud VPS',
    title: 'Windows Server VPS & RDP Guide',
    summary: 'Deploy licensed Windows Server 2022 & 2025 instances and connect via Remote Desktop (RDP).',
    body: [
      {
        heading: 'Connecting via Windows Remote Desktop (RDP)',
        paragraphs: [
          'Windows Server Cloud VPS instances include the Windows Server Standard license and complete setup in 5–15 minutes.',
          'Open Remote Desktop Connection on Windows (mstsc) or Windows App on macOS/iOS/Android, enter your dedicated IPv4 address (port 3389), and sign in with your chosen Administrator username and password.',
        ],
      },
    ],
    snippets: {
      title: 'Order a Windows Server Cloud VPS',
      items: multiLangVpsOrder('erp-windows-01', 'vps-pro-16', 'windows-2025', 'eu-central'),
    },
  },
  {
    slug: 'power-and-reinstall',
    section: 'Operations',
    title: 'Power Controls & OS Reinstall',
    summary: 'Start, stop, reboot, or cleanly reinstall any Linux or Windows Cloud VPS.',
    body: [
      {
        heading: 'Self-Service Server Lifecycle',
        paragraphs: [
          'Trigger Start, Stop, Reboot, or Reinstall OS directly from your server console or via POST /v1/vps/:id/actions.',
          'When reinstalling, you can keep or change your login username and password; new credentials are encrypted with AES-256-GCM and stored in your server console.',
        ],
      },
    ],
    snippets: {
      title: 'Reboot a Cloud VPS via API',
      items: [
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/vps/SERVER_ID/actions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY
  },
  body: JSON.stringify({ action: "reboot" })
});
const { data } = await res.json();`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const res = await fetch("https://api.databaseorbit.com/v1/vps/SERVER_ID/actions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY ?? "",
  },
  body: JSON.stringify({ action: "reboot" }),
});
const { data }: { data: { status: string } } = await res.json();`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests
res = requests.post(
    "https://api.databaseorbit.com/v1/vps/SERVER_ID/actions",
    headers={"X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"]},
    json={"action": "reboot"},
)
print(res.json()["data"])`,
        },
        {
          language: 'php',
          label: 'PHP',
          code: `<?php
$ch = curl_init("https://api.databaseorbit.com/v1/vps/SERVER_ID/actions");
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ["Content-Type: application/json", "X-API-Key: " . getenv("DATABASE_ORBIT_API_KEY")],
    CURLOPT_POSTFIELDS => json_encode(["action" => "reboot"]),
]);
echo curl_exec($ch);`,
        },
      ],
    },
  },
  {
    slug: 'connection-management',
    section: 'Operations',
    title: 'Credentials & SSH/RDP Access',
    summary: 'Retrieve encrypted server credentials and enforce audited access.',
    body: [
      {
        heading: 'AES-256-GCM Credential Vault',
        paragraphs: [
          'GET /v1/vps/:id/credentials returns your server IPv4 address, port (22 for SSH, 3389 for RDP), username, decrypted password, and ready-to-paste connection command. Every reveal is recorded in your workspace audit log.',
        ],
      },
    ],
  },
  {
    slug: 'api-keys',
    section: 'Operations',
    title: 'API Keys',
    summary: 'Issue least-privilege Cloud VPS API keys for CI/CD and server automation.',
    body: [
      {
        heading: 'Cloud VPS API Permissions',
        paragraphs: ['API keys are hashed with SHA-256 and shown once at creation in /dashboard/api-keys. Available permissions:'],
        bullets: [
          'Read Cloud Servers — list servers, live status, specs, and IPv4 addresses',
          'Manage Power & Reinstall — start, stop, reboot, rename, or reinstall OS',
          'Read & Manage Snapshots — view and trigger snapshots',
          'Read Billing & Invoices — read billing schedules and PDF invoices',
        ],
      },
    ],
  },
  {
    slug: 'usage-and-billing',
    section: 'Operations',
    title: 'Billing & PDF Invoices',
    summary: 'Flat monthly USD Cloud VPS billing, saved cards, auto-renewal, and PDF receipts.',
    body: [
      {
        heading: 'Predictable Monthly USD Billing',
        paragraphs: [
          'Every Cloud VPS plan is billed at a flat monthly USD rate via PCI-DSS encrypted card checkout. Manage saved cards, set your invoice receipt email, and inspect upcoming server renewal dates in Dashboard → Payment Settings.',
        ],
      },
    ],
  },
  {
    slug: 'error-handling',
    section: 'Developer API',
    title: 'Error Handling',
    summary: 'Structured error codes, HTTP statuses, and request ID tracing.',
    body: [
      {
        heading: 'Error Envelope & Standard Codes',
        paragraphs: ['Every error includes an X-Request-Id header and meta.requestId for fast support diagnostics:'],
        bullets: [
          'VALIDATION_FAILED (400) — invalid payload, username/password policy, or missing confirmation',
          'UNAUTHENTICATED (401) — expired token or revoked API key',
          'PAYMENT_REQUIRED (402) — payment verification required before provisioning',
          'FORBIDDEN (403) — insufficient workspace role, API scope, or cross-tenant attempt',
          'NOT_FOUND (404) — Cloud VPS instance or invoice not found in active workspace',
          'RATE_LIMITED (429) — request throttle exceeded',
        ],
      },
    ],
  },
  {
    slug: 'webhooks',
    section: 'Developer API',
    title: 'Billing Webhooks & Verification',
    summary: 'Cryptographically verified payment webhooks, server-side capture confirmation, and PDF invoices.',
    body: [
      {
        heading: 'Server-Side Payment Verification',
        paragraphs: [
          'Database Orbit never trusts client browser redirects as proof of payment. Every card capture and renewal event is verified cryptographically server-side, deduplicated via unique webhook tracking, recorded in the USD billing ledger, and paired with an official PDF invoice emailed automatically.',
        ],
      },
    ],
  },
  {
    slug: 'sdk-guides',
    section: 'Developer API',
    title: 'SDK Guides',
    summary: 'Idiomatic Cloud VPS API integration patterns in JavaScript, TypeScript, Python, and PHP.',
    body: [
      {
        heading: 'Recommended Client Patterns',
        paragraphs: [
          'Store your Database Orbit API key in a secret manager, handle 429/503 responses with exponential backoff, and poll GET /v1/vps/:id until status transitions from PROVISIONING to ACTIVE before connecting over SSH or RDP.',
        ],
      },
    ],
    snippets: {
      title: 'Create & Track a Cloud VPS',
      items: multiLangVpsOrder('worker-node-01', 'vps-ultra-16', 'ubuntu-24.04', 'us-east'),
    },
  },
];

export function findDocPage(slug: string): DocPageData | undefined {
  return DOC_PAGES.find((p) => p.slug === slug);
}
