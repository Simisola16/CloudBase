import React from 'react';
import { PublicShell } from '../../../components/public-shell';

export default function TermsOfServicePage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="text-xs text-slate-500">Effective Date: 2019</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">1. Scope of Platform Services</h2>
          <p>
            Database Orbit provides an automated Cloud VPS hosting and infrastructure control plane for provisioning,
            operating, and billing dedicated Linux and Windows Server virtual machines across global data center regions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">2. Billing, Renewals &amp; USD Pricing</h2>
          <p>
            All Database Orbit Cloud VPS tiers and custom plans are priced and billed in United States Dollars (USD).
            Servers renew monthly on their scheduled renewal date when auto-renewal is enabled unless canceled prior to
            the end of the current billing period.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">3. Server Administration &amp; Backups</h2>
          <p>
            Customers receive full root (Linux) or Administrator (Windows) access to their Cloud VPS instances and are
            responsible for operating system updates, application security, and maintaining independent backups prior to
            reinstalling an operating system or canceling a server.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">4. Account Security &amp; Acceptable Use</h2>
          <p>
            Customers are responsible for securing user credentials, enabling multi-factor authentication, managing
            organization roles and protecting scoped API keys. Accounts violating security or acceptable use policies
            may be suspended with an audited reason.
          </p>
        </section>
      </article>
    </PublicShell>
  );
}
