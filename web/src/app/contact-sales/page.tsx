'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Select, Textarea, useToast } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';
import { apiRequest } from '../../lib/api-client';

export default function ContactSalesPage() {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [teamSize, setTeamSize] = useState('10-50');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/contact-sales', {
        method: 'POST',
        body: { name, email, company, teamSize, message },
      });
      setSubmitted(true);
      notify({ tone: 'success', title: 'Inquiry submitted', description: 'Our enterprise solutions team will follow up shortly.' });
    } catch (err) {
      notify({ tone: 'error', title: 'Submission failed', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <Badge tone="blue">Contact Sales</Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Plan Your Cloud VPS Deployment
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
              Discuss custom Linux or Windows Cloud VPS specifications, multi-server fleet pricing, team governance, and
              custom USD billing agreements.
            </p>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs space-y-2 dark:border-[#24344B] dark:bg-[#101D30]">
              <div className="font-semibold text-slate-900 dark:text-white">What to include</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-[#A8B3C5]">
                <li>Target operating systems (Ubuntu, Debian, Rocky, AlmaLinux, or Windows Server 2022/2025)</li>
                <li>Desired CPU cores, RAM, SSD storage, and preferred data center regions</li>
                <li>Team size and security or compliance requirements</li>
              </ul>
            </div>
          </div>

          <div className="md:col-span-7">
            <Card>
              <CardContent>
                {submitted ? (
                  <div className="py-10 text-center space-y-3">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Inquiry Received</h2>
                    <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                      Your message has been logged in Database Orbit’s sales queue. Our team will respond via email.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Full name</label>
                        <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Morgan" />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Work email</label>
                        <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@company.com" />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Company</label>
                        <Input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corporation" />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Engineering team size</label>
                        <Select value={teamSize} onChange={(e) => setTeamSize(e.target.value)}>
                          <option value="1-10">1–10 engineers</option>
                          <option value="10-50">10–50 engineers</option>
                          <option value="50-250">50–250 engineers</option>
                          <option value="250+">250+ engineers</option>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Infrastructure requirements</label>
                      <Textarea
                        required
                        minLength={10}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Describe your workloads, providers, regions and timeline…"
                      />
                    </div>

                    <Button type="submit" loading={submitting} className="w-full">
                      Submit Sales Inquiry
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
