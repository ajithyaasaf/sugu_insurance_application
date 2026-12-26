import React, { useState, useEffect } from 'react';
import SearchableSelect from './SearchableSelect';
import QuickCustomerModal from './QuickCustomerModal';
import AgentAccountRadio from './AgentAccountRadio';
import { HiOutlinePlus } from 'react-icons/hi';
import { POLICY_TYPES, VEHICLE_CLASSES, MOTOR_VEHICLE_CLASSES, NON_MOTOR_VEHICLE_CLASSES, PREMIUM_MODES, DUAL_DATE_VEHICLE_CLASSES, isDocumentTrackedCompany } from '../../utils/constants';
import { formatDateInput, formatVehicleClass } from '../../utils/format';

interface PolicyFormFieldsProps {
    form: any;
    setForm: (val: any | ((prev: any) => any)) => void;
    companies: any[];
    dealers: any[];
    customers?: any[];
    isEditing?: boolean;
    showQuoteHeader?: boolean;
    isRenewal?: boolean;
    parentHadClaim?: boolean;
    errors?: Record<string, string>;
    setErrors?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
    onCustomerCreated?: (newCustomer: any) => void;
    requireAgentAccount?: boolean;
}

const PolicyFormFields: React.FC<PolicyFormFieldsProps> = ({ form, setForm, companies = [], dealers = [], customers = [], isEditing = false, showQuoteHeader = false, isRenewal = false, parentHadClaim = false, errors = {}, setErrors, onCustomerCreated, requireAgentAccount = !isEditing && !showQuoteHeader }) => {
    const isMotor = form.policyType === 'motor';
    const isNonMotor = form.policyType === 'non_motor';
    const isRequired = !showQuoteHeader;

    const [customerList, setCustomerList] = useState<any[]>(customers);
    const [quickCustomerModalOpen, setQuickCustomerModalOpen] = useState(false);

    // Payment status selector state — UI-only, does not affect backend contract
    type PaymentMode = 'pending' | 'partial' | 'paid';
    const [paymentMode, setPaymentMode] = useState<PaymentMode>('pending');

    type SourcingChannel = 'direct' | 'dealer' | 'reference';
    const [sourceChannel, setSourceChannel] = useState<SourcingChannel>(() => {
        if (form.referenceName || form.referenceLocation) return 'reference';
        if (form.dealerId) return 'dealer';
        return 'direct';
    });

    useEffect(() => {
        if (form.referenceName || form.referenceLocation) {
            setSourceChannel('reference');
        } else if (form.dealerId) {
            setSourceChannel('dealer');
        } else {
            setSourceChannel('direct');
        }
    }, [form.dealerId, form.referenceName, form.referenceLocation]);

    useEffect(() => {
        setCustomerList(customers);
    }, [customers]);

    // Reset payment mode when switching to a non-create context
    useEffect(() => {
        if (!isEditing && !isRenewal) {
            setPaymentMode('pending');
            handleChange('paidAmount', '');
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.policyType]);

    const fullPremiumValue = parseFloat(form.totalPremium || form.premiumAmount) || 0;

    const handlePaymentModeChange = (mode: PaymentMode) => {
        setPaymentMode(mode);
        if (mode === 'paid') {
            // Auto-fill with the total premium — no manual re-typing needed
            handleChange('paidAmount', fullPremiumValue > 0 ? String(fullPremiumValue) : '');
        } else if (mode === 'pending') {
            handleChange('paidAmount', '');
        } else {
            // partial: clear so user enters the exact collected amount
            handleChange('paidAmount', '');
        }
    };

    const handleCustomerCreated = (newCustomer: any) => {
        setCustomerList(prev => [newCustomer, ...prev.filter(c => c.id !== newCustomer.id)]);
        handleChange('customerId', newCustomer.id);
        if (typeof setErrors === 'function') {
            setErrors((prev: any) => ({ ...prev, customerId: '' }));
        }
        if (onCustomerCreated) {
            onCustomerCreated(newCustomer);
        }
    };

    const dateError = form.expiryDate && form.startDate && form.expiryDate <= form.startDate
        ? 'Expiry date must be after start date'
        : '';

    const handleChange = (field: string, value: any) => {
        if (typeof setForm === 'function') {
            setForm((prev: any) => {
                const updated = { ...prev, [field]: value };
                
                // --- Smart Auto-Calculation Logic ---
                if (field === 'od' || field === 'tp' || field === 'tax' || field === 'premiumAmount') {
                    const rawOd = parseFloat(field === 'od' ? value : prev.od) || 0;
                    const tp = parseFloat(field === 'tp' ? value : prev.tp) || 0;
                    const tax = parseFloat(field === 'tax' ? value : prev.tax) || 0;
                    
                    // 1. Calculate Net Premium (OD + TP) if either OD or TP was the trigger
                    if (field === 'od' || field === 'tp') {
                        const calculatedNet = rawOd + tp;
                        updated.premiumAmount = calculatedNet > 0 ? (Math.round(calculatedNet * 100) / 100).toString() : '';
                    }
                    
                    // 2. Calculate Total Premium (Net + Tax) if any part changed
                    const net = parseFloat(updated.premiumAmount || prev.premiumAmount) || 0;
                    if (field === 'od' || field === 'tp' || field === 'tax' || field === 'premiumAmount') {
                        const total = net + tax;
                        updated.totalPremium = total > 0 ? (Math.round(total * 100) / 100).toString() : '';
                    }
                }
                
                return updated;
            });
        }
        if (typeof setErrors === 'function') {
            setErrors((prev: any) => ({ ...prev, [field]: '' }));
        }
    };

    const handleTypeChange = (val: string) => {
        setForm((prev: any) => ({
            ...prev,
            policyType: val,
            ...(val === 'health' || val === 'life' || val === 'non_motor' ? {
                vehicleNumber: '', make: '', model: '', registrationDate: '',
                idv: '', od: '', tp: '', tax: '', totalPremium: '', premiumAmount: '',
                discountPercentage: ''
            } : val === 'other' ? {
                vehicleNumber: '', make: '', model: '', vehicleClass: '',
                idv: '', registrationDate: '',
                productName: '',
                sumInsured: '',
                discountPercentage: ''
            } : {
                productName: '',
                sumInsured: ''
            })
        }));
        if (typeof setErrors === 'function') {
            setErrors((prev: any) => ({ ...prev, policyType: '' }));
        }
    };

    return (
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${showQuoteHeader ? 'border-t border-surface-200 pt-4 mt-4' : ''}`}>
            {showQuoteHeader && (
                <div className="col-span-full">
                    <h3 className="font-semibold text-surface-900">Quote / Draft Details (Optional)</h3>
                    <p className="text-xs text-surface-500">Fill these out to auto-generate a policy upon conversion.</p>
                </div>
            )}
            
            {!showQuoteHeader && customers !== undefined && (
                <div>
                    <div className="flex items-center justify-between mb-1">
                        <label className="label mb-0">Customer *</label>
                        {!isEditing && !isRenewal && (
                            <button
                                type="button"
                                onClick={() => setQuickCustomerModalOpen(true)}
                                className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1 hover:underline cursor-pointer"
                            >
                                <HiOutlinePlus className="w-3.5 h-3.5" /> New Customer
                            </button>
                        )}
                    </div>
                    <SearchableSelect
                        options={customerList.map(c => ({ value: c.id, label: `${c.name}${c.phone ? ` (${c.phone})` : ''}` }))}
                        value={form.customerId || ''}
                        onChange={(val) => handleChange('customerId', val)}
                        placeholder="Select Customer"
                        hasError={!!errors.customerId}
                    />
                    {errors.customerId && <p className="text-xs text-red-500 mt-1">{errors.customerId}</p>}
                </div>
            )}

            <div>
                <label className="label">Policy Type {isRequired ? '*' : ''}</label>
                <SearchableSelect
                    disabled={isEditing || isRenewal}
                    options={POLICY_TYPES.map(t => ({ value: t, label: t === 'non_motor' ? 'Non Motor' : t.charAt(0).toUpperCase() + t.slice(1) }))}
                    value={form.policyType || ''}
                    onChange={handleTypeChange}
                    placeholder="Select Type"
                    hasError={!!errors.policyType}
                />
                {errors.policyType && <p className="text-xs text-red-500 mt-1">{errors.policyType}</p>}
            </div>

            {!isRenewal && (
                <div>
                    <label className="label">Policy Origin {isRequired ? '*' : ''}</label>
                    <SearchableSelect
                        options={[
                            { value: 'new_vehicle', label: 'New Vehicle (First-time insurance)' },
                            { value: 'fresh', label: 'Fresh (No prior policy / Port-in)' },
                            { value: 'external_renewal', label: 'External Renewal (From another insurer)' },
                            { value: 'in_system_renewal', label: 'Own Renewal (Manual re-entry)' },
                        ]}
                        value={form.policyOrigin || 'fresh'}
                        onChange={(val) => {
                            // When switching to new_vehicle or fresh, zero-out NCB automatically
                            const noNcbOrigins = ['new_vehicle', 'fresh'];
                            setForm((prev: any) => ({
                                ...prev,
                                policyOrigin: val,
                                ...(noNcbOrigins.includes(val) ? { ncbPercentage: null } : {}),
                            }));
                            if (typeof setErrors === 'function') {
                                setErrors((prev: any) => ({ ...prev, policyOrigin: '' }));
                            }
                        }}
                        placeholder="Select Origin"
                        hasError={!!errors.policyOrigin}
                    />
                    {form.policyOrigin === 'new_vehicle' && (
                        <p className="text-xs text-blue-600 mt-1 bg-blue-50 px-2 py-1 rounded border border-blue-100">
                            ℹ️ New vehicles have no NCB history — NCB is automatically set to 0%.
                        </p>
                    )}
                    {form.policyOrigin === 'in_system_renewal' && (
                        <p className="text-xs text-amber-600 mt-1 bg-amber-50 px-2 py-1 rounded border border-amber-100">
                            ⚠️ Use this only for manual re-entry of existing customer policies. Use the Renew button on a policy for in-system renewals.
                        </p>
                    )}
                </div>
            )}

            {/* NCB Field: shown only for external_renewal and in_system_renewal, hidden for new_vehicle and fresh */}
            {isMotor && (form.policyOrigin === 'external_renewal' || form.policyOrigin === 'in_system_renewal') && (
                <div>
                    <label className="label">
                        {form.policyOrigin === 'external_renewal' ? 'Prior NCB (from previous insurer) %' : 'NCB Applied %'}
                    </label>
                    <SearchableSelect
                        options={[
                            { value: '0', label: 'None (0%)' },
                            { value: '20', label: '20%' },
                            { value: '25', label: '25%' },
                            { value: '35', label: '35%' },
                            { value: '45', label: '45%' },
                            { value: '50', label: '50%' },
                        ]}
                        value={form.ncbPercentage !== null && form.ncbPercentage !== undefined ? form.ncbPercentage.toString() : ''}
                        onChange={(val) => handleChange('ncbPercentage', val ? Number(val) : null)}
                        allLabel="Leave blank / N/A"
                        hasError={!!errors.ncbPercentage}
                    />
                    {isRenewal && parentHadClaim && (
                        <p className="text-xs text-amber-600 mt-1 font-medium bg-amber-50 p-1.5 rounded border border-amber-200">
                            ⚠️ Parent policy had a claim. NCB is not applicable — enter 0% or leave blank.
                        </p>
                    )}
                </div>
            )}

            <div>
                <label className="label">Company {isRequired ? '*' : ''}</label>
                <SearchableSelect
                    options={companies
                        .filter(c => {
                            if (form.policyType === 'life') return c.name === 'LIC';
                            if (form.policyType === 'health') return ['Star Health Insurance', 'New India Assurance', 'Care Insurance'].includes(c.name);
                            if (form.policyType === 'motor') return !['Star Health Insurance', 'Care Insurance', 'LIC'].includes(c.name);
                            return true;
                        })
                        .map(c => ({ value: c?.id, label: c?.name }))
                    }
                    value={form.companyId || ''}
                    onChange={(val) => {
                        setForm((prev: any) => ({
                            ...prev,
                            companyId: val,
                            ...(isDocumentTrackedCompany(companies, val) ? {} : { agentAccount: '' }),
                        }));
                        if (typeof setErrors === 'function') {
                            setErrors((prev: any) => ({ ...prev, companyId: '', agentAccount: '' }));
                        }
                    }}
                    allLabel="None"
                    hasError={!!errors.companyId}
                />
                {errors.companyId && <p className="text-xs text-red-500 mt-1">{errors.companyId}</p>}
            </div>

            <div>
                <label className="label">Policy Number {isRequired ? '*' : ''}</label>
                <input 
                    className={`input ${errors.policyNumber ? 'border-red-500 focus:ring-red-400' : ''}`}
                    data-error-field={errors.policyNumber ? 'true' : undefined}
                    value={form.policyNumber || ''} 
                    onChange={(e) => handleChange('policyNumber', e.target.value)} 
                    placeholder="Enter Policy Number"
                />
                {errors.policyNumber && <p className="text-xs text-red-500 mt-1">{errors.policyNumber}</p>}
            </div>

            {isDocumentTrackedCompany(companies, form.companyId) && (
                <AgentAccountRadio
                    value={form.agentAccount || ''}
                    onChange={(val) => handleChange('agentAccount', val)}
                    error={errors.agentAccount}
                    required={requireAgentAccount}
                    name={showQuoteHeader ? 'leadAgentAccount' : 'policyAgentAccount'}
                />
            )}

            {/* Business Sourcing Channel (Direct / Dealer / Reference) */}
            <div className="col-span-full bg-surface-50/75 border border-surface-200/80 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <label className="text-xs font-bold text-surface-700 uppercase tracking-wider block">
                            Business Sourcing
                        </label>
                        <p className="text-[11px] text-surface-500">
                            Specify whether this business came directly, via a dealer, or through a personal reference.
                        </p>
                    </div>
                    <div className="inline-flex p-1 bg-surface-200/70 rounded-xl text-xs font-semibold shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                setSourceChannel('direct');
                                handleChange('dealerId', '');
                                handleChange('referenceName', '');
                                handleChange('referenceLocation', '');
                            }}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${sourceChannel === 'direct' ? 'bg-white text-surface-900 shadow-sm font-bold' : 'text-surface-600 hover:text-surface-900'}`}
                        >
                            ⭐ Direct
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSourceChannel('dealer');
                                handleChange('referenceName', '');
                                handleChange('referenceLocation', '');
                            }}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${sourceChannel === 'dealer' ? 'bg-white text-primary-700 shadow-sm font-bold' : 'text-surface-600 hover:text-surface-900'}`}
                        >
                            🏢 Dealer
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setSourceChannel('reference');
                                handleChange('dealerId', '');
                            }}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${sourceChannel === 'reference' ? 'bg-white text-blue-700 shadow-sm font-bold' : 'text-surface-600 hover:text-surface-900'}`}
                        >
                            👤 Reference
                        </button>
                    </div>
                </div>

                {sourceChannel === 'dealer' && (
                    <div className="pt-2 border-t border-surface-200/60">
                        <label className="label">Dealer *</label>
                        <SearchableSelect
                            options={dealers?.map(d => ({ value: d?.id, label: d?.name })) || []}
                            value={form.dealerId || ''}
                            onChange={(val) => handleChange('dealerId', val)}
                            allLabel="Select Dealer"
                            hasError={!!errors.dealerId}
                        />
                    </div>
                )}

                {sourceChannel === 'reference' && (
                    <div className="pt-2 border-t border-surface-200/60 space-y-3">
                        {customerList && customerList.length > 0 && (
                            <div className="bg-blue-50/60 border border-blue-100 rounded-lg p-2.5">
                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <span className="text-[11px] font-semibold text-blue-900">
                                        💡 Shortcut: Is the referrer an existing customer?
                                    </span>
                                </div>
                                <SearchableSelect
                                    options={customerList.map(c => ({
                                        value: c.id,
                                        label: `${c.name}${c.phone ? ` (${c.phone})` : ''}${c.address ? ` - ${c.address}` : ''}`
                                    }))}
                                    value=""
                                    onChange={(selectedCustId) => {
                                        const cust = customerList.find(c => c.id === selectedCustId);
                                        if (cust) {
                                            handleChange('referenceName', cust.name);
                                            if (cust.address) {
                                                handleChange('referenceLocation', cust.address);
                                            }
                                        }
                                    }}
                                    allLabel="Or type below for friends / outside contacts"
                                    placeholder="Quick pick from existing customers..."
                                />
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="label">Reference Name</label>
                                <input
                                    className="input"
                                    value={form.referenceName || ''}
                                    onChange={(e) => handleChange('referenceName', e.target.value)}
                                    placeholder="e.g. Ramesh Kumar / Dr. Suresh"
                                />
                            </div>
                            <div>
                                <label className="label">Reference Location</label>
                                <input
                                    className="input"
                                    value={form.referenceLocation || ''}
                                    onChange={(e) => handleChange('referenceLocation', e.target.value)}
                                    placeholder="e.g. Madurai / Anna Nagar"
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {form.policyType && form.policyType !== 'motor' && (
                <div>
                    <label className="label">Product Name</label>
                    <input 
                        className="input" 
                        value={form.productName || ''} 
                        onChange={(e) => handleChange('productName', e.target.value)} 
                        placeholder={form.vehicleClass === 'CPM' ? "Contractor's Plant & Machinery (CPM)" : "e.g. Health Guard"}
                    />
                </div>
            )}

            {isNonMotor && (
                <>
                    <div>
                        <label className="label">Vehicle Class</label>
                        <SearchableSelect
                            options={NON_MOTOR_VEHICLE_CLASSES.map(c => ({ value: c, label: formatVehicleClass(c) }))}
                            value={form.vehicleClass || ''}
                            onChange={(val) => {
                                handleChange('vehicleClass', val);
                                if (val === 'CPM') {
                                    if (!form.productName) {
                                        handleChange('productName', "Contractor's Plant & Machinery (CPM)");
                                    }
                                } else {
                                    handleChange('make', '');
                                    handleChange('model', '');
                                    if (form.productName === "Contractor's Plant & Machinery (CPM)") {
                                        handleChange('productName', '');
                                    }
                                    if (typeof setErrors === 'function') {
                                        setErrors((prev: any) => ({ ...prev, make: '', model: '' }));
                                    }
                                }
                            }}
                            allLabel="Select Class"
                            hasError={!!errors.vehicleClass}
                        />
                    </div>

                    {form.vehicleClass === 'CPM' && (
                        <>
                            <div>
                                <label className="label">Machine / Serial / Reg No</label>
                                <input
                                    className="input uppercase"
                                    placeholder="e.g. TN01AB1234 or CAT-320D-12345"
                                    value={form.vehicleNumber || ''}
                                    onChange={(e) => handleChange('vehicleNumber', e.target.value.toUpperCase())}
                                />
                            </div>

                            <div>
                                <label className="label">Make {isRequired ? '*' : ''}</label>
                                <input
                                    className={`input ${errors.make ? 'border-red-500 focus:ring-red-400' : ''}`}
                                    data-error-field={errors.make ? 'true' : undefined}
                                    placeholder="e.g. JCB / Caterpillar / Komatsu"
                                    value={form.make || ''}
                                    onChange={(e) => handleChange('make', e.target.value)}
                                />
                                {errors.make && <p className="text-xs text-red-500 mt-1">{errors.make}</p>}
                            </div>

                            <div>
                                <label className="label">Model {isRequired ? '*' : ''}</label>
                                <input
                                    className={`input ${errors.model ? 'border-red-500 focus:ring-red-400' : ''}`}
                                    data-error-field={errors.model ? 'true' : undefined}
                                    placeholder="e.g. 3DX / PC210"
                                    value={form.model || ''}
                                    onChange={(e) => handleChange('model', e.target.value)}
                                />
                                {errors.model && <p className="text-xs text-red-500 mt-1">{errors.model}</p>}
                            </div>
                        </>
                    )}
                </>
            )}

            {isMotor && (
                <>
                    <div><label className="label">Vehicle Number {isRequired ? '*' : ''}</label>
                        <input
                            className={`input uppercase ${errors.vehicleNumber ? 'border-red-500 focus:ring-red-400' : ''}`}
                            data-error-field={errors.vehicleNumber ? 'true' : undefined}
                            placeholder="e.g. TN01AB1234"
                            title="Enter a valid vehicle registration number"
                            value={form.vehicleNumber || ''}
                            onChange={(e) => handleChange('vehicleNumber', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                        />
                        {errors.vehicleNumber && <p className="text-xs text-red-500 mt-1">{errors.vehicleNumber}</p>}
                    </div>

                    <div><label className="label">Vehicle Class</label>
                        <SearchableSelect
                            options={MOTOR_VEHICLE_CLASSES.map(c => ({ value: c, label: formatVehicleClass(c) }))}
                            value={form.vehicleClass || ''}
                            onChange={(val) => {
                                handleChange('vehicleClass', val);
                                if (val === 'CPA') {
                                    handleChange('make', '');
                                    handleChange('model', '');
                                    handleChange('idv', '');
                                    if (typeof setErrors === 'function') {
                                        setErrors((prev: any) => ({ ...prev, make: '', model: '' }));
                                    }
                                }
                            }}
                            allLabel="Select Class"
                            hasError={!!errors.vehicleClass}
                        />
                    </div>

                    {form.vehicleClass !== 'CPA' && (
                        <>
                            <div><label className="label">Make {isRequired ? '*' : ''}</label>
                                <input className={`input ${errors.make ? 'border-red-500 focus:ring-red-400' : ''}`} data-error-field={errors.make ? 'true' : undefined} placeholder="e.g. Maruti" value={form.make || ''} onChange={(e) => handleChange('make', e.target.value)} />
                                {errors.make && <p className="text-xs text-red-500 mt-1">{errors.make}</p>}
                            </div>
                            <div><label className="label">Model {isRequired ? '*' : ''}</label>
                                <input className={`input ${errors.model ? 'border-red-500 focus:ring-red-400' : ''}`} data-error-field={errors.model ? 'true' : undefined} placeholder="e.g. Swift" value={form.model || ''} onChange={(e) => handleChange('model', e.target.value)} />
                                {errors.model && <p className="text-xs text-red-500 mt-1">{errors.model}</p>}
                            </div>
                            <div><label className="label">Date of Registration</label>
                                <input type="date" className="input" value={form.registrationDate?.split('T')[0] || ''} onChange={(e) => handleChange('registrationDate', e.target.value)} />
                            </div>
                            <div><label className="label">IDV</label>
                                <input type="number" min="0" step="0.01" className="input" value={form.idv || ''} onChange={(e) => handleChange('idv', e.target.value)} />
                            </div>
                        </>
                    )}
                </>
            )}

            {(isMotor || form.policyType === 'other') && (
                <>
                    <div><label className="label">OD Premium</label>
                        <input type="number" min="0" step="0.01" className="input" value={form.od || ''} onChange={(e) => handleChange('od', e.target.value)} />
                    </div>
                    {isMotor && (
                        <div>
                            <label className="label">Discount (%) on OD</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                className={`input ${errors?.discountPercentage ? 'border-red-500 focus:ring-red-400' : ''}`}
                                placeholder="e.g. 20"
                                value={form.discountPercentage !== null && form.discountPercentage !== undefined ? form.discountPercentage.toString() : ''}
                                onChange={(e) => handleChange('discountPercentage', e.target.value)}
                            />
                            {errors?.discountPercentage && <p className="text-xs text-red-500 mt-1">{errors.discountPercentage}</p>}
                        </div>
                    )}
                    <div>
                        <label className="label">TP Premium</label>
                        <input type="number" min="0" step="0.01" className="input" value={form.tp || ''} onChange={(e) => handleChange('tp', e.target.value)} />
                    </div>
                </>
            )}

            {(isMotor || form.policyType === 'other' || isNonMotor) && (
                <div><label className="label">Tax (GST)</label>
                    <input type="number" min="0" step="0.01" className="input" value={form.tax || ''} onChange={(e) => handleChange('tax', e.target.value)} />
                </div>
            )}

            {(form.policyType === 'health' || form.policyType === 'life' || form.policyType === 'non_motor' || form.policyType === 'other') && (
                <div>
                    <label className="label">Sum Insured</label>
                    <input 
                        type="number" 
                        min="0" 
                        step="0.01" 
                        className="input" 
                        value={form.sumInsured || ''} 
                        onChange={(e) => handleChange('sumInsured', e.target.value)} 
                    />
                </div>
            )}

            <div><label className="label">{isMotor || form.policyType === 'other' ? 'Net Premium (OD + TP)' : 'Net Premium'} {isRequired ? '*' : ''}</label>
                <input type="number" min="0" step="0.01" className={`input ${errors.premiumAmount ? 'border-red-500 focus:ring-red-400' : ''}`} data-error-field={errors.premiumAmount ? 'true' : undefined} value={form.premiumAmount || ''} onChange={(e) => handleChange('premiumAmount', e.target.value)} />
                {errors.premiumAmount && <p className="text-xs text-red-500 mt-1">{errors.premiumAmount}</p>}
            </div>

            <div><label className="label">Total Premium (Net + Tax) {isRequired ? '*' : ''}</label>
                <input type="number" min="0" step="0.01" className={`input ${errors.totalPremium ? 'border-red-500 focus:ring-red-400' : ''}`} data-error-field={errors.totalPremium ? 'true' : undefined} value={form.totalPremium || ''} onChange={(e) => handleChange('totalPremium', e.target.value)} />
                {errors.totalPremium && <p className="text-xs text-red-500 mt-1">{errors.totalPremium}</p>}
            </div>
            
            {(() => {
                const hasDualDates = DUAL_DATE_VEHICLE_CLASSES.includes(form.vehicleClass);
                return (
                    <>
                        <div>
                            <label className="label">
                                {hasDualDates ? 'OD Start Date' : 'Start Date'} {isRequired ? '*' : ''}
                            </label>
                            <input
                                type="date"
                                className={`input ${errors.startDate ? 'border-red-500 focus:ring-red-400' : ''}`}
                                data-error-field={errors.startDate ? 'true' : undefined}
                                value={form.startDate?.split('T')[0] || ''}
                                onChange={(e) => handleChange('startDate', e.target.value)}
                            />
                            {errors.startDate && <p className="text-xs text-red-500 mt-1">{errors.startDate}</p>}
                        </div>

                        <div>
                            <label className="label">
                                {hasDualDates ? 'OD End Date' : 'Expiry Date'} {isRequired ? '*' : ''}
                            </label>
                            <input
                                type="date"
                                className={`input ${dateError || errors.expiryDate ? 'border-red-500 focus:ring-red-400' : ''}`}
                                data-error-field={(dateError || errors.expiryDate) ? 'true' : undefined}
                                min={form.startDate || undefined}
                                value={form.expiryDate?.split('T')[0] || ''}
                                onChange={(e) => handleChange('expiryDate', e.target.value)}
                            />
                            {(dateError || errors.expiryDate) && <p className="text-xs text-red-500 mt-1">{dateError || errors.expiryDate}</p>}
                        </div>

                        {hasDualDates && (
                            <>
                                <div>
                                    <label className="label">TP Start Date</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={form.tpStartDate?.split('T')[0] || ''}
                                        onChange={(e) => handleChange('tpStartDate', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label className="label">TP End Date</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={form.tpEndDate?.split('T')[0] || ''}
                                        onChange={(e) => handleChange('tpEndDate', e.target.value)}
                                    />
                                </div>
                            </>
                        )}
                    </>
                );
            })()}

            <div><label className="label">Payment Method</label>
                <SearchableSelect
                    dropUp={true}
                    options={['Cash', 'UPI', 'Cheque', 'Online', 'NEFT', 'APD'].map(m => ({ value: m, label: m }))}
                    value={form.paymentMethod || ''}
                    onChange={(val) => handleChange('paymentMethod', val)}
                    placeholder="Select Method"
                    hasError={!!errors.paymentMethod}
                />
            </div>

            {!isEditing && !isRenewal && (
                <div className="col-span-full">
                    <label className="label">Payment Collected at Issuance</label>

                    {/* 3-Button Payment Status Selector */}
                    <div className="grid grid-cols-3 gap-2 mb-3">
                        {([
                            { mode: 'pending', label: 'Pending', description: 'Not yet collected' },
                            { mode: 'partial', label: 'Partial', description: 'Part amount collected' },
                            { mode: 'paid',    label: 'Fully Paid', description: 'Full amount collected' },
                        ] as { mode: PaymentMode; label: string; description: string }[]).map(({ mode, label, description }) => (
                            <button
                                key={mode}
                                type="button"
                                onClick={() => handlePaymentModeChange(mode)}
                                className={`flex flex-col items-center justify-center px-3 py-2.5 rounded-xl border-2 text-center transition-all cursor-pointer ${
                                    paymentMode === mode
                                        ? mode === 'paid'
                                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                            : mode === 'partial'
                                            ? 'border-amber-500 bg-amber-50 text-amber-700'
                                            : 'border-surface-400 bg-surface-100 text-surface-700'
                                        : 'border-surface-200 bg-white text-surface-500 hover:border-surface-300'
                                }`}
                            >
                                <span className="text-sm font-semibold">{label}</span>
                                <span className="text-[10px] mt-0.5 opacity-70">{description}</span>
                            </button>
                        ))}
                    </div>

                    {/* Fully Paid: show auto-filled read-only confirmation */}
                    {paymentMode === 'paid' && fullPremiumValue > 0 && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                            <span className="text-xs text-emerald-700 font-medium">
                                Full premium of <strong>₹{fullPremiumValue.toLocaleString('en-IN')}</strong> will be recorded as collected.
                            </span>
                        </div>
                    )}

                    {/* Fully Paid: warn if premium not yet entered */}
                    {paymentMode === 'paid' && fullPremiumValue === 0 && (
                        <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
                            <span className="text-xs text-amber-700">Enter Total Premium above first to auto-fill the paid amount.</span>
                        </div>
                    )}

                    {/* Partial: show manual amount input */}
                    {paymentMode === 'partial' && (
                        <div>
                            <label className="label">Amount Collected (₹) *</label>
                            <input
                                type="number"
                                min="0.01"
                                max={fullPremiumValue || undefined}
                                step="0.01"
                                className="input"
                                placeholder="Enter amount collected so far..."
                                value={form.paidAmount || ''}
                                onChange={(e) => handleChange('paidAmount', e.target.value)}
                            />
                            {fullPremiumValue > 0 && (
                                <p className="text-[11px] text-surface-400 mt-1">
                                    Outstanding after this: ₹{(fullPremiumValue - (parseFloat(form.paidAmount) || 0)).toLocaleString('en-IN')}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            <QuickCustomerModal
                isOpen={quickCustomerModalOpen}
                onClose={() => setQuickCustomerModalOpen(false)}
                onCustomerCreated={handleCustomerCreated}
            />

        </div>
    );
};

export default PolicyFormFields;