import React, { useMemo, useState } from 'react';
import { ApiError, apiClient } from '../api/client';
import { HANDOVER_SPOTS } from '../data/initialData';
import {
  AccountProfile,
  CategoryItem,
  Listing,
  ListingType,
} from '../types/reloop';
import { ResilientImage } from './ResilientImage';

interface PostListingViewProps {
  currentUser: AccountProfile | null;
  categories: CategoryItem[];
  preModerationEnabled: boolean;
  editingListing?: Listing | null;
  onPublish: (listing: Listing, asDraft: boolean) => Promise<void> | void;
  onCancel: () => void;
  onOpenProfile: () => void;
}

const PHOTO_PRESETS = [
  {
    label: 'Electronics / Kit',
    url: 'svg:breadboard',
  },
  {
    label: 'Lab Coat',
    url: '/src/assets/images/item_lab_coat_1796286708571.jpg',
  },
  {
    label: 'Study Notes',
    url: '/src/assets/images/item_gate_notes_1796286709402.jpg',
  },
  {
    label: 'Desk Lamp',
    url: '/src/assets/images/item_desk_lamp_1796286709061.jpg',
  },
  {
    label: 'Textbooks',
    url: '/src/assets/images/item_textbook_clrs_1796286710970.jpg',
  },
];

