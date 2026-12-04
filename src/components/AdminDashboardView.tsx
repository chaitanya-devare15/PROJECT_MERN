import React, { useMemo, useState } from 'react';
import {
  AccountProfile,
  AuditLogEntry,
  CategoryItem,
  CompletionRecord,
  Listing,
  ModerationReport,
} from '../types/reloop';

interface AdminDashboardViewProps {
  currentUser: AccountProfile | null;
  accounts: AccountProfile[];
  listings: Listing[];
  reports: ModerationReport[];
  categories: CategoryItem[];
  completions: CompletionRecord[];
  auditLogs: AuditLogEntry[];
  preModerationEnabled: boolean;
  onTogglePreModeration: () => void;
  onModerateListing: (
    listingId: string,
    decision: 'Active' | 'Rejected' | 'Removed',
    reason: string
  ) => void;
  onResolveReport: (
    reportId: string,
    status: 'Resolved' | 'Dismissed',
    note: string
  ) => void;
  onUpdateUserStatus: (
    userId: string,
    status: 'Verified' | 'Suspended',
    reason: string
  ) => void;
  onAddCategory: (name: string) => void;
  onToggleCategory: (categoryId: string) => void;
  onRevealUserEmails?: () => void;
  onBackToExplore: () => void;
}

type AdminSection =
  | 'overview'
  | 'listings'
  | 'reports'
  | 'users'
  | 'categories'
  | 'audit';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUser,
  accounts,
  listings,
  reports,
  categories,
  completions,
  auditLogs,
  preModerationEnabled,
  onTogglePreModeration,
  onModerateListing,
  onResolveReport,
  onUpdateUserStatus,
  onAddCategory,
  onToggleCategory,
  onRevealUserEmails,
  onBackToExplore,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [actionReason, setActionReason] = useState<Record<string, string>>({});
  const [newCategoryName, setNewCategoryName] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [revealedEmails, setRevealedEmails] = useState<Record<string, boolean>>({});

  // Strict RBAC guard (FR-ADM-01)
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="w-full max-w-xl mx-auto px-page-margin md:px-8 pt-10 pb-24">
        <section className="rounded border-[1.5px] border-light-error bg-light-error-container/50 p-gutter-xl flex flex-col items-start gap-gutter-md">
          <span className="material-symbols-outlined text-[32px] text-light-error">
            gpp_bad
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Unauthorized: Campus Admin role required
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Student accounts cannot elevate privileges or view moderation queues. Switch to Campus Moderator in Profile to test Admin operations.
          </p>
          <button
            type="button"
            onClick={onBackToExplore}
            className="px-4 py-2.5 rounded bg-light-on-surface text-light-surface font-label text-label-md"
          >
            Return to Explore
          </button>
        </section>
      </div>
    );
  }

  const studentAccounts = useMemo(
    () => accounts.filter((a) => a.role === 'student'),
    [accounts]
  );

  const verifiedCount = studentAccounts.filter(
    (a) => a.verificationStatus === 'Verified'
  ).length;
  const verifiedPct =
    studentAccounts.length > 0
      ? Math.round((verifiedCount / studentAccounts.length) * 100)
      : 0;
  const activeListingCount = listings.filter((l) => l.status === 'Active').length;
  const pendingListingCount = listings.filter(
    (l) => l.status === 'Pending Moderation'
  ).length;
  const openReportCount = reports.filter((r) => r.status === 'Open').length;

  // FR-ANALYTICS-01 & 02: Count completed reuse transactions by type and category
  const saleCompletions = completions.filter((c) => c.listingType === 'Sale').length;
  const exchangeCompletions = completions.filter(
    (c) => c.listingType === 'Exchange'
  ).length;
  const donationCompletions = completions.filter(
    (c) => c.listingType === 'Donation'
  ).length;

  const filteredUsers = studentAccounts.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q) ||
      u.verificationStatus.toLowerCase().includes(q)
    );
  });

  const handleAddCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    onAddCategory(newCategoryName.trim());
    setNewCategoryName('');
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-page-margin md:px-8 pt-gutter-lg md:pt-8 pb-24 md:pb-12 flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {currentUser.name} · {currentUser.college} Operations
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-[28px] md:leading-[34px] text-light-on-surface dark:text-dark-on-surface">
            Admin Moderation &amp; Reuse Analytics
          </h1>
        </div>

        <button
          type="button"
          onClick={onTogglePreModeration}
          className={`px-3.5 py-2 rounded border-[1.5px] font-label text-label-md whitespace-nowrap self-start sm:self-auto ${
            preModerationEnabled
              ? 'border-warning bg-warning/10 text-warning'
              : 'border-light-secondary bg-light-secondary-container text-light-on-secondary-container dark:border-dark-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
          }`}
        >
          Policy: {preModerationEnabled ? 'Pre-Moderation ON' : 'Post-Moderation ON'}
        </button>
      </header>

      {/* Section Tabs */}
      <nav
        aria-label="Admin sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {(
          [
            ['overview', 'Overview'],
            ['listings', `Listings (${pendingListingCount} pending)`],
            ['reports', `Reports (${openReportCount} open)`],
            ['users', `Users (${studentAccounts.length})`],
            ['categories', 'Categories'],
            ['audit', `Audit Log (${auditLogs.length})`],
          ] as Array<[AdminSection, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`px-3.5 py-2 rounded border-[1.5px] font-label text-label-md whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              section === key
                ? 'bg-light-on-surface dark:bg-dark-on-surface text-light-surface dark:text-dark-surface border-light-on-surface dark:border-dark-on-surface'
                : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* 1. Overview & Sustainability Analytics (FR-ADM-02, FR-ANALYTICS-01..03) */}
      {section === 'overview' && (
        <div className="flex flex-col gap-gutter-lg">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Verified Students
              </span>
              <span className="font-headline text-[28px] font-bold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {verifiedCount} / {studentAccounts.length}
              </span>
              <span className="font-body text-body-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                {verifiedPct}% verified rate
              </span>
            </div>

            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Active Listings
              </span>
              <span className="font-headline text-[28px] font-bold tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {activeListingCount}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {pendingListingCount} pending review
              </span>
            </div>

            <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Open Reports
              </span>
              <span className="font-headline text-[28px] font-bold tabular-nums text-light-primary dark:text-dark-primary">
                {openReportCount}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {reports.length} total recorded
              </span>
            </div>

            <div className="rounded border-[1.5px] border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container p-gutter-lg flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                MSRRT (North Star)
              </span>
              <span className="font-headline text-[28px] font-bold tabular-nums text-light-on-secondary-container dark:text-dark-on-secondary-container">
                {completions.length}
              </span>
              <span className="font-body text-body-sm text-light-on-secondary-container dark:text-dark-on-secondary-container">
                Canonical confirmed reuses
              </span>
            </div>
          </section>

          <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Completed Reuse Breakdown by Type
              </h2>
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Measured strictly via confirmed transfers (no unverified CO₂ estimates)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md">Sale Completions</span>
                <span className="font-mono text-mono-md tabular-nums font-bold">
                  {saleCompletions}
                </span>
              </div>
              <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md">Exchange Completions</span>
                <span className="font-mono text-mono-md tabular-nums font-bold">
                  {exchangeCompletions}
                </span>
              </div>
              <div className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md">Donation Completions</span>
                <span className="font-mono text-mono-md tabular-nums font-bold">
                  {donationCompletions}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 2. Listing Moderation Queue (FR-ADM-04, FR-ADM-05) */}
      {section === 'listings' && (
        <section className="flex flex-col gap-gutter-md">
          {listings.map((item) => {
            const owner = accounts.find((a) => a.id === item.ownerId);
            const reasonVal = actionReason[`listing-${item.id}`] || '';
            return (
              <article
                key={item.id}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-mono-sm">{item.code}</span>
                    <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm">
                      {item.type}
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                      {item.status}
                    </span>
                  </div>
                  <h3 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                    {item.title}
                  </h3>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Owner: {owner?.name || item.ownerId} · Category: {item.category}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={reasonVal}
                    onChange={(e) =>
                      setActionReason((prev) => ({
                        ...prev,
                        [`listing-${item.id}`]: e.target.value,
                      }))
                    }
                    placeholder="Moderation reason..."
                    aria-label={`Moderation reason for ${item.code}`}
                    className="w-48 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 font-body text-body-sm"
                  />
                  {item.status === 'Pending Moderation' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onModerateListing(
                            item.id,
                            'Active',
                            reasonVal || 'Approved by campus moderator'
                          )
                        }
                        className="px-3 py-1.5 rounded bg-success text-on-success font-label text-label-sm"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onModerateListing(
                            item.id,
                            'Rejected',
                            reasonVal || 'Policy violation'
                          )
                        }
                        className="px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {item.status !== 'Removed' && item.status !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() =>
                        onModerateListing(
                          item.id,
                          'Removed',
                          reasonVal || 'Removed by moderator'
                        )
                      }
                      className="px-3 py-1.5 rounded border-[1.5px] border-light-error text-light-error font-label text-label-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* 3. Reports Queue (FR-ADM-06) */}
      {section === 'reports' && (
        <section className="flex flex-col gap-gutter-md">
          {reports.length === 0 ? (
            <div className="rounded border-[1.5px] border-light-outline-variant p-8 text-center font-body text-body-sm">
              No reports in queue.
            </div>
          ) : (
            reports.map((rep) => {
              const reasonVal = actionReason[`rep-${rep.id}`] || '';
              const isFinalized = rep.status !== 'Open';
              return (
                <article
                  key={rep.id}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-mono-sm">
                        {rep.listingCode} · {rep.createdAt}
                      </span>
                      <h3 className="font-title text-title-md">{rep.listingTitle}</h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Reason: {rep.reason} {rep.details ? `— "${rep.details}"` : ''}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-sm border-[1.5px] border-light-outline-variant font-label text-label-sm shrink-0">
                      {rep.status}
                    </span>
                  </div>

                  {isFinalized ? (
                    <p className="font-body text-body-sm text-light-secondary dark:text-dark-secondary">
                      Finalized ({rep.resolvedBy}): {rep.resolutionNote} (Immutable audit state)
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={reasonVal}
                        onChange={(e) =>
                          setActionReason((prev) => ({
                            ...prev,
                            [`rep-${rep.id}`]: e.target.value,
                          }))
                        }
                        placeholder="Resolution note (required)..."
                        aria-label={`Resolution note for ${rep.id}`}
                        className="flex-1 min-w-[200px] rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-1.5 font-body text-body-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onResolveReport(
                            rep.id,
                            'Dismissed',
                            reasonVal.trim() || 'Reviewed; listing complies with policy'
                          )
                        }
                        className="px-3.5 py-1.5 rounded border-[1.5px] border-light-outline-variant font-label text-label-sm"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onResolveReport(
                            rep.id,
                            'Resolved',
                            reasonVal.trim() || 'Action taken by campus moderator'
                          )
                        }
                        className="px-3.5 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* 4. Student Accounts Management (FR-ADM-03, FR-ADM-07) */}
      {section === 'users' && (
        <section className="flex flex-col gap-gutter-md">
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search student by name, department, or status..."
            aria-label="Search student accounts"
            className="w-full sm:w-80 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-sm"
          />

          {filteredUsers.map((u) => {
            const reasonVal = actionReason[`user-${u.id}`] || '';
            const revealed = Boolean(revealedEmails[u.id]);
            return (
              <article
                key={u.id}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-sm">{u.name}</span>
                    <span className="px-2 py-0.5 rounded-sm bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm">
                      {u.verificationStatus}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span>{revealed ? u.email : maskEmail(u.email)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !revealed;
                        if (next && onRevealUserEmails) {
                          onRevealUserEmails();
                        }
                        setRevealedEmails((prev) => ({
                          ...prev,
                          [u.id]: next,
                        }));
                      }}
                      className="underline font-label text-label-sm"
                    >
                      {revealed ? 'Mask' : 'Reveal'}
                    </button>
                    <span>· {u.department}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={reasonVal}
                    onChange={(e) =>
                      setActionReason((prev) => ({
                        ...prev,
                        [`user-${u.id}`]: e.target.value,
                      }))
                    }
                    placeholder="Reason for status change..."
                    aria-label={`Reason for ${u.name}`}
                    className="w-48 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 font-body text-body-sm"
                  />
                  {u.verificationStatus !== 'Verified' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateUserStatus(
                          u.id,
                          'Verified',
                          reasonVal.trim() || 'Admin verification / reinstatement'
                        )
                      }
                      className="px-3 py-1.5 rounded bg-success text-on-success font-label text-label-sm"
                    >
                      {u.verificationStatus === 'Suspended' ? 'Reinstate' : 'Verify'}
                    </button>
                  )}
                  {u.verificationStatus !== 'Suspended' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateUserStatus(
                          u.id,
                          'Suspended',
                          reasonVal.trim() || 'Policy violation suspension'
                        )
                      }
                      className="px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* 5. Category Management (FR-CAT-03) */}
      {section === 'categories' && (
        <section className="flex flex-col gap-gutter-md">
          <form onSubmit={handleAddCatSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New approved category name..."
              aria-label="New category name"
              className="w-64 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md"
            >
              Add category
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between"
              >
                <div>
                  <span className="font-title text-title-sm">{cat.name}</span>
                  <span className="ml-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ({cat.active ? 'Active' : 'Disabled'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCategory(cat.id)}
                  className="px-3 py-1.5 rounded border-[1.5px] border-light-outline-variant font-label text-label-sm"
                >
                  {cat.active ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Append-Only Audit Log (Section 18) */}
      {section === 'audit' && (
        <section className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Append-only operational audit trail. Records cannot be edited by ordinary users.
          </p>
          {auditLogs.map((log) => (
            <article
              key={log.id}
              className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-mono-sm font-semibold">
                  {log.action} · {log.targetType}:{log.targetId}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {log.timestamp}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Actor: {log.actorName}
                {log.previousState && log.newState
                  ? ` · ${log.previousState} → ${log.newState}`
                  : ''}
                {` · Reason: ${log.reason}`}
              </p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};
