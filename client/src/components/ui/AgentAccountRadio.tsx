import React from 'react';
import { AGENT_ACCOUNT_OPTIONS, type AgentAccount } from '../../utils/constants';

interface AgentAccountRadioProps {
    value: string;
    onChange: (value: AgentAccount) => void;
    error?: string;
    required?: boolean;
    name?: string;
}

/**
 * Reusable radio-button group for choosing the agency account (Senthil or Krishnaveni)
 * whenever New India Assurance is selected on a policy or lead form.
 */
const AgentAccountRadio: React.FC<AgentAccountRadioProps> = ({
    value,
    onChange,
    error,
    required = true,
    name = 'agentAccount',
}) => {
    return (
        <div
            className={`col-span-full rounded-xl border p-3.5 transition-colors ${
                error
                    ? 'border-red-400 bg-red-50/40'
                    : 'border-primary-200 bg-primary-50/35'
            }`}
            data-error-field={error ? 'true' : undefined}
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                    <label className="text-xs font-bold text-surface-800 uppercase tracking-wider block">
                        Policy Account (New India Assurance) {required ? '*' : ''}
                    </label>
                    <p className="text-[11px] text-surface-500 mt-0.5">
                        Select under whose account this policy is issued for document submission tracking.
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 shrink-0 sm:min-w-[260px]">
                    {AGENT_ACCOUNT_OPTIONS.map((opt) => {
                        const checked = value === opt.value;
                        return (
                            <label
                                key={opt.value}
                                className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border-2 text-sm font-semibold cursor-pointer transition-all ${
                                    checked
                                        ? 'border-primary-600 bg-white text-primary-700 shadow-sm'
                                        : 'border-surface-200 bg-white/80 text-surface-600 hover:border-surface-300'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name={name}
                                    value={opt.value}
                                    checked={checked}
                                    onChange={() => onChange(opt.value)}
                                    className="w-4 h-4 text-primary-600 border-surface-300 focus:ring-primary-500 cursor-pointer"
                                />
                                <span>{opt.label}</span>
                            </label>
                        );
                    })}
                </div>
            </div>
            {error && <p className="text-xs text-red-600 mt-2 font-medium">{error}</p>}
        </div>
    );
};

export default AgentAccountRadio;
