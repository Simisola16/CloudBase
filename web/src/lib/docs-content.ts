import type { CodeSnippet } from '@cloudbase/ui';

export interface DocCallout {
  tone: 'info' | 'tip' | 'warning';
  title: string;
  text: string;
}

export interface DocTable {
  headers: string[];
  rows: string[][];
}

export interface DocStep {
  title: string;
  detail: string;
}

export interface DocSectionBlock {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: DocStep[];
  table?: DocTable;
  callout?: DocCallout;
}

export interface DocPageData {
  slug: string;
  section: string;
  title: string;
  summary: string;
  readTime: string;
  body: DocSectionBlock[];
  snippets?: { title: string; items: CodeSnippet[] };
}

export const DOC_LEGACY_REDIRECTS: Record<string, string> = {
  authentication: 'api-reference',
  'api-keys': 'api-reference',
  'error-handling': 'api-reference',
  'connection-management': 'power-and-reinstall',
  'usage-and-billing': 'billing-and-invoices',
  webhooks: 'billing-and-invoices',
  'sdk-guides': 'api-examples',
};

export const DOC_PAGES: DocPageData[] = [
  /* ───────────────────────── GETTING STARTED ───────────────────────── */
  {
    slug: 'introduction',
    section: 'Getting Started',
    title: 'Platform Overview',
    summary:
      'Everything included with Database Orbit Cloud VPS Hosting — dedicated Linux and licensed Windows Server instances, global regions, automated backups, and flat USD billing.',
    readTime: '3 min read',
    body: [
      {
        id: 'what-we-offer',
        heading: 'Dedicated Linux & Windows Cloud VPS Hosting',
        paragraphs: [
          'Database Orbit is a dedicated Cloud VPS hosting platform built for production applications, remote Windows workstations, business portals, and engineering teams.',
          'Every Cloud VPS launches with guaranteed vCPU cores, dedicated RAM, high-speed SSD storage, unmetered network throughput, a dedicated public IPv4 address with a /64 IPv6 subnet, and full root or Windows Administrator control.',
        ],
        table: {
          headers: ['Platform Area', 'What Is Included'],
          rows: [
            ['Compute & Storage', '4 to 16 vCPU cores, 8 GB to 64 GB RAM, 80 GB to 1,800 GB SSD storage'],
            ['Operating Systems', 'Ubuntu, Debian, Rocky Linux, AlmaLinux, and licensed Windows Server 2022 & 2025'],
            ['Networking', 'Dedicated public IPv4, /64 IPv6 subnet, and unmetered port speeds (200 Mbps – 900 Mbps)'],
            ['Access & Security', 'Custom SSH/RDP credentials, AES-256-GCM encrypted vault, Google Authenticator 2FA'],
            ['Automated Backups', 'Optional $1.00/mo Automated Cloud Backup add-on per server (enable at checkout or anytime)'],
            ['Billing & Invoices', 'Flat Monthly or Annual (×12) USD card billing, saved cards, instant official PDF receipts'],
            ['Teams & Automation', 'Isolated company workspaces, role-based team invites, scoped API keys, and REST API v1'],
            ['24/7 Support', 'Instant Orbito AI assistant, live human agent chat, and tracked support tickets'],
          ],
        },
      },
      {
        id: 'security-model',
        heading: 'Security & Shared Responsibility',
        paragraphs: [
          'Database Orbit secures the control plane, encrypted credential vault, automated server lifecycle, and PCI-DSS encrypted USD card checkout. All server credentials and 2FA secrets are encrypted at rest with AES-256-GCM, and every sensitive action is logged in your workspace audit trail.',
          'Because you receive full Linux root (sudo) or Windows Administrator privileges, you remain in complete control of the applications, software updates, and guest-level firewall policies inside your server.',
        ],
        callout: {
          tone: 'tip',
          title: 'Ready to launch your first server?',
          text: 'Create an account at /auth/sign-up, verify your email, and deploy your first Linux or Windows Cloud VPS from Dashboard → Servers (VPS) in minutes.',
        },
      },
    ],
  },
  {
    slug: 'getting-started',
    section: 'Getting Started',
    title: 'Deploy Your First Cloud VPS',
    summary:
      'Step-by-step walkthrough from creating your Database Orbit account to connecting over SSH or Windows Remote Desktop (RDP).',
    readTime: '4 min read',
    body: [
      {
        id: 'deployment-steps',
        heading: '5-Step Server Deployment Workflow',
        paragraphs: [
          'Deploying a dedicated Linux or Windows Cloud VPS takes less than two minutes in the console:',
        ],
        steps: [
          {
            title: 'Create & Verify Your Account',
            detail:
              'Register at /auth/sign-up and click the verification link sent to your email. Email verification is required before signing in to protect your workspace.',
          },
          {
            title: 'Select Your Compute Tier & OS Family',
            detail:
              'Open Dashboard → Servers (VPS) → Deploy Cloud VPS (/dashboard/vps/new). Switch between Linux and Windows Server and pick the tier that matches your workload (Cloud Core 4 through Cloud Ultra 16).',
          },
          {
            title: 'Choose OS Image, Region & Login Credentials',
            detail:
              'Pick your exact operating system (e.g., Ubuntu 24.04 LTS or Windows Server 2025), select the global data center closest to your users, name your server, and choose your custom login username (default: administrator) and strong password — or let Database Orbit generate a secure password automatically.',
          },
          {
            title: 'Review Billing Cycle, Optional Backup & Complete Checkout',
            detail:
              'On Step 3 (Review & Pay), choose Monthly or Annual (price × 12) USD billing, decide whether to add Automated Cloud Backups (+$1.00/mo or +$12.00/yr), and pay securely using your debit/credit card or a saved card.',
          },
          {
            title: 'Copy Your IPv4 & Connect via SSH or RDP',
            detail:
              'Provisioning begins automatically once payment clears. Open your server page, click Reveal Credentials, and connect via SSH (port 22) for Linux or Remote Desktop (port 3389) for Windows Server.',
          },
        ],
      },
      {
        id: 'provisioning-times',
        heading: 'Expected Provisioning Times',
        table: {
          headers: ['Platform', 'Typical Ready Time', 'Default Access Port', 'Default Username'],
          rows: [
            ['Linux Cloud VPS', '1 – 5 minutes', 'SSH · Port 22', 'administrator (customizable)'],
            ['Windows Server Cloud VPS', '5 – 15 minutes', 'RDP · Port 3389', 'administrator (customizable)'],
          ],
        },
        callout: {
          tone: 'info',
          title: 'Zero Manual Activation Needed',
          text: 'Your server page updates automatically as provisioning completes, and an official PDF invoice is emailed to your billing address immediately after checkout.',
        },
      },
    ],
  },
  {
    slug: 'plans-and-regions',
    section: 'Getting Started',
    title: 'Cloud VPS Plans & Global Regions',
    summary:
      'Hardware specifications across all five Cloud VPS tiers and available global data center locations.',
    readTime: '3 min read',
    body: [
      {
        id: 'compute-tiers',
        heading: 'Cloud VPS Hardware Tiers',
        paragraphs: [
          'Every tier is available with either Linux or licensed Windows Server. Live USD pricing for Linux and Windows Server is always displayed on /vps and inside Dashboard → Billing.',
        ],
        table: {
          headers: ['Plan', 'vCPU Cores', 'RAM', 'SSD Storage', 'Unmetered Port Speed'],
          rows: [
            ['Cloud Core 4', '4 CPU Cores', '8 GB RAM', '80 GB SSD', '200 Mbps'],
            ['Cloud Core 14', '14 CPU Cores', '14 GB RAM', '1,200 GB SSD', '300 Mbps'],
            ['Cloud Core 16', '16 CPU Cores', '40 GB RAM', '1,200 GB SSD', '500 Mbps'],
            ['Cloud Pro 16', '16 CPU Cores', '60 GB RAM', '1,800 GB SSD', '750 Mbps'],
            ['Cloud Ultra 16', '16 CPU Cores', '64 GB RAM', '1,800 GB SSD', '900 Mbps'],
          ],
        },
      },
      {
        id: 'global-regions',
        heading: 'Global Data Center Regions',
        paragraphs: [
          'Deploy each Cloud VPS in the region nearest to your users or team for low latency:',
        ],
        table: {
          headers: ['Region Code', 'Location', 'Coverage'],
          rows: [
            ['EU', 'European Union (Germany)', 'Central & Western Europe, EMEA'],
            ['UK', 'United Kingdom (London)', 'UK, Ireland & Atlantic routes'],
            ['US-east', 'United States (East)', 'US East Coast & South America'],
            ['US-central', 'United States (Central)', 'Central North America'],
            ['US-west', 'United States (West)', 'US West Coast & Pacific'],
            ['SIN', 'Singapore', 'Southeast Asia & South Asia'],
            ['JPN', 'Japan (Tokyo)', 'East Asia & Pacific'],
            ['AUS', 'Australia (Sydney)', 'Australia & Oceania'],
          ],
        },
        callout: {
          tone: 'tip',
          title: 'Need custom resources or multi-server enterprise allocations?',
          text: 'Reach out via /contact-sales or ask Orbito AI to connect with our team for custom USD enterprise plans.',
        },
      },
    ],
  },

  /* ───────────────────────── CLOUD VPS GUIDES ───────────────────────── */
  {
    slug: 'linux-vps-guide',
    section: 'Cloud VPS Guides',
    title: 'Linux Cloud VPS & SSH Access',
    summary:
      'Supported Linux distributions, SSH connection instructions for Windows/macOS/Linux, and recommended first-login setup.',
    readTime: '4 min read',
    body: [
      {
        id: 'supported-linux',
        heading: 'Supported Linux Operating Systems',
        paragraphs: [
          'All Linux images deploy cleanly with OpenSSH enabled on port 22 and your chosen username configured with full sudo privileges:',
        ],
        bullets: [
          'Ubuntu 24.04 LTS x64 (Recommended for modern Docker, Node.js, Python & web workloads)',
          'Ubuntu 22.04 LTS x64',
          'Debian 12 (Bookworm) x64',
          'Rocky Linux 9 x64 (Enterprise RHEL-compatible)',
          'AlmaLinux 9 x64 (Enterprise RHEL-compatible)',
        ],
      },
      {
        id: 'connecting-ssh',
        heading: 'Connecting via SSH',
        steps: [
          {
            title: 'Open Your Server Details',
            detail:
              'Go to Dashboard → Servers (VPS) and click your running Linux server to view its dedicated public IPv4 address.',
          },
          {
            title: 'Reveal Your Encrypted Credentials',
            detail:
              'Click Reveal Credentials to copy your username (default: administrator) and password from the encrypted vault.',
          },
          {
            title: 'Connect from Your Terminal',
            detail:
              'Open Terminal (macOS/Linux) or PowerShell (Windows) and run the SSH command shown below. Type "yes" on the first host-key prompt, then enter your password.',
          },
        ],
      },
      {
        id: 'first-login-hardening',
        heading: 'Recommended First-Login Checklist',
        bullets: [
          'Update packages immediately after connecting (sudo apt update && sudo apt upgrade -y on Ubuntu/Debian).',
          'Add your SSH public key to ~/.ssh/authorized_keys for passwordless key-based sign-in.',
          'Enable a host firewall (such as UFW) allowing SSH (22) and only the application ports you need (e.g., 80 and 443).',
          'Consider enabling the $1.00/mo Automated Cloud Backup add-on from Dashboard → Backups before putting production workloads live.',
        ],
      },
    ],
    snippets: {
      title: 'Connect & Harden Your Linux Cloud VPS',
      items: [
        {
          language: 'bash',
          label: 'SSH Connect',
          code: `# Replace <SERVER_IP> with the dedicated IPv4 from Dashboard -> Servers (VPS)
ssh administrator@<SERVER_IP>

# Or connect explicitly on port 22 with a custom username
ssh -p 22 yourusername@<SERVER_IP>`,
        },
        {
          language: 'bash',
          label: 'Ubuntu Initial Setup',
          code: `# 1. Update system packages
sudo apt update && sudo apt upgrade -y

# 2. Configure UFW firewall (allow SSH + HTTP/HTTPS)
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable

# 3. Verify server status
uptime && free -h && df -h`,
        },
      ],
    },
  },
  {
    slug: 'windows-vps-guide',
    section: 'Cloud VPS Guides',
    title: 'Windows Server VPS & RDP Access',
    summary:
      'Licensed Windows Server 2022 & 2025 deployment details and Remote Desktop (RDP) login instructions across all devices.',
    readTime: '4 min read',
    body: [
      {
        id: 'windows-editions',
        heading: 'Licensed Windows Server Editions',
        paragraphs: [
          'Every Windows Cloud VPS includes an official Windows Server Standard license inside the flat monthly or annual USD price — no separate license key is required.',
        ],
        bullets: [
          'Windows Server 2025 Standard (64-bit, Desktop Experience)',
          'Windows Server 2022 Standard (64-bit, Desktop Experience)',
        ],
        callout: {
          tone: 'info',
          title: 'Initial Setup Duration',
          text: 'Windows Server performs first-boot license activation and system configuration automatically. Please allow 5–15 minutes after payment before your first RDP login.',
        },
      },
      {
        id: 'connecting-rdp',
        heading: 'Connecting via Remote Desktop (RDP)',
        steps: [
          {
            title: 'Copy Your Dedicated IP & Password',
            detail:
              'Open Dashboard → Servers (VPS) → select your Windows server → click Reveal Credentials to view your IPv4 address, username (default: administrator), and password.',
          },
          {
            title: 'Launch Remote Desktop Client',
            detail:
              'On Windows, press Win + R, type mstsc, and press Enter. On macOS, iOS, or Android, open the official Microsoft "Windows App" (Remote Desktop client).',
          },
          {
            title: 'Sign In on Port 3389',
            detail:
              'Enter your server IPv4 address (for example: 198.51.100.42), click Connect, and enter your Administrator username and password. Accept the server certificate prompt on first login.',
          },
        ],
      },
      {
        id: 'windows-best-practices',
        heading: 'Windows Server Security Recommendations',
        bullets: [
          'Use a strong, unique Administrator password (14+ characters with mixed case, numbers, and symbols).',
          'Keep Windows Update current and leave Windows Defender Firewall enabled.',
          'Enable Automated Cloud Backups ($1.00/mo) from Dashboard → Backups if your server stores business files, accounting tools, or ERP data.',
        ],
      },
    ],
  },
  {
    slug: 'power-and-reinstall',
    section: 'Cloud VPS Guides',
    title: 'Server Controls, Credentials & OS Reinstall',
    summary:
      'Manage power states, rename instances, retrieve encrypted credentials, and cleanly reinstall your server OS anytime.',
    readTime: '3 min read',
    body: [
      {
        id: 'power-actions',
        heading: 'Self-Service Power Controls',
        paragraphs: [
          'Every running Cloud VPS can be controlled directly from Dashboard → Servers (VPS) or via POST /v1/vps/:id/actions:',
        ],
        table: {
          headers: ['Action', 'What It Does', 'When to Use'],
          rows: [
            ['Start', 'Powers on a stopped Cloud VPS instance', 'Resume a manually stopped server'],
            ['Stop', 'Shuts down the virtual server cleanly', 'Pause workloads during maintenance'],
            ['Reboot', 'Performs a full OS restart', 'Apply kernel updates or recover hung services'],
            ['Reinstall OS', 'Wipes disk and installs a fresh OS with new credentials', 'Start clean or reset a locked-out server'],
          ],
        },
      },
      {
        id: 'credential-vault',
        heading: 'AES-256-GCM Encrypted Credential Vault',
        paragraphs: [
          'Your server login username and password are never stored in plaintext. They are encrypted at rest with AES-256-GCM and decrypted only on demand when an authorized workspace member clicks Reveal Credentials (or queries GET /v1/vps/:id/credentials).',
          'Every credential reveal is recorded with actor, timestamp, and IP address in your organization audit log.',
        ],
      },
      {
        id: 'os-reinstall',
        heading: 'Clean OS Reinstall',
        paragraphs: [
          'When reinstalling your operating system, you may supply a new custom username (default: administrator) and strong password, or let the control plane generate a fresh secure password automatically.',
        ],
        callout: {
          tone: 'warning',
          title: 'Reinstall Permanently Erases Disk Data',
          text: 'Reinstalling your OS formats the server storage volume and removes all installed files and applications. Back up any critical data before confirming a reinstall.',
        },
      },
    ],
  },

  /* ───────────────────────── BACKUPS, BILLING & SECURITY ───────────────────────── */
  {
    slug: 'cloud-backups',
    section: 'Backups, Billing & Security',
    title: 'Automated Cloud Backups ($1/mo)',
    summary:
      'Protect any Linux or Windows Cloud VPS with per-server Automated Cloud Backups for $1.00/mo ($12.00/yr on annual billing).',
    readTime: '3 min read',
    body: [
      {
        id: 'how-backups-work',
        heading: 'Simple Per-Server Backup Protection',
        paragraphs: [
          'Database Orbit offers optional Automated Cloud Backups at a flat $1.00/month per Cloud VPS ($12.00/year when paired with Annual server billing). If your workspace runs multiple servers, you choose exactly which Cloud VPS instances you want backed up.',
        ],
        table: {
          headers: ['Detail', 'Specification'],
          rows: [
            ['Price', '$1.00 / month per protected Cloud VPS ($12.00 / year on annual checkout)'],
            ['Scope', 'Per-server selection — protect one, several, or all VPS instances'],
            ['Billing Visibility', 'Listed cleanly under Active Subscriptions alongside your Cloud VPS servers'],
            ['Renewal Control', 'Auto-renews on your saved payment card; toggle off or cancel anytime'],
          ],
        },
      },
      {
        id: 'enabling-backups',
        heading: 'Two Ways to Activate Automated Backups',
        steps: [
          {
            title: 'During New Server Checkout (Step 3: Review & Pay)',
            detail:
              'On Step 3 of /dashboard/vps/new, toggle "Add Automated Cloud Backup (+$1.00/mo or +$12.00/yr)" to bundle backup protection into your single checkout payment automatically.',
          },
          {
            title: 'Anytime on Existing Servers (Dashboard → Backups)',
            detail:
              'Open Dashboard → Backups (/dashboard/backups), pick the Cloud VPS you want to protect from your server list, and click Buy Backup ($1/mo) using your saved card or card checkout.',
          },
        ],
      },
      {
        id: 'managing-backups',
        heading: 'Managing or Canceling Backup Auto-Renewal',
        paragraphs: [
          'Open Dashboard → Backups or Dashboard → Billing to see every server with active backup coverage, check the next renewal date, or cancel backup auto-renewal at the end of the current period without affecting your running Cloud VPS.',
        ],
      },
    ],
  },
  {
    slug: 'billing-and-invoices',
    section: 'Backups, Billing & Security',
    title: 'USD Billing, Plans & PDF Invoices',
    summary:
      'Flat Monthly or Annual (×12) USD card checkout, saved payment methods, automatic renewals, free trials, and official PDF receipts.',
    readTime: '4 min read',
    body: [
      {
        id: 'billing-cycles',
        heading: 'Monthly & Annual USD Billing',
        paragraphs: [
          'All Cloud VPS plans and Automated Cloud Backups are priced transparently in USD with zero setup fees and no surprise bandwidth overages.',
        ],
        bullets: [
          'Monthly Billing — flat monthly USD charge per Cloud VPS, renewing automatically on your billing date.',
          'Annual Billing (Price × 12) — selectable directly in Step 3 (Review & Pay) to pay for 12 full months in a single checkout and single PDF receipt.',
          'Zero-Invoice Free Trials & Custom Enterprise Plans — available for qualified organizations via /contact-sales (free trials run for their scheduled start and end dates with zero invoice generated).',
        ],
      },
      {
        id: 'payment-settings',
        heading: 'Saved Payment Cards & Automatic Renewals',
        paragraphs: [
          'All card transactions run through PCI-DSS encrypted hosted payment fields. Database Orbit never stores raw card numbers or CVV codes — only tokenized card references and masked last-4 digits.',
          'Visit Dashboard → Payment Settings (/dashboard/payment-settings) to add or remove saved cards, update your Billing & PDF Invoice Email, and inspect your active billing schedule.',
        ],
      },
      {
        id: 'pdf-invoices',
        heading: 'Official Branded PDF Invoices',
        paragraphs: [
          'Every completed server purchase, backup activation, and renewal automatically generates an official Database Orbit USD PDF invoice emailed to your billing address and archived permanently in Dashboard → Invoices (/dashboard/invoices).',
        ],
        callout: {
          tone: 'tip',
          title: 'Server-Side Payment Verification',
          text: 'Every payment is verified cryptographically on our servers before provisioning starts and before an invoice is marked PAID — protecting your workspace against duplicate or incomplete charges.',
        },
      },
    ],
  },
  {
    slug: 'teams-and-security',
    section: 'Backups, Billing & Security',
    title: 'Workspaces, Team Invites, 2FA & Support',
    summary:
      'Invite company teammates with secure password onboarding, enforce Google Authenticator 2FA, and reach live human support anytime.',
    readTime: '4 min read',
    body: [
      {
        id: 'team-invites',
        heading: 'Adding Company Team Members',
        paragraphs: [
          'Company workspaces let multiple engineers, operators, and finance managers collaborate safely on the same Cloud VPS fleet without sharing personal logins.',
        ],
        steps: [
          {
            title: 'Send an Invitation',
            detail:
              'Open Dashboard → Team (/dashboard/team), click Invite Member, enter your teammate’s email address, and choose their workspace role.',
          },
          {
            title: 'Teammate Sets Their Own Password',
            detail:
              'Your teammate receives a secure invitation email. Clicking the link opens /auth/accept-invite where they set their own password and join your company workspace directly.',
          },
          {
            title: 'Manage Roles Anytime',
            detail:
              'Workspace Owners and Admins can update roles, revoke pending invites, or remove departed team members instantly.',
          },
        ],
        table: {
          headers: ['Workspace Role', 'Access Scope'],
          rows: [
            ['Owner', 'Full control over servers, billing, payment cards, API keys, and team membership'],
            ['Admin', 'Manage Cloud VPS instances, team members, API keys, and support tickets'],
            ['Developer', 'View servers, reveal credentials, run Start/Stop/Reboot/Reinstall, and open tickets'],
            ['Billing', 'Manage payment cards, view subscriptions, and download official USD PDF invoices'],
            ['Viewer', 'Read-only visibility into servers, status, and workspace activity'],
          ],
        },
      },
      {
        id: 'mfa-and-verification',
        heading: 'Email Verification & Google Authenticator 2FA',
        bullets: [
          'Mandatory Email Verification: New accounts must verify their email address before signing in.',
          'Google Authenticator 2FA: Enable TOTP multi-factor authentication in Dashboard → Settings (/dashboard/settings) with 10 single-use recovery codes for emergency account access.',
          'Password Reset: Request a secure one-time password reset link anytime from /auth/sign-in.',
        ],
      },
      {
        id: 'live-support',
        heading: '24/7 Support & Orbito AI Assistant',
        paragraphs: [
          'Click the Ask Orbito button at the bottom-right of any page for instant answers about Cloud VPS plans, SSH/RDP access, backups, and billing.',
          'Need a human specialist? Tell Orbito you want to speak with an Agent — signed-in clients get a tracked priority support ticket in Dashboard → Support (/dashboard/support), and visitors without an account can chat live with an Agent using their active email address.',
        ],
      },
    ],
  },

  /* ───────────────────────── DEVELOPER REST API ───────────────────────── */
  {
    slug: 'api-reference',
    section: 'Developer REST API',
    title: 'REST API v1 Reference',
    summary:
      'Production base URL, authentication headers, scoped Cloud VPS API keys, live endpoints, and error codes.',
    readTime: '5 min read',
    body: [
      {
        id: 'base-url-auth',
        heading: 'Base URL, Envelope & Authentication',
        paragraphs: [
          'All REST API calls target https://api.databaseorbit.com/v1 over HTTPS. Successful responses return { "data": ..., "meta": { "requestId": "..." } }. Error responses return { "error": { "code": "...", "message": "..." }, "meta": { "requestId": "..." } }.',
          'Authenticate using either an organization-scoped API key header (X-API-Key: <key>) issued in Dashboard → API Keys, or a Bearer session token (Authorization: Bearer <token> + X-Organization-Id: <orgId>) obtained from POST /v1/auth/login.',
        ],
        callout: {
          tone: 'warning',
          title: 'Protect Your API Keys',
          text: 'API keys are hashed with SHA-256 and displayed only once when created in /dashboard/api-keys. Store them in environment variables or a secret manager — never commit them to source control.',
        },
      },
      {
        id: 'endpoints',
        heading: 'Live Cloud VPS & Billing Endpoints',
        table: {
          headers: ['Method & Path', 'Purpose', 'Auth'],
          rows: [
            ['GET /v1/vps/catalog', 'List live Cloud VPS tiers, Linux/Windows OS images, and regions', 'Public'],
            ['GET /v1/vps', 'List all Cloud VPS servers in your active workspace', 'API Key / Bearer'],
            ['POST /v1/vps', 'Create a Cloud VPS draft order (Monthly/Annual, optional backup)', 'API Key / Bearer'],
            ['GET /v1/vps/:id', 'Inspect server status, specs, IPv4, backup state, and renewal date', 'API Key / Bearer'],
            ['GET /v1/vps/:id/credentials', 'Audited retrieval of decrypted SSH/RDP username and password', 'API Key / Bearer'],
            ['POST /v1/vps/:id/actions', 'Execute start, stop, reboot, or reinstall OS on a server', 'API Key / Bearer'],
            ['PATCH /v1/vps/:id', 'Rename server label or update auto-renewal preference', 'API Key / Bearer'],
            ['POST /v1/vps/:id/charge-saved-card', 'Pay for a draft Cloud VPS order using your default saved card', 'API Key / Bearer'],
            ['POST /v1/vps/:id/cancel', 'Cancel a Cloud VPS subscription at period end or immediately', 'API Key / Bearer'],
            ['PATCH /v1/vps/:id/backup-addon', 'Update Automated Cloud Backup ($1/mo) auto-renewal settings', 'API Key / Bearer'],
            ['GET /v1/billing/invoices', 'List paid USD invoices and PDF receipt records', 'API Key / Bearer'],
          ],
        },
      },
      {
        id: 'api-key-permissions',
        heading: 'Scoped API Key Permissions',
        paragraphs: [
          'When generating a key in Dashboard → API Keys (/dashboard/api-keys), grant only the exact permissions your automation needs:',
        ],
        bullets: [
          'Read Cloud Servers — list instances, specs, IPv4 addresses, and live statuses',
          'Manage Power & Reinstall — execute start, stop, reboot, rename, and OS reinstall',
          'Read & Manage Backups — inspect and manage per-server Cloud Backup add-on settings',
          'Read Billing & Invoices — fetch active billing schedules and USD PDF invoices',
        ],
      },
      {
        id: 'error-codes',
        heading: 'Standard HTTP Error Codes',
        table: {
          headers: ['HTTP', 'Error Code', 'Meaning'],
          rows: [
            ['400', 'VALIDATION_FAILED', 'Invalid request payload, plan/OS/region code, or password policy'],
            ['401', 'UNAUTHENTICATED', 'Missing, expired, or revoked Bearer token or API key'],
            ['402', 'PAYMENT_REQUIRED', 'Server order requires verified USD payment before provisioning'],
            ['403', 'FORBIDDEN', 'Insufficient role or API key permission for this operation'],
            ['404', 'NOT_FOUND', 'Requested server or invoice does not exist in your workspace'],
            ['429', 'RATE_LIMITED', 'Rate limit exceeded — back off and retry after a short delay'],
          ],
        },
      },
    ],
    snippets: {
      title: 'List Cloud VPS Servers & Trigger a Reboot',
      items: [
        {
          language: 'bash',
          label: 'cURL',
          code: `# List all Cloud VPS instances in your workspace
curl -s https://api.databaseorbit.com/v1/vps \\
  -H "Accept: application/json" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY"

# Reboot a Cloud VPS instance
curl -s -X POST https://api.databaseorbit.com/v1/vps/SERVER_ID/actions \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY" \\
  -d '{"action":"reboot"}'`,
        },
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const headers = {
  "Content-Type": "application/json",
  "X-API-Key": process.env.DATABASE_ORBIT_API_KEY,
};

// 1. List Cloud VPS instances
const listRes = await fetch("https://api.databaseorbit.com/v1/vps", { headers });
const { data: servers } = await listRes.json();
console.log(servers);

// 2. Reboot a server
await fetch(\`https://api.databaseorbit.com/v1/vps/\${servers[0].id}/actions\`, {
  method: "POST",
  headers,
  body: JSON.stringify({ action: "reboot" }),
});`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `interface VpsSummary {
  id: string;
  label: string;
  status: string;
  mainIp: string | null;
}

const headers = {
  "Content-Type": "application/json",
  "X-API-Key": process.env.DATABASE_ORBIT_API_KEY ?? "",
};

const res = await fetch("https://api.databaseorbit.com/v1/vps", { headers });
const { data }: { data: VpsSummary[] } = await res.json();
console.log(data.map((s) => \`\${s.label} (\${s.status}) -> \${s.mainIp ?? "pending"}\`));`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, requests

HEADERS = {"X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"]}

servers = requests.get("https://api.databaseorbit.com/v1/vps", headers=HEADERS, timeout=15).json()["data"]
for srv in servers:
    print(srv["id"], srv["label"], srv["status"], srv.get("mainIp"))

# Trigger a clean reboot
if servers:
    requests.post(
        f"https://api.databaseorbit.com/v1/vps/{servers[0]['id']}/actions",
        headers=HEADERS,
        json={"action": "reboot"},
        timeout=15,
    ).raise_for_status()`,
        },
      ],
    },
  },
  {
    slug: 'api-examples',
    section: 'Developer REST API',
    title: 'Automation & Integration Examples',
    summary:
      'End-to-end REST API workflow for ordering a Cloud VPS, paying with a saved card, polling readiness, and retrieving SSH/RDP credentials.',
    readTime: '4 min read',
    body: [
      {
        id: 'automated-deploy-flow',
        heading: 'Automated Deployment Lifecycle',
        paragraphs: [
          'Use the standard REST API flow below to automate Cloud VPS deployments from CI/CD pipelines or internal ops tools:',
        ],
        steps: [
          {
            title: '1. Inspect Available Plans & Regions',
            detail:
              'Call GET /v1/vps/catalog (public) to fetch current plan codes (e.g., vps-core-4, vps-core-16, vps-ultra-16), OS codes (e.g., ubuntu-24.04, windows-2025), and regions (e.g., EU, US-east, UK).',
          },
          {
            title: '2. Create Draft Server Order',
            detail:
              'Call POST /v1/vps with planCode, osCode, region, interval ("MONTHLY" or "ANNUAL"), optional includeBackup: true ($1/mo), server label, and custom username/rootPassword.',
          },
          {
            title: '3. Charge Saved Card & Start Provisioning',
            detail:
              'Call POST /v1/vps/:id/charge-saved-card to complete payment on your workspace’s verified default card and trigger immediate automated provisioning.',
          },
          {
            title: '4. Poll Until Active & Fetch Credentials',
            detail:
              'Poll GET /v1/vps/:id every 10–15 seconds until status transitions to ACTIVE and mainIp is populated, then call GET /v1/vps/:id/credentials to retrieve SSH/RDP login details.',
          },
        ],
      },
    ],
    snippets: {
      title: 'Order, Pay & Poll a Cloud VPS via REST API',
      items: [
        {
          language: 'bash',
          label: 'cURL',
          code: `# 1. Create a Linux Cloud VPS draft order with Automated Cloud Backup enabled
ORDER_ID=$(curl -s -X POST https://api.databaseorbit.com/v1/vps \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY" \\
  -d '{
    "label": "prod-api-01",
    "planCode": "vps-core-16",
    "osCode": "ubuntu-24.04",
    "region": "EU",
    "interval": "MONTHLY",
    "includeBackup": true,
    "username": "administrator"
  }' | jq -r '.data.id')

# 2. Charge workspace default saved card to start provisioning
curl -s -X POST "https://api.databaseorbit.com/v1/vps/\${ORDER_ID}/charge-saved-card" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY" \\
  -d '{}'

# 3. Poll server status until ACTIVE
curl -s "https://api.databaseorbit.com/v1/vps/\${ORDER_ID}" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY"`,
        },
        {
          language: 'javascript',
          label: 'JavaScript',
          code: `const API = "https://api.databaseorbit.com/v1";
const headers = {
  "Content-Type": "application/json",
  "X-API-Key": process.env.DATABASE_ORBIT_API_KEY,
};

// 1. Create draft Cloud VPS order (with optional $1/mo backup)
const orderRes = await fetch(\`\${API}/vps\`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    label: "prod-api-01",
    planCode: "vps-core-16",
    osCode: "ubuntu-24.04",
    region: "EU",
    interval: "MONTHLY",
    includeBackup: true,
    username: "administrator",
  }),
});
const { data: order } = await orderRes.json();

// 2. Charge saved card to launch automated provisioning
await fetch(\`\${API}/vps/\${order.id}/charge-saved-card\`, {
  method: "POST",
  headers,
  body: JSON.stringify({}),
});

// 3. Check live status & dedicated IPv4
const statusRes = await fetch(\`\${API}/vps/\${order.id}\`, { headers });
const { data: server } = await statusRes.json();
console.log(server.id, server.status, server.mainIp);`,
        },
        {
          language: 'typescript',
          label: 'TypeScript',
          code: `const API = "https://api.databaseorbit.com/v1";
const headers = {
  "Content-Type": "application/json",
  "X-API-Key": process.env.DATABASE_ORBIT_API_KEY ?? "",
};

interface VpsInstance {
  id: string;
  label: string;
  status: string;
  mainIp: string | null;
}

const createRes = await fetch(\`\${API}/vps\`, {
  method: "POST",
  headers,
  body: JSON.stringify({
    label: "erp-win-01",
    planCode: "vps-pro-16",
    osCode: "windows-2025",
    region: "US-east",
    interval: "ANNUAL",
    includeBackup: true,
    username: "administrator",
  }),
});
const { data: draft }: { data: VpsInstance } = await createRes.json();

await fetch(\`\${API}/vps/\${draft.id}/charge-saved-card\`, {
  method: "POST",
  headers,
  body: JSON.stringify({}),
});`,
        },
        {
          language: 'python',
          label: 'Python',
          code: `import os, time, requests

API = "https://api.databaseorbit.com/v1"
HEADERS = {"X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"]}

# 1. Create Cloud VPS order
order = requests.post(
    f"{API}/vps",
    headers=HEADERS,
    json={
        "label": "worker-node-01",
        "planCode": "vps-ultra-16",
        "osCode": "ubuntu-24.04",
        "region": "EU",
        "interval": "MONTHLY",
        "includeBackup": True,
        "username": "administrator",
    },
    timeout=15,
).json()["data"]

# 2. Pay using workspace default saved card
requests.post(f"{API}/vps/{order['id']}/charge-saved-card", headers=HEADERS, json={}, timeout=20).raise_for_status()

# 3. Poll until ACTIVE
while True:
    srv = requests.get(f"{API}/vps/{order['id']}", headers=HEADERS, timeout=15).json()["data"]
    if srv["status"] == "ACTIVE" and srv.get("mainIp"):
        print("Ready:", srv["mainIp"])
        break
    time.sleep(15)`,
        },
      ],
    },
  },
];

export function findDocPage(slug: string): DocPageData | undefined {
  return DOC_PAGES.find((p) => p.slug === slug);
}
