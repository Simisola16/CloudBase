import React from 'react';
import { PublicShell } from '../../../components/public-shell';

export default function TermsOfServicePage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Terms of Service</h1>
        <p className="text-xs text-slate-500">Effective Date: {new Date().getFullYear()}</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">1. Scope of Platform Services</h2>
          <p>
            Database Orbit provides a multi-provider control plane for provisioning, monitoring and managing database and
            object storage resources hosted on third-party infrastructure providers. Database Orbit does not claim ownership
            of underlying third-party cloud facilities.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">2. Billing, Subscriptions &amp; USD Pricing</h2>
          <p>
            All Database Orbit plans and overage rates are priced and billed in United States Dollars (USD). Subscriptions
            renew automatically according to the selected monthly or annual billing interval unless canceled prior to
            renewal. Estimated usage charges are displayed separately from finalized invoice charges.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">3. Backups &amp; Disaster Recovery</h2>
          <p>
            Backup capabilities depend on the selected provider and infrastructure tier. Database Orbit records backup
            requests and restoration events only after provider confirmation. Customers remain responsible for verifying
            backup policies and testing disaster recovery procedures for their workloads.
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
