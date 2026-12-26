import prisma from '../../utils/prisma';
import { Prisma, PolicyType, PolicyVehicleClass } from '@prisma/client';
import { ownerFilter } from '../../utils/rbac';
import { ActivityService } from '../activity/activity.service';
import { isDocumentTrackedCompanyId, resolveDocumentTrackingFields } from '../../utils/documentTracking';

interface CreateLeadInput {
    name: string;
    phone?: string;
    interestedProduct?: string;
    status?: 'new' | 'contacted' | 'interested' | 'converted' | 'lost';
    nextFollowUpDate?: string;
    notes?: string;
    // Quote Fields
    policyType?: PolicyType;
    companyId?: string;
    vehicleNumber?: string;
    make?: string;
    model?: string;
    registrationDate?: string;
    vehicleClass?: PolicyVehicleClass;
    idv?: number;
    od?: number;
    tp?: number;
    tax?: number;
    totalPremium?: number;
    premiumAmount?: number;
    startDate?: string;
    expiryDate?: string;
    dealerId?: string;
    policyOrigin?: 'new_vehicle' | 'fresh' | 'external_renewal' | 'in_system_renewal';
    productName?: string | null;
    sumInsured?: number | null;
    ncbPercentage?: number | null;
    discountPercentage?: number | null;
    tpStartDate?: string | null;
    tpEndDate?: string | null;
    referenceName?: string | null;
    referenceLocation?: string | null;
    agentAccount?: string | null;
}

interface UpdateLeadInput {
    name?: string;
    phone?: string;
    interestedProduct?: string;
    status?: 'new' | 'contacted' | 'interested' | 'converted' | 'lost';
    nextFollowUpDate?: string | null;
    notes?: string | null;
    // Quote Fields
    policyType?: PolicyType;
    companyId?: string;
    vehicleNumber?: string;
    make?: string;
    model?: string;
    registrationDate?: string | null;
    vehicleClass?: PolicyVehicleClass;
    idv?: number;
    od?: number;
    tp?: number;
    tax?: number;
    totalPremium?: number;
    premiumAmount?: number;
    startDate?: string;
    expiryDate?: string;
    dealerId?: string;
    policyOrigin?: 'new_vehicle' | 'fresh' | 'external_renewal' | 'in_system_renewal';
    productName?: string | null;
    sumInsured?: number | null;
    ncbPercentage?: number | null;
    discountPercentage?: number | null;
    tpStartDate?: string | null;
    tpEndDate?: string | null;
    referenceName?: string | null;
    referenceLocation?: string | null;
    agentAccount?: string | null;
}

export class LeadService {
    async create(userId: string, role: string, data: CreateLeadInput) {
        // Smart Premium Pre-calculation for Lead
        let calculatedNet = data.premiumAmount;
        let calculatedTotal = data.totalPremium;
        if (!calculatedNet && (data.od || data.tp)) {
            calculatedNet = Math.round(((data.od || 0) + (data.tp || 0)) * 100) / 100;
        }
        if (!calculatedTotal && (calculatedNet || data.tax)) {
            calculatedTotal = Math.round(((calculatedNet || 0) + (data.tax || 0)) * 100) / 100;
        }
        const isTrackedCompany = await isDocumentTrackedCompanyId(data.companyId);

        const lead = await prisma.lead.create({
            data: {
                userId,
                name: data.name,
                phone: data.phone,
                interestedProduct: data.interestedProduct,
                status: data.status || 'new',
                nextFollowUpDate: data.nextFollowUpDate
                    ? new Date(data.nextFollowUpDate)
                    : null,
                notes: data.notes,

                // Quote Fields
                policyType: data.policyType,
                companyId: data.companyId || null,
                vehicleNumber: data.vehicleNumber || null,
                make: data.make || null,
                model: data.model || null,
                registrationDate: data.registrationDate ? new Date(data.registrationDate) : null,
                vehicleClass: data.vehicleClass || null,
                idv: data.idv,
                od: data.od,
                tp: data.tp,
                tax: data.tax,
                totalPremium: calculatedTotal,
                premiumAmount: calculatedNet,
                startDate: data.startDate ? new Date(data.startDate) : null,
                expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
                tpStartDate: data.tpStartDate ? new Date(data.tpStartDate) : null,
                tpEndDate: data.tpEndDate ? new Date(data.tpEndDate) : null,
                dealerId: data.dealerId || null,
                policyOrigin: data.policyOrigin as any || null,
                productName: data.policyType === 'motor' ? null : (data.productName || data.interestedProduct || null),
                sumInsured: data.policyType === 'motor' ? null : (data.sumInsured ?? null),
                ncbPercentage: data.ncbPercentage ?? null,
                discountPercentage: data.policyType === 'motor' ? (data.discountPercentage ?? null) : null,
                referenceName: data.referenceName || null,
                referenceLocation: data.referenceLocation || null,
                agentAccount: isTrackedCompany ? (data.agentAccount || null) : null,

                createdBy: role,
                updatedBy: role,
            },
        });

        ActivityService.logActivity({
            userId,
            userRole: role,
            action: 'CREATE',
            entityType: 'lead',
            entityId: lead.id,
            title: `New Lead Created: ${lead.name}`,
            description: `Lead created for ${lead.name} (${lead.phone || 'No phone'})`,
            metadata: { leadId: lead.id, status: lead.status, interestedProduct: lead.interestedProduct },
        });

        return lead;
    }

