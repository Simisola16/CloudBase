'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, StatusBadge, useToast } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminPricingPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [plans, setPlans] = useState<any[]>([]);
  const [edits, setEdits] = useState<Record<string, { monthlyUsd: string; discount: string }>>({});

  const load = async () => {
    if (!isAdmin) return;
    try {
      const data = await apiRequest<any[]>('/admin/plans');
      setPlans(data);
      const map: Record<string, { monthlyUsd: string; discount: string }> = {};
      for (const p of data) {
        map[p.code] = {
          monthlyUsd: p.monthlyPriceCents !== null ? String(p.monthlyPriceCents / 100) : '',
          discount: String(p.annualDiscountPercent ?? 0),
        };
      }
      setEdits(map);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load plans', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const savePlan = async (plan: any) => {
    const ed = edits[plan.code];
    try {
      await apiRequest(`/admin/plans/${plan.code}`, {
        method: 'PATCH',
        body: {
          monthlyPriceCents: plan.isCustomPricing ? null : Math.round(Number(ed.monthlyUsd) * 100),
          annualDiscountPercent: Number(ed.discount) || 0,
        },
      });
      notify({ tone: 'success', title: `${plan.name} plan updated`, description: 'Live public pricing page reflects this change immediately.' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Pricing &amp; Plan Management (USD)</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Edit retail subscription prices, annual discounts and plan status. Changes propagate live to /pricing and Flutterwave USD checkout.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan.code}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{plan.name}</CardTitle>
                <StatusBadge status={plan.isActive ? 'ACTIVE' : 'DISABLED'} />
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="text-slate-500">
                  Current: {plan.monthlyPriceCents !== null ? `${formatUsd(plan.monthlyPriceCents)}/mo` : 'Custom Enterprise'}
                </div>
                {!plan.isCustomPricing && (
                  <>
                    <div>
                      <label className="mb-1 block text-slate-500">Monthly Price (USD)</label>
                      <Input
                        type="number"
                        step="1"
                        value={edits[plan.code]?.monthlyUsd ?? ''}
                        onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], monthlyUsd: e.target.value } }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-500">Annual Discount (%)</label>
                      <Input
                        type="number"
                        min="0"
                        max="60"
                        value={edits[plan.code]?.discount ?? '0'}
                        onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], discount: e.target.value } }))}
                      />
                    </div>
                    <Button size="sm" onClick={() => savePlan(plan)}>Save Pricing</Button>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
