/**
 * ADMIN-ONLY Contabo Cloud VPS / Cloud VPS Plus / Storage VPS / Cloud VDS catalog
 * & wholesale cost estimator.
 * IMPORTANT: Never import this file into any public or customer-facing page or component
 * so customer bundles stay 100% white-label.
 */

export type ContaboPackageFamily =
  | 'CLOUD_VPS'
  | 'CLOUD_VPS_PLUS'
  | 'STORAGE_VPS'
  | 'CLOUD_VDS';

export interface ContaboPackagePreset {
  productId: string;
  family: ContaboPackageFamily;
  label: string;
  vcpu: number;
  ramMb: number;
  diskGb: number;
  storageType: 'SSD' | 'NVMe';
  bandwidthGb: number;
  /** Contabo baseline Linux monthly wholesale price in USD cents (EU data center). */
  linuxEuMonthlyCents: number;
  /** Contabo Linux monthly wholesale price in USD cents (US data centers, incl. regional fee). */
  linuxUsMonthlyCents: number;
  /** Estimated monthly Windows Server license add-on in USD cents for this core tier. */
  windowsLicenseAddonCents: number;
  /** Contabo total Windows Server monthly wholesale price in USD cents (EU data center). */
  windowsEuMonthlyCents: number;
  /** Contabo total Windows Server monthly wholesale price in USD cents (US data center). */
  windowsUsMonthlyCents: number;
}

export const CONTABO_FAMILY_LABELS: Record<ContaboPackageFamily, string> = {
  CLOUD_VPS: 'Cloud VPS (Standard SSD)',
  CLOUD_VPS_PLUS: 'Cloud VPS Plus (AMD EPYC · NVMe)',
  STORAGE_VPS: 'Storage VPS (High-Capacity SSD)',
  CLOUD_VDS: 'Cloud VDS (Dedicated Cores · NVMe)',
};

export const CONTABO_FAMILY_ORDER: ContaboPackageFamily[] = [
  'CLOUD_VPS',
  'CLOUD_VPS_PLUS',
  'STORAGE_VPS',
  'CLOUD_VDS',
];

