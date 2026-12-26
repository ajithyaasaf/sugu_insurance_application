export const POLICY_TYPES = ['motor', 'health', 'life', 'non_motor', 'other'];

export const MOTOR_VEHICLE_CLASSES = [
    'TW', 'PVT', 'PCV', 'GCV', 'THREE_WHEELER_PCV', 'THREE_WHEELER_GCV', 'SAOD_TW', 'SAOD_PVT', 'BUNDLED_POLICY_TW', 'BUNDLED_POLICY_PVT', 'Misc_D', 'CPA', 'Others'
];

export const DUAL_DATE_VEHICLE_CLASSES: string[] = [
    'SAOD_TW', 'SAOD_PVT', 'BUNDLED_POLICY_TW', 'BUNDLED_POLICY_PVT'
];

export const NON_MOTOR_VEHICLE_CLASSES = [
    'Fire', 'Public_Liability', 'CPM', 'Home_Insurance', 'RAK_Policy', 'Others'
];

export const VEHICLE_CLASSES = Array.from(
    new Set([...MOTOR_VEHICLE_CLASSES, ...NON_MOTOR_VEHICLE_CLASSES])
);
export const PREMIUM_MODES = ['monthly', 'quarterly', 'halfYearly', 'yearly', 'single'];

export const POLICY_STATUSES = ['active', 'expired', 'cancelled']; // expired is read-only (auto-calculated)
export const EDITABLE_POLICY_STATUSES = ['active', 'cancelled'];   // only these can be set manually
export const PAYMENT_STATUSES = ['pending', 'paid', 'partial'];
export const CLAIM_STATUSES = ['filed', 'approved', 'rejected', 'settled'];
export const FOLLOWUP_STATUSES = ['pending', 'completed', 'cancelled'];
export const LEAD_STATUSES = ['new', 'contacted', 'interested', 'converted', 'lost'];

export const DOCUMENT_TRACKED_COMPANY_NAME = 'New India Assurance';
export const AGENT_ACCOUNT_OPTIONS = [
    { value: 'senthil', label: 'Senthil' },
    { value: 'krishnaveni', label: 'Krishnaveni' },
] as const;
export type AgentAccount = (typeof AGENT_ACCOUNT_OPTIONS)[number]['value'];

export const isDocumentTrackedCompany = (companies: any[], companyId?: string | null): boolean => {
    if (!companyId || !Array.isArray(companies)) return false;
    const found = companies.find((c) => c?.id === companyId);
    return (found?.name || '').trim().toLowerCase() === DOCUMENT_TRACKED_COMPANY_NAME.toLowerCase();
};