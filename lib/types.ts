export type PriceType = "free" | "paid" | "mixed";

export interface Event {
  id: string;
  seriesId?: string;
  seriesOrder?: number;
  seriesMembershipLoaded?: boolean;
  title: string;
  shortDescription: string;
  description: string;
  date: string;
  endDate?: string;
  recurrenceType?: "none" | "weekly";
  recurrenceWeekdays?: number[];
  recurrenceIncludeDates?: string[];
  recurrenceExcludeDates?: string[];
  recurrenceNote?: string;
  time: string;
  district: string;
  venue?: string;
  mtrStation: string;
  ageRange: string;
  organizer: string;
  tags: string[];
  category: string;
  priceType: PriceType;
  price?: string;
  senFriendly: boolean;
  indoor?: boolean;
  image: string;
  coverImageOffsetX?: number;
  coverImageOffsetY?: number;
  coverImageZoom?: number;
  officialLink?: string;
  officialWebsite?: string;
  featured?: boolean;
  updatedAt?: string;
  publishedAt?: string;
  address?: string;
}

export interface EventFilters {
  keyword?: string;
  date?: string;
  district?: string;
  mtrStation?: string;
  ageGroup?: string;
  priceType?: PriceType | "";
  category?: string;
  senFriendly?: boolean;
}
