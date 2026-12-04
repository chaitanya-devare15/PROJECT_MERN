import {
  LISTING_CONDITIONS,
  LISTING_TYPES,
  type ListingCondition,
  type ListingType,
} from '../constants/domain.js';
import type { ValidationResult } from '../middlewares/validate.middleware.js';
import type { FieldValidationError } from '../utils/errors.js';

export interface CreateOrUpdateListingBody {
  title: string;
  category: string;
  type: ListingType;
  condition: ListingCondition;
  priceInr?: number;
  exchangeFor?: string;
  handoverSpot: string;
  notes?: string;
  imageUrl?: string;
  asDraft?: boolean;
  expectedUpdatedAt?: string;
}

export interface ListListingsQuery {
  q: string;
  category: string;
  type: 'All' | ListingType;
  condition: 'All' | ListingCondition;
  availability: 'active' | 'all';
  minPrice: number | null;
  maxPrice: number | null;
  sort: 'latest' | 'price-asc' | 'price-desc';
  savedOnly: boolean;
  mine: boolean;
  page: number;
  limit: number;
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  if (/^svg:[a-z0-9_-]+$/i.test(trimmed)) return true;
  if (trimmed.startsWith('https://')) return true;
  return false;
}

export function validateListingBody(
  body: unknown
): ValidationResult<CreateOrUpdateListingBody> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: [{ field: 'body', message: 'Invalid request body.' }] };
  }
  const b = body as Record<string, unknown>;
  const errors: FieldValidationError[] = [];

  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const category = typeof b.category === 'string' ? b.category.trim() : '';
  const type = typeof b.type === 'string' ? b.type.trim() : '';
  const condition = typeof b.condition === 'string' ? b.condition.trim() : '';
  const handoverSpot = typeof b.handoverSpot === 'string' ? b.handoverSpot.trim() : '';
  const exchangeFor = typeof b.exchangeFor === 'string' ? b.exchangeFor.trim() : '';
  const notes = typeof b.notes === 'string' ? b.notes.trim() : '';
  const imageUrl = typeof b.imageUrl === 'string' ? b.imageUrl.trim() : 'svg:breadboard';
  const asDraft = Boolean(b.asDraft);
  const expectedUpdatedAt =
    typeof b.expectedUpdatedAt === 'string' ? b.expectedUpdatedAt.trim() : undefined;

  if (title.length < 3 || title.length > 140) {
    errors.push({ field: 'title', message: 'Item title must be 3–140 characters.' });
  }
  if (!category) {
    errors.push({ field: 'category', message: 'Category is required.' });
  }
  if (!LISTING_TYPES.includes(type as ListingType)) {
    errors.push({
      field: 'type',
      message: 'Listing type must be Sale, Exchange, or Donation.',
    });
  }
  if (!LISTING_CONDITIONS.includes(condition as ListingCondition)) {
    errors.push({
      field: 'condition',
      message: 'Condition must be Like New, Good · Clean, or Well Used.',
    });
  }
  if (handoverSpot.length < 2 || handoverSpot.length > 120) {
    errors.push({
      field: 'handoverSpot',
      message: 'Handover spot must be 2–120 characters.',
    });
  }
  if (notes.length > 1000) {
    errors.push({ field: 'notes', message: 'Item notes cannot exceed 1000 characters.' });
  }
  if (exchangeFor.length > 300) {
    errors.push({
      field: 'exchangeFor',
      message: 'Exchange/notes field cannot exceed 300 characters.',
    });
  }
  if (!isSafeImageUrl(imageUrl)) {
    errors.push({
      field: 'imageUrl',
      message: 'Image URL must be an uploaded asset, preset image, or SVG key.',
    });
  }

  let parsedPrice: number | undefined;
  if (type === 'Sale') {
    const num = Number(b.priceInr);
    if (
      b.priceInr === undefined ||
      b.priceInr === null ||
      b.priceInr === '' ||
      !Number.isFinite(num) ||
      num < 1 ||
      num > 500000
    ) {
      errors.push({
        field: 'priceInr',
        message: 'Sale listings require a positive price in INR (₹1 – ₹500,000).',
      });
    } else {
      parsedPrice = Math.round(num);
    }
  } else if (type === 'Donation') {
    if (b.priceInr !== undefined && b.priceInr !== null && b.priceInr !== '' && Number(b.priceInr) > 0) {
      errors.push({
        field: 'priceInr',
        message: 'Donation listings are free (₹0) and cannot have a price.',
      });
    }
  } else if (type === 'Exchange') {
    if (exchangeFor.length < 2) {
      errors.push({
        field: 'exchangeFor',
        message: 'Exchange listings require describing the desired item.',
      });
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      category,
      type: type as ListingType,
      condition: condition as ListingCondition,
      ...(parsedPrice !== undefined ? { priceInr: parsedPrice } : {}),
      exchangeFor,
      handoverSpot,
      notes,
      imageUrl,
      asDraft,
      ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
    },
  };
}

