import { useEffect, useMemo, useState } from 'react';
import { ActivityView } from './components/ActivityView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ExploreView } from './components/ExploreView';
import { ListingDetailsView } from './components/ListingDetailsView';
import { PostListingView } from './components/PostListingView';
import { ProfileView } from './components/ProfileView';
import {
  INITIAL_ACCOUNTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CATEGORIES,
  INITIAL_COMPLETIONS,
  INITIAL_LISTINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REPORTS,
  INITIAL_REQUESTS,
} from './data/initialData';
import {
  AccountProfile,
  AuditLogEntry,
  CategoryItem,
  CompletionRecord,
  InAppNotification,
  InteractionRequest,
  Listing,
  ModerationReport,
  StudentPrivacy,
  TabRoute,
} from './types/reloop';

const STORAGE_KEYS = {
  ACCOUNTS: 'reloop_accounts_v2',
  CURRENT_USER_ID: 'reloop_current_user_v2',
  CATEGORIES: 'reloop_categories_v2',
  LISTINGS: 'reloop_listings_v2',
  SAVED: 'reloop_saved_v2',
  REQUESTS: 'reloop_requests_v2',
  COMPLETIONS: 'reloop_completions_v2',
  NOTIFICATIONS: 'reloop_notifications_v2',
  REPORTS: 'reloop_reports_v2',
  AUDIT_LOGS: 'reloop_audit_v2',
  PRE_MOD: 'reloop_premod_v2',
  THEME: 'reloop_theme_v2',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function nowTimestampLabel(): string {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)} IST`;
}

export default function App() {
  const [accounts, setAccounts] = useState<AccountProfile[]>(() =>
    readStorage<AccountProfile[]>(STORAGE_KEYS.ACCOUNTS, INITIAL_ACCOUNTS)
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.CURRENT_USER_ID, 'user-aarav')
  );
  const [categories, setCategories] = useState<CategoryItem[]>(() =>
    readStorage<CategoryItem[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES)
  );
  const [listings, setListings] = useState<Listing[]>(() =>
    readStorage<Listing[]>(STORAGE_KEYS.LISTINGS, INITIAL_LISTINGS)
  );
  const [savedByUser, setSavedByUser] = useState<Record<string, string[]>>(() =>
    readStorage<Record<string, string[]>>(STORAGE_KEYS.SAVED, {
      'user-aarav': ['rl-4089'],
    })
  );
  const [requests, setRequests] = useState<InteractionRequest[]>(() =>
    readStorage<InteractionRequest[]>(STORAGE_KEYS.REQUESTS, INITIAL_REQUESTS)
  );
  const [completions, setCompletions] = useState<CompletionRecord[]>(() =>
    readStorage<CompletionRecord[]>(STORAGE_KEYS.COMPLETIONS, INITIAL_COMPLETIONS)
  );
  const [notifications, setNotifications] = useState<InAppNotification[]>(() =>
    readStorage<InAppNotification[]>(
      STORAGE_KEYS.NOTIFICATIONS,
      INITIAL_NOTIFICATIONS
    )
  );
  const [reports, setReports] = useState<ModerationReport[]>(() =>
    readStorage<ModerationReport[]>(STORAGE_KEYS.REPORTS, INITIAL_REPORTS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    readStorage<AuditLogEntry[]>(STORAGE_KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS)
  );
  const [preModerationEnabled, setPreModerationEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.PRE_MOD, false)
  );
  const [isDark, setIsDark] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.THEME, false)
  );

  const [activeTab, setActiveTab] = useState<TabRoute>('explore');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);

  // Sync state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, JSON.stringify(currentUserId));
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
      localStorage.setItem(STORAGE_KEYS.LISTINGS, JSON.stringify(listings));
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedByUser));
      localStorage.setItem(STORAGE_KEYS.REQUESTS, JSON.stringify(requests));
      localStorage.setItem(STORAGE_KEYS.COMPLETIONS, JSON.stringify(completions));
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reports));
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(auditLogs));
      localStorage.setItem(STORAGE_KEYS.PRE_MOD, JSON.stringify(preModerationEnabled));
      localStorage.setItem(STORAGE_KEYS.THEME, JSON.stringify(isDark));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    accounts,
    currentUserId,
    categories,
    listings,
    savedByUser,
    requests,
    completions,
    notifications,
    reports,
    auditLogs,
    preModerationEnabled,
    isDark,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const currentUser = useMemo(
    () => accounts.find((a) => a.id === currentUserId) ?? null,
    [accounts, currentUserId]
  );

  const currentSavedIds = useMemo(
    () => (currentUser ? savedByUser[currentUser.id] || [] : []),
    [savedByUser, currentUser]
  );

  const selectedListing = useMemo(
    () => listings.find((item) => item.id === selectedListingId) ?? null,
    [listings, selectedListingId]
  );

  const pushNotification = (
    userId: string,
    title: string,
    body: string,
    listingId?: string
  ) => {
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        title,
        body,
        listingId,
        createdAt: 'Just now',
        read: false,
      },
      ...prev,
    ]);
  };

  const appendAuditLog = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    setAuditLogs((prev) => [
      {
        ...entry,
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowTimestampLabel(),
      },
      ...prev,
    ]);
  };

  const handleNavigateTab = (tab: TabRoute) => {
    setSelectedListingId(null);
    if (tab !== 'post') setEditingListing(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectListing = (listingId: string) => {
    setSelectedListingId(listingId);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleToggleSave = (listingId: string) => {
    if (!currentUser) {
      handleNavigateTab('profile');
      return;
    }
    setSavedByUser((prev) => {
      const existing = prev[currentUser.id] || [];
      const next = existing.includes(listingId)
        ? existing.filter((id) => id !== listingId)
        : [...existing, listingId];
      return { ...prev, [currentUser.id]: next };
    });
  };

  const handleSubmitRequest = ({
    listing,
    offeredItem,
    message,
    proposedTime,
    handoverSpot,
  }: {
    listing: Listing;
    offeredItem: string;
    message: string;
    proposedTime: string;
    handoverSpot: string;
  }) => {
    if (!currentUser || currentUser.verificationStatus !== 'Verified') return;
    if (listing.status !== 'Active' || listing.ownerId === currentUser.id) return;

    // Prevent duplicate active requests (FR-BUY-02, FR-EXCH-02, FR-DON-02)
    const duplicate = requests.find(
      (r) =>
        r.listingId === listing.id &&
        r.proposerId === currentUser.id &&
        (r.status === 'Requested' || r.status === 'Accepted')
    );
    if (duplicate) return;

    const newReq: InteractionRequest = {
      id: `req-${Date.now()}`,
      listingId: listing.id,
      listingCode: listing.code,
      listingTitle: listing.title,
      listingType: listing.type,
      listingImage: listing.imageUrl,
      ownerId: listing.ownerId,
      proposerId: currentUser.id,
      offeredItem,
      message,
      proposedTime,
      handoverSpot,
      status: 'Requested',
      ownerConfirmed: false,
      proposerConfirmed: false,
      createdAt: 'Just now',
    };

    setRequests((prev) => [newReq, ...prev]);
    pushNotification(
      listing.ownerId,
      `New ${listing.type.toLowerCase()} request on ${listing.code}`,
      `${currentUser.name} sent a request for "${listing.title}".`,
      listing.id
    );
  };

  const handleAcceptRequest = (requestId: string) => {
    if (!currentUser) return;
    const target = requests.find((r) => r.id === requestId);
    if (!target || target.ownerId !== currentUser.id || target.status !== 'Requested') {
      return;
    }

    const targetListing = listings.find((l) => l.id === target.listingId);
    if (!targetListing || targetListing.status !== 'Active') {
      // Conflict prevention (FR-STATE-03, FR-EXCH-05)
      return;
    }

    setRequests((prev) =>
      prev.map((r) => {
        if (r.id === requestId) return { ...r, status: 'Accepted' };
        if (r.listingId === target.listingId && r.status === 'Requested') {
          return { ...r, status: 'Rejected' };
        }
        return r;
      })
    );

    setListings((prev) =>
      prev.map((l) => (l.id === target.listingId ? { ...l, status: 'Reserved' } : l))
    );

    pushNotification(
      target.proposerId,
      `Request accepted on ${target.listingCode}`,
      `${currentUser.name} accepted your request and reserved "${target.listingTitle}" for handover at ${target.handoverSpot}.`,
      target.listingId
    );
  };

  const handleRejectRequest = (requestId: string) => {
    if (!currentUser) return;
    const target = requests.find((r) => r.id === requestId);
    if (!target || target.ownerId !== currentUser.id || target.status !== 'Requested') {
      return;
    }

    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'Rejected' } : r))
    );

    pushNotification(
      target.proposerId,
      `Request declined on ${target.listingCode}`,
      `${currentUser.name} declined your request for "${target.listingTitle}".`,
      target.listingId
    );
  };

  const handleCancelRequest = (requestId: string) => {
    if (!currentUser) return;
    const target = requests.find((r) => r.id === requestId);
    if (
      !target ||
      (target.proposerId !== currentUser.id && target.ownerId !== currentUser.id)
    ) {
      return;
    }

    const wasAccepted = target.status === 'Accepted';
    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'Cancelled' } : r))
    );

    if (wasAccepted) {
      // Release reservation safely back to Active (Section 10, FR-STATE-04)
      setListings((prev) =>
        prev.map((l) =>
          l.id === target.listingId && l.status === 'Reserved'
            ? { ...l, status: 'Active' }
            : l
        )
      );
      const notifyUserId =
        currentUser.id === target.ownerId ? target.proposerId : target.ownerId;
      pushNotification(
        notifyUserId,
        `Reservation cancelled on ${target.listingCode}`,
        `${currentUser.name} cancelled the accepted handover; listing is available again.`,
        target.listingId
      );
    }
  };

  const handleConfirmHandover = (requestId: string) => {
    if (!currentUser) return;
    const target = requests.find((r) => r.id === requestId);
    if (!target || target.status !== 'Accepted') return;

    const isOwner = target.ownerId === currentUser.id;
    const isProposer = target.proposerId === currentUser.id;
    if (!isOwner && !isProposer) return;

    const nextOwnerConfirmed = isOwner ? true : target.ownerConfirmed;
    const nextProposerConfirmed = isProposer ? true : target.proposerConfirmed;
    const bothConfirmed = nextOwnerConfirmed && nextProposerConfirmed;

    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              ownerConfirmed: nextOwnerConfirmed,
              proposerConfirmed: nextProposerConfirmed,
              status: bothConfirmed ? 'Completed' : 'Accepted',
            }
          : r
      )
    );

    if (bothConfirmed) {
      const targetListing = listings.find((l) => l.id === target.listingId);
      setListings((prev) =>
        prev.map((l) =>
          l.id === target.listingId ? { ...l, status: 'Completed' } : l
        )
      );

      // Idempotent canonical completion record (FR-STATE-05)
      if (!completions.some((c) => c.listingId === target.listingId)) {
        setCompletions((prev) => [
          {
            id: `comp-${Date.now()}`,
            listingId: target.listingId,
            listingCode: target.listingCode,
            listingType: target.listingType,
            category: targetListing?.category || 'Other',
            ownerId: target.ownerId,
            recipientId: target.proposerId,
            completedAt: new Date().toISOString(),
            monthKey: new Date().toISOString().slice(0, 7),
          },
          ...prev,
        ]);

        setAccounts((prev) =>
          prev.map((acc) =>
            acc.id === target.ownerId || acc.id === target.proposerId
              ? { ...acc, swapsCount: acc.swapsCount + 1 }
              : acc
          )
        );
      }

      pushNotification(
        target.ownerId,
        `Reuse completed for ${target.listingCode}`,
        `Both participants confirmed handover for "${target.listingTitle}".`,
        target.listingId
      );
      pushNotification(
        target.proposerId,
        `Reuse completed for ${target.listingCode}`,
        `Both participants confirmed handover for "${target.listingTitle}".`,
        target.listingId
      );
    }
  };

  const handlePublishListing = (listing: Listing, asDraft: boolean) => {
    const exists = listings.some((l) => l.id === listing.id);
    if (exists) {
      setListings((prev) => prev.map((l) => (l.id === listing.id ? listing : l)));
    } else {
      setListings((prev) => [listing, ...prev]);
      if (currentUser) {
        appendAuditLog({
          actorId: currentUser.id,
          actorName: currentUser.name,
          action: asDraft ? 'LISTING_DRAFT_SAVED' : 'LISTING_CREATED',
          targetType: 'listing',
          targetId: listing.code,
          newState: listing.status,
          reason: `${listing.type} listing created in ${listing.category}`,
        });
      }
    }

    setEditingListing(null);
    setActiveTab('explore');
    setSelectedListingId(listing.id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleEditListing = (listing: Listing) => {
    if (!currentUser || listing.ownerId !== currentUser.id) return;
    setEditingListing(listing);
    setSelectedListingId(null);
    setActiveTab('post');
  };

  const handleDeleteListing = (listingId: string) => {
    if (!currentUser) return;
    const target = listings.find((l) => l.id === listingId);
    if (!target || target.ownerId !== currentUser.id) return;

    setListings((prev) =>
      prev.map((l) => (l.id === listingId ? { ...l, status: 'Removed' } : l))
    );

    // Cancel any open requests on removed listing (Section 10)
    const affected = requests.filter(
      (r) =>
        r.listingId === listingId &&
        (r.status === 'Requested' || r.status === 'Accepted')
    );
    if (affected.length > 0) {
      setRequests((prev) =>
        prev.map((r) =>
          r.listingId === listingId &&
          (r.status === 'Requested' || r.status === 'Accepted')
            ? { ...r, status: 'Cancelled' }
            : r
        )
      );
      affected.forEach((r) => {
        pushNotification(
          r.proposerId,
          `Listing removed: ${target.code}`,
          `The owner removed "${target.title}", so your request was closed.`
        );
      });
    }

    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'LISTING_REMOVED',
      targetType: 'listing',
      targetId: target.code,
      previousState: target.status,
      newState: 'Removed',
      reason: 'Removed by listing owner',
    });

    if (selectedListingId === listingId) {
      setSelectedListingId(null);
    }
  };

  const handlePublishDraft = (listingId: string) => {
    if (!currentUser) return;
    const target = listings.find((l) => l.id === listingId);
    if (!target || target.ownerId !== currentUser.id || target.status !== 'Draft') {
      return;
    }
    const nextStatus = preModerationEnabled ? 'Pending Moderation' : 'Active';
    setListings((prev) =>
      prev.map((l) => (l.id === listingId ? { ...l, status: nextStatus } : l))
    );
  };

  const handleSubmitReport = (listingId: string, reason: string, details: string) => {
    if (!currentUser || currentUser.verificationStatus !== 'Verified') return;
    const duplicate = reports.some(
      (r) => r.listingId === listingId && r.reporterId === currentUser.id
    );
    if (duplicate) return;

    const target = listings.find((l) => l.id === listingId);
    if (!target) return;

    setReports((prev) => [
      {
        id: `rep-${Date.now()}`,
        listingId,
        listingCode: target.code,
        listingTitle: target.title,
        reporterId: currentUser.id,
        reason,
        details,
        status: 'Open',
        createdAt: 'Just now',
      },
      ...prev,
    ]);
  };

  // Auth & Profile handlers
  const handleRegisterStudent = ({
    name,
    email,
    college,
    department,
    hostel,
  }: {
    name: string;
    email: string;
    college: string;
    department: string;
    hostel: string;
  }) => {
    const normalized = email.trim().toLowerCase();
    if (accounts.some((a) => a.email.toLowerCase() === normalized)) {
      return {
        ok: false,
        message: 'An account with this identifier already exists. Switch to it above instead.',
      };
    }
    const initials = name
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 2);

    const newAcc: AccountProfile = {
      id: `user-reg-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      college,
      department: department.trim(),
      hostel: hostel.trim(),
      swapsCount: 0,
      role: 'student',
      verificationStatus: 'Pending',
      initials: initials || 'ST',
      privacy: {
        showDepartment: true,
        showHostel: true,
        allowHandoverContact: true,
      },
    };
    setAccounts((prev) => [...prev, newAcc]);
    setCurrentUserId(newAcc.id);
    return {
      ok: true,
      message: `Pending student account created for ${college}. Enter OTP "123456" to verify affiliation.`,
    };
  };

  const handleVerifyAccount = (accountId: string, otpCode: string) => {
    if (otpCode.trim() !== '123456') {
      return {
        ok: false,
        message: 'Invalid verification code. Use demo OTP "123456" to confirm college affiliation.',
      };
    }
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accountId ? { ...a, verificationStatus: 'Verified' } : a
      )
    );
    pushNotification(
      accountId,
      'College affiliation verified',
      'Your student account is now verified for Sale, Exchange, and Donation participation.'
    );
    return { ok: true, message: 'College affiliation verified successfully.' };
  };

  const handleUpdateProfile = (
    accountId: string,
    updates: {
      name: string;
      department: string;
      hostel: string;
      privacy: StudentPrivacy;
    }
  ) => {
    if (!currentUser || currentUser.id !== accountId) return;
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, ...updates } : a))
    );
  };

  // Admin handlers (strictly guarded by role === 'admin')
  const handleTogglePreModeration = () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const next = !preModerationEnabled;
    setPreModerationEnabled(next);
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'POLICY_TOGGLED',
      targetType: 'policy',
      targetId: 'pre-moderation',
      previousState: preModerationEnabled ? 'Pre-Moderation' : 'Post-Moderation',
      newState: next ? 'Pre-Moderation' : 'Post-Moderation',
      reason: 'Updated listing publication moderation policy',
    });
  };

  const handleModerateListing = (
    listingId: string,
    decision: 'Active' | 'Rejected' | 'Removed',
    reason: string
  ) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = listings.find((l) => l.id === listingId);
    if (!target) return;

    setListings((prev) =>
      prev.map((l) =>
        l.id === listingId ? { ...l, status: decision, moderationReason: reason } : l
      )
    );
    pushNotification(
      target.ownerId,
      `Listing ${target.code} ${decision.toLowerCase()}`,
      `Moderator decision: ${reason}`,
      target.id
    );
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: `LISTING_${decision.toUpperCase()}`,
      targetType: 'listing',
      targetId: target.code,
      previousState: target.status,
      newState: decision,
      reason,
    });
  };

  const handleResolveReport = (
    reportId: string,
    status: 'Resolved' | 'Dismissed',
    note: string
  ) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = reports.find((r) => r.id === reportId);
    if (!target || target.status !== 'Open') return;

    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, status, resolutionNote: note, resolvedBy: currentUser.name }
          : r
      )
    );
    pushNotification(
      target.reporterId,
      `Report ${status.toLowerCase()} for ${target.listingCode}`,
      `Moderator resolution: ${note}`,
      target.listingId
    );
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: `REPORT_${status.toUpperCase()}`,
      targetType: 'report',
      targetId: target.id,
      previousState: 'Open',
      newState: status,
      reason: note,
    });
  };

  const handleUpdateUserStatus = (
    userId: string,
    status: 'Verified' | 'Suspended',
    reason: string
  ) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = accounts.find((a) => a.id === userId);
    if (!target) return;

    setAccounts((prev) =>
      prev.map((a) =>
        a.id === userId
          ? {
              ...a,
              verificationStatus: status,
              suspensionReason: status === 'Suspended' ? reason : undefined,
            }
          : a
      )
    );
    pushNotification(
      userId,
      `Account status changed to ${status}`,
      reason
    );
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: status === 'Suspended' ? 'USER_SUSPENDED' : 'USER_VERIFIED',
      targetType: 'user',
      targetId: target.name,
      previousState: target.verificationStatus,
      newState: status,
      reason,
    });
  };

  const handleAddCategory = (name: string) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      name,
      active: true,
    };
    setCategories((prev) => [...prev, newCat]);
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'CATEGORY_ADDED',
      targetType: 'category',
      targetId: name,
      newState: 'Active',
      reason: 'Approved campus category added',
    });
  };

  const handleToggleCategory = (categoryId: string) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, active: !c.active } : c))
    );
    appendAuditLog({
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'CATEGORY_TOGGLED',
      targetType: 'category',
      targetId: target.name,
      previousState: target.active ? 'Active' : 'Disabled',
      newState: !target.active ? 'Active' : 'Disabled',
      reason: 'Admin updated category availability',
    });
  };

  const handleMarkNotificationRead = (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllRead = () => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.userId === currentUser.id ? { ...n, read: true } : n))
    );
  };

  const unreadAlertsCount = currentUser
    ? notifications.filter((n) => n.userId === currentUser.id && !n.read).length
    : 0;
  const openUserRequestsCount = currentUser
    ? requests.filter(
        (r) =>
          (r.ownerId === currentUser.id || r.proposerId === currentUser.id) &&
          (r.status === 'Requested' || r.status === 'Accepted')
      ).length
    : 0;
  const activityBadgeCount = unreadAlertsCount + openUserRequestsCount;

  const selectedOwner = selectedListing
    ? accounts.find((a) => a.id === selectedListing.ownerId) || accounts[0]
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body">
      {/* Desktop 3-Zone Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-40 bg-light-surface dark:bg-dark-surface border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNavigateTab('explore')}
            className="font-headline text-[22px] font-bold tracking-tight text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
          >
            ReLoop
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav aria-label="Desktop navigation" className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigateTab('explore')}
              className={`font-label text-label-lg whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'explore' && !selectedListing
                  ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => handleNavigateTab('activity')}
              className={`font-label text-label-lg whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors tabular-nums ${
                activeTab === 'activity' && !selectedListing
                  ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Activity{activityBadgeCount > 0 ? ` (${activityBadgeCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => handleNavigateTab('profile')}
              className={`font-label text-label-lg whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'profile' && !selectedListing
                  ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {currentUser ? currentUser.name : 'Sign In'}
            </button>
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleNavigateTab('admin')}
                className={`font-label text-label-lg whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'admin' && !selectedListing
                    ? 'border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                    : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Admin
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleNavigateTab('post')}
              className="px-4 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              Post listing
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Top Bar (hidden on Listing Details which renders its own Contextual Header) */}
      {!selectedListing && (
        <header className="md:hidden sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant px-page-margin h-13 flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => handleNavigateTab('explore')}
            className="font-headline text-[20px] font-bold tracking-tight text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
          >
            ReLoop
          </button>

          <div className="flex items-center gap-gutter-xs">
            {currentUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => handleNavigateTab('admin')}
                className="px-2.5 h-9 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-sm"
              >
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNavigateTab('profile')}
              aria-label="Account and verification"
              className="px-2.5 h-9 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low inline-flex items-center gap-1 font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]">person</span>
              <span className="truncate max-w-[90px]">
                {currentUser ? currentUser.name.split(' ')[0] : 'Sign In'}
              </span>
            </button>
          </div>
        </header>
      )}

      {/* Main Route Outlet */}
      <div className="flex-1">
        {selectedListing && selectedOwner ? (
          <ListingDetailsView
            listing={selectedListing}
            owner={selectedOwner}
            currentUser={currentUser}
            isSaved={currentSavedIds.includes(selectedListing.id)}
            existingRequest={
              currentUser
                ? requests.find(
                    (r) =>
                      r.listingId === selectedListing.id &&
                      r.proposerId === currentUser.id &&
                      (r.status === 'Requested' || r.status === 'Accepted')
                  )
                : undefined
            }
            alreadyReportedByMe={Boolean(
              currentUser &&
                reports.some(
                  (rep) =>
                    rep.listingId === selectedListing.id &&
                    rep.reporterId === currentUser.id
                )
            )}
            onBack={() => setSelectedListingId(null)}
            onToggleSave={handleToggleSave}
            onSubmitRequest={handleSubmitRequest}
            onEditListing={handleEditListing}
            onDeleteListing={handleDeleteListing}
            onSubmitReport={handleSubmitReport}
            onOpenProfile={() => handleNavigateTab('profile')}
          />
        ) : activeTab === 'explore' ? (
          <ExploreView
            listings={listings}
            accounts={accounts}
            categories={categories}
            currentUser={currentUser}
            savedIds={currentSavedIds}
            onSelectListing={handleSelectListing}
            onToggleSave={handleToggleSave}
            onGoToPost={() => handleNavigateTab('post')}
            onOpenProfile={() => handleNavigateTab('profile')}
          />
        ) : activeTab === 'post' ? (
          <PostListingView
            currentUser={currentUser}
            categories={categories}
            preModerationEnabled={preModerationEnabled}
            editingListing={editingListing}
            onPublish={handlePublishListing}
            onCancel={() => handleNavigateTab('explore')}
            onOpenProfile={() => handleNavigateTab('profile')}
          />
        ) : activeTab === 'activity' ? (
          <ActivityView
            currentUser={currentUser}
            accounts={accounts}
            listings={listings}
            savedIds={currentSavedIds}
            requests={requests}
            notifications={notifications}
            reports={reports}
            onOpenListing={handleSelectListing}
            onEditListing={handleEditListing}
            onToggleSave={handleToggleSave}
            onAcceptRequest={handleAcceptRequest}
            onRejectRequest={handleRejectRequest}
            onCancelRequest={handleCancelRequest}
            onConfirmHandover={handleConfirmHandover}
            onDeleteListing={handleDeleteListing}
            onPublishDraft={handlePublishDraft}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllRead}
            onGoToPost={() => handleNavigateTab('post')}
            onOpenProfile={() => handleNavigateTab('profile')}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView
            currentUser={currentUser}
            accounts={accounts}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            onSwitchAccount={(id) => setCurrentUserId(id)}
            onRegisterStudent={handleRegisterStudent}
            onVerifyAccount={handleVerifyAccount}
            onUpdateProfile={handleUpdateProfile}
            onOpenAdmin={() => handleNavigateTab('admin')}
          />
        ) : (
          <AdminDashboardView
            currentUser={currentUser}
            accounts={accounts}
            listings={listings}
            reports={reports}
            categories={categories}
            completions={completions}
            auditLogs={auditLogs}
            preModerationEnabled={preModerationEnabled}
            onTogglePreModeration={handleTogglePreModeration}
            onModerateListing={handleModerateListing}
            onResolveReport={handleResolveReport}
            onUpdateUserStatus={handleUpdateUserStatus}
            onAddCategory={handleAddCategory}
            onToggleCategory={handleToggleCategory}
            onBackToExplore={() => handleNavigateTab('explore')}
          />
        )}
      </div>

      {/* Mobile 3-Tab Bottom Navigation Bar (Shell Parity with Listing_Details.html) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t-[1.5px] border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => handleNavigateTab('explore')}
          aria-current={activeTab === 'explore' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-100 ${
            activeTab === 'explore'
              ? 'text-light-primary dark:text-dark-primary'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[22px] ${
              activeTab === 'explore' ? 'material-symbols-filled' : ''
            }`}
          >
            explore
          </span>
          <span className="font-label text-label-sm">Explore</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigateTab('post')}
          aria-current={activeTab === 'post' && !selectedListing ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-100 ${
            activeTab === 'post' && !selectedListing
              ? 'text-light-primary dark:text-dark-primary'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[22px] ${
              activeTab === 'post' && !selectedListing ? 'material-symbols-filled' : ''
            }`}
          >
            add_box
          </span>
          <span className="font-label text-label-sm">Post</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigateTab('activity')}
          aria-current={activeTab === 'activity' && !selectedListing ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs transition-colors duration-100 ${
            activeTab === 'activity' && !selectedListing
              ? 'text-light-primary dark:text-dark-primary'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[22px] ${
              activeTab === 'activity' && !selectedListing ? 'material-symbols-filled' : ''
            }`}
          >
            inbox
          </span>
          <span className="font-label text-label-sm tabular-nums">
            Activity{activityBadgeCount > 0 ? ` (${activityBadgeCount})` : ''}
          </span>
        </button>
      </nav>
    </div>
  );
}
