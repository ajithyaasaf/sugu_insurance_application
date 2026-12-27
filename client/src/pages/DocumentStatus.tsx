import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import EmptyState from '../components/ui/EmptyState';
import SearchableSelect from '../components/ui/SearchableSelect';
import TableSkeleton from '../components/ui/TableSkeleton';
import Button from '../components/ui/Button';
import { formatDate, formatVehicleClass } from '../utils/format';
import { generateDocumentStatusPdf } from '../utils/documentStatusPdf';
import { AGENT_ACCOUNT_OPTIONS } from '../utils/constants';
import toast from 'react-hot-toast';
import {
    HiOutlineClipboardCheck,
    HiOutlineSearch,
    HiOutlineCheckCircle,
    HiOutlineClock,
    HiOutlineDocumentText,
    HiOutlineDocumentDownload,
    HiOutlineEye,
    HiOutlineRefresh,
    HiOutlineFilter,
} from 'react-icons/hi';

interface DocumentSummary {
    total: number;
    notSubmittedCount: number;
    submittedCount: number;
    senthilCount: number;
    krishnaveniCount: number;
}

const getTodayInputDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const toDateInputValue = (val?: string | Date | null) => {
    if (!val) return getTodayInputDate();
    const d = new Date(val);
    if (isNaN(d.getTime())) return getTodayInputDate();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

const formatAgentAccountLabel = (account?: string | null) => {
    if (account === 'senthil') return 'Senthil';
    if (account === 'krishnaveni') return 'Krishnaveni';
    return '—';
};

const DocumentStatus: React.FC = () => {
    const navigate = useNavigate();

    const [policies, setPolicies] = useState<any[]>([]);
    const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
    const [summary, setSummary] = useState<DocumentSummary>({
        total: 0,
        notSubmittedCount: 0,
        submittedCount: 0,
        senthilCount: 0,
        krishnaveniCount: 0,
    });
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [accountFilter, setAccountFilter] = useState('');
    const [dateFromFilter, setDateFromFilter] = useState('');
    const [dateToFilter, setDateToFilter] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    // Update Modal State
    const [selectedPolicy, setSelectedPolicy] = useState<any | null>(null);
    const [docStatusForm, setDocStatusForm] = useState<'submitted' | 'not_submitted'>('submitted');
    const [submittedDate, setSubmittedDate] = useState<string>(getTodayInputDate());
    const [documentNotes, setDocumentNotes] = useState<string>('');
    const [isUpdating, setIsUpdating] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    const fetchDocumentPolicies = useCallback(async (page = 1) => {
        setLoading(true);
        try {
            const res = await api.get('/policies/document-status', {
                params: {
                    page,
                    limit: 15,
                    search: search || undefined,
                    documentStatus: statusFilter || undefined,
                    agentAccount: accountFilter || undefined,
                    dateFrom: dateFromFilter || undefined,
                    dateTo: dateToFilter || undefined,
                },
            });
            setPolicies(res.data.data || []);
            setMeta({
                page: res.data.meta?.page || 1,
                totalPages: res.data.meta?.totalPages || 1,
                total: res.data.meta?.total || 0,
            });
            if (res.data.meta?.summary) {
                setSummary(res.data.meta.summary);
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to load document status list');
        } finally {
            setLoading(false);
        }
    }, [search, statusFilter, accountFilter, dateFromFilter, dateToFilter]);

    useEffect(() => {
        fetchDocumentPolicies(1);
    }, [fetchDocumentPolicies]);

    const openStatusModal = (policy: any) => {
        setSelectedPolicy(policy);
        const nextDefaultStatus =
            policy.documentStatus === 'submitted' ? 'submitted' : 'submitted';
        setDocStatusForm(nextDefaultStatus);
        setSubmittedDate(
            policy.documentStatus === 'submitted' && policy.documentSubmittedAt
                ? toDateInputValue(policy.documentSubmittedAt)
                : getTodayInputDate()
        );
        setDocumentNotes(policy.documentNotes || '');
    };

    const handleSaveStatus = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedPolicy) return;
        if (docStatusForm === 'submitted' && !submittedDate) {
            toast.error('Please select the submitted date');
            return;
        }

        setIsUpdating(true);
        try {
            await api.patch(`/policies/${selectedPolicy.id}/document-status`, {
                documentStatus: docStatusForm,
                documentSubmittedAt: docStatusForm === 'submitted' ? submittedDate : null,
                documentNotes: documentNotes.trim() || null,
            });
            toast.success(
                docStatusForm === 'submitted'
                    ? 'Marked documents as Submitted'
                    : 'Updated status to Not Submitted'
            );
            setSelectedPolicy(null);
            fetchDocumentPolicies(meta.page);
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to update document status');
        } finally {
            setIsUpdating(false);
        }
    };

    const handleExportPdf = async () => {
        setIsExporting(true);
        toast.loading('Generating Document Status PDF...', { id: 'doc-export-pdf' });
        try {
            const res = await api.get('/policies/document-status', {
                params: {
                    page: 1,
                    limit: 10000,
                    search: search || undefined,
                    documentStatus: statusFilter || undefined,
                    agentAccount: accountFilter || undefined,
                    dateFrom: dateFromFilter || undefined,
                    dateTo: dateToFilter || undefined,
                },
            });
            const exportPolicies = res.data.data || [];
            if (exportPolicies.length === 0) {
                toast.error('No matching policies to export', { id: 'doc-export-pdf' });
                return;
            }
            generateDocumentStatusPdf({
                policies: exportPolicies,
                agentAccount: accountFilter || undefined,
                documentStatus: statusFilter || undefined,
                dateFrom: dateFromFilter || undefined,
                dateTo: dateToFilter || undefined,
            });
            toast.success('Document Status PDF downloaded!', { id: 'doc-export-pdf' });
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to generate PDF', { id: 'doc-export-pdf' });
        } finally {
            setIsExporting(false);
        }
    };

    const activeFilterCount =
        (statusFilter ? 1 : 0) +
        (accountFilter ? 1 : 0) +
        (dateFromFilter ? 1 : 0) +
        (dateToFilter ? 1 : 0);

    return (
        <div className="space-y-4 animate-fade-in">
            <div className="page-header">
                <div>
                    <h1 className="page-title flex items-center gap-2">
                        <HiOutlineClipboardCheck className="w-6 h-6 text-primary-600" />
                        Document Status
                    </h1>
                    <p className="text-sm text-surface-500 mt-1">
                        Manage client document submissions for New India Assurance policies (Senthil & Krishnaveni).
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleExportPdf}
                        className="btn-primary"
                        disabled={loading || isExporting || policies.length === 0}
                    >
                        <HiOutlineDocumentDownload className="w-4 h-4" />
                        {isExporting ? 'Exporting...' : 'Export PDF'}
                    </button>
                    <button
                        type="button"
                        onClick={() => fetchDocumentPolicies(meta.page)}
                        className="btn-secondary"
                        disabled={loading}
                    >
                        <HiOutlineRefresh className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-4 border border-surface-200 shadow-sm flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0 border border-primary-100">
                        <HiOutlineDocumentText className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Total Tracked</p>
                        <p className="text-2xl font-black text-surface-900 mt-0.5">{summary.total}</p>
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter(statusFilter === 'not_submitted' ? '' : 'not_submitted')}
                    className={`bg-white rounded-2xl p-4 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${
                        statusFilter === 'not_submitted'
                            ? 'border-amber-400 ring-2 ring-amber-200'
                            : 'border-surface-200 hover:border-amber-300'
                    }`}
                >
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                        <HiOutlineClock className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Not Submitted</p>
                        <p className="text-2xl font-black text-amber-600 mt-0.5">{summary.notSubmittedCount}</p>
                    </div>
                </div>

                <div
                    onClick={() => setStatusFilter(statusFilter === 'submitted' ? '' : 'submitted')}
                    className={`bg-white rounded-2xl p-4 border shadow-sm flex items-center gap-3.5 cursor-pointer transition-all ${
                        statusFilter === 'submitted'
                            ? 'border-emerald-400 ring-2 ring-emerald-200'
                            : 'border-surface-200 hover:border-emerald-300'
                    }`}
                >
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                        <HiOutlineCheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Submitted</p>
                        <p className="text-2xl font-black text-emerald-600 mt-0.5">{summary.submittedCount}</p>
                    </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-surface-200 shadow-sm flex flex-col justify-center">
                    <p className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Account Split</p>
                    <div className="flex items-center gap-3 mt-1.5 text-sm font-bold">
                        <button
                            type="button"
                            onClick={() => setAccountFilter(accountFilter === 'senthil' ? '' : 'senthil')}
                            className={`px-2 py-0.5 rounded-lg border transition-colors ${
                                accountFilter === 'senthil'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                            }`}
                        >
                            Senthil: {summary.senthilCount}
                        </button>
                        <button
                            type="button"
                            onClick={() => setAccountFilter(accountFilter === 'krishnaveni' ? '' : 'krishnaveni')}
                            className={`px-2 py-0.5 rounded-lg border transition-colors ${
                                accountFilter === 'krishnaveni'
                                    ? 'bg-purple-600 text-white border-purple-600'
                                    : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                            }`}
                        >
                            Krishnaveni: {summary.krishnaveniCount}
                        </button>
                    </div>
                </div>
            </div>

            {/* Search & Filters */}
            <div className="card card-body bg-white border border-surface-200 shadow-sm p-4 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <div className="relative flex-1 max-w-xl">
                        <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
                        <input
                            className="input pl-10 w-full"
                            placeholder="Search by customer, phone, policy no, vehicle no..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setShowFilters(!showFilters)}
                            className={`btn-secondary flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border transition-all ${
                                showFilters
                                    ? 'bg-primary-50 border-primary-300 text-primary-700 shadow-inner'
                                    : 'bg-white border-surface-200 text-surface-700 hover:bg-surface-50 shadow-sm'
                            }`}
                        >
                            <HiOutlineFilter className="w-4 h-4" />
                            <span>Filters</span>
                            {activeFilterCount > 0 && (
                                <span className="ml-1 bg-primary-600 text-white px-2 py-0.5 rounded-full text-xs font-black">
                                    {activeFilterCount}
                                </span>
                            )}
                        </button>
                        {(search || activeFilterCount > 0) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    setStatusFilter('');
                                    setAccountFilter('');
                                    setDateFromFilter('');
                                    setDateToFilter('');
                                }}
                                className="text-xs font-bold text-red-500 hover:text-red-600 uppercase tracking-wider px-2 py-1"
                            >
                                Clear All
                            </button>
                        )}
                    </div>
                </div>

                {showFilters && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-dashed border-surface-200 animate-fade-in">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Document Status</label>
                            <SearchableSelect
                                className="w-full"
                                options={[
                                    { value: 'not_submitted', label: 'Not Submitted' },
                                    { value: 'submitted', label: 'Submitted' },
                                ]}
                                value={statusFilter}
                                onChange={setStatusFilter}
                                allLabel="All Status"
                                placeholder="Filter status..."
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Policy Account</label>
                            <SearchableSelect
                                className="w-full"
                                options={AGENT_ACCOUNT_OPTIONS.map(o => ({ value: o.value, label: o.label }))}
                                value={accountFilter}
                                onChange={setAccountFilter}
                                allLabel="All Accounts"
                                placeholder="Filter account..."
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Start Date From</label>
                            <input
                                type="date"
                                className="input w-full"
                                value={dateFromFilter}
                                onChange={(e) => setDateFromFilter(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-surface-500 uppercase tracking-wider">Start Date To</label>
                            <input
                                type="date"
                                className="input w-full"
                                value={dateToFilter}
                                onChange={(e) => setDateToFilter(e.target.value)}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Table / List */}
            {loading ? (
                <TableSkeleton cols={6} rows={6} />
            ) : policies.length === 0 ? (
                <EmptyState
                    message="No New India Assurance policies awaiting or matching document tracking yet."
                    icon={<HiOutlineClipboardCheck className="w-12 h-12" />}
                />
            ) : (
                <>
                    {/* Desktop Table */}
                    <div className="table-container hidden md:block">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Customer</th>
                                    <th>Policy / Vehicle</th>
                                    <th>Type</th>
                                    <th>Account</th>
                                    <th>Start Date</th>
                                    <th>Document Status</th>
                                    <th className="text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {policies.map((p) => {
                                    const isSubmitted = p.documentStatus === 'submitted';
                                    return (
                                        <tr key={p.id}>
                                            <td>
                                                <p className="font-semibold text-surface-900">{p.customer?.name || '—'}</p>
                                                <p className="text-xs text-surface-500">{p.customer?.phone || '—'}</p>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/policies/${p.id}`)}
                                                    className="font-mono text-xs font-semibold text-primary-600 hover:underline text-left"
                                                >
                                                    {p.policyNumber || '—'}
                                                </button>
                                                {p.vehicleNumber && (
                                                    <p className="text-xs text-surface-500 font-mono">{p.vehicleNumber}</p>
                                                )}
                                            </td>
                                            <td>
                                                <span className="capitalize text-xs font-medium text-surface-700">
                                                    {p.policyType === 'non_motor' ? 'Non Motor' : p.policyType}
                                                </span>
                                                {p.vehicleClass && (
                                                    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded border border-surface-200 text-[10px] font-medium bg-surface-50 text-surface-700">
                                                        {formatVehicleClass(p.vehicleClass)}
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                        p.agentAccount === 'krishnaveni'
                                                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                                                    }`}
                                                >
                                                    {formatAgentAccountLabel(p.agentAccount)}
                                                </span>
                                            </td>
                                            <td className="text-xs text-surface-600">{formatDate(p.startDate)}</td>
                                            <td>
                                                {isSubmitted ? (
                                                    <div>
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                                                            Submitted
                                                        </span>
                                                        <p className="text-[11px] text-surface-500 mt-0.5">
                                                            on {formatDate(p.documentSubmittedAt)}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                        <HiOutlineClock className="w-3.5 h-3.5" />
                                                        Not Submitted
                                                    </span>
                                                )}
                                                {p.documentNotes && (
                                                    <p className="text-[11px] text-surface-500 italic mt-0.5 max-w-[200px] truncate" title={p.documentNotes}>
                                                        {p.documentNotes}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openStatusModal(p)}
                                                        className={isSubmitted ? 'btn-secondary btn-sm text-xs' : 'btn-primary btn-sm text-xs'}
                                                    >
                                                        {isSubmitted ? 'Update Status' : 'Mark Submitted'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/policies/${p.id}`)}
                                                        className="btn-ghost btn-sm text-surface-500"
                                                        title="View Policy Details"
                                                    >
                                                        <HiOutlineEye className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden space-y-3">
                        {policies.map((p) => {
                            const isSubmitted = p.documentStatus === 'submitted';
                            return (
                                <div key={p.id} className="card card-body space-y-3">
                                    <div className="flex justify-between items-start gap-2">
                                        <div>
                                            <p className="font-semibold text-surface-900">{p.customer?.name || '—'}</p>
                                            <p className="text-xs text-surface-500">{p.customer?.phone || '—'}</p>
                                            <p className="text-xs font-mono text-primary-600 mt-1">
                                                {p.policyNumber || '—'}{p.vehicleNumber ? ` • ${p.vehicleNumber}` : ''}
                                            </p>
                                        </div>
                                        <span
                                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                p.agentAccount === 'krishnaveni'
                                                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                                            }`}
                                        >
                                            {formatAgentAccountLabel(p.agentAccount)}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-xs pt-2 border-t border-surface-100">
                                        <span className="text-surface-500">Start: {formatDate(p.startDate)}</span>
                                        {isSubmitted ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                Submitted ({formatDate(p.documentSubmittedAt)})
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                Not Submitted
                                            </span>
                                        )}
                                    </div>

                                    {p.documentNotes && (
                                        <p className="text-xs text-surface-500 italic">{p.documentNotes}</p>
                                    )}

                                    <div className="flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openStatusModal(p)}
                                            className={`${isSubmitted ? 'btn-secondary' : 'btn-primary'} btn-sm flex-1`}
                                        >
                                            {isSubmitted ? 'Update Status' : 'Mark Submitted'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/policies/${p.id}`)}
                                            className="btn-secondary btn-sm"
                                        >
                                            Details
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <Pagination
                        page={meta.page}
                        totalPages={meta.totalPages}
                        onPageChange={(nextPage) => fetchDocumentPolicies(nextPage)}
                    />
                </>
            )}

            {/* Document Status Update Modal */}
            <Modal
                isOpen={!!selectedPolicy}
                onClose={() => setSelectedPolicy(null)}
                title="Update Document Status"
                size="md"
            >
                {selectedPolicy && (
                    <form onSubmit={handleSaveStatus} className="space-y-4">
                        <div className="bg-surface-50 border border-surface-200 rounded-xl p-3.5 text-xs space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-surface-900 text-sm">{selectedPolicy.customer?.name}</span>
                                <span className="px-2 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    {formatAgentAccountLabel(selectedPolicy.agentAccount)}
                                </span>
                            </div>
                            <p className="text-surface-600 font-mono">
                                Policy: {selectedPolicy.policyNumber || '—'}
                                {selectedPolicy.vehicleNumber ? ` | Vehicle: ${selectedPolicy.vehicleNumber}` : ''}
                            </p>
                        </div>

                        <div>
                            <label className="label">Submission Status *</label>
                            <div className="grid grid-cols-2 gap-3">
                                <label
                                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-semibold cursor-pointer transition-all ${
                                        docStatusForm === 'submitted'
                                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                            : 'border-surface-200 bg-white text-surface-600 hover:border-surface-300'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="docStatusForm"
                                        value="submitted"
                                        checked={docStatusForm === 'submitted'}
                                        onChange={() => {
                                            setDocStatusForm('submitted');
                                            if (!submittedDate) setSubmittedDate(getTodayInputDate());
                                        }}
                                        className="w-4 h-4 text-emerald-600"
                                    />
                                    <span>Document Submitted</span>
                                </label>
                                <label
                                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-semibold cursor-pointer transition-all ${
                                        docStatusForm === 'not_submitted'
                                            ? 'border-amber-500 bg-amber-50 text-amber-700'
                                            : 'border-surface-200 bg-white text-surface-600 hover:border-surface-300'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="docStatusForm"
                                        value="not_submitted"
                                        checked={docStatusForm === 'not_submitted'}
                                        onChange={() => setDocStatusForm('not_submitted')}
                                        className="w-4 h-4 text-amber-600"
                                    />
                                    <span>Not Submitted</span>
                                </label>
                            </div>
                        </div>

                        {docStatusForm === 'submitted' && (
                            <div>
                                <label className="label">Submitted Date *</label>
                                <input
                                    type="date"
                                    className="input"
                                    value={submittedDate}
                                    onChange={(e) => setSubmittedDate(e.target.value)}
                                    required
                                />
                            </div>
                        )}

                        <div>
                            <label className="label">Document Notes (Optional)</label>
                            <textarea
                                className="input"
                                rows={2}
                                maxLength={500}
                                placeholder="e.g. RC copy, Aadhaar & proposal form submitted"
                                value={documentNotes}
                                onChange={(e) => setDocumentNotes(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setSelectedPolicy(null)}
                                className="btn-secondary flex-1"
                                disabled={isUpdating}
                            >
                                Cancel
                            </button>
                            <Button type="submit" isLoading={isUpdating} className="btn-primary flex-1">
                                Save Status
                            </Button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
};

export default DocumentStatus;
