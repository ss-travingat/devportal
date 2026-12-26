export type ModerationService = 'amazon' | 'google';
export type Decision = 'block' | 'review' | 'allow' | 'error';

export interface ServiceResult {
  decision: Decision;
  reason: string;
  found: string; // what the service reported, or the error
  ms: number | null;
}

export interface TestPhoto extends Partial<Record<ModerationService, ServiceResult>> {
  id: string;
  photo: string; // "beach/IMG_1.jpg"
  group: string; // the folder
  url: string; // signed, expires
  difficult?: boolean; // violence, weapons, hate symbols: blurred in the list
}

export interface ServiceTotals {
  checked: number;
  errors: number;
  block: number;
  review: number;
  allow: number;
  median_ms: number | null;
  p95_ms: number | null;
}

export interface TestResults {
  created_at: string;
  services: ModerationService[];
  totals: Partial<Record<ModerationService, ServiceTotals>>;
  suggestion: string;
  photos: TestPhoto[];
}
