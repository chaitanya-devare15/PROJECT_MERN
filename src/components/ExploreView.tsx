import React, { useMemo, useState } from 'react';
import {
  AccountProfile,
  CategoryItem,
  Listing,
  ListingType,
} from '../types/reloop';
import { OwnerAvatar } from './OwnerAvatar';
import { ResilientImage } from './ResilientImage';

interface ExploreViewProps {
  listings: Listing[];
  accounts: AccountProfile[];
  categories: CategoryItem[];
  currentUser: AccountProfile | null;
  savedIds: string[];
  onSelectListing: (listingId: string) => void;
  onToggleSave: (listingId: string) => void;
  onGoToPost: () => void;
  onOpenProfile: () => void;
}

const TYPES: Array<'All' | ListingType> = ['All', 'Sale', 'Exchange', 'Donation'];

type SortOption = 'latest' | 'price-asc' | 'price-desc';

export const ExploreView: React.FC<ExploreViewProps> = ({
  listings,
  accounts,
  categories,
  currentUser,
  savedIds,
  onSelectListing,
  onToggleSave,
  onGoToPost,
  onOpenProfile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<'All' | ListingType>('All');
  const [selectedCondition, setSelectedCondition] = useState<string>('All');
  const [availabilityFilter, setAvailabilityFilter] = useState<'active' | 'all'>('active');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).map((c) => c.name),
    [categories]
  );

  const isGuestOrUnverified =
    !currentUser || currentUser.verificationStatus !== 'Verified';

  const priceValidationError = useMemo(() => {
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;
    if (min !== null && (Number.isNaN(min) || min < 0)) {
      return 'Minimum price must be ₹0 or higher.';
    }
    if (max !== null && (Number.isNaN(max) || max < 0)) {
      return 'Maximum price must be ₹0 or higher.';
    }
    if (min !== null && max !== null && min > max) {
      return 'Minimum price cannot exceed maximum price.';
    }
    return '';
  }, [minPrice, maxPrice]);

  const campusScopedListings = useMemo(() => {
    const college = currentUser?.college || 'NIT Trichy';
    return listings.filter((item) => {
      // Only show public marketplace states (Active, Reserved, Completed when toggled)
      if (
        item.status === 'Draft' ||
        item.status === 'Pending Moderation' ||
        item.status === 'Rejected' ||
        item.status === 'Removed'
      ) {
        return false;
      }
      return item.campusScope.toLowerCase().includes(college.toLowerCase());
    });
  }, [listings, currentUser]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = !priceValidationError && minPrice.trim() ? Number(minPrice) : null;
    const max = !priceValidationError && maxPrice.trim() ? Number(maxPrice) : null;

    const list = campusScopedListings.filter((item) => {
      if (availabilityFilter === 'active' && item.status !== 'Active') return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedType !== 'All' && item.type !== selectedType) return false;
      if (selectedCondition !== 'All' && item.condition !== selectedCondition) return false;
      if (showSavedOnly && !savedIds.includes(item.id)) return false;

      // Price filter applies strictly to Sale listings (FR-SEARCH-03)
      if (min !== null || max !== null) {
        if (item.type !== 'Sale') return false;
        const price = item.priceInr ?? 0;
        if (min !== null && price < min) return false;
        if (max !== null && price > max) return false;
      }

      if (!q) return true;
      const owner = accounts.find((a) => a.id === item.ownerId);
      return (
        item.title.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.exchangeFor.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (owner?.name.toLowerCase().includes(q) ?? false) ||
        (owner?.privacy.showHostel && owner.hostel.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') {
        return (a.priceInr ?? Number.MAX_SAFE_INTEGER) - (b.priceInr ?? Number.MAX_SAFE_INTEGER);
      }
      if (sortBy === 'price-desc') {
        return (b.priceInr ?? -1) - (a.priceInr ?? -1);
      }
      return b.createdAt - a.createdAt || a.id.localeCompare(b.id);
    });
  }, [
    campusScopedListings,
    availabilityFilter,
    selectedCategory,
    selectedType,
    selectedCondition,
    showSavedOnly,
    savedIds,
    minPrice,
    maxPrice,
    priceValidationError,
    searchQuery,
    accounts,
    sortBy,
  ]);

  const activeCount = useMemo(
    () => campusScopedListings.filter((item) => item.status === 'Active').length,
    [campusScopedListings]
  );

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedType('All');
    setSelectedCondition('All');
    setAvailabilityFilter('active');
    setSortBy('latest');
    setMinPrice('');
    setMaxPrice('');
    setShowSavedOnly(false);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-page-margin md:px-8 pt-gutter-lg md:pt-8 pb-24 md:pb-12 flex flex-col gap-gutter-lg">
      {/* Verification / Account Status Banner (FR-AUTH-06, FR-USER-03) */}
      {isGuestOrUnverified && (
        <div
          role="status"
          className="rounded border-[1.5px] border-warning bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
        >
          <div className="flex items-start sm:items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5 sm:mt-0">
              verified_user
            </span>
            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {!currentUser
                ? 'Guest preview mode: verify your college affiliation to post listings or contact students.'
                : currentUser.verificationStatus === 'Suspended'
                  ? `Account suspended${currentUser.suspensionReason ? `: ${currentUser.suspensionReason}` : ''}. Protected marketplace actions are disabled.`
                  : `Verification pending for ${currentUser.college}: complete student verification to unlock posting and requests.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="px-3.5 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md whitespace-nowrap shrink-0"
          >
            {!currentUser ? 'Register / Verify' : 'Check account status'}
          </button>
        </div>
      )}

      {/* Feed Intro & Search */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>{currentUser?.college || 'NIT Trichy'} Campus Feed</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{activeCount} active items</span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-[32px] md:leading-[38px] text-light-on-surface dark:text-dark-on-surface text-balance">
            Buy, swap &amp; donate verified campus essentials
          </h1>
        </div>

        <div className="w-full md:w-80 relative">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search books, calculator, hostel..."
            aria-label="Search campus listings"
            className="w-full pl-9 pr-3 py-2.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:outline-none focus:border-light-secondary dark:focus:border-dark-secondary"
          />
        </div>
      </section>

      {/* Category & Type Filter Bar */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Filter by category"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          >
            {['All', ...activeCategories].map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-2 rounded border-[1.5px] font-label text-label-md transition-colors duration-100 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-light-on-surface dark:bg-dark-on-surface text-light-surface dark:text-dark-surface border-light-on-surface dark:border-dark-on-surface'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Type, Saved & More Filters */}
          <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
            <div className="flex items-center rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-0.5">
              {TYPES.map((type) => {
                const active = selectedType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedType(type)}
                    className={`px-2.5 py-1.5 rounded-sm font-label text-label-sm transition-colors duration-100 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={showSavedOnly}
              onClick={() => setShowSavedOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded border-[1.5px] font-label text-label-sm transition-colors duration-100 whitespace-nowrap shrink-0 ${
                showSavedOnly
                  ? 'border-light-primary dark:border-dark-primary bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[16px] ${showSavedOnly ? 'material-symbols-filled' : ''}`}
                aria-hidden="true"
              >
                bookmark
              </span>
              <span>Saved</span>
            </button>

            <button
              type="button"
              aria-expanded={showMoreFilters}
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded border-[1.5px] font-label text-label-sm transition-colors duration-100 whitespace-nowrap shrink-0 ${
                showMoreFilters
                  ? 'border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                  : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                tune
              </span>
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Expandable Condition, Availability, Price Range & Sort Bar (FR-SEARCH-03, 04, 05) */}
        {showMoreFilters && (
          <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-condition"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Condition
              </label>
              <select
                id="filter-condition"
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="All">All conditions</option>
                <option value="Like New">Like New</option>
                <option value="Good · Clean">Good · Clean</option>
                <option value="Well Used">Well Used</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-availability"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Availability
              </label>
              <select
                id="filter-availability"
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value as 'active' | 'all')}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="active">Active only</option>
                <option value="all">Include Reserved &amp; Completed</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sale price range (₹)
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min ₹"
                  aria-label="Minimum sale price in INR"
                  className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-2 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface"
                />
                <span className="text-light-on-surface-variant">–</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max ₹"
                  aria-label="Maximum sale price in INR"
                  className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-2 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
              {priceValidationError && (
                <span className="font-body text-[11px] text-light-error dark:text-dark-error">
                  {priceValidationError}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-sort"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Sort by
              </label>
              <select
                id="filter-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-2.5 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="latest">Latest posted</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        )}
      </section>

      {/* Listings Grid */}
      {filteredListings.length === 0 ? (
        <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8 flex flex-col items-center text-center gap-gutter-md">
          <span className="material-symbols-outlined text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            inventory_2
          </span>
          <div className="flex flex-col gap-gutter-xs max-w-sm">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              No matching campus items
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Adjust your category, price, or availability filters, or list an item for your campus peers.
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-4 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Reset filters
            </button>
            <button
              type="button"
              onClick={onGoToPost}
              className="px-4 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md"
            >
              Post listing
            </button>
          </div>
        </section>
      ) : (
        <section
          aria-label="Campus listings"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg"
        >
          {filteredListings.map((item) => {
            const isSaved = savedIds.includes(item.id);
            const owner = accounts.find((a) => a.id === item.ownerId) || {
              id: item.ownerId,
              name: 'Campus Student',
              email: '',
              college: 'NIT Trichy',
              department: 'Student',
              hostel: 'Campus',
              swapsCount: 0,
              role: 'student' as const,
              verificationStatus: 'Verified' as const,
              initials: 'CS',
              privacy: {
                showDepartment: false,
                showHostel: false,
                allowHandoverContact: true,
              },
            };

            const typeBadgeClasses =
              item.type === 'Exchange'
                ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
                : item.type === 'Donation'
                  ? 'bg-light-tertiary text-light-on-tertiary dark:bg-dark-tertiary dark:text-dark-on-tertiary'
                  : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary';

            const statusBadgeClasses =
              item.status === 'Active'
                ? 'bg-success text-on-success'
                : item.status === 'Reserved'
                  ? 'bg-warning text-on-warning'
                  : 'bg-light-inverse-surface text-light-inverse-on-surface';

            return (
              <article
                key={item.id}
                className="group rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden flex flex-col transition-colors duration-100 hover:border-light-outline dark:hover:border-dark-outline"
              >
                <button
                  type="button"
                  onClick={() => onSelectListing(item.id)}
                  className="relative aspect-[4/3] w-full bg-light-surface-container dark:bg-dark-surface-container border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant overflow-hidden text-left block"
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.imageAlt}
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <div className="absolute top-gutter-md left-gutter-md flex items-center gap-gutter-sm">
                    <span
                      className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${typeBadgeClasses}`}
                    >
                      {item.type}
                    </span>
                    <span
                      className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${statusBadgeClasses}`}
                    >
                      {item.status}
                    </span>
                  </div>
                </button>

                <div className="p-gutter-lg flex-1 flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {item.category} · {item.postedAgo}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                        {item.code}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectListing(item.id)}
                      className="text-left"
                    >
                      <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2 group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                        {item.title}
                      </h2>
                    </button>

                    {/* Type-specific highlight (INR price / Exchange wish / Free Donation) */}
                    {item.type === 'Sale' ? (
                      <div className="rounded-sm border-[1.5px] border-light-primary/35 dark:border-dark-primary/35 bg-light-surface-variant/45 dark:bg-dark-surface-variant/35 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-xs">
                        <span className="font-headline text-[18px] font-bold text-light-primary dark:text-dark-primary tabular-nums">
                          ₹{item.priceInr ?? 0}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {item.condition}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-sm border-[1.5px] border-light-secondary/40 dark:border-dark-secondary/40 bg-light-secondary-container/60 dark:bg-dark-secondary-container/50 px-gutter-md py-gutter-sm flex items-start gap-gutter-xs">
                        <span
                          className="material-symbols-outlined text-[16px] text-light-on-secondary-container dark:text-dark-on-secondary-container mt-0.5 shrink-0"
                          aria-hidden="true"
                        >
                          {item.type === 'Donation' ? 'volunteer_activism' : 'swap_horiz'}
                        </span>
                        <p className="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container line-clamp-2">
                          {item.exchangeFor}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Owner Footer + Bookmark */}
                  <div className="pt-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => onSelectListing(item.id)}
                      className="flex items-center gap-gutter-sm min-w-0 text-left"
                    >
                      <OwnerAvatar owner={owner} size="sm" />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                            {owner.name}
                          </span>
                          {owner.verificationStatus === 'Verified' && (
                            <span
                              className="material-symbols-outlined material-symbols-filled text-[14px] text-light-secondary dark:text-dark-secondary shrink-0"
                              aria-label="Verified student"
                            >
                              verified
                            </span>
                          )}
                        </div>
                        <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {owner.privacy.showHostel ? owner.hostel : owner.college} · {item.condition}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={isSaved ? `Unsave ${item.title}` : `Save ${item.title}`}
                      onClick={() => onToggleSave(item.id)}
                      className="w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors shrink-0"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] ${isSaved ? 'material-symbols-filled text-light-primary dark:text-dark-primary' : ''}`}
                      >
                        bookmark
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
