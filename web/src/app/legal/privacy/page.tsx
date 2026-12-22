import React from 'react';
import { PublicShell } from '../../../components/public-shell';

export default function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-xs text-slate-500">Effective Date: {new Date().getFullYear()}</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">1. Information We Collect</h2>
          <p>
            Database Orbit collects account registration details (name, email address, hashed password), organization
            membership metadata, billing references managed via our PCI-compliant payment processor, support correspondence and operational audit logs
            (IP address, user agent, request IDs) required to operate the control plane securely.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">2. Separation of Control Plane &amp; External Data Plane</h2>
          <p>
            Customer application data stored inside databases or object buckets resides in the external infrastructure
            provider selected by the customer (such as MongoDB Atlas, Supabase, Amazon RDS or Cloudflare R2). Database Orbit
            does not inspect application records stored in customer databases.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">3. Payment &amp; Credential Security</h2>
          <p>
            Database Orbit never stores raw payment card numbers. Payment processing and card storage are handled exclusively
            by our PCI-DSS compliant payment processor. Provider integration credentials and MFA secrets are encrypted at rest using AES-256-GCM and are
            never exposed to browser clients or application logs.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">4. Retention &amp; Access Controls</h2>
          <p>
            Audit logs, billing ledgers and invoices are retained to satisfy operational, security and financial
            reconciliation obligations. Access to customer metadata is strictly governed by tenant isolation and
            role-based access control.
          </p>
        </section>
      </article>
    </PublicShell>
  );
}
