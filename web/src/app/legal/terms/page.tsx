import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { PublicShell } from '../../../components/public-shell';
import { PrintTermsButton } from '../../../components/print-button';

export const metadata: Metadata = {
  title: 'Terms and Conditions | Database Orbit',
  description:
    'Comprehensive General Terms and Conditions governing Database Orbit Cloud VPS hosting, Windows & Linux servers, automated backups, billing, free trials, team RBAC, REST API v1, acceptable use, data protection, and liability.',
};

interface TocItem {
  id: string;
  label: string;
  indent?: boolean;
}

const TOC_ITEMS: TocItem[] = [
  { id: 'eligibility', label: '1. Age, Eligibility & Account Registration' },
  { id: 'scope', label: '2. Scope & Contracting Parties' },
  { id: 'license', label: '3. Limited Use License' },
  { id: 'vps-services', label: '4. Cloud VPS Services & Provisioning' },
  { id: 'vps-tiers', label: '4.1 Compute Tiers, Regions & OS', indent: true },
  { id: 'vps-unmanaged', label: '4.2 Unmanaged Infrastructure Layer', indent: true },
  { id: 'vps-maintenance', label: '4.3 Availability & Maintenance', indent: true },
  { id: 'access-controls', label: '5. Server Access & OS Reinstallations' },
  { id: 'backups', label: '6. Backups & Data Preservation' },
  { id: 'backups-customer', label: '6.1 Independent Backup Duty', indent: true },
  { id: 'backups-addon', label: '6.2 Automated Cloud Backup Add-On', indent: true },
  { id: 'your-content', label: '7. Your Content & Server Data' },
  { id: 'teams', label: '8. Workspaces, Teams & RBAC' },
  { id: 'api', label: '9. REST API v1 & Scoped API Keys' },
  { id: 'acceptable-use', label: '10. Acceptable Use Policy' },
  { id: 'enforcement', label: '11. Monitoring & Enforcement' },
  { id: 'security', label: '12. Security & Compliance' },
  { id: 'security-general', label: '12.1 Shared Responsibility & 2FA', indent: true },
  { id: 'security-pci', label: '12.2 PCI-DSS & Card Data', indent: true },
  { id: 'security-health', label: '12.3 Regulated Health Data', indent: true },
  { id: 'data-protection', label: '13. Data Protection & Privacy' },
  { id: 'dp-role', label: '13.1 Provider Role & DPA', indent: true },
  { id: 'dp-account', label: '13.2 Account & Billing Information', indent: true },
  { id: 'dp-system', label: '13.3 Operational Telemetry', indent: true },
  { id: 'restrictions', label: '14. Usage Restrictions' },
  { id: 'support', label: '15. Support, Orbito AI & Live Chat' },
  { id: 'communications', label: '16. Electronic Communications' },
  { id: 'warranties', label: '17. Representations & Warranties' },
  { id: 'indemnification', label: '18. Indemnification' },
  { id: 'confidentiality', label: '19. Confidentiality & IP Rights' },
  { id: 'billing', label: '20. Payment of Fees & Billing' },
  { id: 'billing-cycles', label: '20.1 USD Pricing & Cycles', indent: true },
  { id: 'billing-payments', label: '20.2 Cards, Taxes & Auto-Renewal', indent: true },
  { id: 'billing-price-changes', label: '20.3 Plan Price Adjustments', indent: true },
  { id: 'billing-trials', label: '20.4 Free Trials', indent: true },
  { id: 'billing-late', label: '20.5 Late Payment & 14-Day Grace', indent: true },
  { id: 'billing-cancel', label: '20.6 Cancellations & Refunds', indent: true },
  { id: 'termination', label: '21. Term, Termination & Deletion' },
  { id: 'disclaimer', label: '22. Disclaimers & Third-Party Software' },
  { id: 'liability', label: '23. Liability, Disputes & General' },
  { id: 'liability-statutory', label: '23.1 Intent & Gross Negligence', indent: true },
  { id: 'liability-cap', label: '23.2 Liability Cap & Exclusions', indent: true },
  { id: 'liability-force-majeure', label: '23.3 Force Majeure', indent: true },
  { id: 'liability-disputes', label: '23.4 Informal Dispute Resolution', indent: true },
  { id: 'liability-changes', label: '23.5 Amendments & Severability', indent: true },
];