    async findAll(
        userId: string,
        role: string,
        page: number = 1,
        limit: number = 10,
        search?: string,
        status?: string,
        excludeConverted?: boolean,
        vehicleClass?: string
    ) {
        const normalizedSearch = search?.toUpperCase().replace(/\s+/g, '_');
        const searchVariant = normalizedSearch
            ?.replace(/^3_?WHEELER_/, 'THREE_WHEELER_')
            ?.replace(/^3W_/, 'THREE_WHEELER_');
        const VALID_VEHICLE_CLASSES = [
            'TW', 'PCV', 'PVT', 'GCV', 'THREE_WHEELER_PCV', 'THREE_WHEELER_GCV', 'Misc_D', 'CPM', 'Fire', 
            'Public_Liability', 'SAOD_TW', 'SAOD_PVT', 'BUNDLED_POLICY_TW', 'BUNDLED_POLICY_PVT', 'CPA', 
            'Home_Insurance', 'RAK_Policy', 'Others'
        ];
        const matchedClasses = [search?.toUpperCase(), normalizedSearch, searchVariant].filter(
            val => val && VALID_VEHICLE_CLASSES.includes(val)
        );

        const where: any = {
            ...ownerFilter(userId, role),
            deletedAt: null,
            ...(search && {
                OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { phone: { contains: search } },
                    { vehicleNumber: { contains: search, mode: 'insensitive' } },
                    ...(matchedClasses.length > 0 ? [{ vehicleClass: { in: matchedClasses as any } }] : [])
                ],
            }),
            ...(status ? { status: status as any } : (excludeConverted ? { status: { not: 'converted' } } : {})),
            ...(vehicleClass && { vehicleClass: vehicleClass as any }),
        };