export function validateListListingsQuery(
  query: unknown
): ValidationResult<ListListingsQuery> {
  const qObj =
    typeof query === 'object' && query !== null
      ? (query as Record<string, unknown>)
      : {};
  const errors: FieldValidationError[] = [];

  const q = typeof qObj.q === 'string' ? qObj.q.trim().slice(0, 100) : '';
  const category = typeof qObj.category === 'string' ? qObj.category.trim() : 'All';
  const rawType = typeof qObj.type === 'string' ? qObj.type.trim() : 'All';
  const rawCondition = typeof qObj.condition === 'string' ? qObj.condition.trim() : 'All';
  const rawAvailability =
    typeof qObj.availability === 'string' ? qObj.availability.trim() : 'active';
  const rawSort = typeof qObj.sort === 'string' ? qObj.sort.trim() : 'latest';

  if (rawType !== 'All' && !LISTING_TYPES.includes(rawType as ListingType)) {
    errors.push({ field: 'type', message: 'Invalid listing type filter.' });
  }
  if (
    rawCondition !== 'All' &&
    !LISTING_CONDITIONS.includes(rawCondition as ListingCondition)
  ) {
    errors.push({ field: 'condition', message: 'Invalid condition filter.' });
  }
  if (rawAvailability !== 'active' && rawAvailability !== 'all') {
    errors.push({ field: 'availability', message: 'Invalid availability filter.' });
  }
  if (!['latest', 'price-asc', 'price-desc'].includes(rawSort)) {
    errors.push({ field: 'sort', message: 'Invalid sort parameter.' });
  }

  let minPrice: number | null = null;
  let maxPrice: number | null = null;
  if (qObj.minPrice !== undefined && qObj.minPrice !== '') {
    const n = Number(qObj.minPrice);
    if (!Number.isFinite(n) || n < 0) {
      errors.push({ field: 'minPrice', message: 'Minimum price must be ₹0 or higher.' });
    } else {
      minPrice = n;
    }
  }
  if (qObj.maxPrice !== undefined && qObj.maxPrice !== '') {
    const n = Number(qObj.maxPrice);
    if (!Number.isFinite(n) || n < 0) {
      errors.push({ field: 'maxPrice', message: 'Maximum price must be ₹0 or higher.' });
    } else {
      maxPrice = n;
    }
  }
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    errors.push({
      field: 'minPrice',
      message: 'Minimum price cannot exceed maximum price.',
    });
  }

  const pageRaw = qObj.page !== undefined ? Number(qObj.page) : 1;
  const limitRaw = qObj.limit !== undefined ? Number(qObj.limit) : 50;
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100 ? limitRaw : 50;

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      q,
      category: category || 'All',
      type: rawType as 'All' | ListingType,
      condition: rawCondition as 'All' | ListingCondition,
      availability: rawAvailability as 'active' | 'all',
      minPrice,
      maxPrice,
      sort: rawSort as 'latest' | 'price-asc' | 'price-desc',
      savedOnly: qObj.savedOnly === 'true',
      mine: qObj.mine === 'true',
      page,
      limit,
    },
  };
}