export default function TermsAndConditionsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[240px_1fr_240px]">
          {/* Left Legal Navigation Sidebar */}
          <aside className="hidden lg:block print:hidden">
            <div className="sticky top-24 space-y-6 text-xs">
              <div>
                <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#A8B3C5]/80">
                  Legal &amp; Policies
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <Link
                      href="/legal/terms"
                      className="block rounded-md bg-[#3978F6]/10 px-2.5 py-1.5 font-semibold text-[#3978F6] dark:text-[#55A6FF]"
                    >
                      Terms and Conditions
                    </Link>
                  </li>
                  <li>
                    <a
                      href="#acceptable-use"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Acceptable Use Policy
                    </a>
                  </li>
                  <li>
                    <a
                      href="#billing"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Billing &amp; Free Trials
                    </a>
                  </li>
                  <li>
                    <a
                      href="#backups"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Backups &amp; Data Duty
                    </a>
                  </li>
                  <li>
                    <Link
                      href="/legal/privacy"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Privacy Policy
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#A8B3C5]/80">
                  Platform Resources
                </div>
                <ul className="space-y-1.5">
                  <li>
                    <Link
                      href="/vps"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Cloud VPS Overview
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/docs"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Documentation
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/docs/api-reference"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      REST API v1 Reference
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/contact-sales"
                      className="block rounded-md px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
                    >
                      Contact Sales &amp; Legal
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </aside>

          {/* Main Terms Document */}
          <article className="min-w-0 space-y-8 text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
            <header className="space-y-4 border-b border-slate-200 pb-6 dark:border-[#24344B]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                  Legal
                </span>
                <span>/</span>
                <span>Customers</span>
                <span>/</span>
                <span className="text-slate-900 dark:text-white">Terms and Conditions</span>
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Terms and Conditions
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Effective Date: 2019</span>
                <span>·</span>
                <span>23 Sections · {TOC_ITEMS.length} Clauses</span>
                <span>·</span>
                <span>Applies to Database Orbit Cloud VPS &amp; Infrastructure</span>
              </div>

              {/* Mobile quick TOC */}
              <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs lg:hidden dark:border-[#24344B] dark:bg-[#0B1526] print:hidden">
                <summary className="cursor-pointer font-semibold text-slate-900 dark:text-white">
                  On this page ({TOC_ITEMS.length} clauses)
                </summary>
                <nav className="mt-3 grid gap-1 sm:grid-cols-2">
                  {TOC_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`truncate rounded px-1.5 py-1 text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF] ${
                        item.indent ? 'pl-4 text-[11px]' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </details>

              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                Subject to these Terms and Conditions (this &ldquo;<strong>Agreement</strong>&rdquo;),{' '}
                <strong className="text-slate-900 dark:text-white">Database Orbit</strong> (&ldquo;Database
                Orbit,&rdquo; &ldquo;we,&rdquo; &ldquo;us,&rdquo; and/or &ldquo;our&rdquo;) provides access to the
                Database Orbit Cloud VPS hosting platform, websites (including{' '}
                <Link href="/" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  databaseorbit.com
                </Link>
                ), dedicated Linux and licensed Windows Server virtual machines, Automated Cloud Backup add-ons,
                encrypted credential vaults, company workspace &amp; team management, REST API v1, PDF invoicing,
                Orbito AI assistant, and live agent support (collectively, the &ldquo;<strong>Services</strong>&rdquo;).
              </p>

              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                By creating an account, verifying your email address, deploying a Cloud VPS server, enabling an
                Automated Cloud Backup add-on, accepting a team invitation, or otherwise accessing the Services, you
                acknowledge that you have read, understood, and agree to be bound by this Agreement and our{' '}
                <Link href="/legal/privacy" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  Privacy Policy
                </Link>
                . If you are entering into this Agreement on behalf of a company, agency, or other legal entity, you
                represent and warrant that you hold legal authority to bind that entity, in which case &ldquo;you&rdquo;
                or &ldquo;<strong>Customer</strong>&rdquo; refers to that entity.
              </p>

              <div className="rounded-xl border border-amber-300/60 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100">
                <strong>IMPORTANT:</strong> PLEASE REVIEW{' '}
                <a href="#backups" className="font-semibold underline">
                  SECTION 6 (BACKUPS &amp; DATA PRESERVATION)
                </a>
                ,{' '}
                <a href="#disclaimer" className="font-semibold underline">
                  SECTION 22 (DISCLAIMERS)
                </a>
                , AND{' '}
                <a href="#liability" className="font-semibold underline">
                  SECTION 23 (LIMITATION OF LIABILITY &amp; INFORMAL DISPUTE RESOLUTION)
                </a>{' '}
                CAREFULLY. THEY AFFECT YOUR LEGAL RIGHTS, INCLUDING BACKUP OBLIGATIONS, LIABILITY CAPS, AND HOW
                DISPUTES WITH DATABASE ORBIT ARE RESOLVED.
              </div>
            </header>

            {/* 1 */}
            <section id="eligibility" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                1. Age, Eligibility &amp; Account Registration
              </h2>
              <p>
                To register a Database Orbit account or order any Services, you must be at least 16 years old (or the
                minimum age of digital consent in your jurisdiction, if higher) and legally capable of entering into a
                binding contract. You must provide accurate, complete, and current registration details—including your
                legal name or company name, active email address, and billing contact details—and keep that information
                up to date.
              </p>
              <p>
                New accounts must complete mandatory email verification before signing in to the Database Orbit
                console. Each login account is personal to a single natural person and credentials must never be shared
                across multiple individuals; companies needing multi-user access must invite teammates under Section 8.
                You are responsible for safeguarding your password, active login sessions, 2FA recovery codes, and API
                keys, and for all activity conducted through your account or workspace.
              </p>
            </section>

            {/* 2 */}
            <section id="scope" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                2. Scope &amp; Contracting Parties
              </h2>
              <p>
                These Terms and Conditions govern all commercial and consumer orders placed through databaseorbit.com,
                the client dashboard, custom admin-assigned plans, Free Trials, and the REST API v1. Product listings
                displayed on our website constitute an invitation to submit a service order; a binding contract is
                formed only upon server-side confirmation of payment (or activation of an approved Free Trial) and
                initiation of Cloud VPS provisioning.
              </p>
              <p>
                Where a written enterprise order schedule or custom plan specifies commercial terms differing from
                these general clauses, that order schedule governs solely with respect to those specific commercial
                items. Conflicting standard purchase-order terms submitted by the Customer do not become part of this
                Agreement unless expressly accepted in writing by Database Orbit. We reserve the right to decline any
                order or require additional identity verification where fraud risk, incomplete details, or sanctions
                restrictions are detected.
              </p>
            </section>

            {/* 3 */}
            <section id="license" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                3. Limited Use License
              </h2>
              <p>
                During the term of this Agreement and subject to your ongoing compliance and timely payment of
                applicable fees, Database Orbit grants you a limited, revocable, non-exclusive, non-transferable,
                non-sublicensable license to access and use the Services—including the client console, server power
                controls, backup tools, documentation, and REST API v1—solely to deploy, administer, and operate your
                own or authorized organization workloads within the resource allocations of your active plans. All
                rights, title, and interest not expressly granted remain reserved by Database Orbit.
              </p>
            </section>

            {/* 4 */}
            <section id="vps-services" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                4. Dedicated Cloud VPS Services &amp; Provisioning
              </h2>

              <div id="vps-tiers" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  4.1 Compute Tiers, Regions &amp; Operating Systems
                </h3>
                <p>
                  Database Orbit provisions dedicated Cloud VPS instances across published tiers (such as Cloud Core,
                  Cloud Pro, and Cloud Ultra) featuring guaranteed vCPU cores, dedicated RAM, high-speed SSD storage,
                  unmetered network throughput within published port speeds (200 Mbps to 900 Mbps), a dedicated public
                  IPv4 address, and a /64 IPv6 subnet. Supported operating systems include Linux distributions (such as
                  Ubuntu, Debian, Rocky Linux, and AlmaLinux) and licensed Windows Server (2022 and 2025) deployed in
                  available global data center regions. Windows Server pricing includes the applicable Windows Server
                  license fee for the selected tier.
                </p>
              </div>

              <div id="vps-unmanaged" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  4.2 Unmanaged Infrastructure Layer
                </h3>
                <p>
                  Cloud VPS servers are delivered as unmanaged infrastructure. Database Orbit manages physical data
                  center facilities, power, cooling, physical host hardware, hypervisor virtualization, and upstream
                  network-level DDoS protection. Above the hypervisor layer—including operating system configuration,
                  security patching, firewalls, databases, web servers, application code, SSL/TLS certificates, and
                  runtime monitoring—sole administrative responsibility rests with the Customer.
                </p>
              </div>

              <div id="vps-maintenance" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  4.3 Availability, Maintenance &amp; Complimentary Extras
                </h3>
                <p>
                  Database Orbit operates redundant, carrier-neutral data center infrastructure designed for high
                  continuous availability. Planned maintenance, hypervisor upgrades, or network repairs may cause
                  temporary interruptions; where practicable, we provide advance notice via dashboard announcements or
                  email. Emergency maintenance required to mitigate active security risks, hardware faults, or network
                  disruptions may be executed immediately without prior notice. Where optional features or tools are
                  supplied free of charge as complimentary extras, no permanent legal entitlement arises, and we may
                  modify, charge for, or retire them after reasonable notice.
                </p>
              </div>
            </section>

            {/* 5 */}
            <section id="access-controls" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                5. Server Access, Power Controls &amp; OS Reinstallations
              </h2>
              <p>
                Upon successful provisioning, customers receive full administrative credentials for SSH (port 22 on
                Linux) or Remote Desktop / RDP (port 3389 on Windows Server), using your chosen login username
                (defaulting to <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-[#101D30]">admin</code>)
                and password. Initial server credentials are stored encrypted at rest using AES-256-GCM and revealed
                only on demand to authorized workspace roles. We strongly recommend rotating the initial password or
                configuring SSH key authentication immediately after first login.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-slate-900 dark:text-white">Start, Stop &amp; Reboot:</strong> Authorized
                  workspace members can trigger Start, Stop, and Reboot operations from the console or REST API v1.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Stopped Servers Remain Billed:</strong> Powering
                  off (stopping) a Cloud VPS retains its reserved compute allocation, SSD storage, and public IPv4
                  address; accordingly, monthly or annual billing continues until the server is formally canceled.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">OS Reinstallations Wipe Data:</strong> Executing
                  an Operating System Reinstall permanently erases the entire server disk and replaces it with a fresh
                  OS image. You must back up all important data externally before triggering a reinstall.
                </li>
              </ul>
            </section>

            {/* 6 */}
            <section id="backups" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                6. Backups &amp; Data Preservation
              </h2>

              <div id="backups-customer" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  6.1 Customer&apos;s Independent Backup Obligation
                </h3>
                <p>
                  <strong className="text-slate-900 dark:text-white">
                    You are strictly obligated to create, verify, and maintain regular independent off-server backups
                    of all data, configurations, and applications stored on your Cloud VPS instances.
                  </strong>{' '}
                  This requirement applies continuously regardless of whether you enable any optional backup add-on or
                  coordinate backup routines with our support team. Never rely on a single live server disk as your
                  sole copy of critical business or customer data.
                </p>
              </div>

              <div id="backups-addon" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  6.2 Optional Automated Cloud Backup Add-On
                </h3>
                <p>
                  Database Orbit is only obligated to run automated backups where you hold an active paid{' '}
                  <strong className="text-slate-900 dark:text-white">Automated Cloud Backup add-on</strong> ($11.00 USD
                  per month per selected Cloud VPS, purchasable at checkout or anytime from{' '}
                  <Link href="/dashboard/backups" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    Dashboard → Backups
                  </Link>
                  ). The backup add-on renews on a separate monthly billing cycle per server until canceled. Automated
                  backups supplement—and do not replace—your duty to retain independent off-site copies prior to OS
                  reinstallations, migrations, or server cancellations.
                </p>
              </div>
            </section>

            {/* 7 */}
            <section id="your-content" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                7. Your Content &amp; Server Data
              </h2>
              <p>
                You retain full ownership of all applications, files, databases, operating system configurations,
                scripts, media, customer records, and other data that you upload, install, store, or transmit using
                your Cloud VPS instances (&ldquo;<strong>Your Content</strong>&rdquo;).
              </p>
              <p>
                You grant Database Orbit a worldwide, non-exclusive, royalty-free license solely as necessary to host,
                route, store, secure, transmit, troubleshoot (when authorized by you), and—if subscribed—back up Your
                Content strictly to deliver and maintain the Services. Database Orbit does not claim ownership of Your
                Content or sell Your Content to third parties. You bear sole responsibility for the accuracy, legality,
                licensing, and intellectual property clearance of Your Content.
              </p>
            </section>

            {/* 8 */}
            <section id="teams" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                8. Workspaces, Teams &amp; Role-Based Access Control (RBAC)
              </h2>
              <p>
                Database Orbit isolates resources inside company workspaces (&ldquo;Organizations&rdquo;). Workspace
                Owners and Admins can invite teammates via{' '}
                <Link href="/dashboard/team" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  Dashboard → Team
                </Link>
                ; each invited teammate receives a secure email link to set their own personal password at{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-[#101D30]">
                  /auth/accept-invite
                </code>
                . Available workspace roles include:
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#24344B]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-[#24344B] dark:bg-[#0B1526] dark:text-[#A8B3C5]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Role</th>
                      <th className="px-4 py-2.5 font-semibold">Permitted Scope</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">Owner</td>
                      <td className="px-4 py-2.5">Full control over servers, backups, billing, saved cards, API keys, and team membership.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">Admin</td>
                      <td className="px-4 py-2.5">Manage Cloud VPS instances, team invitations, API keys, and support tickets.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">Developer</td>
                      <td className="px-4 py-2.5">View servers, reveal credentials, run Start/Stop/Reboot/Reinstall, and open tickets.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">Billing Manager</td>
                      <td className="px-4 py-2.5">Manage payment cards, inspect billing schedules, and download USD PDF invoices.</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">Viewer</td>
                      <td className="px-4 py-2.5">Read-only visibility into Cloud VPS servers, status, and workspace activity.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                The Organization Owner is solely responsible for assigning least-privilege roles, promptly revoking
                pending invitations or removing departed personnel, and resolving any internal disputes regarding
                workspace ownership or access. All actions taken by authorized team members are audited and legally
                attributed to the Organization.
              </p>
            </section>

            {/* 9 */}
            <section id="api" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                9. REST API v1, Scoped API Keys &amp; Third-Party Software
              </h2>
              <p>
                Authorized workspaces may generate scoped API keys hashed with SHA-256 to automate Cloud VPS workflows
                via our{' '}
                <Link href="/docs/api-reference" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  REST API v1
                </Link>{' '}
                (such as <em>Read Servers</em>, <em>Manage Power &amp; Snapshots</em>, and{' '}
                <em>Read Billing &amp; Invoices</em>). You must store API keys securely, avoid embedding secret keys
                in public repositories or client-side code, respect platform rate limits, and rotate compromised keys
                immediately.
              </p>
              <p>
                You remain responsible for complying with the license terms of all operating systems, control panels,
                open-source packages, and commercial third-party software you install or integrate on your Cloud VPS.
                Except for Windows Server licenses explicitly included in Windows-priced plans, Database Orbit does
                not grant third-party software licenses.
              </p>
            </section>

            {/* 10 */}
            <section id="acceptable-use" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                10. Acceptable Use &amp; Unauthorized Forms of Use
              </h2>
              <p>
                You may use the Services solely for lawful purposes complying with all applicable laws and regulations.
                Unless expressly agreed in writing by Database Orbit, the following activities and content are strictly
                prohibited on or through any Cloud VPS instance, API key, or workspace:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Sending unsolicited bulk email (spam), operating open mail relays, or hosting spam-linked landing pages or lists.</li>
                <li>Operating Internet Relay Chat daemons (IRCd), botnets, command-and-control (C2) servers, malware droppers, ransomware, spyware, or phishing sites.</li>
                <li>Launching or relaying DDoS attacks, DoS floods, unauthorized port scanning, brute-force credential stuffing, network sniffing, or intrusion attempts against any system.</li>
                <li>Hosting pirated software, unlicensed copyrighted media, counterfeit marketplaces, fraudulent financial schemes, child exploitation material, or content inciting violence or unlawful harm.</li>
                <li>Running unauthorized cryptocurrency mining, stress-testing services (&ldquo;booters/stressers&rdquo;), or workloads deliberately exhausting shared physical host I/O, CPU scheduling, or network capacity.</li>
                <li>Misrepresenting sender identities, spoofing IP addresses, tampering with routing announcements, or bypassing usage controls and API throttles.</li>
              </ul>
            </section>

            {/* 11 */}
            <section id="enforcement" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                11. Monitoring, Abuse Handling &amp; Enforcement
              </h2>
              <p>
                Database Orbit has no general obligation to monitor or inspect guest operating system files or Your
                Content. However, we monitor infrastructure-level health, network anomaly telemetry, abuse reports
                (including spam and DDoS notifications), and compliance alerts to protect platform integrity.
              </p>
              <p>
                Upon receiving credible abuse reports, detecting active security threats, or identifying violations of
                Section 10 or Section 14, Database Orbit may immediately filter traffic, isolate or power off an
                offending server, suspend API keys, or suspend/terminate the workspace with an audited reason recorded
                in the platform log. Serious or repeated violations may result in immediate extraordinary termination
                without refund.
              </p>
            </section>

            {/* 12 */}
            <section id="security" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                12. Security, Encryption &amp; Compliance
              </h2>

              <div id="security-general" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  12.1 Shared Responsibility, 2FA &amp; Active Sessions
                </h3>
                <p>
                  Security operates under a shared responsibility model. Database Orbit protects the control plane,
                  AES-256-GCM encrypted credential storage, SHA-256 hashed API keys, and audit logs. You are encouraged
                  to enable Google Authenticator TOTP multi-factor authentication (with 10 single-use recovery codes),
                  review and revoke unfamiliar logins under{' '}
                  <Link href="/dashboard/settings" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    Dashboard → Settings → Active Sessions
                  </Link>
                  , and promptly report any suspected platform vulnerability to{' '}
                  <a href="mailto:support@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    support@databaseorbit.com
                  </a>
                  . Database Orbit is not liable for breaches resulting from weak passwords, leaked API keys, unpatched
                  guest software, or misconfigured server firewalls.
                </p>
              </div>

              <div id="security-pci" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  12.2 PCI-DSS &amp; Payment Card Data
                </h3>
                <p>
                  If applications hosted on your Cloud VPS accept card payments, you must delegate payment capture and
                  processing to a PCI-DSS compliant payment processor. You must never transmit or store raw primary
                  account numbers (PAN), magnetic-stripe data, or CVV/CVC security codes inside support tickets, live
                  chats, API metadata, or unencrypted environment files.
                </p>
              </div>

              <div id="security-health" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  12.3 Regulated Health &amp; High-Risk Data
                </h3>
                <p>
                  Unless covered by a separately executed written agreement expressly authorizing such processing, you
                  may not store, transmit, or process Protected Health Information (PHI) regulated under HIPAA or
                  analogous statutory medical privacy regimes, classified government data, or safety-critical system
                  controls on standard Database Orbit Services.
                </p>
              </div>
            </section>

            {/* 13 */}
            <section id="data-protection" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                13. Data Protection &amp; Privacy
              </h2>

              <div id="dp-role" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  13.1 Database Orbit&apos;s Role &amp; Data Processing Agreement (DPA)
                </h3>
                <p>
                  Database Orbit processes personal data relating to your account, team members, billing records, and
                  support communications strictly in accordance with our{' '}
                  <Link href="/legal/privacy" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    Privacy Policy
                  </Link>
                  . To the extent you store or process third-party personal data inside a Cloud VPS, you act as the
                  independent data controller responsible for providing privacy notices and establishing lawful bases.
                  Business customers requiring a GDPR-aligned Data Processing Agreement (DPA) may request one by
                  contacting{' '}
                  <a href="mailto:support@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    support@databaseorbit.com
                  </a>
                  .
                </p>
              </div>

              <div id="dp-account" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  13.2 Account, Team &amp; Billing Information
                </h3>
                <p>
                  You retain ownership of your profile and organization metadata. We process this information to
                  authenticate sessions, enforce workspace permissions, send transactional emails and billing
                  reminders, prevent fraud, issue PDF invoices, provide support, and satisfy tax and legal record
                  retention obligations.
                </p>
              </div>

              <div id="dp-system" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  13.3 Operational Telemetry &amp; System Data
                </h3>
                <p>
                  Database Orbit collects operational telemetry—such as provisioning timings, API request metrics,
                  service health diagnostics, IP/session geolocation indicators for security protection, and aggregated
                  usage statistics (&ldquo;<strong>System Data</strong>&rdquo;). System Data in aggregated or
                  de-identified form belongs to Database Orbit and may be used to secure, maintain, benchmark, and
                  improve the Services.
                </p>
              </div>
            </section>

            {/* 14 */}
            <section id="restrictions" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                14. Usage Restrictions
              </h2>
              <p>Except as expressly permitted in writing by Database Orbit, you may not:</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Resell, sublicense, rent, lease, or operate the Services as an unauthorized white-label service bureau without a written reseller agreement.</li>
                <li>Reverse engineer, decompile, disassemble, or attempt to extract non-public source code, orchestration logic, or internal APIs of the Database Orbit control plane.</li>
                <li>Probe, vulnerability-scan, load-test, or interfere with Database Orbit&apos;s multi-tenant platform, authentication flows, rate limits, or other customers&apos; instances.</li>
                <li>Remove, obscure, or alter proprietary notices, branding, or copyright statements within the platform or documentation.</li>
                <li>Access or use the Services in breach of applicable export-control laws, trade embargoes, or economic sanctions regulations.</li>
              </ul>
            </section>

            {/* 15 */}
            <section id="support" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                15. Support, Orbito AI Assistant &amp; Live Agent Chat
              </h2>
              <p>
                Database Orbit provides self-service{' '}
                <Link href="/docs" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  Documentation
                </Link>
                , tracked engineering and billing tickets inside{' '}
                <Link href="/dashboard/support" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  Dashboard → Support
                </Link>
                , our automated <strong>Orbito AI</strong> assistant, and live human agent handoff. Visitors without
                an account may request a live agent by providing an active email address for follow-up.
              </p>
              <p>
                Responses generated by Orbito AI are provided for quick informational convenience only and do not
                constitute legal advice, security audits, or binding contractual modifications to published pricing,
                SLAs, or these Terms and Conditions. Because Cloud VPS instances are unmanaged, support covers
                provisioning, connectivity, console access, and billing—not debugging custom application source code
                or third-party software configurations inside your server.
              </p>
            </section>

            {/* 16 */}
            <section id="communications" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                16. Electronic Communications &amp; Billing Notifications
              </h2>
              <p>
                By maintaining a Database Orbit account, you consent to receive transactional and legal communications
                electronically via your registered email address, organization billing email, in-app notifications, and
                website notices. These include email verification links, password resets, team invitations, server
                provisioning notices, security alerts, official PDF invoice receipts, and automated upcoming billing
                reminders sent{' '}
                <strong className="text-slate-900 dark:text-white">
                  7 days, 4 days, 2 days, and 24 hours before each scheduled Next Billing Date
                </strong>{' '}
                to every active email address in your Organization Team. You agree to keep all team and billing email
                addresses accurate and monitored.
              </p>
            </section>

            {/* 17 */}
            <section id="warranties" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                17. Representations and Warranties
              </h2>
              <p>
                You represent and warrant that: (a) you possess full legal right, authority, and licenses required to
                enter into this Agreement and deploy Your Content; (b) Your Content and your use of the Services do not
                infringe any third-party intellectual property, privacy, contractual, or publicity right; (c) you will
                comply with all laws applicable to your hosted applications and business operations; and (d) neither
                you nor your organization is located in a comprehensively sanctioned jurisdiction or listed on any
                applicable restricted-party list.
              </p>
            </section>

            {/* 18 */}
            <section id="indemnification" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                18. Indemnification
              </h2>
              <p>
                You agree to defend, indemnify, and hold harmless Database Orbit and its owners, officers, directors,
                employees, contractors, and affiliates from and against any third-party claims, regulatory fines,
                damages, liabilities, losses, and reasonable legal fees arising out of or relating to: (a) Your
                Content or any website, software, or service hosted on your Cloud VPS instances; (b) your breach of
                this Agreement (including Section 10 Acceptable Use) or violation of applicable law; (c) IP abuse,
                spam, or security attacks originating from your servers; or (d) any dispute between you and your own
                end users, team members, or third-party vendors.
              </p>
            </section>

            {/* 19 */}
            <section id="confidentiality" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                19. Confidentiality; Proprietary Rights &amp; Feedback
              </h2>
              <p>
                Any non-public technical, security, pricing, custom-plan, or roadmap information disclosed by Database
                Orbit must be kept confidential for five (5) years using at least reasonable care, excluding information
                that becomes lawfully public without breach or is independently developed without access to our
                confidential materials.
              </p>
              <p>
                Database Orbit retains exclusive ownership of the Services, control plane, dashboard UI, brand assets,
                trademarks, and documentation. If you submit feature suggestions, enhancement requests, or feedback,
                you grant Database Orbit a perpetual, irrevocable, worldwide, royalty-free license to use and
                incorporate that feedback without restriction or compensation.
              </p>
            </section>

            {/* 20 */}
            <section id="billing" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                20. Payment of Fees, Billing Cycles &amp; Free Trials
              </h2>

              <div id="billing-cycles" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.1 USD Pricing &amp; Billing Cycles
                </h3>
                <p>
                  All Database Orbit Cloud VPS plans, optional Automated Cloud Backup add-ons ($11.00 USD/month per
                  server), and custom workspace plans are quoted and billed exclusively in United States Dollars (USD)
                  with zero setup fees. Servers may be purchased on a <strong>Monthly</strong> cycle or an{' '}
                  <strong>Annual (12× Monthly Rate)</strong> cycle selected during checkout. Windows Server rates
                  differ from Linux rates to reflect included Windows Server licensing costs.
                </p>
              </div>

              <div id="billing-payments" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.2 Encrypted Card Payments, Taxes &amp; Auto-Renewal
                </h3>
                <p>
                  Payments are due in advance and processed exclusively through PCI-DSS encrypted hosted card checkout.
                  Database Orbit stores only tokenized payment references and masked card metadata (brand, expiry,
                  last 4 digits)—never raw PANs or CVVs. Fees are exclusive of any applicable sales tax, VAT, GST, or
                  withholding taxes, which remain the Customer&apos;s responsibility where legally applicable. Active
                  servers, backup add-ons, and recurring custom subscriptions renew automatically on their scheduled
                  Next Billing Date using your default saved card unless canceled beforehand. Official itemized PDF
                  invoices are generated automatically upon settled payment, emailed to your billing address, and
                  archived in{' '}
                  <Link href="/dashboard/invoices" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    Dashboard → Invoices
                  </Link>
                  .
                </p>
              </div>

              <div id="billing-price-changes" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.3 Plan Price Adjustments
                </h3>
                <p>
                  Database Orbit may update published Cloud VPS or add-on pricing to reflect licensing, hardware,
                  energy, or operational cost changes. Updated catalog rates take effect for new orders and on the
                  next subsequent renewal cycle of existing active subscriptions; upcoming billing reminder emails
                  reflect the rate applicable to that renewal.
                </p>
              </div>

              <div id="billing-trials" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.4 Free Trials &amp; Complimentary Access
                </h3>
                <p>
                  Database Orbit administration may assign complimentary Free Trial windows with defined start and end
                  dates. During the $0.00 trial window, no invoice is generated for the trial period itself. Where a
                  Cloud VPS server is attached to a Free Trial, the server automatically converts to its stated
                  recurring USD rate on the trial end date using your default saved payment card so service stays
                  online without interruption. Cancel anytime before the trial end date to prevent the first charge.
                </p>
              </div>

              <div id="billing-late" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.5 Late Payment, Suspension &amp; 14-Day Grace Period
                </h3>
                <p>
                  If a renewal charge or post-trial conversion fails—or if no valid saved card is on file when a
                  billing cycle comes due—Database Orbit sends payment-failure alerts to your organization and retries
                  charging according to our dunning schedule. Continued non-payment results in service suspension
                  (powering off the Cloud VPS). Suspended unpaid servers remain recoverable during a{' '}
                  <strong className="text-slate-900 dark:text-white">14-day grace period</strong> upon updating your
                  payment card in Payment Settings. If the balance remains unpaid after 14 days of suspension, the
                  server and all associated data will be permanently terminated without further obligation.
                </p>
              </div>

              <div id="billing-cancel" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  20.6 Cancelling Subscriptions &amp; Refund Policy
                </h3>
                <p>
                  Cancellations for any Cloud VPS server, Automated Cloud Backup add-on, or custom plan must be
                  submitted through the Database Orbit console before the end of the current billing period.
                  Cancellations take effect at the end of the active paid billing period (or Free Trial end date)—backdating
                  cancellations is not permitted, and services remain usable until the period expires. Fees paid for
                  provisioned server periods and consumed billing cycles are non-refundable except where required by
                  mandatory consumer law. Where applicable statutory consumer law provides a 14-day right of
                  withdrawal, that right may extinguish once immediate VPS provisioning begins at the consumer&apos;s
                  explicit request.
                </p>
              </div>
            </section>

            {/* 21 */}
            <section id="termination" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                21. Term, Termination &amp; Permanent Data Deletion
              </h2>
              <p>
                This Agreement remains in force for as long as you maintain an account or active Cloud VPS / add-on
                subscription. You may cancel individual services or request account closure after your final active
                service has ended. Database Orbit may suspend or terminate this Agreement or any individual service:
                (a) upon 30 days&apos; notice for convenience (with a pro-rata refund of any prepaid unused period);
                (b) upon 10 days&apos; notice of a material breach left uncured (or after the 14-day unpaid suspension
                grace period under Section 20.5); or (c) immediately without prior notice for severe abuse, security
                threats, fraud, sanctions violations, or binding legal requirements.
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">
                  Consequences of Termination — Permanent Deletion:
                </strong>{' '}
                Upon cancellation or termination taking effect, your license to use the terminated service ends
                immediately, any unpaid balances remain payable, and the Cloud VPS instance—including its disk storage,
                public IPv4/IPv6 addresses, snapshots, and any attached Automated Cloud Backups—is{' '}
                <strong className="text-slate-900 dark:text-white">permanently and irreversibly deleted</strong>.
                Sections relating to backup duties, ownership, fees, indemnification, confidentiality, disclaimers,
                limitation of liability, and dispute resolution survive termination.
              </p>
            </section>

            {/* 22 */}
            <section id="disclaimer" className="scroll-mt-24 space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                22. Disclaimer &amp; Third-Party Services
              </h2>
              <p className="font-mono text-xs leading-relaxed uppercase tracking-tight text-slate-800 dark:text-slate-200">
                EXCEPT WHERE EXPRESSLY SET FORTH IN A WRITTEN AGREEMENT, THE SERVICES ARE PROVIDED ON AN &ldquo;AS
                IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; BASIS WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS,
                IMPLIED, STATUTORY, OR OTHERWISE, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
                PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT, OR UNINTERRUPTED, ERROR-FREE, OR COMPLETELY SECURE
                OPERATION.
              </p>
              <p>
                Our platform interfaces with external infrastructure and third-party services—including payment card
                processors, email delivery networks, operating system package repositories, and customer-installed
                software (&ldquo;<strong>Third-Party Services</strong>&rdquo;). Your use of Third-Party Services is
                governed by those providers&apos; respective terms, and Database Orbit does not warrant or assume
                liability for third-party outages, upstream software defects, or external policy changes.
              </p>
            </section>

            {/* 23 */}
            <section id="liability" className="scroll-mt-24 space-y-4">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                23. Limitation of Liability, Force Majeure &amp; General Terms
              </h2>

              <div id="liability-statutory" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  23.1 Intent, Gross Negligence &amp; Essential Duties
                </h3>
                <p>
                  Nothing in this Agreement excludes or limits liability that cannot legally be excluded—including
                  damages caused by willful intent, gross negligence, fraud, or culpable injury to life, body, or
                  health. In cases of simple negligence, Database Orbit is liable solely for breach of core contractual
                  obligations indispensable to fulfilling this Agreement, limited to foreseeable, typical damages.
                </p>
              </div>

              <div id="liability-cap" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  23.2 Liability Cap &amp; Excluded Damages
                </h3>
                <p className="font-mono text-xs leading-relaxed uppercase tracking-tight text-slate-800 dark:text-slate-200">
                  TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT WILL DATABASE ORBIT OR ITS OWNERS,
                  AFFILIATES, EMPLOYEES, OR SUPPLIERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL,
                  EXEMPLARY, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, GOODWILL, BUSINESS INTERRUPTION,
                  OR DATA (INCLUDING DATA LOSS RESULTING FROM ABSENCE OF INDEPENDENT CUSTOMER BACKUPS), EVEN IF ADVISED
                  OF THE POSSIBILITY OF SUCH DAMAGES. EXCEPT FOR LIABILITY THAT CANNOT BE EXCLUDED BY LAW, DATABASE
                  ORBIT&apos;S TOTAL AGGREGATE LIABILITY ARISING OUT OF OR RELATING TO THIS AGREEMENT OR THE SERVICES
                  WILL NOT EXCEED THE GREATER OF ONE HUNDRED U.S. DOLLARS ($100.00 USD) OR THE TOTAL FEES ACTUALLY PAID
                  BY YOU TO DATABASE ORBIT DURING THE SIX (6) MONTHS IMMEDIATELY PRECEDING THE EVENT GIVING RISE TO
                  THE CLAIM.
                </p>
                <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                  Some jurisdictions do not permit exclusion of certain warranties or limitation of incidental or
                  consequential damages; in such jurisdictions, our liability is limited to the maximum extent allowed
                  by applicable law.
                </p>
              </div>

              <div id="liability-force-majeure" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  23.3 Force Majeure
                </h3>
                <p>
                  Neither party is liable for delays or failures to perform (excluding payment obligations) caused by
                  events beyond reasonable control, including natural disasters, utility or grid failures, subsea or
                  backbone fiber cuts, upstream network outages, labor disputes, pandemics, war, government orders, or
                  large-scale cyberattacks exceeding commercially reasonable mitigations.
                </p>
              </div>

              <div id="liability-disputes" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  23.4 Informal Dispute Resolution First
                </h3>
                <p>
                  Before initiating any formal legal proceeding, arbitration, or regulatory claim, both parties agree
                  to attempt in good faith to resolve the dispute informally for at least sixty (60) days by sending
                  written notice describing the claim, affected account/server ID, and requested resolution to{' '}
                  <a href="mailto:support@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    support@databaseorbit.com
                  </a>
                  .
                </p>
              </div>

              <div id="liability-changes" className="scroll-mt-24 space-y-2">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  23.5 Amendments, Severability &amp; Entire Agreement
                </h3>
                <p>
                  We may update these Terms and Conditions periodically to reflect new Cloud VPS features, security
                  practices, or regulatory changes. Material changes affecting existing customers will be communicated
                  via email, dashboard notices, or updates on this page. Continued use of the Services after updated
                  Terms take effect constitutes acceptance; if you disagree, your sole remedy is to cancel affected
                  services and stop using the platform.
                </p>
                <p>
                  If any provision of this Agreement is found invalid or unenforceable by a court of competent
                  jurisdiction, the remaining provisions continue in full force and effect. Failure to enforce any
                  right is not a waiver of that right. This Agreement, together with our Privacy Policy and any
                  applicable written order schedule, constitutes the entire agreement between you and Database Orbit
                  regarding the Services.
                </p>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs dark:border-[#24344B] dark:bg-[#0B1526]">
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <ShieldCheck className="h-4 w-4 text-[#3978F6]" />
                    <span>Database Orbit — Legal, Billing &amp; Support Contacts</span>
                  </div>
                  <div className="mt-2.5 grid gap-2 text-slate-600 sm:grid-cols-2 dark:text-[#A8B3C5]">
                    <div>
                      <span className="text-slate-400">Billing &amp; Invoices: </span>
                      <a href="mailto:billing@databaseorbit.com" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                        billing@databaseorbit.com
                      </a>
                    </div>
                    <div>
                      <span className="text-slate-400">Support, Security &amp; DPA: </span>
                      <a href="mailto:support@databaseorbit.com" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                        support@databaseorbit.com
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Previous / Next navigation cards */}
            <nav
              aria-label="Legal page navigation"
              className="grid gap-3 border-t border-slate-200 pt-8 sm:grid-cols-2 dark:border-[#24344B] print:hidden"
            >
              <Link
                href="/"
                className="group rounded-xl border border-slate-200 p-4 transition-colors hover:border-[#3978F6] dark:border-[#24344B] dark:hover:border-[#55A6FF]"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                  <span>Previous</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">Home</div>
              </Link>
              <Link
                href="/legal/privacy"
                className="group rounded-xl border border-slate-200 p-4 text-right transition-colors hover:border-[#3978F6] dark:border-[#24344B] dark:hover:border-[#55A6FF]"
              >
                <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">Privacy Policy</div>
              </Link>
            </nav>
          </article>

          {/* Right Sticky "On This Page" Sidebar */}
          <aside className="hidden lg:block print:hidden">
            <div className="sticky top-24 space-y-4">
              <div className="max-h-[calc(100vh-12rem)] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-[#24344B] dark:bg-[#0B1526]">
                <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  On this page
                </div>
                <nav aria-label="Terms and Conditions table of contents" className="space-y-1 text-[11px]">
                  {TOC_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={`block rounded px-1.5 py-1 leading-snug text-slate-600 transition-colors hover:bg-white hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-[#55A6FF] ${
                        item.indent ? 'pl-4 text-[10.5px] opacity-90' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </div>
              <PrintTermsButton />
            </div>
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
