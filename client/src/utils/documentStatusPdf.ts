import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './format';

export const DOCUMENT_PDF_AGENT_META: Record<'senthil' | 'krishnaveni', { name: string; code: string }> = {
    senthil: { name: 'G SENTHILKUMAR', code: 'AG00193064' },
    krishnaveni: { name: 'A KRISHNAVENI', code: 'AG00099553' },
};

export interface DocumentStatusPdfParams {
    policies: any[];
    agentAccount?: string;
    documentStatus?: string;
    dateFrom?: string;
    dateTo?: string;
}

export const generateDocumentStatusPdf = ({
    policies,
    agentAccount,
    documentStatus,
    dateFrom,
    dateTo,
}: DocumentStatusPdfParams): void => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.width;
    const margin = 14;

    // 1. Header Banner
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, pageWidth, 26, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('NEW INDIA ASSURANCE', margin, 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Document Submission Report', margin, 19);

    const generatedOnStr = formatDate(new Date());
    doc.setFont('helvetica', 'bold');
    doc.text(`Generated On: ${generatedOnStr}`, pageWidth - margin, 15, { align: 'right' });

    // 2. Agent & Filter Details Card
    const hasPeriod = Boolean(dateFrom || dateTo);
    const cardHeight = hasPeriod ? 24 : 20;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, 32, pageWidth - margin * 2, cardHeight, 2, 2, 'FD');

    const selectedMeta =
        agentAccount === 'senthil' || agentAccount === 'krishnaveni'
            ? DOCUMENT_PDF_AGENT_META[agentAccount]
            : null;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);

    if (selectedMeta) {
        doc.setFont('helvetica', 'bold');
        doc.text(`Agent Name: ${selectedMeta.name}`, margin + 4, 40);
        doc.text(`Agency Code: ${selectedMeta.code}`, margin + 4, 47);
    } else {
        doc.setFont('helvetica', 'bold');
        doc.text('Agents: All Accounts', margin + 4, 40);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.text(
            `${DOCUMENT_PDF_AGENT_META.senthil.name} (${DOCUMENT_PDF_AGENT_META.senthil.code})  |  ${DOCUMENT_PDF_AGENT_META.krishnaveni.name} (${DOCUMENT_PDF_AGENT_META.krishnaveni.code})`,
            margin + 4,
            47
        );
    }

    const statusLabel =
        documentStatus === 'submitted'
            ? 'Submitted'
            : documentStatus === 'not_submitted'
                ? 'Not Submitted'
                : 'All Status';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Status: ${statusLabel}`, pageWidth - margin - 4, 40, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Total Policies: ${policies.length}`, pageWidth - margin - 4, 47, { align: 'right' });

    if (hasPeriod) {
        const fromStr = dateFrom ? formatDate(dateFrom) : 'Start';
        const toStr = dateTo ? formatDate(dateTo) : 'End';
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Policy Start Period: ${fromStr} to ${toStr}`, margin + 4, 53);
    }

    // 3. Policies Table (sorted ascending by Policy Number for this PDF only)
    const sortedPolicies = [...policies].sort((a, b) => {
        const pA = String(a?.policyNumber || '').trim();
        const pB = String(b?.policyNumber || '').trim();
        if (!pA && !pB) return 0;
        if (!pA) return 1;
        if (!pB) return -1;
        return pA.localeCompare(pB, undefined, { numeric: true, sensitivity: 'base' });
    });

    const startY = 32 + cardHeight + 6;
    const rows = sortedPolicies.map((p, idx) => {
        const isSubmitted = p.documentStatus === 'submitted';
        const statusText = isSubmitted
            ? (p.documentSubmittedAt ? `Submitted (${formatDate(p.documentSubmittedAt)})` : 'Submitted')
            : 'Not Submitted';

        return [
            idx + 1,
            formatDate(p.startDate),
            p.customer?.name || '-',
            p.policyNumber || '-',
            p.vehicleNumber || '-',
            statusText,
        ];
    });

    autoTable(doc, {
        startY,
        margin: { left: margin, right: margin, bottom: 16 },
        head: [['S.No.', 'Policy Start Date', 'Customer Name', 'Policy No.', 'Vehicle No.', 'Document Status']],
        body: rows,
        theme: 'grid',
        headStyles: {
            fillColor: [30, 58, 138],
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'left',
        },
        styles: {
            fontSize: 8.5,
            cellPadding: 2.5,
            textColor: [30, 41, 59],
            lineColor: [226, 232, 240],
        },
        alternateRowStyles: {
            fillColor: [248, 250, 252],
        },
        columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 27 },
            2: { cellWidth: 42 },
            3: { cellWidth: 38 },
            4: { cellWidth: 27 },
            5: { cellWidth: 'auto', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 5) {
                const text = String(data.cell.raw || '');
                data.cell.styles.textColor = text.startsWith('Submitted') ? [5, 150, 105] : [180, 83, 9];
            }
        },
    });

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
            `New India Assurance - Document Status Report | Page ${i} of ${totalPages}`,
            pageWidth / 2,
            doc.internal.pageSize.height - 8,
            { align: 'center' }
        );
    }

    const todayTag = new Date().toISOString().slice(0, 10);
    const agentTag = selectedMeta ? selectedMeta.code : 'ALL_AGENTS';
    const statusTag = documentStatus ? documentStatus.toUpperCase() : 'ALL';
    doc.save(`New_India_Documents_${agentTag}_${statusTag}_${todayTag}.pdf`);
};
