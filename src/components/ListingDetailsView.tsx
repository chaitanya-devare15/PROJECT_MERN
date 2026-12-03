import React, { useState } from 'react';
import { HANDOVER_SPOTS, QUICK_OFFER_PRESETS } from '../data/initialData';
import {
  AccountProfile,
  InteractionRequest,
  Listing,
} from '../types/reloop';
import { OwnerAvatar } from './OwnerAvatar';
import { ResilientImage } from './ResilientImage';

interface ListingDetailsViewProps {
  listing: Listing;
  owner: AccountProfile;
  currentUser: AccountProfile | null;
  isSaved: boolean;
  existingRequest?: InteractionRequest;
  alreadyReportedByMe: boolean;
  onBack: () => void;
  onToggleSave: (listingId: string) => void;
  onSubmitRequest: (payload: {
    listing: Listing;
    offeredItem: string;
    message: string;
    proposedTime: string;
    handoverSpot: string;
  }) => void;
  onEditListing: (listing: Listing) => void;
  onDeleteListing: (listingId: string) => void;
  onSubmitReport: (listingId: string, reason: string, details: string) => void;
  onOpenProfile: () => void;
}

export const ListingDetailsView: React.FC<ListingDetailsViewProps> = ({
  listing,
  owner,
  currentUser,
  isSaved,
  existingRequest,
  alreadyReportedByMe,
  onBack,
  onToggleSave,
  onSubmitRequest,
  onEditListing,
  onDeleteListing,
  onSubmitReport,
  onOpenProfile,
}) => {
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [justSentRequest, setJustSentRequest] = useState(false);

  const [offeredItem, setOfferedItem] = useState(
    listing.type === 'Donation'
      ? 'Requesting free donation pickup'
      : listing.type === 'Sale'
        ? `Offering asking price ₹${listing.priceInr ?? 0}`
        : listing.id === 'rl-4082'
          ? QUICK_OFFER_PRESETS[0]
          : ''
  );
  const [requestMessage, setRequestMessage] = useState('');
  const [proposedTime, setProposedTime] = useState('Today, 5:30 PM');
  const [handoverSpot, setHandoverSpot] = useState(
    listing.handoverSpot || HANDOVER_SPOTS[0]
  );

  const [reportReason, setReportReason] = useState('Item already transferred');
  const [reportDetails, setReportDetails] = useState('');

  const isOwner = Boolean(currentUser && currentUser.id === listing.ownerId);
  const isVerifiedUser = Boolean(
    currentUser && currentUser.verificationStatus === 'Verified'
  );
  const isUnavailable = listing.status !== 'Active';
  const requestAlreadySent = Boolean(existingRequest) || justSentRequest;

  const actionDisabled =
    !isVerifiedUser || isUnavailable || requestAlreadySent || isOwner;

  const primaryCtaLabel = () => {
    if (isOwner) return 'Edit listing';
    if (!currentUser || currentUser.verificationStatus !== 'Verified') {
      return 'Verify account to contact';
    }
    if (listing.status === 'Reserved') return 'Reserved';
    if (listing.status === 'Completed') return 'Completed';
    if (listing.status !== 'Active') return listing.status;
    if (requestAlreadySent) {
      return listing.type === 'Exchange'
        ? 'Proposal sent'
        : listing.type === 'Donation'
          ? 'Request sent'
          : 'Interest sent';
    }
    if (listing.type === 'Sale') return 'Express purchase interest';
    if (listing.type === 'Donation') return 'Request donation';
    return 'Propose exchange';
  };

  const handlePrimaryClick = () => {
    if (isOwner) {
      onEditListing(listing);
      return;
    }
    if (!isVerifiedUser) {
      onOpenProfile();
      return;
    }
    if (!actionDisabled) {
      setShowRequestModal(true);
    }
  };

  const handleConfirmRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (actionDisabled) return;
    const finalOffer =
      offeredItem.trim() ||
      (listing.type === 'Donation'
        ? 'Requesting free donation collection'
        : listing.type === 'Sale'
          ? `Interested at ₹${listing.priceInr ?? 0}`
          : 'Interested in proposing an exchange');

    onSubmitRequest({
      listing,
      offeredItem: finalOffer,
      message:
        requestMessage.trim() ||
        `Hi ${owner.name}, I'd like to meet at ${handoverSpot} (${proposedTime}) to inspect the item.`,
      proposedTime,
      handoverSpot,
    });
    setJustSentRequest(true);
    setShowRequestModal(false);
  };

  const handleConfirmReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadyReportedByMe) return;
    onSubmitReport(listing.id, reportReason, reportDetails);
    setReportSubmitted(true);
    setShowReportModal(false);
  };

  const typeBadgeClasses =
    listing.type === 'Exchange'
      ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary dark:text-dark-on-secondary'
      : listing.type === 'Donation'
        ? 'bg-light-tertiary text-light-on-tertiary dark:bg-dark-tertiary dark:text-dark-on-tertiary'
        : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary';

  const statusBadgeClasses =
    listing.status === 'Active'
      ? 'bg-success text-on-success'
      : listing.status === 'Reserved'
        ? 'bg-warning text-on-warning'
        : 'bg-light-inverse-surface text-light-inverse-on-surface';

  // Privacy-safe owner context (FR-USER-04, FR-COMM-02)
  const ownerSubline = [
    owner.privacy.showDepartment ? owner.department : null,
    owner.privacy.showHostel ? owner.hostel : null,
  ]
    .filter(Boolean)
    .join(' · ') || `${owner.college} Student`;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface pb-36 md:pb-12">
      {/* Contextual Detail Header */}
      <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant px-page-margin md:px-8 py-gutter-md flex items-center justify-between gap-gutter-sm">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Campus Feed"
              className="inline-flex items-center justify-center w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-100"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </button>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              Listing details
            </span>
          </div>

          <div className="flex items-center gap-gutter-xs">
            {isOwner ? (
              <button
                type="button"
                aria-label="Remove listing"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center justify-center w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-error dark:text-dark-error hover:bg-light-error-container/30 transition-colors duration-100"
              >
                <span className="material-symbols-outlined text-[18px]">delete</span>
              </button>
            ) : (
              <button
                type="button"
                aria-label="Report listing"
                disabled={!isVerifiedUser || alreadyReportedByMe}
                onClick={() => setShowReportModal(true)}
                className="inline-flex items-center justify-center w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-100 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">flag</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Detail Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto md:px-8 md:pt-8">
        <div className="flex flex-col md:grid md:grid-cols-12 md:gap-8 items-start">
          {/* Left Column */}
          <div className="w-full md:col-span-6 flex flex-col gap-gutter-lg">
            <div className="relative aspect-[4/3] w-full bg-light-surface-container dark:bg-dark-surface-container border-b-[1.5px] md:border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant md:rounded overflow-hidden">
              <ResilientImage
                src={listing.imageUrl}
                alt={listing.imageAlt}
                fallbackLabel={listing.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-gutter-md left-page-margin md:left-4 flex items-center gap-gutter-sm">
                <span
                  role="status"
                  className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${typeBadgeClasses}`}
                >
                  {listing.type}
                </span>
                <span
                  role="status"
                  className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm ${statusBadgeClasses}`}
                >
                  {listing.status}
                </span>
              </div>
            </div>

            {/* Desktop Owner & Handover */}
            <div className="hidden md:flex flex-col gap-gutter-lg">
              <section
                aria-label="Listing owner"
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <OwnerAvatar owner={owner} />
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex items-center gap-gutter-xs">
                      <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {owner.name}
                      </span>
                      {owner.verificationStatus === 'Verified' && (
                        <span
                          className="material-symbols-outlined material-symbols-filled text-[15px] text-light-secondary dark:text-dark-secondary shrink-0"
                          aria-label="Verified student"
                        >
                          verified
                        </span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {ownerSubline}
                    </span>
                  </div>
                </div>
                <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-gutter-xs rounded bg-light-secondary-container dark:bg-dark-secondary-container whitespace-nowrap shrink-0 tabular-nums">
                  {owner.swapsCount} reuses
                </span>
              </section>

              <article className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-lg flex flex-col gap-gutter-xs">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    Campus Handover
                  </h3>
                  <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    In-person
                  </span>
                </header>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {listing.handoverGuidance} ReLoop does not independently certify item quality or process payments.
                </p>
              </article>
            </div>
          </div>

          {/* Right Column */}
          <div className="w-full md:col-span-6 px-page-margin md:px-0 pt-gutter-lg md:pt-0 flex flex-col gap-gutter-lg">
            {/* Title & Metadata */}
            <section className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {listing.category} · Posted {listing.postedAgo}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {listing.code}
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-[28px] md:leading-[34px] text-light-on-surface dark:text-dark-on-surface text-balance">
                {listing.title}
              </h1>
            </section>

            {/* Type-Specific Requirement Box (Sale Price / Exchange Desire / Free Donation) */}
            {listing.type === 'Sale' ? (
              <section
                aria-label="Sale price"
                className="rounded border-[1.5px] border-light-primary dark:border-dark-primary bg-light-surface-variant/60 dark:bg-dark-surface-variant/50 p-gutter-lg flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Seller asking price
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Direct campus handover
                  </span>
                </div>
                <p className="font-headline text-[28px] leading-[34px] font-bold text-light-primary dark:text-dark-primary tabular-nums">
                  ₹{listing.priceInr ?? 0}
                </p>
                {listing.exchangeFor && (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {listing.exchangeFor}
                  </p>
                )}
              </section>
            ) : (
              <section
                aria-label="Exchange or donation details"
                className="rounded border-[1.5px] border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container p-gutter-lg flex flex-col gap-gutter-xs"
              >
                <div className="flex items-center gap-gutter-xs text-light-on-secondary-container dark:text-dark-on-secondary-container">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {listing.type === 'Donation' ? 'volunteer_activism' : 'swap_horiz'}
                  </span>
                  <span className="font-label text-label-md">
                    {listing.type === 'Donation'
                      ? 'Free campus donation (₹0)'
                      : 'Looking to exchange for'}
                  </span>
                </div>
                <p className="font-title text-title-md text-light-on-secondary-container dark:text-dark-on-secondary-container">
                  {listing.exchangeFor}
                </p>
              </section>
            )}

            {/* Key Attributes Grid */}
            <section aria-label="Item specifications" className="grid grid-cols-2 gap-gutter-sm">
              <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Condition
                </span>
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  {listing.condition}
                </span>
              </div>
              <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Campus Scope
                </span>
                <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  {listing.campusScope}
                </span>
              </div>
            </section>

            {/* Item Notes */}
            <section className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                Item notes
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {listing.notes}
              </p>
            </section>

            {/* Mobile Owner Context */}
            <section
              aria-label="Listing owner"
              className="md:hidden rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <OwnerAvatar owner={owner} />
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex items-center gap-gutter-xs">
                    <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {owner.name}
                    </span>
                    {owner.verificationStatus === 'Verified' && (
                      <span
                        className="material-symbols-outlined material-symbols-filled text-[15px] text-light-secondary dark:text-dark-secondary shrink-0"
                        aria-label="Verified student"
                      >
                        verified
                      </span>
                    )}
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {ownerSubline}
                  </span>
                </div>
              </div>
              <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-gutter-xs rounded bg-light-secondary-container dark:bg-dark-secondary-container whitespace-nowrap shrink-0 tabular-nums">
                {owner.swapsCount} reuses
              </span>
            </section>

            {/* Mobile Campus Handover */}
            <article className="md:hidden rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-lg flex flex-col gap-gutter-xs">
              <header className="flex items-center justify-between gap-gutter-sm">
                <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  Campus Handover
                </h3>
                <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                  In-person
                </span>
              </header>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {listing.handoverGuidance}
              </p>
            </article>

            {/* Status / Feedback Banners */}
            {isUnavailable && (
              <div className="rounded border-[1.5px] border-warning bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[20px] text-warning shrink-0">
                  lock
                </span>
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  This listing is currently {listing.status}. New requests are disabled.
                </span>
              </div>
            )}

            {requestAlreadySent && (
              <div className="rounded border-[1.5px] border-success bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined material-symbols-filled text-[20px] text-success shrink-0">
                  check_circle
                </span>
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Request sent to {owner.name}
                  {existingRequest ? ` (${existingRequest.status})` : ''}. Track updates in Activity.
                </span>
              </div>
            )}

            {(reportSubmitted || alreadyReportedByMe) && (
              <div className="rounded border-[1.5px] border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container p-gutter-md flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-[20px] text-light-on-error-container dark:text-dark-on-error-container shrink-0">
                  info
                </span>
                <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                  Report recorded for campus moderation review.
                </span>
              </div>
            )}

            {/* Desktop Action Bar */}
            <div className="hidden md:flex items-center gap-gutter-sm pt-2">
              {!isOwner && (
                <button
                  type="button"
                  onClick={() => onToggleSave(listing.id)}
                  className="inline-flex items-center justify-center gap-gutter-xs px-5 py-3 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-100 whitespace-nowrap shrink-0"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${isSaved ? 'material-symbols-filled text-light-primary dark:text-dark-primary' : ''}`}
                    aria-hidden="true"
                  >
                    bookmark
                  </span>
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={!isOwner && isVerifiedUser && actionDisabled}
                onClick={handlePrimaryClick}
                className={`flex-1 inline-flex items-center justify-center gap-gutter-sm px-6 py-3 rounded font-label text-label-lg transition-opacity duration-100 whitespace-nowrap ${
                  !isOwner && isVerifiedUser && actionDisabled
                    ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
                    : 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-90'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {isOwner
                    ? 'edit'
                    : listing.type === 'Donation'
                      ? 'volunteer_activism'
                      : listing.type === 'Sale'
                        ? 'shopping_bag'
                        : 'swap_horiz'}
                </span>
                <span>{primaryCtaLabel()}</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Action Dock above Bottom Nav */}
      <div className="md:hidden fixed bottom-16 left-0 right-0 z-30 bg-light-surface dark:bg-dark-surface border-t-[1.5px] border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-md flex items-center gap-gutter-sm">
        {!isOwner && (
          <button
            type="button"
            onClick={() => onToggleSave(listing.id)}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-md rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-100 whitespace-nowrap shrink-0"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${isSaved ? 'material-symbols-filled text-light-primary dark:text-dark-primary' : ''}`}
              aria-hidden="true"
            >
              bookmark
            </span>
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        )}

        <button
          type="button"
          disabled={!isOwner && isVerifiedUser && actionDisabled}
          onClick={handlePrimaryClick}
          className={`flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded font-label text-label-lg transition-opacity duration-100 whitespace-nowrap ${
            !isOwner && isVerifiedUser && actionDisabled
              ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-not-allowed'
              : 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary hover:opacity-90'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isOwner
              ? 'edit'
              : listing.type === 'Donation'
                ? 'volunteer_activism'
                : listing.type === 'Sale'
                  ? 'shopping_bag'
                  : 'swap_horiz'}
          </span>
          <span>{primaryCtaLabel()}</span>
        </button>
      </div>

      {/* Interaction Request Modal / Bottom Sheet */}
      {showRequestModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-dialog-title"
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 p-0 md:p-4"
        >
          <form
            onSubmit={handleConfirmRequest}
            className="w-full md:max-w-lg rounded-t-xl md:rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h2
                  id="request-dialog-title"
                  className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {listing.type === 'Donation'
                    ? 'Request donation'
                    : listing.type === 'Sale'
                      ? 'Express purchase interest'
                      : 'Propose exchange'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  To {owner.name} · {listing.code}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowRequestModal(false)}
                className="w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {listing.type === 'Exchange' && (
              <div className="flex flex-col gap-gutter-sm">
                <label
                  htmlFor="offered-item-input"
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  What are you offering in exchange?
                </label>
                <div className="flex flex-wrap gap-gutter-xs">
                  {QUICK_OFFER_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOfferedItem(preset)}
                      className={`px-gutter-sm py-1.5 rounded text-label-sm border-[1.5px] transition-colors text-left ${
                        offeredItem === preset
                          ? 'border-light-secondary bg-light-secondary-container text-light-on-secondary-container dark:border-dark-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  id="offered-item-input"
                  type="text"
                  required
                  value={offeredItem}
                  onChange={(e) => setOfferedItem(e.target.value)}
                  placeholder="e.g. Cotton Lab Coat (Size M) or GATE ECE Notes"
                  className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="handover-spot-select"
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Handover spot
                </label>
                <select
                  id="handover-spot-select"
                  value={handoverSpot}
                  onChange={(e) => setHandoverSpot(e.target.value)}
                  className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {HANDOVER_SPOTS.map((spot) => (
                    <option key={spot} value={spot}>
                      {spot}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="proposed-time-select"
                  className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Preferred time
                </label>
                <select
                  id="proposed-time-select"
                  value={proposedTime}
                  onChange={(e) => setProposedTime(e.target.value)}
                  className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="Today, 5:30 PM">Today, 5:30 PM</option>
                  <option value="Tomorrow, 1:15 PM (Lunch)">Tomorrow, 1:15 PM (Lunch)</option>
                  <option value="Tomorrow, 6:00 PM">Tomorrow, 6:00 PM</option>
                  <option value="This weekend">This weekend</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="request-note"
                className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                In-app note for {owner.name}
              </label>
              <textarea
                id="request-note"
                rows={2}
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                placeholder={`Hi ${owner.name}, happy to meet at ${handoverSpot} to inspect before confirming.`}
                className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
              <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your phone and email remain private until handover coordination is approved.
              </span>
            </div>

            <div className="flex items-center gap-gutter-sm pt-1">
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                className="px-4 py-2.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Submit request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-dialog-title"
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 p-0 md:p-4"
        >
          <form
            onSubmit={handleConfirmReport}
            className="w-full md:max-w-md rounded-t-xl md:rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container p-gutter-xl flex flex-col gap-gutter-lg"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2
                id="report-dialog-title"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Report listing {listing.code}
              </h2>
              <button
                type="button"
                aria-label="Close report modal"
                onClick={() => setShowReportModal(false)}
                className="w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="report-reason"
                className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                Reason for campus moderation review
              </label>
              <select
                id="report-reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="Item already transferred">Item already transferred</option>
                <option value="Misleading condition">Misleading condition or photo</option>
                <option value="Prohibited campus item">Prohibited campus item</option>
                <option value="External commercial spam">External commercial spam</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="report-notes"
                className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                Additional details (optional)
              </label>
              <textarea
                id="report-notes"
                rows={2}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Share brief context for campus moderators..."
                className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </div>

            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 px-4 rounded bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-lg hover:opacity-90"
              >
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal (FR-LIST-07) */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container p-gutter-xl flex flex-col gap-gutter-md">
            <h2
              id="delete-dialog-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Remove listing {listing.code}?
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              This removes the listing from discovery and cancels any pending requests while preserving audit history.
            </p>
            <div className="flex items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md"
              >
                Keep listing
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  onDeleteListing(listing.id);
                }}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-label-md"
              >
                Remove listing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
