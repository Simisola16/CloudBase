'use client';

import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { cn } from './cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-[#3978F6] text-white hover:bg-[#2B66DE] border border-[#3978F6] shadow-sm',
  secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-[#16263E] dark:text-white dark:hover:bg-[#1E3250] border border-slate-200 dark:border-[#24344B]',
  outline: 'bg-transparent text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#101D30] border border-slate-300 dark:border-[#24344B]',
  ghost: 'bg-transparent text-slate-700 hover:bg-slate-100 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white border border-transparent',
  danger: 'bg-red-600 text-white hover:bg-red-700 border border-red-600 shadow-sm',
};

const BUTTON_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', loading, disabled, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#08111F] disabled:opacity-50 disabled:pointer-events-none',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'blue' | 'green' | 'amber' | 'red';
}

const BADGE_TONES: Record<NonNullable<BadgeProps['tone']>, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#16263E] dark:text-[#A8B3C5] dark:border-[#24344B]',
  blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-[#3978F6]/15 dark:text-[#55A6FF] dark:border-[#3978F6]/30',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30',
  amber: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  red: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30',
};

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        BADGE_TONES[tone],
        className,
      )}
      {...props}
    />
  );
}

const STATUS_TONE: Record<string, BadgeProps['tone']> = {
  ACTIVE: 'green',
  HEALTHY: 'green',
  AVAILABLE: 'green',
  OPERATIONAL: 'green',
  COMPLETED: 'green',
  PAID: 'green',
  SUCCEEDED: 'green',
  RESOLVED: 'green',
  RECONCILED: 'green',
  FINALIZED: 'green',
  PROVISIONING: 'blue',
  QUEUED: 'blue',
  PENDING: 'blue',
  IN_PROGRESS: 'blue',
  UPDATING: 'blue',
  TRIALING: 'blue',
  OPEN: 'blue',
  DEGRADED: 'amber',
  DEGRADED_PERFORMANCE: 'amber',
  PARTIAL_OUTAGE: 'amber',
  PAST_DUE: 'amber',
  SUSPENDED: 'amber',
  AWAITING_CREDENTIALS: 'amber',
  UNCONFIGURED: 'neutral',
  NOT_CONFIGURED: 'neutral',
  DISABLED: 'neutral',
  ESTIMATED: 'neutral',
  CLOSED: 'neutral',
  CANCELED: 'neutral',
  DRAFT: 'neutral',
  FAILED: 'red',
  OUTAGE: 'red',
  MAJOR_OUTAGE: 'red',
  UNHEALTHY: 'red',
  DELETING: 'red',
  UNCOLLECTIBLE: 'red',
  DISPUTED: 'red',
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const tone = STATUS_TONE[status] ?? 'neutral';
  const dotColor =
    tone === 'green'
      ? 'bg-emerald-500'
      : tone === 'blue'
        ? 'bg-[#3978F6]'
        : tone === 'amber'
          ? 'bg-amber-500'
          : tone === 'red'
            ? 'bg-red-500'
            : 'bg-slate-400';
  return (
    <Badge tone={tone} className={className}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dotColor)} />
      {label ?? status.replace(/_/g, ' ')}
    </Badge>
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-5 py-4 border-b border-slate-200 dark:border-[#24344B]', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-sm font-semibold text-slate-900 dark:text-white', className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

const INPUT_BASE =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none focus:ring-2 focus:ring-[#3978F6]/20 dark:border-[#24344B] dark:bg-[#08111F] dark:text-white dark:placeholder:text-[#6B7C96] disabled:opacity-50';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(INPUT_BASE, className)} {...props} />;
});

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, ...props },
  ref,
) {
  return <select ref={ref} className={cn(INPUT_BASE, className)} {...props} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(INPUT_BASE, 'min-h-[96px]', className)} {...props} />;
});

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded bg-slate-200 dark:bg-[#192B45]', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-[#24344B] px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-[#16263E] dark:text-[#A8B3C5]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
      <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-[#A8B3C5]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
      <div className="flex-1 text-sm">
        <div className="font-medium text-red-900 dark:text-red-300">{title}</div>
        <p className="mt-0.5 text-xs text-red-700 dark:text-red-300/80">{message}</p>
        {onRetry && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-[#24344B]', className)}>
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors',
              isActive
                ? 'border-[#3978F6] text-[#3978F6] dark:text-[#55A6FF]'
                : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-[#16263E]">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
