/**
 * Shared TypeScript contracts + tiny helpers for the Database Orbit VPS hosting feature.
 * These mirror the JSON returned by the backend `/v1/vps*` and `/v1/admin/vps*` endpoints.
 * (The backend wraps responses in the standard envelope; `apiRequest` already unwraps `data`.)
 */

export type VpsStatus =
  | 'PENDING_PAYMENT'
  | 'PROVISIONING'
  | 'ACTIVE'
  | 'STOPPED'
  | 'REINSTALLING'
  | 'SUSPENDED'
  | 'CANCELED'
  | 'FAILED';

export type VpsOsFamily = 'LINUX' | 'WINDOWS';

export interface VpsPlanDto {
  code: string;
  name: string;
  description: string | null;
  vcpu: number;
  ramMb: number;
  diskGb: number;
  /** Included monthly bandwidth in GB. */
  bandwidthGb: number;
  /** Linux price in USD cents per month. */
  monthlyPriceCents: number;
  /** Windows price in USD cents per month. `null` means Windows is not offered on this plan. */
  windowsMonthlyPriceCents: number | null;
  highlights: string[];
}

export interface VpsOsDto {
  code: string;
  name: string;
  family: VpsOsFamily;
  description?: string | null;
}

export interface VpsRegionDto {
  code: string;
  name: string;
  country: string;
  continent: string;
}

export interface VpsCatalogDto {
  /** `false` until the platform owner configures the VPS infrastructure API key. */
  configured: boolean;
  plans: VpsPlanDto[];
  operatingSystems: VpsOsDto[];
  regions: VpsRegionDto[];
}

export interface VpsInstanceDto {
  id: string;
  organizationId: string;
  label: string;
  hostname: string;
  status: VpsStatus;
  statusMessage: string | null;
  plan: { code: string; name: string; vcpu: number; ramMb: number; diskGb: number; bandwidthGb: number };
  os: { code: string; name: string; family: VpsOsFamily };
  region: { code: string; name: string };
  mainIp: string | null;
  adminUsername: string | null;
  /** 22 (SSH) for Linux, 3389 (RDP) for Windows. */
  connectPort: number;
  priceCents: number;
  interval: 'MONTHLY';
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  autoRenew: boolean;
  cancelAtPeriodEnd: boolean;
  pastDueSince: string | null;
  suspendedAt: string | null;
  lastChargeError: string | null;
  createdAt: string;
}

export interface VpsCredentialsDto {
  host: string | null;
  port: number;
  username: string;
  password: string | null;
  protocol: 'SSH' | 'RDP';
  /** e.g. `ssh root@203.0.113.10` (Linux) or `203.0.113.10:3389` (Windows RDP). */
  connectCommand: string;
}

export interface VpsCheckoutResultDto {
  verified?: boolean;
  requiresAction?: boolean;
  payerActionUrl?: string;
  orderId: string;
  captureId?: string;
  amountCents: number;
  cardBrand?: string | null;
  cardLastDigits?: string | null;
  autoChargeReady?: boolean;
  autoRenew?: boolean;
  vps?: VpsInstanceDto;
}

/* ───────────────────────────── Admin DTOs ───────────────────────────── */

export interface VpsAdminInstanceDto extends VpsInstanceDto {
  organization: { id: string; name: string };
  owner: { name: string | null; email: string } | null;
  contaboInstanceId: string | null;
  estimatedCostCents: number;
  paidAmountCents: number;
  provisionAttempts: number;
}

export interface ContaboPackagePreset {
  productId: string;
  label: string;
  vcpu: number;
  ramMb: number;
  diskGb: number;
  bandwidthGb: number;
}

export const CONTABO_PACKAGE_PRESETS: ContaboPackagePreset[] = [
  { productId: 'V153', label: 'Cloud VPS 4', vcpu: 4, ramMb: 8192, diskGb: 100, bandwidthGb: 200 },
  { productId: 'V154', label: 'Cloud VPS 6', vcpu: 6, ramMb: 12288, diskGb: 200, bandwidthGb: 300 },
  { productId: 'V155', label: 'Cloud VPS 8', vcpu: 8, ramMb: 24576, diskGb: 300, bandwidthGb: 500 },
  { productId: 'V156', label: 'Cloud VPS 12', vcpu: 12, ramMb: 49152, diskGb: 400, bandwidthGb: 750 },
  { productId: 'V157', label: 'Cloud VPS 16', vcpu: 16, ramMb: 65536, diskGb: 500, bandwidthGb: 900 },
  { productId: 'V158', label: 'Cloud VPS 18', vcpu: 18, ramMb: 98304, diskGb: 600, bandwidthGb: 1000 },
];

