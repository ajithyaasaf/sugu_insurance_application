import prisma from './prisma';

export const DOCUMENT_TRACKED_COMPANY_NAME = 'New India Assurance';
export const AGENT_ACCOUNTS = ['senthil', 'krishnaveni'] as const;
export type AgentAccount = typeof AGENT_ACCOUNTS[number];
export const DOCUMENT_STATUSES = ['not_submitted', 'submitted'] as const;
export type DocumentStatusValue = typeof DOCUMENT_STATUSES[number];

export const isDocumentTrackedCompanyName = (name?: string | null): boolean =>
    (name || '').trim().toLowerCase() === DOCUMENT_TRACKED_COMPANY_NAME.toLowerCase();

export async function findDocumentTrackedCompanyIds(): Promise<string[]> {
    const companies = await prisma.company.findMany({
        where: { name: { equals: DOCUMENT_TRACKED_COMPANY_NAME, mode: 'insensitive' } },
        select: { id: true },
    });
    return companies.map((c) => c.id);
}

export async function isDocumentTrackedCompanyId(companyId?: string | null): Promise<boolean> {
    if (!companyId) return false;
    const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: { name: true },
    });
    return isDocumentTrackedCompanyName(company?.name);
}

/**
 * Resolves agentAccount and document tracking fields consistently across create, renew, edit, and lead conversion.
 * - Existing pre-feature policies remain untracked (documentStatus = null) when edited unless switched from another insurer.
 * - Non-tracked companies always have tracking fields cleared to null.
 */
export async function resolveDocumentTrackingFields(params: {
    companyId: string;
    agentAccount?: string | null;
    mode: 'create' | 'renew' | 'edit';
    existingPolicy?: {
        companyId: string;
        agentAccount?: string | null;
        documentStatus?: string | null;
        documentSubmittedAt?: Date | null;
        documentNotes?: string | null;
    };
}) {
    const isTracked = await isDocumentTrackedCompanyId(params.companyId);

    if (!isTracked) {
        return {
            agentAccount: null,
            documentStatus: null,
            documentSubmittedAt: null,
            documentNotes: null,
        };
    }

    const provided = params.agentAccount || undefined;

    if (params.mode === 'create' || params.mode === 'renew') {
        if (!provided || !AGENT_ACCOUNTS.includes(provided as AgentAccount)) {
            throw Object.assign(
                new Error('Please select policy account (Senthil or Krishnaveni) for New India Assurance'),
                { statusCode: 400 }
            );
        }
        return {
            agentAccount: provided,
            documentStatus: 'not_submitted' as DocumentStatusValue,
            documentSubmittedAt: null,
            documentNotes: null,
        };
    }

    const existing = params.existingPolicy;
    const switchedToTracked = existing && existing.companyId !== params.companyId;
    const isAlreadyTracked = Boolean(existing?.documentStatus);

    if (switchedToTracked) {
        if (!provided || !AGENT_ACCOUNTS.includes(provided as AgentAccount)) {
            throw Object.assign(
                new Error('Please select policy account (Senthil or Krishnaveni) for New India Assurance'),
                { statusCode: 400 }
            );
        }
        return {
            agentAccount: provided,
            documentStatus: 'not_submitted' as DocumentStatusValue,
            documentSubmittedAt: null,
            documentNotes: null,
        };
    }

    if (isAlreadyTracked) {
        const resolvedAccount =
            params.agentAccount === null
                ? null
                : (provided ?? existing?.agentAccount ?? null);
        if (!resolvedAccount || !AGENT_ACCOUNTS.includes(resolvedAccount as AgentAccount)) {
            throw Object.assign(
                new Error('Please select policy account (Senthil or Krishnaveni) for New India Assurance'),
                { statusCode: 400 }
            );
        }
        return {
            agentAccount: resolvedAccount,
            documentStatus: existing!.documentStatus as DocumentStatusValue,
            documentSubmittedAt: existing!.documentSubmittedAt ?? null,
            documentNotes: existing!.documentNotes ?? null,
        };
    }

    // Legacy New India Assurance policy: allow saving optional account without adding it to the Document Status queue
    return {
        agentAccount: params.agentAccount === null ? null : (provided ?? existing?.agentAccount ?? null),
        documentStatus: null,
        documentSubmittedAt: null,
        documentNotes: null,
    };
}
