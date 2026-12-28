import React from 'react';
import Link from 'next/link';
import { BookOpen, Code2, FileCode2, Shield, Terminal } from 'lucide-react';
import { Badge, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

const CAPABILITY_ROWS = [
  ['Dedicated Public IPv4 & /64 IPv6', 'Included', 'Included'],
  ['Remote Access Protocol', 'SSH (Port 22)', 'Windows RDP (Port 3389)'],
  ['Custom Username & Password at Deploy', 'Yes (Default: administrator)', 'Yes (Default: administrator)'],
  ['Self-Service Start / Stop / Reboot', 'Yes (Console & API)', 'Yes (Console & API)'],
  ['Clean OS Reinstall Anytime', 'Ubuntu, Debian, Rocky, Alma', 'Windows Server 2022 & 2025'],
  ['Unmetered Network Port Speeds', '200 Mbps – 900 Mbps', '200 Mbps – 900 Mbps'],
  ['Automated Cloud Backups (Optional)', '$1.00/mo per VPS', '$1.00/mo per VPS'],
  ['Billing Cycles & PDF Invoices', 'Monthly or Annual (×12) USD', 'Monthly or Annual (×12) USD (License Included)'],
];

export default function ResourcesPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-3xl space-y-3">
          <Badge tone="blue">Developer Resources</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Cloud VPS Guides, REST API Specs &amp; OS Matrix
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
            Everything engineers and IT teams need to deploy, connect to, and automate Linux &amp; Windows Cloud VPS servers on Database Orbit.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/docs/getting-started', icon: Terminal, title: 'VPS Quickstart Guide', desc: 'Create your workspace, deploy your first Cloud VPS, and connect via SSH or RDP.' },
            { href: '/docs/api-reference', icon: Code2, title: 'REST API Reference', desc: 'Live /v1/vps endpoints, API key permissions, and error handling.' },
            { href: '/docs/api-examples', icon: FileCode2, title: 'API Automation Examples', desc: 'Copy-ready workflows in cURL, TypeScript, JavaScript, and Python.' },
            { href: '/docs/billing-and-invoices', icon: BookOpen, title: 'Backups, Billing & Security', desc: 'Automated $1/mo backups, saved cards, PDF invoices, 2FA, and team invites.' },
          ].map((item) => (
            <Link key={item.title} href={item.href}>
              <Card className="h-full transition-colors hover:border-[#3978F6]">
                <CardContent className="space-y-3">
                  <item.icon className="h-5 w-5 text-[#3978F6] dark:text-[#55A6FF]" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h2>
                  <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">{item.desc}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Linux vs. Windows Cloud VPS Capability Matrix</h2>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Compare included networking, remote access, lifecycle controls, and licensing across Linux and Windows Server tiers.
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-[#24344B] dark:bg-[#0C1728] dark:text-[#A8B3C5]">
                <tr>
                  <th className="px-4 py-3 font-medium">Capability</th>
                  <th className="px-4 py-3 font-medium">Linux Cloud VPS</th>
                  <th className="px-4 py-3 font-medium">Windows Server Cloud VPS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                {CAPABILITY_ROWS.map((row) => (
                  <tr key={row[0]}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{row[0]}</td>
                    {row.slice(1).map((cell, i) => (
                      <td key={i} className="px-4 py-3 text-slate-600 dark:text-[#A8B3C5]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Card>
          <CardContent className="flex items-start gap-3 text-xs text-slate-600 dark:text-[#A8B3C5]">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#3978F6]" />
            <div className="space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">Shared Security &amp; Operational Responsibility</div>
              <p>
                Database Orbit manages automated server provisioning, network routing, encrypted credential vaulting,
                billing, and control-plane power/reinstall operations. Customers retain full root/Administrator control
                over their operating system, installed applications, firewall rules, and guest-level backups.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