export const CONTABO_PACKAGE_PRESETS: ContaboPackagePreset[] = [
  // ── Cloud VPS (Standard SSD) ──
  {
    productId: 'V153',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 4',
    vcpu: 4,
    ramMb: 8192,
    diskGb: 100,
    storageType: 'SSD',
    bandwidthGb: 200,
    linuxEuMonthlyCents: 893,
    linuxUsMonthlyCents: 1143,
    windowsLicenseAddonCents: 960,
    windowsEuMonthlyCents: 1853,
    windowsUsMonthlyCents: 2103,
  },
  {
    productId: 'V154',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 6',
    vcpu: 6,
    ramMb: 12288,
    diskGb: 200,
    storageType: 'SSD',
    bandwidthGb: 300,
    linuxEuMonthlyCents: 1246,
    linuxUsMonthlyCents: 1496,
    windowsLicenseAddonCents: 2040,
    windowsEuMonthlyCents: 3286,
    windowsUsMonthlyCents: 3536,
  },
  {
    productId: 'V155',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 8',
    vcpu: 8,
    ramMb: 24576,
    diskGb: 300,
    storageType: 'SSD',
    bandwidthGb: 500,
    linuxEuMonthlyCents: 1524,
    linuxUsMonthlyCents: 1929,
    windowsLicenseAddonCents: 3360,
    windowsEuMonthlyCents: 4884,
    windowsUsMonthlyCents: 5289,
  },
  {
    productId: 'V156',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 12',
    vcpu: 12,
    ramMb: 49152,
    diskGb: 400,
    storageType: 'SSD',
    bandwidthGb: 750,
    linuxEuMonthlyCents: 2592,
    linuxUsMonthlyCents: 3312,
    windowsLicenseAddonCents: 4800,
    windowsEuMonthlyCents: 7392,
    windowsUsMonthlyCents: 8112,
  },
  {
    productId: 'V157',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 16',
    vcpu: 16,
    ramMb: 65536,
    diskGb: 500,
    storageType: 'SSD',
    bandwidthGb: 900,
    linuxEuMonthlyCents: 3840,
    linuxUsMonthlyCents: 4900,
    windowsLicenseAddonCents: 6400,
    windowsEuMonthlyCents: 10240,
    windowsUsMonthlyCents: 11300,
  },
  {
    productId: 'V158',
    family: 'CLOUD_VPS',
    label: 'Cloud VPS 18',
    vcpu: 18,
    ramMb: 98304,
    diskGb: 600,
    storageType: 'SSD',
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 4680,
    linuxUsMonthlyCents: 6080,
    windowsLicenseAddonCents: 7200,
    windowsEuMonthlyCents: 11880,
    windowsUsMonthlyCents: 13280,
  },

  // ── Cloud VPS Plus (AMD EPYC · NVMe) ──
  {
    productId: 'V159',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 4',
    vcpu: 4,
    ramMb: 8192,
    diskGb: 150,
    storageType: 'NVMe',
    bandwidthGb: 200,
    linuxEuMonthlyCents: 1300,
    linuxUsMonthlyCents: 1550,
    windowsLicenseAddonCents: 960,
    windowsEuMonthlyCents: 2260,
    windowsUsMonthlyCents: 2510,
  },
  {
    productId: 'V160',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 6',
    vcpu: 6,
    ramMb: 12288,
    diskGb: 300,
    storageType: 'NVMe',
    bandwidthGb: 300,
    linuxEuMonthlyCents: 1840,
    linuxUsMonthlyCents: 2090,
    windowsLicenseAddonCents: 2040,
    windowsEuMonthlyCents: 3880,
    windowsUsMonthlyCents: 4130,
  },
  {
    productId: 'V161',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 8',
    vcpu: 8,
    ramMb: 24576,
    diskGb: 450,
    storageType: 'NVMe',
    bandwidthGb: 500,
    linuxEuMonthlyCents: 3360,
    linuxUsMonthlyCents: 3765,
    windowsLicenseAddonCents: 3360,
    windowsEuMonthlyCents: 6720,
    windowsUsMonthlyCents: 7125,
  },
  {
    productId: 'V162',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 12',
    vcpu: 12,
    ramMb: 49152,
    diskGb: 600,
    storageType: 'NVMe',
    bandwidthGb: 750,
    linuxEuMonthlyCents: 5680,
    linuxUsMonthlyCents: 6400,
    windowsLicenseAddonCents: 4800,
    windowsEuMonthlyCents: 10480,
    windowsUsMonthlyCents: 11200,
  },
  {
    productId: 'V163',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 16',
    vcpu: 16,
    ramMb: 65536,
    diskGb: 750,
    storageType: 'NVMe',
    bandwidthGb: 900,
    linuxEuMonthlyCents: 7600,
    linuxUsMonthlyCents: 8660,
    windowsLicenseAddonCents: 6400,
    windowsEuMonthlyCents: 14000,
    windowsUsMonthlyCents: 15060,
  },
  {
    productId: 'V164',
    family: 'CLOUD_VPS_PLUS',
    label: 'Cloud VPS Plus 18',
    vcpu: 18,
    ramMb: 98304,
    diskGb: 900,
    storageType: 'NVMe',
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 9520,
    linuxUsMonthlyCents: 10920,
    windowsLicenseAddonCents: 7200,
    windowsEuMonthlyCents: 16720,
    windowsUsMonthlyCents: 18120,
  },

  // ── Storage VPS (High-Capacity SSD) ──
  {
    productId: 'V93',
    family: 'STORAGE_VPS',
    label: 'VPS 10 Storage',
    vcpu: 2,
    ramMb: 4096,
    diskGb: 300,
    storageType: 'SSD',
    bandwidthGb: 200,
    linuxEuMonthlyCents: 693,
    linuxUsMonthlyCents: 893,
    windowsLicenseAddonCents: 960,
    windowsEuMonthlyCents: 1653,
    windowsUsMonthlyCents: 1853,
  },
  {
    productId: 'V96',
    family: 'STORAGE_VPS',
    label: 'VPS 20 Storage',
    vcpu: 3,
    ramMb: 8192,
    diskGb: 400,
    storageType: 'SSD',
    bandwidthGb: 200,
    linuxEuMonthlyCents: 846,
    linuxUsMonthlyCents: 1046,
    windowsLicenseAddonCents: 960,
    windowsEuMonthlyCents: 1806,
    windowsUsMonthlyCents: 2006,
  },
  {
    productId: 'V99',
    family: 'STORAGE_VPS',
    label: 'VPS 30 Storage',
    vcpu: 6,
    ramMb: 18432,
    diskGb: 1000,
    storageType: 'SSD',
    bandwidthGb: 300,
    linuxEuMonthlyCents: 1581,
    linuxUsMonthlyCents: 1881,
    windowsLicenseAddonCents: 2040,
    windowsEuMonthlyCents: 3621,
    windowsUsMonthlyCents: 3921,
  },
  {
    productId: 'V102',
    family: 'STORAGE_VPS',
    label: 'VPS 40 Storage',
    vcpu: 8,
    ramMb: 30720,
    diskGb: 1200,
    storageType: 'SSD',
    bandwidthGb: 500,
    linuxEuMonthlyCents: 2592,
    linuxUsMonthlyCents: 2992,
    windowsLicenseAddonCents: 3360,
    windowsEuMonthlyCents: 5952,
    windowsUsMonthlyCents: 6352,
  },
  {
    productId: 'V105',
    family: 'STORAGE_VPS',
    label: 'VPS 50 Storage',
    vcpu: 14,
    ramMb: 51200,
    diskGb: 1400,
    storageType: 'SSD',
    bandwidthGb: 750,
    linuxEuMonthlyCents: 3840,
    linuxUsMonthlyCents: 4440,
    windowsLicenseAddonCents: 5600,
    windowsEuMonthlyCents: 9440,
    windowsUsMonthlyCents: 10040,
  },

  // ── Cloud VDS (Dedicated Physical Cores · NVMe) ──
  {
    productId: 'V8',
    family: 'CLOUD_VDS',
    label: 'VDS S',
    vcpu: 6,
    ramMb: 24576,
    diskGb: 180,
    storageType: 'NVMe',
    bandwidthGb: 500,
    linuxEuMonthlyCents: 5200,
    linuxUsMonthlyCents: 5800,
    windowsLicenseAddonCents: 6100,
    windowsEuMonthlyCents: 11300,
    windowsUsMonthlyCents: 11900,
  },
  {
    productId: 'V9',
    family: 'CLOUD_VDS',
    label: 'VDS M',
    vcpu: 8,
    ramMb: 32768,
    diskGb: 240,
    storageType: 'NVMe',
    bandwidthGb: 500,
    linuxEuMonthlyCents: 6520,
    linuxUsMonthlyCents: 7220,
    windowsLicenseAddonCents: 6100,
    windowsEuMonthlyCents: 12620,
    windowsUsMonthlyCents: 13320,
  },
  {
    productId: 'V10',
    family: 'CLOUD_VDS',
    label: 'VDS L',
    vcpu: 12,
    ramMb: 49152,
    diskGb: 360,
    storageType: 'NVMe',
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 9200,
    linuxUsMonthlyCents: 10100,
    windowsLicenseAddonCents: 6100,
    windowsEuMonthlyCents: 15300,
    windowsUsMonthlyCents: 16200,
  },
  {
    productId: 'V11',
    family: 'CLOUD_VDS',
    label: 'VDS XL',
    vcpu: 16,
    ramMb: 65536,
    diskGb: 480,
    storageType: 'NVMe',
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 12400,
    linuxUsMonthlyCents: 13600,
    windowsLicenseAddonCents: 6100,
    windowsEuMonthlyCents: 18500,
    windowsUsMonthlyCents: 19700,
  },
  {
    productId: 'V16',
    family: 'CLOUD_VDS',
    label: 'VDS XXL',
    vcpu: 24,
    ramMb: 98304,
    diskGb: 720,
    storageType: 'NVMe',
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 18160,
    linuxUsMonthlyCents: 19660,
    windowsLicenseAddonCents: 6100,
    windowsEuMonthlyCents: 24260,
    windowsUsMonthlyCents: 25760,
  },
];

