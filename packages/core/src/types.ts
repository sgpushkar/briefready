export type Status = 'confirmed' | 'unclear' | 'missing';
export type DomainPackId = 'web' | 'mobile' | 'design';
export interface Quote { start: number; end: number; text: string }
export type DecisionKey =
  | 'deliverable_type' | 'pages' | 'features' | 'content' | 'visual_direction'
  | 'deadline' | 'budget' | 'revisions' | 'hosting' | 'tech' | 'audience'
  | 'done' | 'approver' | 'support';
export interface ReviewItem {
  id: string; decision: DecisionKey; status: Status;
  quote?: Quote; value?: string; reason: string;
  source: 'rule' | 'model' | 'user';
}
export type ConfirmedItem = ReviewItem & { status: 'confirmed'; quote: Quote };
export interface Brief { fields: Record<DecisionKey, string>; checklist: string[] }
