import React, { useState } from 'react';
import {
  AccountProfile,
  InAppNotification,
  InteractionRequest,
  Listing,
  ModerationReport,
} from '../types/reloop';
import { ResilientImage } from './ResilientImage';

interface ActivityViewProps {
  currentUser: AccountProfile | null;
  accounts: AccountProfile[];
  listings: Listing[];
  savedIds: string[];
  requests: InteractionRequest[];
  notifications: InAppNotification[];
  reports: ModerationReport[];
  onOpenListing: (listingId: string) => void;
  onEditListing: (listing: Listing) => void;
  onToggleSave: (listingId: string) => void;
  onAcceptRequest: (requestId: string) => void;
  onRejectRequest: (requestId: string) => void;
  onCancelRequest: (requestId: string) => void;
  onConfirmHandover: (requestId: string) => void;
  onDeleteListing: (listingId: string) => void;
  onPublishDraft: (listingId: string) => void;
  onMarkNotificationRead: (notifId: string) => void;
  onMarkAllRead: () => void;
  onGoToPost: () => void;
  onOpenProfile: () => void;
}

type ActivityTab = 'requests' | 'saved' | 'mine' | 'notifications';

export const ActivityView: React.FC<ActivityViewProps> = ({
  currentUser,
  accounts,
  listings,
  savedIds,
  requests,
  notifications,
  reports,
  onOpenListing,
  onEditListing,
  onToggleSave,
  onAcceptRequest,
  onRejectRequest,
  onCancelRequest,
  onConfirmHandover,
  onDeleteListing,
  onPublishDraft,
  onMarkNotificationRead,
  onMarkAllRead,
  onGoToPost,
  onOpenProfile,
}) => {
  const [activeTab, setActiveTab] = useState<ActivityTab>('requests');

  if (!currentUser) {
    return (
      <div className="w-full max-w-xl mx-auto px-page-margin md:px-8 pt-10 pb-24">
        <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-md">
          <span className="material-symbols-outlined text-[32px] text-light-primary dark:text-dark-primary">
            person_outline
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Sign in to view your campus activity
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Requests, saved listings, and notifications are private to each verified student account.
          </p>
          <button
            type="button"
            onClick={onOpenProfile}
            className="px-4 py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
          >
            Sign in or register
          </button>
        </section>
      </div>
    );
  }

  const myRequests = requests.filter(
    (r) => r.ownerId === currentUser.id || r.proposerId === currentUser.id
  );
  const savedListings = listings.filter(
    (item) => savedIds.includes(item.id) && item.status !== 'Removed'
  );
  const myListings = listings.filter(
    (item) => item.ownerId === currentUser.id && item.status !== 'Removed'
  );
  const myNotifications = notifications.filter((n) => n.userId === currentUser.id);
  const unreadCount = myNotifications.filter((n) => !n.read).length;
  const myReports = reports.filter((r) => r.reporterId === currentUser.id);

  const statusTone = (status: InteractionRequest['status']) => {
    switch (status) {
      case 'Accepted':
        return 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container border-light-secondary dark:border-dark-secondary';
      case 'Completed':
        return 'bg-success text-on-success border-success';
      case 'Rejected':
      case 'Cancelled':
        return 'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container border-light-error dark:border-dark-error';
      default:
        return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant';
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-page-margin md:px-8 pt-gutter-lg md:pt-8 pb-24 md:pb-12 flex flex-col gap-gutter-lg">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>{currentUser.name}</span>
            <span aria-hidden="true">·</span>
            <span>{currentUser.college}</span>
            <span aria-hidden="true">·</span>
            <span>{currentUser.verificationStatus}</span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-[28px] md:leading-[34px] text-light-on-surface dark:text-dark-on-surface">
            Activity &amp; Inbox
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenProfile}
          className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3.5 py-2 inline-flex items-center gap-2 font-label text-label-md text-light-on-surface dark:text-dark-on-surface self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">manage_accounts</span>
          <span className="tabular-nums">{currentUser.swapsCount} reuses · Account</span>
        </button>
      </header>

      {/* Segmented Control */}
      <div
        role="tablist"
        aria-label="Activity sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'requests'}
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'requests'
              ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          Requests ({myRequests.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'saved'}
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'saved'
              ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          Saved ({savedListings.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'mine'}
          type="button"
          onClick={() => setActiveTab('mine')}
          className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'mine'
              ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          Listings ({myListings.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'notifications'}
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`py-2 px-3 rounded-sm font-label text-label-md transition-colors whitespace-nowrap tabular-nums ${
            activeTab === 'notifications'
              ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          Alerts ({unreadCount})
        </button>
      </div>

      {/* Requests Tab (Two-Sided Confirmation + Reservation Conflict Guard) */}
      {activeTab === 'requests' && (
        <section className="flex flex-col gap-gutter-md">
          {myRequests.length === 0 ? (
            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8 text-center flex flex-col items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                swap_horiz
              </span>
              <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                No active requests or proposals
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Express purchase interest, propose an exchange, or request a donation from Explore.
              </p>
            </div>
          ) : (
            myRequests.map((req) => {
              const isIncoming = req.ownerId === currentUser.id;
              const peerId = isIncoming ? req.proposerId : req.ownerId;
              const peer = accounts.find((a) => a.id === peerId);
              const userConfirmed = isIncoming ? req.ownerConfirmed : req.proposerConfirmed;
              const peerConfirmed = isIncoming ? req.proposerConfirmed : req.ownerConfirmed;

              return (
                <article
                  key={req.id}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex items-start justify-between gap-gutter-md">
                    <div className="flex items-start gap-gutter-md min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenListing(req.listingId)}
                        className="w-16 h-12 rounded-sm border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant overflow-hidden shrink-0"
                      >
                        <ResilientImage
                          src={req.listingImage}
                          alt={req.listingTitle}
                          className="w-full h-full object-cover"
                        />
                      </button>
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <div className="flex items-center gap-gutter-xs flex-wrap">
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {isIncoming ? 'Incoming' : 'Outgoing'} {req.listingType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {req.listingCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {req.createdAt}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenListing(req.listingId)}
                          className="text-left"
                        >
                          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary">
                            {req.listingTitle}
                          </h2>
                        </button>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-sm border-[1.5px] font-label text-label-sm whitespace-nowrap shrink-0 ${statusTone(req.status)}`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-xs">
                    <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {isIncoming
                        ? `From ${peer?.name || 'Student'} (${peer?.privacy.showHostel ? peer.hostel : peer?.college || ''}):`
                        : `To ${peer?.name || 'Student'}:`}
                    </div>
                    <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {req.offeredItem}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      &ldquo;{req.message}&rdquo;
                    </p>
                    <div className="pt-1 font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                      Handover: {req.handoverSpot} · {req.proposedTime}
                    </div>
                  </div>

                  {/* Two-sided confirmation status */}
                  {req.status === 'Accepted' && (
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span>
                        Confirmations: Owner ({req.ownerConfirmed ? 'Confirmed' : 'Pending'}) · Peer ({req.proposerConfirmed ? 'Confirmed' : 'Pending'})
                      </span>
                      {userConfirmed && !peerConfirmed && (
                        <span className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                          Waiting for peer confirmation (switch account in Profile to simulate)
                        </span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
                    {isIncoming && req.status === 'Requested' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRejectRequest(req.id)}
                          className="px-3.5 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => onAcceptRequest(req.id)}
                          className="px-4 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md"
                        >
                          Accept &amp; reserve listing
                        </button>
                      </>
                    )}

                    {req.status === 'Accepted' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onCancelRequest(req.id)}
                          className="px-3.5 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          Cancel &amp; release
                        </button>
                        {!userConfirmed && (
                          <button
                            type="button"
                            onClick={() => onConfirmHandover(req.id)}
                            className="px-4 py-2 rounded bg-success text-on-success font-label text-label-md inline-flex items-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              check_circle
                            </span>
                            <span>Confirm handover complete</span>
                          </button>
                        )}
                      </>
                    )}

                    {!isIncoming && req.status === 'Requested' && (
                      <button
                        type="button"
                        onClick={() => onCancelRequest(req.id)}
                        className="px-3.5 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        Withdraw request
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Saved Tab (Wishlist P1) */}
      {activeTab === 'saved' && (
        <section className="flex flex-col gap-gutter-md">
          {savedListings.length === 0 ? (
            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8 text-center flex flex-col items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                bookmark
              </span>
              <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                No saved listings
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tap Save on any item in Explore to revisit it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {savedListings.map((item) => {
                const owner = accounts.find((a) => a.id === item.ownerId);
                return (
                  <article
                    key={item.id}
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center gap-gutter-md"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenListing(item.id)}
                      className="w-20 h-16 rounded-sm border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant overflow-hidden shrink-0"
                    >
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.imageAlt}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.code} · {item.type} · {item.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenListing(item.id)}
                        className="text-left"
                      >
                        <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate hover:text-light-primary">
                          {item.title}
                        </h3>
                      </button>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {owner?.name || 'Student'} · {item.handoverSpot}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.title} from saved`}
                      onClick={() => onToggleSave(item.id)}
                      className="w-10 h-10 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-primary dark:text-dark-primary shrink-0"
                    >
                      <span className="material-symbols-outlined material-symbols-filled text-[18px]">
                        bookmark
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* My Listings Tab */}
      {activeTab === 'mine' && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Manage your Draft, Pending Moderation, Active, and Completed items
            </span>
            <button
              type="button"
              onClick={onGoToPost}
              className="px-3.5 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md whitespace-nowrap"
            >
              New listing
            </button>
          </div>

          {myListings.length === 0 ? (
            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8 text-center">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                You haven&apos;t posted any listings yet.
              </p>
            </div>
          ) : (
            myListings.map((item) => (
              <article
                key={item.id}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenListing(item.id)}
                    className="w-20 h-16 rounded-sm border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant overflow-hidden shrink-0"
                  >
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                          item.status === 'Active'
                            ? 'bg-success text-on-success'
                            : item.status === 'Reserved'
                              ? 'bg-warning text-on-warning'
                              : 'bg-light-inverse-surface text-light-inverse-on-surface'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenListing(item.id)}
                      className="text-left"
                    >
                      <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.title}
                      </h3>
                    </button>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {item.type === 'Sale' ? `₹${item.priceInr ?? 0}` : item.exchangeFor}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-xs shrink-0">
                  {item.status === 'Draft' && (
                    <button
                      type="button"
                      onClick={() => onPublishDraft(item.id)}
                      className="px-3 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap"
                    >
                      Publish
                    </button>
                  )}
                  {(item.status === 'Draft' ||
                    item.status === 'Active' ||
                    item.status === 'Pending Moderation') && (
                    <button
                      type="button"
                      onClick={() => onEditListing(item)}
                      className="px-3 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap"
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => onDeleteListing(item.id)}
                    className="w-9 h-9 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-error dark:text-dark-error hover:bg-light-error-container/40"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* Notifications & Submitted Reports Tab (FR-NOTIF-01/02, FR-TRUST-02) */}
      {activeTab === 'notifications' && (
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              In-app notifications &amp; report status
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-3 py-1.5 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Mark all read
              </button>
            )}
          </div>

          {myNotifications.length === 0 ? (
            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8 text-center">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No notifications yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {myNotifications.map((n) => (
                <article
                  key={n.id}
                  className={`rounded border-[1.5px] p-gutter-md flex items-start justify-between gap-gutter-md ${
                    n.read
                      ? 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                      : 'border-light-secondary dark:border-dark-secondary bg-light-secondary-container/35 dark:bg-dark-secondary-container/25'
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {n.title}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        · {n.createdAt}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {n.body}
                    </p>
                    {n.listingId && (
                      <button
                        type="button"
                        onClick={() => onOpenListing(n.listingId!)}
                        className="self-start font-label text-label-sm text-light-secondary dark:text-dark-secondary underline mt-1"
                      >
                        View listing
                      </button>
                    )}
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className="px-2.5 py-1 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm whitespace-nowrap shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}

          {myReports.length > 0 && (
            <div className="flex flex-col gap-gutter-sm pt-2">
              <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                My Submitted Reports
              </h2>
              {myReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {rep.listingCode} · {rep.reason}
                    </div>
                    {rep.resolutionNote && (
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Resolution: {rep.resolutionNote}
                      </p>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-sm border-[1.5px] border-light-outline-variant font-label text-label-sm shrink-0">
                    {rep.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
