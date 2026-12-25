/**
 * ADMIN-ONLY Contabo Cloud VPS catalog & wholesale cost estimator.
 * IMPORTANT: Never import this file into any public or customer-facing page or component
 * so customer bundles stay 100% white-label.
 */

export interface ContaboPackagePreset {
  productId: string;
  label: string;
  vcpu: number;
  ramMb: number;
  diskGb: number;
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

export const CONTABO_PACKAGE_PRESETS: ContaboPackagePreset[] = [
  {
    productId: 'V153',
    label: 'Cloud VPS 4',
    vcpu: 4,
    ramMb: 8192,
    diskGb: 100,
    bandwidthGb: 200,
    linuxEuMonthlyCents: 893,
    linuxUsMonthlyCents: 1143,
    windowsLicenseAddonCents: 960,
    windowsEuMonthlyCents: 1853,
    windowsUsMonthlyCents: 2103,
  },
  {
    productId: 'V154',
    label: 'Cloud VPS 6',
    vcpu: 6,
    ramMb: 12288,
    diskGb: 200,
    bandwidthGb: 300,
    linuxEuMonthlyCents: 1246,
    linuxUsMonthlyCents: 1496,
    windowsLicenseAddonCents: 2040,
    windowsEuMonthlyCents: 3286,
    windowsUsMonthlyCents: 3536,
  },
  {
    productId: 'V155',
    label: 'Cloud VPS 8',
    vcpu: 8,
    ramMb: 24576,
    diskGb: 300,
    bandwidthGb: 500,
    linuxEuMonthlyCents: 1524,
    linuxUsMonthlyCents: 1929,
    windowsLicenseAddonCents: 3360,
    windowsEuMonthlyCents: 4884,
    windowsUsMonthlyCents: 5289,
  },
  {
    productId: 'V156',
    label: 'Cloud VPS 12',
    vcpu: 12,
    ramMb: 49152,
    diskGb: 400,
    bandwidthGb: 750,
    linuxEuMonthlyCents: 2592,
    linuxUsMonthlyCents: 3312,
    windowsLicenseAddonCents: 4800,
    windowsEuMonthlyCents: 7392,
    windowsUsMonthlyCents: 8112,
  },
  {
    productId: 'V157',
    label: 'Cloud VPS 16',
    vcpu: 16,
    ramMb: 65536,
    diskGb: 500,
    bandwidthGb: 900,
    linuxEuMonthlyCents: 3840,
    linuxUsMonthlyCents: 4900,
    windowsLicenseAddonCents: 6400,
    windowsEuMonthlyCents: 10240,
    windowsUsMonthlyCents: 11300,
  },
  {
    productId: 'V158',
    label: 'Cloud VPS 18',
    vcpu: 18,
    ramMb: 98304,
    diskGb: 600,
    bandwidthGb: 1000,
    linuxEuMonthlyCents: 4680,
    linuxUsMonthlyCents: 6080,
    windowsLicenseAddonCents: 7200,
    windowsEuMonthlyCents: 11880,
    windowsUsMonthlyCents: 13280,
  },
];

export function findContaboPreset(productIdOrSlug: string | null | undefined): ContaboPackagePreset | undefined {
  if (!productIdOrSlug) return undefined;
  const upper = productIdOrSlug.trim().toUpperCase();
  return CONTABO_PACKAGE_PRESETS.find((p) => p.productId === upper);
}

/**
 * Finds the smallest Contabo package that satisfies the given allocated hardware specs
 * (falling back to the flagship tier if custom specs exceed Cloud VPS 18).
 */
export function recommendContaboPresetForSpecs(specs: {
  vcpu?: number | null;
  ramGb?: number | null;
  diskGb?: number | null;
}): ContaboPackagePreset {
  const vcpu = Number(specs.vcpu) || 0;
  const ramMb = (Number(specs.ramGb) || 0) * 1024;
  const diskGb = Number(specs.diskGb) || 0;

  const match = CONTABO_PACKAGE_PRESETS.find(
    (p) => p.vcpu >= vcpu && p.ramMb >= ramMb && p.diskGb >= diskGb,
  );
  if (match) return match;

  // Fallback by vCPU tier if custom disk/RAM exceeds standard base SSD
  const byCpu = CONTABO_PACKAGE_PRESETS.find((p) => p.vcpu >= vcpu);
  return byCpu ?? CONTABO_PACKAGE_PRESETS[CONTABO_PACKAGE_PRESETS.length - 1];
}

export function centsToUsdInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
