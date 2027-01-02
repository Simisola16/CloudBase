import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '../../../components/public-shell';

export const metadata: Metadata = {
  title: 'Terms and Conditions | Database Orbit',
  description:
    'General Terms and Conditions governing Database Orbit Cloud VPS hosting, billing, backups, acceptable use, cancellations, data protection, and liability.',
};

const SECTIONS = [
  { id: 'scope', title: '1. Scope & Contracting Parties' },
  { id: 'contract', title: '2. Formation of Contract & Provisioning' },
  { id: 'services', title: '3. Services, Availability & Maintenance' },
  { id: 'customer-obligations', title: '4. Customer Obligations & Root Administration' },
  { id: 'backups', title: '5. Backups & Data Preservation' },
  { id: 'billing', title: '6. Pricing, Payment & Automatic Renewals' },
  { id: 'trials', title: '7. Free Trials & Complimentary Services' },
  { id: 'late-payment', title: '8. Late Payment, Suspension & Termination for Non-Payment' },
  { id: 'acceptable-use', title: '9. Acceptable Use & Unauthorized Forms of Use' },
  { id: 'cancellation', title: '10. Contract Term, Cancellation & Data Deletion' },
  { id: 'data-protection', title: '11. Data Protection & Privacy' },
  { id: 'liability', title: '12. Liability, Limitations & Force Majeure' },
  { id: 'changes', title: '13. Amendments, Severability & Contact' },
];

