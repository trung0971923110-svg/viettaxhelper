export type NewsCategory =
  | "all"
  | "hot"
  | "luat-moi"
  | "giam-tru-npt"
  | "tien-luong-bhxh"
  | "etax-quyet-toan";

export type LegalDocCategory =
  | "all"
  | "Luật"
  | "Nghị quyết"
  | "Nghị định"
  | "Thông tư"
  | "Công văn";

export type ImpactLevel = "urgent" | "important" | "info";

export interface TaxNewsItem {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  publishedAt: string;
  source: string;
  author: string;
  impactLevel: ImpactLevel;
  tag: string;
  keyTakeaways: string[];
  relatedLawCode?: string;
  officialUrl?: string;
  isLiveGoogleNews?: boolean;
  newsSourceEngine?: string;
}

export interface TaxLegalDoc {
  id: string;
  code: string; // Số hiệu văn bản
  title: string; // Tên văn bản
  issuer: string; // Cơ quan ban hành (Quốc hội, Chính phủ, Bộ Tài chính...)
  issueDate: string; // Ngày ban hành
  effectiveDate: string; // Ngày có hiệu lực
  status: "active" | "upcoming" | "amended";
  statusText: string;
  category: "Luật" | "Nghị quyết" | "Nghị định" | "Thông tư" | "Công văn";
  summary: string;
  keyChanges: string[];
  officialUrl?: string;
  impactSubject: string; // Đối tượng chịu tác động chính
  isLiveSynced?: boolean; // Cờ đánh dấu văn bản được đồng bộ thời gian thực
  syncTimestamp?: string; // Thời điểm đồng bộ gần nhất
  sourceEngine?: string; // Nguồn đồng bộ
  sourceName?: string;
  urgencyLevel?: ImpactLevel;
}

export interface RealtimeTaxTicker {
  personalDeduction: string;
  dependentDeduction: string;
  baseSalary: string;
  bhtnRate: string;
  taxBracketsCount: number;
  lastUpdated: string;
  taxSeasonStatus: string;
}