        const [data, total] = await Promise.all([
            prisma.lead.findMany({
                where,
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            prisma.lead.count({ where }),
        ]);

        return {
            data,
            meta: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async findById(userId: string, role: string, id: string) {
        const lead = await prisma.lead.findFirst({
            where: { id, ...ownerFilter(userId, role), deletedAt: null },
        });

        if (!lead) {
            throw Object.assign(new Error('Lead not found'), { statusCode: 404 });
        }

        return lead;
    }

    async update(userId: string, role: string, id: string, data: UpdateLeadInput) {
        const existingLead = await this.findById(userId, role, id);
        const targetCompanyId = data.companyId !== undefined ? (data.companyId || null) : existingLead.companyId;
        const isTrackedCompany = await isDocumentTrackedCompanyId(targetCompanyId);

        const lead = await prisma.lead.update({
            where: { id },
            data: {
                ...data,
                nextFollowUpDate: data.nextFollowUpDate
                    ? new Date(data.nextFollowUpDate)
                    : data.nextFollowUpDate === null
                        ? null
                        : undefined,

                // Process dates if provided
                startDate: data.startDate ? new Date(data.startDate) : undefined,
                expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
                tpStartDate: data.tpStartDate === null ? null : (data.tpStartDate ? new Date(data.tpStartDate) : undefined),
                tpEndDate: data.tpEndDate === null ? null : (data.tpEndDate ? new Date(data.tpEndDate) : undefined),
                companyId: data.companyId || undefined,
                vehicleNumber: data.vehicleNumber || undefined,
                make: data.make || undefined,
                model: data.model || undefined,
                registrationDate: data.registrationDate
                    ? new Date(data.registrationDate)
                    : data.registrationDate === null
                        ? null
                        : undefined,
                dealerId: data.dealerId || undefined,
                productName: data.productName !== undefined ? (data.policyType === 'motor' ? null : (data.productName || data.interestedProduct || null)) : undefined,
                sumInsured: data.sumInsured !== undefined ? (data.policyType === 'motor' ? null : (data.sumInsured ?? null)) : undefined,
                discountPercentage: data.policyType !== undefined
                    ? (data.policyType === 'motor' ? (data.discountPercentage ?? null) : null)
                    : data.discountPercentage,
                referenceName: data.referenceName !== undefined ? (data.referenceName || null) : undefined,
                referenceLocation: data.referenceLocation !== undefined ? (data.referenceLocation || null) : undefined,
                agentAccount: !isTrackedCompany ? null : (data.agentAccount !== undefined ? (data.agentAccount || null) : undefined),

                updatedBy: role,
            },
        });

        ActivityService.logActivity({
            userId,
            userRole: role,
            action: 'UPDATE',
            entityType: 'lead',
            entityId: lead.id,
            title: `Lead Updated: ${lead.name}`,
            description: `Updated lead details for ${lead.name} (Status: ${lead.status})`,
            metadata: { leadId: lead.id, status: lead.status },
        });

        return lead;
    }

    async softDelete(userId: string, role: string, id: string) {
        await this.findById(userId, role, id);

        const lead = await prisma.lead.update({
            where: { id },
            data: { deletedAt: new Date() },
        });

        ActivityService.logActivity({
            userId,
            userRole: role,
            action: 'DELETE',
            entityType: 'lead',
            entityId: id,
            title: `Lead Deleted: ${lead.name}`,
            description: `Soft deleted lead record for ${lead.name}`,
            metadata: { leadId: id, name: lead.name },
        });

        return lead;
    }

    async convertToCustomer(
        userId: string,
        role: string,
        id: string,
        extra: { 
            address?: string; 
            email?: string; 
            policyOrigin?: string; 
            productName?: string | null;
            sumInsured?: number | null;
            ncbPercentage?: number | null;
            discountPercentage?: number | null;
            policyNumber?: string;
            policyType?: PolicyType;
            companyId?: string;
            premiumAmount?: number;
            startDate?: string;
            expiryDate?: string;
            vehicleNumber?: string | null;
            make?: string | null;
            model?: string | null;
            registrationDate?: string | null;
            vehicleClass?: PolicyVehicleClass | null;
            idv?: number | null;
            od?: number | null;
            tp?: number | null;
            tax?: number | null;
            totalPremium?: number | null;
            dealerId?: string | null;
            referenceName?: string | null;
            referenceLocation?: string | null;
            tpStartDate?: string | null;
            tpEndDate?: string | null;
            agentAccount?: string | null;
        }
    ) {
        const lead = await this.findById(userId, role, id);

        const policyNumber = extra.policyNumber;
        if (policyNumber) {
            const existingPolicy = await prisma.policy.findFirst({
                where: {
                    ...ownerFilter(userId, role),
                    policyNumber,
                    deletedAt: null,
                },
                include: { customer: true }
            });
            if (existingPolicy) {
                throw Object.assign(new Error(`Duplicate policy number: Customer "${existingPolicy.customer?.name}" already has policy number "${policyNumber}"`), { statusCode: 400 });
            }
        }

        // Check duplicate name and phone number combination (Block)
        if (lead.phone && lead.name) {
            const existingCustomer = await prisma.customer.findMany({
                where: {
                    ...ownerFilter(userId, role),
                    phone: lead.phone,
                    name: { equals: lead.name, mode: 'insensitive' },
                    deletedAt: null,
                },
                select: { name: true }
            });
            if (existingCustomer.length > 0) {
                throw Object.assign(
                    new Error(`Duplicate customer: "${lead.name}" with phone ${lead.phone} already exists`),
                    { statusCode: 400 }
                );
            }
        }

        const resolvedPolicyType = lead.policyType || extra.policyType;
        const resolvedCompanyId = lead.companyId || extra.companyId;
        const resolvedPremiumAmount = lead.premiumAmount !== null ? lead.premiumAmount : extra.premiumAmount;
        const resolvedRawStartDate = lead.startDate || (extra.startDate ? new Date(extra.startDate) : null);
        const resolvedRawExpiryDate = lead.expiryDate || (extra.expiryDate ? new Date(extra.expiryDate) : null);
        const willCreatePolicy = Boolean(
            resolvedPolicyType &&
            resolvedPremiumAmount !== undefined &&
            resolvedPremiumAmount !== null &&
            resolvedRawStartDate &&
            resolvedRawExpiryDate &&
            resolvedCompanyId
        );

        const docTrackingFields = willCreatePolicy && resolvedCompanyId
            ? await resolveDocumentTrackingFields({
                companyId: resolvedCompanyId,
                agentAccount: extra.agentAccount ?? lead.agentAccount,
                mode: 'create',
            })
            : { agentAccount: null, documentStatus: null, documentSubmittedAt: null, documentNotes: null };

        const result = await prisma.$transaction(async (tx) => {
            // 1. Create Customer
            const customer = await tx.customer.create({
                data: {
                    userId,
                    name: lead.name,
                    phone: lead.phone,
                    email: extra.email,
                    address: extra.address,
                    createdBy: role,
                    updatedBy: role,
                },
            });

            // 2. Mark Lead as converted and clear nextFollowUpDate as it's now a Policy/Customer
            await tx.lead.update({
                where: { id },
                data: {
                    status: 'converted',
                    nextFollowUpDate: null,
                    updatedBy: role,
                },
            });

            // 3. Auto-create Policy and initial Payment if quote data exists
            const policyType = lead.policyType || extra.policyType;
            const companyId = lead.companyId || extra.companyId;
            const premiumAmount = lead.premiumAmount !== null ? lead.premiumAmount : extra.premiumAmount;
            
            const rawStartDate = lead.startDate || (extra.startDate ? new Date(extra.startDate) : null);
            const rawExpiryDate = lead.expiryDate || (extra.expiryDate ? new Date(extra.expiryDate) : null);
 
            if (policyType && premiumAmount !== undefined && premiumAmount !== null && rawStartDate && rawExpiryDate && companyId) {
                // --- Smart Premium Pre-calculation for Conversion ---
                const od = lead.od !== null ? Number(lead.od) : (extra.od !== undefined && extra.od !== null ? Number(extra.od) : 0);
                const tp = lead.tp !== null ? Number(lead.tp) : (extra.tp !== undefined && extra.tp !== null ? Number(extra.tp) : 0);
                const tax = lead.tax !== null ? Number(lead.tax) : (extra.tax !== undefined && extra.tax !== null ? Number(extra.tax) : 0);
                
                const discountPercentage = policyType === 'motor' ? (extra.discountPercentage !== undefined && extra.discountPercentage !== null ? Number(extra.discountPercentage) : (lead.discountPercentage !== null ? Number(lead.discountPercentage) : null)) : null;
                
                let finalNet = premiumAmount;
                let finalTotal = lead.totalPremium !== null ? lead.totalPremium : (extra.totalPremium !== undefined && extra.totalPremium !== null ? extra.totalPremium : 0);

                if (!finalNet && (od || tp)) {
                    finalNet = Math.round((od + tp) * 100) / 100;
                }
                if (!finalTotal && (finalNet || tax)) {
                    finalTotal = Math.round((finalNet + tax) * 100) / 100;
                }

                const startDate = new Date(rawStartDate);
                const expiryDate = new Date(rawExpiryDate);

                const policy = await tx.policy.create({
                    data: {
                        userId,
                        customerId: customer.id,
                        companyId,
                        policyType,
                        policyNumber: extra.policyNumber || null,
                        premiumAmount: finalNet,
                        startDate,
                        expiryDate,
                        noOfYears: Math.max(1, Math.round(Math.abs(expiryDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 365))),

                        // Non-motor / Health / Life fields
                        productName: policyType === 'motor' ? null : (extra.productName || lead.productName || lead.interestedProduct || ((lead.vehicleClass || extra.vehicleClass) === 'CPM' ? "Contractor's Plant & Machinery (CPM)" : null)),
                        sumInsured: policyType === 'motor' ? null : (extra.sumInsured !== undefined && extra.sumInsured !== null ? extra.sumInsured : (lead.sumInsured ?? null)),

                        // Motor & Non-Motor CPM fields
                        vehicleNumber: (policyType === 'motor' || (lead.vehicleClass || extra.vehicleClass) === 'CPM') ? (lead.vehicleNumber || extra.vehicleNumber || null) : null,
                        make: (policyType === 'motor' || (lead.vehicleClass || extra.vehicleClass) === 'CPM') ? (lead.make || extra.make || null) : null,
                        model: (policyType === 'motor' || (lead.vehicleClass || extra.vehicleClass) === 'CPM') ? (lead.model || extra.model || null) : null,
                        registrationDate: policyType === 'motor' ? (lead.registrationDate || (extra.registrationDate ? new Date(extra.registrationDate) : null)) : null,
                        vehicleClass: policyType === 'motor' || policyType === 'non_motor' ? (lead.vehicleClass || extra.vehicleClass || null) : null,
                        idv: policyType === 'motor' ? (lead.idv !== null ? lead.idv : (extra.idv ?? null)) : null,
                        od: policyType === 'motor' ? (od || null) : null,
                        tp: policyType === 'motor' ? (tp || null) : null,
                        tax: tax || null,
                        totalPremium: finalTotal || null,
                        dealerId: lead.dealerId || extra.dealerId || null,
                        referenceName: extra.referenceName || lead.referenceName || null,
                        referenceLocation: extra.referenceLocation || lead.referenceLocation || null,
                        policyOrigin: (extra.policyOrigin || lead.policyOrigin || 'fresh') as any,
                        ncbPercentage: policyType === 'motor' ? (extra.ncbPercentage ?? lead.ncbPercentage ?? null) : null,
                        discountPercentage: policyType === 'motor' ? (extra.discountPercentage ?? lead.discountPercentage ?? null) : null,
                        tpStartDate: policyType === 'motor' ? (lead.tpStartDate || (extra.tpStartDate ? new Date(extra.tpStartDate) : null)) : null,
                        tpEndDate: policyType === 'motor' ? (lead.tpEndDate || (extra.tpEndDate ? new Date(extra.tpEndDate) : null)) : null,
                        ...docTrackingFields,

                        status: 'active',
                        createdBy: role,
                        updatedBy: role,
                    }
                });

                // Create initial payment record
                const fullPremium = finalTotal || finalNet;
                await tx.payment.create({
                    data: {
                        userId,
                        policyId: policy.id,
                        customerId: customer.id,
                        amount: fullPremium,
                        dueDate: policy.startDate, // Due on policy start
                        status: 'pending',
                        createdBy: role,
                    }
                });
            }

            ActivityService.logActivity({
                userId,
                userRole: role,
                action: 'CONVERT',
                entityType: 'lead',
                entityId: id,
                title: `Lead Converted: ${customer.name}`,
                description: `Lead converted to customer account for ${customer.name}`,
                metadata: { leadId: id, customerId: customer.id },
            });

            return customer;
        });

        return result;
    }
}

export const leadService = new LeadService();