export function findContaboPreset(productIdOrSlug: string | null | undefined): ContaboPackagePreset | undefined {
  if (!productIdOrSlug) return undefined;
  const upper = productIdOrSlug.trim().toUpperCase();
  return CONTABO_PACKAGE_PRESETS.find((p) => p.productId === upper);
}

/**
 * Finds the lowest-cost Contabo package that satisfies the given allocated hardware specs,
 * prioritizing standard Cloud VPS / Storage VPS tiers over pricier VDS unless dedicated cores are required.
 */
export function recommendContaboPresetForSpecs(specs: {
  vcpu?: number | null;
  ramGb?: number | null;
  diskGb?: number | null;
}): ContaboPackagePreset {
  const vcpu = Number(specs.vcpu) || 0;
  const ramMb = (Number(specs.ramGb) || 0) * 1024;
  const diskGb = Number(specs.diskGb) || 0;

  const sortedByCost = [...CONTABO_PACKAGE_PRESETS].sort(
    (a, b) => a.linuxEuMonthlyCents - b.linuxEuMonthlyCents,
  );

  const exactFit = sortedByCost.find(
    (p) => p.vcpu >= vcpu && p.ramMb >= ramMb && p.diskGb >= diskGb,
  );
  if (exactFit) return exactFit;

  const byCpuAndRam = sortedByCost.find((p) => p.vcpu >= vcpu && p.ramMb >= ramMb);
  if (byCpuAndRam) return byCpuAndRam;

  const byCpu = sortedByCost.find((p) => p.vcpu >= vcpu);
  return byCpu ?? CONTABO_PACKAGE_PRESETS.find((p) => p.productId === 'V158') ?? CONTABO_PACKAGE_PRESETS[0];
}

export function centsToUsdInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