export const PostListingView: React.FC<PostListingViewProps> = ({
  currentUser,
  categories,
  preModerationEnabled,
  editingListing,
  onPublish,
  onCancel,
  onOpenProfile,
}) => {
  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );

  const [type, setType] = useState<ListingType>(editingListing?.type || 'Exchange');
  const [title, setTitle] = useState(editingListing?.title || '');
  const [category, setCategory] = useState<string>(
    editingListing?.category || activeCategories[0]?.name || 'Electronics'
  );
  const [condition, setCondition] = useState<'Like New' | 'Good · Clean' | 'Well Used'>(
    editingListing?.condition || 'Good · Clean'
  );
  const [priceText, setPriceText] = useState(
    editingListing?.priceInr !== undefined ? String(editingListing.priceInr) : ''
  );
  const [exchangeFor, setExchangeFor] = useState(editingListing?.exchangeFor || '');
  const [handoverSpot, setHandoverSpot] = useState(
    editingListing?.handoverSpot || HANDOVER_SPOTS[0]
  );
  const [notes, setNotes] = useState(editingListing?.notes || '');
  const [imageUrl, setImageUrl] = useState(
    editingListing?.imageUrl || PHOTO_PRESETS[0].url
  );
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [donationPriceNotice, setDonationPriceNotice] = useState(false);

  const canPost =
    currentUser &&
    currentUser.verificationStatus === 'Verified' &&
    currentUser.role !== 'admin';

  if (!currentUser || currentUser.verificationStatus !== 'Verified') {
    return (
      <div className="w-full max-w-xl mx-auto px-page-margin md:px-8 pt-10 pb-24">
        <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-md">
          <span className="material-symbols-outlined text-[32px] text-warning">
            verified_user
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Verification required to publish listings
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {!currentUser
              ? 'Register and verify your college affiliation before posting items to the campus marketplace.'
              : currentUser.verificationStatus === 'Suspended'
                ? 'Your account is currently suspended and cannot publish or edit listings.'
                : `Your ${currentUser.college} verification is still Pending. Complete verification in Account Settings to unlock listing creation.`}
          </p>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-4 py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
            >
              Go to verification
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Back to Explore
            </button>
          </div>
        </section>
      </div>
    );
  }

  const handleTypeSelect = (nextType: ListingType) => {
    setType(nextType);
    setErrorMsg('');
    if (nextType === 'Donation') {
      if (priceText.trim() !== '') {
        setDonationPriceNotice(true);
      }
      setPriceText('');
    } else {
      setDonationPriceNotice(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Unsupported image format. Please upload a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('Please pick an image smaller than 3 MB.');
      return;
    }
    setIsUploading(true);
    setErrorMsg('');
    try {
      const uploaded = await apiClient.uploads.image(file);
      setImageUrl(uploaded.url);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Image upload failed. Please try again.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const buildAndSubmit = async (asDraft: boolean) => {
    if (!canPost && currentUser.role !== 'admin') return;
    if (isUploading || isSubmitting) return;
    if (!title.trim()) {
      setErrorMsg('Please enter an item title.');
      return;
    }
    if (!activeCategories.some((c) => c.name === category)) {
      setErrorMsg('Please select an active approved category.');
      return;
    }

    let parsedPrice: number | undefined;
    if (type === 'Sale') {
      const num = Number(priceText);
      if (!priceText.trim() || Number.isNaN(num) || num <= 0) {
        setErrorMsg('Sale listings require a valid positive price in INR (₹).');
        return;
      }
      parsedPrice = Math.round(num);
    }

    if (type === 'Exchange' && !exchangeFor.trim()) {
      setErrorMsg('Exchange listings require describing the item you want in return.');
      return;
    }

    const numericCode = editingListing
      ? editingListing.code
      : `#RL-${Math.floor(4100 + Math.random() * 890)}`;
    const id = editingListing ? editingListing.id : `rl-${Date.now()}`;

    const targetStatus = asDraft
      ? 'Draft'
      : preModerationEnabled
        ? 'Pending Moderation'
        : 'Active';

    const payload: Listing = {
      id,
      code: numericCode,
      title: title.trim(),
      category,
      postedAgo: editingListing ? editingListing.postedAgo : 'Just now',
      createdAt: editingListing ? editingListing.createdAt : Date.now(),
      updatedAt: editingListing?.updatedAt,
      type,
      status: targetStatus,
      priceInr: parsedPrice,
      exchangeFor:
        type === 'Donation'
          ? exchangeFor.trim() || 'Free donation · No payment required'
          : type === 'Sale'
            ? exchangeFor.trim() || `Selling for ₹${parsedPrice} · Campus handover`
            : exchangeFor.trim(),
      condition,
      campusScope: `${currentUser.college} Only`,
      notes:
        notes.trim() ||
        'Available for in-person inspection on campus before confirming.',
      imageUrl,
      imageAlt: title.trim(),
      ownerId: editingListing ? editingListing.ownerId : currentUser.id,
      handoverSpot,
      handoverGuidance: `Inspect item condition before confirming. Suggested spot: ${handoverSpot}.`,
    };

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await onPublish(payload, asDraft);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save listing. Please retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-page-margin md:px-8 pt-gutter-lg md:pt-8 pb-24 md:pb-12 flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {currentUser.name} · {currentUser.college}
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-[28px] md:leading-[34px] text-light-on-surface dark:text-dark-on-surface">
            {editingListing ? `Edit listing ${editingListing.code}` : 'Post a campus listing'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
        >
          Cancel
        </button>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          buildAndSubmit(false);
        }}
        className="flex flex-col gap-gutter-lg"
      >
        {errorMsg && (
          <div className="rounded border-[1.5px] border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container p-gutter-md flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px] text-light-on-error-container dark:text-dark-on-error-container">
              error
            </span>
            <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
              {errorMsg}
            </span>
          </div>
        )}

        {donationPriceNotice && (
          <div className="rounded border-[1.5px] border-light-tertiary bg-light-tertiary-container text-light-on-tertiary-container p-gutter-md flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px]">info</span>
            <span className="font-body text-body-sm">
              Donation listings are free with no payment requirement; entered price was cleared.
            </span>
          </div>
        )}

        {/* Listing Type Selector (FR-LIST-02) */}
        <section className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Listing type
          </span>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {(['Sale', 'Exchange', 'Donation'] as ListingType[]).map((option) => {
              const active = type === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => handleTypeSelect(option)}
                  className={`py-2.5 px-3 rounded border-[1.5px] font-label text-label-lg transition-colors duration-100 whitespace-nowrap ${
                    active
                      ? 'border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </section>

        {/* Photo Preview & Picker */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Item photo (JPG/PNG/WebP, max 3 MB)
            </span>
            <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low">
              <span className="material-symbols-outlined text-[16px]">upload</span>
              <span>{isUploading ? 'Uploading...' : 'Upload photo'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
            <div className="md:col-span-6 aspect-[4/3] rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <ResilientImage
                src={imageUrl}
                alt={title || 'Listing preview'}
                fallbackLabel={title || 'Item preview'}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-gutter-xs">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Or select a campus photo preset:
              </span>
              <div className="grid grid-cols-2 gap-gutter-xs">
                {PHOTO_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setImageUrl(preset.url)}
                    className={`px-3 py-2 rounded border-[1.5px] font-label text-label-sm text-left transition-colors ${
                      imageUrl === preset.url
                        ? 'border-light-primary dark:border-dark-primary bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface dark:text-dark-on-surface'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Title */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="post-title"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Item title
          </label>
          <input
            id="post-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Texas Instruments MSP430 LaunchPad Dev Kit"
            className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
          />
        </div>

        {/* Category & Condition */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="post-category"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Category
            </label>
            <select
              id="post-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
            >
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="post-condition"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Condition
            </label>
            <select
              id="post-condition"
              value={condition}
              onChange={(e) =>
                setCondition(e.target.value as 'Like New' | 'Good · Clean' | 'Well Used')
              }
              className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
            >
              <option value="Like New">Like New</option>
              <option value="Good · Clean">Good · Clean</option>
              <option value="Well Used">Well Used</option>
            </select>
          </div>
        </div>

        {/* Type-Specific Fields (FR-LIST-02, FR-BUY-01, FR-EXCH-01, FR-DON-01) */}
        {type === 'Sale' && (
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="post-price"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Asking price (INR ₹)
            </label>
            <input
              id="post-price"
              type="number"
              min={1}
              required
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              placeholder="e.g. 350"
              className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
            />
            <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Asking price is informational; peer payment is settled directly at campus handover.
            </span>
          </div>
        )}

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="post-exchange-for"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            {type === 'Donation'
              ? 'Donation pickup preference (optional · always ₹0)'
              : type === 'Sale'
                ? 'Price notes / included items (optional)'
                : 'Looking to exchange for (required)'}
          </label>
          <input
            id="post-exchange-for"
            type="text"
            required={type === 'Exchange'}
            value={exchangeFor}
            onChange={(e) => setExchangeFor(e.target.value)}
            placeholder={
              type === 'Donation'
                ? 'e.g. Free for incoming 1st-year hostelites'
                : type === 'Sale'
                  ? 'e.g. Includes protective sleeve and USB cable'
                  : 'e.g. Cotton Lab Coat (Size M) or GATE ECE Printed Notes'
            }
            className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
          />
        </div>

        {/* Handover Spot */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="post-handover-spot"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Suggested campus handover spot
          </label>
          <select
            id="post-handover-spot"
            value={handoverSpot}
            onChange={(e) => setHandoverSpot(e.target.value)}
            className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
          >
            {HANDOVER_SPOTS.map((spot) => (
              <option key={spot} value={spot}>
                {spot}
              </option>
            ))}
          </select>
        </div>

        {/* Item Notes */}
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="post-notes"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Item notes
          </label>
          <textarea
            id="post-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share usage history, included accessories, or inspection tips..."
            className="w-full rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-secondary"
          />
        </div>

        {preModerationEnabled && (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pre-moderation is active: new submissions enter Pending Moderation until approved by a campus moderator.
          </p>
        )}

        {/* Submit & Draft actions (FR-LIST-01) */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-gutter-sm pt-2">
          <button
            type="button"
            onClick={() => buildAndSubmit(true)}
            className="w-full sm:w-auto px-5 py-3 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-lg whitespace-nowrap"
          >
            Save as draft
          </button>
          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-3 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-gutter-sm whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              publish
            </span>
            <span>
              {editingListing
                ? 'Save & publish'
                : preModerationEnabled
                  ? 'Submit for review'
                  : `Publish to ${currentUser.college}`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