export default function TermsAndConditionsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
          {/* Sticky Table of Contents */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-[#24344B] dark:bg-[#0B1526]">
              <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                On This Page
              </div>
              <nav aria-label="Terms and Conditions sections" className="space-y-1.5 text-xs">
                {SECTIONS.map((s) => (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    className="block rounded px-2 py-1 text-slate-600 transition-colors hover:bg-white hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-[#55A6FF]"
                  >
                    {s.title}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          {/* Main Legal Document */}
          <article className="space-y-8 text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
            <header className="space-y-3 border-b border-slate-200 pb-6 dark:border-[#24344B]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                General Terms &amp; Conditions
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Terms and Conditions
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Effective Date: 2019</span>
                <span>·</span>
                <span>Applies to all Database Orbit Cloud VPS &amp; Infrastructure Services</span>
              </div>
              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                These General Terms and Conditions govern your access to and use of the Database Orbit control plane,
                API, Cloud VPS servers, Automated Cloud Backup add-ons, and related hosting services provided via{' '}
                <Link href="/" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  databaseorbit.com
                </Link>
                . By creating an account, deploying a server, or clicking to accept these terms, you agree to be bound
                by them.
              </p>
            </header>

            <section id="scope" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                1. Scope &amp; Contracting Parties
              </h2>
              <p>
                These Terms and Conditions apply to the business relationship between Database Orbit (&ldquo;Provider,&rdquo;
                &ldquo;we,&rdquo; &ldquo;us&rdquo;) and any individual consumer or business organization (&ldquo;Customer,&rdquo;
                &ldquo;you&rdquo;) registering an account or ordering infrastructure services through our website,
                client console, or REST API.
              </p>
              <p>
                Specific order terms displayed at checkout, custom enterprise agreements, or written plan schedules
                take precedence over general provisions where explicitly stated. Conflicting general terms supplied by
                the Customer do not become part of the contract unless agreed to in writing by Database Orbit.
              </p>
            </section>

            <section id="contract" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                2. Formation of Contract &amp; Provisioning
              </h2>
              <p>
                Product listings on our website constitute an invitation to submit a service order. A binding contract
                is formed upon our confirmation of your order, verification of payment (or activation of an approved
                Free Trial), and initiation of resource provisioning for your workspace.
              </p>
              <p>
                Account registration requires a valid, verified email address. We reserve the right to decline orders
                or require additional verification where incomplete details, suspected fraud, or sanctions restrictions
                are identified.
              </p>
            </section>

            <section id="services" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                3. Services, Availability &amp; Maintenance
              </h2>
              <p>
                Database Orbit provides unmanaged Linux and Windows Server Cloud VPS instances, compute capacity,
                network connectivity, optional Automated Cloud Backups, and a centralized web/API management console
                across supported global data center regions.
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-slate-900 dark:text-white">Physical &amp; Hypervisor Layer:</strong> We
                  manage data center facilities, power, physical host hardware, virtualization platforms, and upstream
                  network-level DDoS protection.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Maintenance Windows:</strong> Planned maintenance
                  and security upgrades may temporarily interrupt connectivity or console access; we aim to provide
                  advance notice for scheduled interruptions. Emergency maintenance to protect network integrity or
                  hardware stability may be performed immediately.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Complimentary Extras:</strong> Where optional
                  utilities or promotional features are offered free of charge, no permanent legal entitlement arises.
                  We may modify, charge for, or discontinue free supplementary features with reasonable advance notice.
                </li>
              </ul>
            </section>

            <section id="customer-obligations" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                4. Customer Obligations &amp; Root Administration
              </h2>
              <p>
                Because Cloud VPS servers are unmanaged and provide full administrative privileges (SSH root/admin
                access on Linux and Administrator RDP access on Windows Server), you bear exclusive responsibility for
                everything running above the hypervisor layer. You agree to:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Configure, patch, harden, and regularly update operating systems, firewalls, applications, and
                  software installed on your servers.
                </li>
                <li>
                  Keep account contact information, billing email addresses, and organization team membership records
                  accurate and up to date.
                </li>
                <li>
                  Protect all passwords, SSH keys, scoped API keys, and encrypted access credentials. We strongly
                  recommend enabling multi-factor authentication (2FA) and rotating initial server passwords after
                  first login.
                </li>
                <li>
                  Accept responsibility for all actions taken through your workspace, including actions by invited
                  team members assigned under role-based access control (RBAC).
                </li>
              </ul>
            </section>

            <section id="backups" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                5. Backups &amp; Data Preservation
              </h2>
              <p>
                <strong className="text-slate-900 dark:text-white">
                  You are strictly responsible for maintaining regular, independent, off-server backups of all data
                  stored on your Cloud VPS instances.
                </strong>{' '}
                This obligation applies even when optional backup features are enabled or coordinated through the
                console.
              </p>
              <p>
                Database Orbit is obligated to perform managed backups only where expressly stipulated in an active
                paid add-on description (such as the optional Automated Cloud Backup add-on at $11.00 USD/month per
                server). Always create and verify an external backup before initiating an operating system reinstall,
                disk change, server restart, or cancellation.
              </p>
            </section>

            <section id="billing" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                6. Pricing, Payment &amp; Automatic Renewals
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-slate-900 dark:text-white">Currency &amp; Billing Cycles:</strong> All fees
                  are quoted and settled in United States Dollars (USD) in advance for the chosen billing period
                  (Monthly or Annual, calculated as 12× the monthly rate unless stated otherwise).
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Encrypted Card Payments:</strong> Payments are
                  processed via encrypted hosted card checkout. Database Orbit stores only tokenized payment
                  references and masked card metadata (brand, expiry, last 4 digits) — never raw card numbers or CVVs.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Automatic Renewal:</strong> Unless canceled prior
                  to the end of the current period or configured otherwise in server settings, active servers and
                  backup add-ons automatically renew on their next billing date using your saved default payment card.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Upcoming Billing Notices &amp; Invoices:</strong>{' '}
                  All active email addresses in your organization team receive automated email reminders at 7 days,
                  4 days, 2 days, and 24 hours before each scheduled billing date. Itemized PDF invoices are issued
                  upon settled payment and archived in{' '}
                  <Link href="/dashboard/invoices" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                    Dashboard → Invoices
                  </Link>
                  .
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Plan Price Adjustments:</strong> Updated plan
                  rates published in the Database Orbit catalog apply to subsequent renewal cycles and new deployments.
                </li>
              </ul>
            </section>

            <section id="trials" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                7. Free Trials &amp; Complimentary Services
              </h2>
              <p>
                Database Orbit may grant complimentary Free Trial periods with specified start and end dates. No
                invoice is generated for the $0.00 trial period itself.
              </p>
              <p>
                Where a Cloud VPS server is provisioned under a Free Trial, the server automatically converts to the
                stated recurring USD rate on the trial end date using your default saved payment card so service
                continues without interruption. You may cancel the server at any time before the trial ends to avoid
                being billed. If no valid payment card is available when a trial ends, the server may be suspended in
                accordance with Section 8.
              </p>
            </section>

            <section id="late-payment" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                8. Late Payment, Suspension &amp; Termination for Non-Payment
              </h2>
              <p>
                Stopped servers retain dedicated IP addresses, disk storage, and compute allocations; therefore,
                recurring billing continues while a server is powered off until it is canceled.
              </p>
              <p>
                If an automatic renewal or post-trial charge fails, we will notify your organization and retry payment.
                Continued non-payment may result in service suspension (powering off the virtual server) with an
                audited reason. Suspended unpaid servers remain recoverable for a{' '}
                <strong className="text-slate-900 dark:text-white">14-day grace period</strong> upon updating your
                payment method in Payment Settings; if unpaid after 14 days, the server and all associated data will be
                permanently terminated.
              </p>
            </section>

            <section id="acceptable-use" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                9. Acceptable Use &amp; Unauthorized Forms of Use
              </h2>
              <p>
                Services may only be used for lawful purposes that comply with all applicable local, national, and
                international laws. Unless expressly authorized in writing, the following activities and content are
                strictly prohibited:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Sending unsolicited bulk email (spam), operating open mail relays, or hosting sites linked to spam
                  campaigns.
                </li>
                <li>
                  Operating IRC daemons (IRCd), botnets, command-and-control servers, malware distribution nodes, or
                  phishing infrastructure.
                </li>
                <li>
                  Conducting denial-of-service (DDoS) attacks, unauthorized port scanning, credential stuffing, or
                  intrusion attempts against any network or third-party system.
                </li>
                <li>
                  Hosting pirated software, unlicensed copyrighted material, fraud schemes, or unlawful content.
                </li>
                <li>
                  Deliberately exhausting shared host resources or interfering with platform stability and other
                  customers&apos; workloads.
                </li>
              </ul>
              <p>
                In cases of clear abuse, security threat, or legal obligation, Database Orbit may immediately block
                offending traffic, suspend affected servers or accounts with an audited reason, or exercise
                extraordinary termination without prior refund.
              </p>
            </section>

            <section id="cancellation" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                10. Contract Term, Cancellation &amp; Data Deletion
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-slate-900 dark:text-white">Renewal &amp; Notice:</strong> Each Cloud VPS and
                  backup subscription runs for the selected initial term (Monthly or Annual) and automatically extends
                  for an equivalent term unless canceled before the end of the current billing period.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">How to Cancel:</strong> Cancellations must be
                  submitted directly inside the Database Orbit Console under the specific server or backup settings
                  (or via authenticated support request when authorized).
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Effective Date:</strong> Scheduled cancellations
                  take effect at the end of the current paid billing period. Backdating cancellations is not permitted,
                  and fees already paid for active periods are non-refundable except where required by applicable law.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Permanent Data Deletion:</strong> Canceling or
                  terminating a Cloud VPS permanently deletes the virtual machine, attached storage, IP address,
                  snapshots, and associated backups. Data cannot be recovered after termination.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Consumer Right of Withdrawal:</strong> Where
                  mandatory consumer protection law grants a statutory 14-day withdrawal period, that right may expire
                  once immediate provisioning and performance of the service have begun with the consumer&apos;s explicit
                  consent.
                </li>
              </ul>
            </section>

            <section id="data-protection" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                11. Data Protection &amp; Privacy
              </h2>
              <p>
                Database Orbit processes account, billing, and operational telemetry data in accordance with our{' '}
                <Link href="/legal/privacy" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  Privacy Policy
                </Link>{' '}
                and applicable data protection regulations. Passwords, API keys, and stored server credentials are
                protected with modern encryption and hashing controls.
              </p>
              <p>
                Business customers who process third-party personal data on Database Orbit infrastructure remain the
                data controller for that content and may request a Data Processing Agreement (DPA) by contacting{' '}
                <a href="mailto:support@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                  support@databaseorbit.com
                </a>
                .
              </p>
            </section>

            <section id="liability" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                12. Liability, Limitations &amp; Force Majeure
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-slate-900 dark:text-white">Intent &amp; Gross Negligence:</strong> Database
                  Orbit is liable under applicable statutory law for damages caused by willful intent, gross
                  negligence, or injury to life, body, or health.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Core Contractual Duties:</strong> In cases of
                  simple negligence, liability arises only for breach of essential contractual obligations necessary
                  to fulfill the agreement, and is limited to foreseeable, typical contract-specific damages.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Exclusions:</strong> To the maximum extent
                  permitted by law, we are not liable for indirect, incidental, or consequential losses, loss of
                  profits, third-party claims arising from Customer content, or data loss attributable to the
                  Customer&apos;s failure to maintain independent backups.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Force Majeure:</strong> Events beyond our
                  reasonable control — including natural disasters, utility outages, backbone fiber cuts, labor
                  disputes, cyberattacks exceeding commercially reasonable mitigations, or government orders — release
                  us from performance obligations for the duration of the disruption.
                </li>
              </ul>
            </section>

            <section id="changes" className="scroll-mt-24 space-y-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                13. Amendments, Severability &amp; Contact
              </h2>
              <p>
                Database Orbit may amend these Terms and Conditions to reflect legal, security, or service updates,
                providing advance notice for material changes affecting existing customers. Continued use of the
                services after updated terms take effect constitutes acceptance.
              </p>
              <p>
                If any individual provision of these Terms and Conditions is held invalid or unenforceable, the
                remaining provisions shall continue in full force and effect.
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-[#24344B] dark:bg-[#0B1526]">
                <div className="font-semibold text-slate-900 dark:text-white">Database Orbit Legal &amp; Billing Contact</div>
                <div className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-slate-600 dark:text-[#A8B3C5]">
                  <span>
                    Billing:{' '}
                    <a href="mailto:billing@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                      billing@databaseorbit.com
                    </a>
                  </span>
                  <span>
                    Support &amp; DPA Requests:{' '}
                    <a href="mailto:support@databaseorbit.com" className="text-[#3978F6] hover:underline dark:text-[#55A6FF]">
                      support@databaseorbit.com
                    </a>
                  </span>
                </div>
              </div>
            </section>
          </article>
        </div>
      </div>
    </PublicShell>
  );
}
