import { jsPDF } from 'jspdf';
import {
  getPack,
  getTaxonomy,
  type DomainPackId,
  type ForkCard,
  type ReviewItem,
} from '@briefready/core';

function toPdfAscii(s: string): string {
  return s
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

export function exportBriefPdf({
  pack,
  items,
  briefLines,
  deliverableChecklist,
  answers,
  forkList,
  forkResolutions,
  rankedQuestions,
  receipt,
}: {
  pack: DomainPackId;
  items: ReviewItem[];
  briefLines: string;
  deliverableChecklist: ReviewItem[];
  answers: Record<string, string>;
  forkList: ForkCard[];
  forkResolutions: Record<string, string>;
  rankedQuestions: Array<{ question: string; unblocks: number }>;
  receipt: string;
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const taxonomy = getTaxonomy(pack);
  const packLabel = getPack(pack).label;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  // Deep Navy Warm Editorial Header Banner
  doc.setFillColor(36, 59, 74);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('BriefReady Scope Brief', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 215, 223);
  doc.text(
    toPdfAscii(`Pack: ${packLabel}  |  Generated: ${new Date().toLocaleDateString()}  |  Quote-verified`),
    margin,
    58,
  );
  if (receipt) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.text(`SHA-256: ${receipt.slice(0, 32)}...`, margin, 72);
  }

  y = 114;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addSectionTitle = (title: string) => {
    ensureSpace(32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(36, 59, 74);
    doc.text(toPdfAscii(title.toUpperCase()), margin, y);
    y += 6;
    doc.setDrawColor(217, 154, 101);
    doc.setLineWidth(1.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const addWrappedLines = (lines: string[], color: [number, number, number] = [32, 43, 51]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(color[0], color[1], color[2]);
    for (const rawLine of lines) {
      const safe = toPdfAscii(rawLine);
      if (!safe.trim()) {
        y += 6;
        continue;
      }
      const wrapped = doc.splitTextToSize(safe, contentWidth) as string[];
      ensureSpace(wrapped.length * 13 + 4);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 3;
    }
  };

  const settled = items.filter((i) => i.status === 'confirmed').length;
  addSectionTitle(`Decision Matrix (${settled}/${items.length} settled)`);
  addWrappedLines(briefLines.split('\n'));
  y += 6;

  addSectionTitle('Deliverables Checklist (Quoted Scope)');
  if (deliverableChecklist.length > 0) {
    addWrappedLines(
      deliverableChecklist.map(
        (d) => `[x] ${taxonomy[d.decision].label}: "${d.quote?.text ?? answers[d.id] ?? ''}"`,
      ),
    );
  } else {
    addWrappedLines(['[ ] No explicit deliverables confirmed yet.'], [78, 91, 102]);
  }
  y += 6;

  if (forkList.length > 0) {
    addSectionTitle('Ambiguous Terms & Interpretations');
    addWrappedLines(
      forkList.map((f) => {
        const chosen = forkResolutions[f.term];
        return chosen
          ? `"${f.term}" -> Client clarified: ${chosen}`
          : `"${f.term}" -> Unresolved (${f.question})`;
      }),
    );
    y += 6;
  }

  addSectionTitle('Open Follow-up Questions');
  if (rankedQuestions.length > 0) {
    addWrappedLines(
      rankedQuestions.map(
        (q, i) => `${i + 1}. ${q.question}${q.unblocks > 0 ? ` (unblocks ${q.unblocks})` : ''}`,
      ),
    );
  } else {
    addWrappedLines(['All key decisions confirmed -- no open questions remaining.'], [30, 82, 75]);
  }

  if (receipt) {
    ensureSpace(34);
    y += 8;
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(78, 91, 102);
    doc.text(`Original Request SHA-256 Receipt: ${receipt}`, margin, y);
  }

  doc.save(`briefready-${pack}-brief.pdf`);
}