export function findContaboPreset(productIdOrSlug: string | null | undefined): ContaboPackagePreset | undefined {
  if (!productIdOrSlug) return undefined;
  const upper = productIdOrSlug.trim().toUpperCase();
  return CONTABO_PACKAGE_PRESETS.find((p) => p.productId === upper);
}

export interface VpsAdminPlanDto extends VpsPlanDto {
  id: string;
  /** Contabo Cloud VPS productId (e.g. V153–V158). Admin-only. */
  contaboProductId: string;
  /** Admin-only allocated upstream specs (never shown on customer storefront/pricing). */
  allocatedVcpu?: number | null;
  allocatedRamMb?: number | null;
  allocatedDiskGb?: number | null;
  allocatedBandwidthGb?: number | null;
  allocationNote?: string | null;
  estimatedCostCents: number;
  estimatedWindowsCostCents: number | null;
  isActive: boolean;
  isPublic: boolean;
  sortOrder: number;
  liveInstanceCount: number;
}

export interface VpsAdminOverviewDto {
  contabo: {
    configured: boolean;
    status: 'HEALTHY' | 'UNCONFIGURED' | 'ERROR';
    balanceCents: number | null;
    pendingChargesCents: number | null;
    accountName: string | null;
    error: string | null;
    checkedAt: string;
  };
  counts: {
    active: number;
    provisioning: number;
    stopped: number;
    suspended: number;
    failed: number;
    pendingPayment: number;
  };
  monthlyRecurringCents: number;
  estimatedMonthlyCostCents: number;
}

/* ───────────────────────────── Helpers ───────────────────────────── */

export function formatRam(ramMb: number): string {
  return ramMb >= 1024 ? `${Math.round((ramMb / 1024) * 10) / 10} GB` : `${ramMb} MB`;
}

export function formatStorage(gb: number): string {
  return `${gb.toLocaleString('en-US')} GB`;
}

/**
 * Formats VPS network bandwidth cleanly:
 * - Values <= 1000 represent port speed in Mbps (e.g. 200 Mbps, 500 Mbps, 900 Mbps).
 * - Larger values represent monthly transfer caps in GB/TB.
 */
export function formatBandwidth(value: number): string {
  if (value <= 1000) return `${value} Mbps`;
  return value >= 1000 ? `${Math.round((value / 1000) * 10) / 10} TB/mo` : `${value} GB/mo`;
}

export function planSpecLine(p: { vcpu: number; ramMb: number; diskGb: number }): string {
  return `${p.vcpu} CPU Cores · ${formatRam(p.ramMb)} RAM · ${formatStorage(p.diskGb)} SSD`;
}

export const VPS_STATUS_LABEL: Record<VpsStatus, string> = {
  PENDING_PAYMENT: 'Awaiting Payment',
  PROVISIONING: 'Deploying',
  ACTIVE: 'Running',
  STOPPED: 'Stopped',
  REINSTALLING: 'Reinstalling',
  SUSPENDED: 'Suspended',
  CANCELED: 'Terminated',
  FAILED: 'Failed',
};

export type VpsTone = 'blue' | 'green' | 'amber' | 'red' | 'neutral';

export const VPS_STATUS_TONE: Record<VpsStatus, VpsTone> = {
  PENDING_PAYMENT: 'amber',
  PROVISIONING: 'blue',
  ACTIVE: 'green',
  STOPPED: 'neutral',
  REINSTALLING: 'blue',
  SUSPENDED: 'red',
  CANCELED: 'neutral',
  FAILED: 'red',
};

/** True while the instance is mid-transition and the UI should poll for updates. */
export function isVpsTransitioning(status: VpsStatus): boolean {
  return status === 'PROVISIONING' || status === 'REINSTALLING';
}
