import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, apiClient, getStoredToken, setStoredToken } from './api/client';
import { ActivityView } from './components/ActivityView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ExploreView } from './components/ExploreView';
import { ListingDetailsView } from './components/ListingDetailsView';
import { PostListingView } from './components/PostListingView';
import { ProfileView } from './components/ProfileView';
import { INITIAL_ACCOUNTS } from './data/initialData';
import {
  AccountProfile,
  AuditLogEntry,
  CategoryItem,
  CollegeItem,
  CompletionRecord,
  InAppNotification,
  InteractionRequest,
  Listing,
  ModerationReport,
  StudentPrivacy,
  TabRoute,
} from './types/reloop';

const THEME_KEY = 'reloop_theme_v2';
const GUEST_MODE_KEY = 'reloop_guest_mode_v1';

function readTheme(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) === 'true';
  } catch {
    return false;
  }
}

function mergeAccountLists(
  existing: AccountProfile[],
  incoming: AccountProfile[]
): AccountProfile[] {
  const map = new Map<string, AccountProfile>();
  for (const acc of existing) map.set(acc.id, acc);
  for (const acc of incoming) {
    const prev = map.get(acc.id);
    map.set(acc.id, prev ? { ...prev, ...acc } : acc);
  }
  return Array.from(map.values());
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<AccountProfile | null>(null);
  const [accounts, setAccounts] = useState<AccountProfile[]>(INITIAL_ACCOUNTS);
  const [colleges, setColleges] = useState<CollegeItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [requests, setRequests] = useState<InteractionRequest[]>([]);
  const [completions, setCompletions] = useState<CompletionRecord[]>([]);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [preModerationEnabled, setPreModerationEnabled] = useState<boolean>(false);

  const [isDark, setIsDark] = useState<boolean>(() => readTheme());
  const [activeTab, setActiveTab] = useState<TabRoute>('explore');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [verificationHint, setVerificationHint] = useState<string | undefined>(undefined);
  const [apiBanner, setApiBanner] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, String(isDark));
    } catch {
      // Ignore storage quota errors
    }
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const hydrateData = useCallback(async (userOverride?: AccountProfile | null) => {
    setApiBanner('');
    try {
      const [colRes, catRes] = await Promise.all([
        apiClient.colleges.list(),
        apiClient.categories.list(true),
      ]);
      setColleges(colRes.colleges);
      setCategories(catRes.categories);

      let activeUser: AccountProfile | null =
        userOverride !== undefined ? userOverride : null;

      if (userOverride === undefined) {
        const existingToken = getStoredToken();
        if (existingToken) {
          try {
            const meRes = await apiClient.users.me();
            activeUser = meRes.user;
          } catch {
            setStoredToken(null);
            activeUser = null;
          }
        } else if (
          import.meta.env.DEV &&
          localStorage.getItem(GUEST_MODE_KEY) !== 'true'
        ) {
          try {
            const demoRes = await apiClient.auth.demoSwitch('user-aarav');
            if (demoRes.token && demoRes.user) {
              setStoredToken(demoRes.token);
              activeUser = demoRes.user;
            }
          } catch {
            // Stay guest if demo-switch unavailable
          }
        }
      }

      setCurrentUser(activeUser);

      // Load public campus feed
      const feedRes = await apiClient.listings.list({ availability: 'all' });
      setPreModerationEnabled(feedRes.policy.preModerationEnabled);

      const embeddedOwners: AccountProfile[] = feedRes.listings
        .map((l) => l.owner)
        .filter((o): o is AccountProfile => Boolean(o));

      let mergedListings = feedRes.listings;

      if (activeUser) {
        const [mineRes, savedRes, reqRes, notifRes, myReportsRes] =
          await Promise.all([
            apiClient.listings.list({ mine: true }),
            apiClient.saved.list(),
            apiClient.requests.list(),
            apiClient.notifications.list(),
            apiClient.reports.listMine(),
          ]);

        // Merge user's own Draft/Pending/Rejected listings with public campus listings
        const listingMap = new Map<string, Listing>();
        for (const item of feedRes.listings) listingMap.set(item.id, item);
        for (const item of mineRes.listings) listingMap.set(item.id, item);
        mergedListings = Array.from(listingMap.values()).sort(
          (a, b) => b.createdAt - a.createdAt
        );

        setSavedIds(savedRes.savedIds);
        setRequests(reqRes.requests);
        setNotifications(notifRes.notifications);
        setReports(myReportsRes.reports);

        const peerOwners: AccountProfile[] = reqRes.requests
          .map((r) => r.peer)
          .filter((p): p is AccountProfile => Boolean(p));

        if (activeUser.role === 'admin') {
          const [
            adminOverview,
            adminListingsRes,
            adminReportsRes,
            adminUsersRes,
            adminAuditRes,
          ] = await Promise.all([
            apiClient.admin.overview(),
            apiClient.admin.listings(),
            apiClient.admin.reports(),
            apiClient.admin.users(false),
            apiClient.admin.auditLogs(),
          ]);
          setPreModerationEnabled(adminOverview.preModerationEnabled);
          setCompletions(adminOverview.completions);
          mergedListings = adminListingsRes.listings;
          setReports(adminReportsRes.reports);
          setAuditLogs(adminAuditRes.auditLogs);
          setAccounts((prev) =>
            mergeAccountLists(prev, [
              activeUser!,
              ...embeddedOwners,
              ...peerOwners,
              ...adminUsersRes.users,
            ])
          );
        } else {
          setAccounts((prev) =>
            mergeAccountLists(prev, [activeUser!, ...embeddedOwners, ...peerOwners])
          );
        }
      } else {
        setSavedIds([]);
        setRequests([]);
        setNotifications([]);
        setReports([]);
        setCompletions([]);
        setAuditLogs([]);
        setAccounts((prev) => mergeAccountLists(prev, embeddedOwners));
      }

      setListings(mergedListings);
    } catch (err) {
      setApiBanner(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach ReLoop backend API (/api/v1).'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrateData();
  }, [hydrateData]);

  const selectedListing = useMemo(
    () => listings.find((item) => item.id === selectedListingId) ?? null,
    [listings, selectedListingId]
  );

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

  const handleToggleSave = async (listingId: string) => {
    if (!currentUser) {
      handleNavigateTab('profile');
      return;
    }
    try {
      const isSaved = savedIds.includes(listingId);
      const res = isSaved
        ? await apiClient.saved.unsave(listingId)
        : await apiClient.saved.save(listingId);
      setSavedIds(res.savedIds);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to update saved item.');
    }
  };

  const handleSubmitRequest = async ({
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
    try {
      await apiClient.requests.submit(listing.id, {
        offeredItem,
        message,
        proposedTime,
        handoverSpot,
      });
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to submit request.');
    }
  };

  const handleAcceptRequest = async (requestId: string) => {
    try {
      await apiClient.requests.accept(requestId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to accept request.');
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    try {
      await apiClient.requests.reject(requestId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to reject request.');
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      await apiClient.requests.cancel(requestId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to cancel request.');
    }
  };

  const handleConfirmHandover = async (requestId: string) => {
    try {
      await apiClient.requests.confirm(requestId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(
        err instanceof Error ? err.message : 'Failed to confirm handover.'
      );
    }
  };

  const handlePublishListing = async (listing: Listing, asDraft: boolean) => {
    const isEdit = Boolean(editingListing);
    const body = {
      title: listing.title,
      category: listing.category,
      type: listing.type,
      condition: listing.condition,
      ...(listing.type === 'Sale' ? { priceInr: listing.priceInr } : {}),
      exchangeFor: listing.exchangeFor,
      handoverSpot: listing.handoverSpot,
      notes: listing.notes,
      imageUrl: listing.imageUrl,
      asDraft,
      ...(editingListing?.updatedAt
        ? { expectedUpdatedAt: editingListing.updatedAt }
        : {}),
    };

    const res = isEdit
      ? await apiClient.listings.update(listing.id, body)
      : await apiClient.listings.create(body);

    setEditingListing(null);
    await hydrateData(currentUser);
    setActiveTab('explore');
    setSelectedListingId(res.listing.id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleEditListing = (listing: Listing) => {
    if (!currentUser || listing.ownerId !== currentUser.id) return;
    setEditingListing(listing);
    setSelectedListingId(null);
    setActiveTab('post');
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await apiClient.listings.remove(listingId);
      if (selectedListingId === listingId) setSelectedListingId(null);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to remove listing.');
    }
  };

  const handlePublishDraft = async (listingId: string) => {
    try {
      await apiClient.listings.publishDraft(listingId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to publish draft.');
    }
  };

  const handleSubmitReport = async (
    listingId: string,
    reason: string,
    details: string
  ) => {
    try {
      await apiClient.reports.submit({ listingId, reason, details });
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  // Auth & Profile handlers
  const handleSwitchAccount = async (accountId: string | null) => {
    try {
      if (accountId === null) {
        localStorage.setItem(GUEST_MODE_KEY, 'true');
        setStoredToken(null);
        setVerificationHint(undefined);
        await hydrateData(null);
        return;
      }
      localStorage.removeItem(GUEST_MODE_KEY);
      const res = await apiClient.auth.demoSwitch(accountId);
      setStoredToken(res.token);
      setVerificationHint(undefined);
      await hydrateData(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setApiBanner(
          'Demo session switcher is disabled in production. Please register or sign in with email and password.'
        );
        return;
      }
      setApiBanner(err instanceof Error ? err.message : 'Account switch failed.');
    }
  };

  const handleLogin = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    try {
      localStorage.removeItem(GUEST_MODE_KEY);
      const res = await apiClient.auth.login({ email, password });
      setStoredToken(res.token);
      setVerificationHint(undefined);
      await hydrateData(res.user);
      return { ok: true, message: 'Signed in successfully.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Login failed.',
      };
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.auth.logout();
    } catch {
      // Clear local session regardless
    }
    localStorage.setItem(GUEST_MODE_KEY, 'true');
    setStoredToken(null);
    setVerificationHint(undefined);
    await hydrateData(null);
  };

  const handleRegisterStudent = async ({
    name,
    email,
    password,
    college,
    department,
    hostel,
  }: {
    name: string;
    email: string;
    password: string;
    college: string;
    department: string;
    hostel: string;
  }) => {
    try {
      localStorage.removeItem(GUEST_MODE_KEY);
      const res = await apiClient.auth.register({
        name,
        email,
        password,
        college,
        department,
        hostel,
      });
      setStoredToken(res.token);
      setVerificationHint(res.verificationHint);
      await hydrateData(res.user);
      return {
        ok: true,
        message: res.verificationHint
          ? `Pending student account created for ${college}. Enter OTP "${res.verificationHint}" to verify affiliation.`
          : `Pending student account created for ${college}. Enter your verification OTP to confirm affiliation.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Registration failed.',
      };
    }
  };

  const handleRequestUnsupportedCollege = async (
    institutionName: string,
    email?: string
  ) => {
    try {
      await apiClient.colleges.requestSupport(institutionName, email);
      return {
        ok: true,
        message: `Campus expansion request logged for "${institutionName}". Account remains unverified until onboarded.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to log college request.',
      };
    }
  };

  const handleVerifyAccount = async (_accountId: string, otpCode: string) => {
    try {
      const res = await apiClient.auth.verify(otpCode);
      setVerificationHint(undefined);
      await hydrateData(res.user);
      return { ok: true, message: 'College affiliation verified successfully.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Verification failed.',
      };
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await apiClient.auth.resendOtp();
      setVerificationHint(res.verificationHint);
      return {
        ok: true,
        message: res.verificationHint
          ? `Verification OTP issued: ${res.verificationHint}`
          : 'Verification OTP sent.',
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Could not send OTP.',
      };
    }
  };

  const handleUpdateProfile = async (
    _accountId: string,
    updates: {
      name: string;
      department: string;
      hostel: string;
      privacy: StudentPrivacy;
    }
  ) => {
    try {
      const res = await apiClient.users.updateMe(updates);
      await hydrateData(res.user);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  // Admin handlers
  const handleTogglePreModeration = async () => {
    try {
      await apiClient.admin.togglePolicy(!preModerationEnabled);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to update policy.');
    }
  };

  const handleModerateListing = async (
    listingId: string,
    decision: 'Active' | 'Rejected' | 'Removed',
    reason: string
  ) => {
    try {
      await apiClient.admin.moderateListing(listingId, decision, reason);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  const handleResolveReport = async (
    reportId: string,
    status: 'Resolved' | 'Dismissed',
    note: string
  ) => {
    try {
      await apiClient.admin.resolveReport(reportId, status, note);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to resolve report.');
    }
  };

  const handleUpdateUserStatus = async (
    userId: string,
    status: 'Verified' | 'Suspended',
    reason: string
  ) => {
    try {
      await apiClient.admin.updateUserStatus(userId, status, reason);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  const handleAddCategory = async (name: string) => {
    try {
      await apiClient.admin.addCategory(name);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to add category.');
    }
  };

  const handleToggleCategory = async (categoryId: string) => {
    try {
      await apiClient.admin.toggleCategory(categoryId);
      await hydrateData(currentUser);
    } catch (err) {
      setApiBanner(err instanceof Error ? err.message : 'Failed to toggle category.');
    }
  };

  const handleRevealUserEmails = async () => {
    try {
      const res = await apiClient.admin.users(true);
      setAccounts((prev) => mergeAccountLists(prev, res.users));
    } catch {
      // Ignore
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      await apiClient.notifications.markRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
    } catch {
      // Ignore
    }
  };

  const handleMarkAllRead = async () => {
    if (!currentUser) return;
    try {
      await apiClient.notifications.markAllRead();
      setNotifications((prev) =>
        prev.map((n) => (n.userId === currentUser.id ? { ...n, read: true } : n))
      );
    } catch {
      // Ignore
    }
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
    ? selectedListing.owner ||
      accounts.find((a) => a.id === selectedListing.ownerId) ||
      accounts[0]
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body">
      {/* Desktop 3-Zone Top Navigation Bar */}
      <header className="hidden md:block sticky top-0 z-40 bg-light-surface dark:bg-dark-surface border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-6xl mx-auto px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleNavigateTab('explore')}
            className="font-headline text-[22px] font-bold tracking-tight text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
          >
            ReLoop
          </button>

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

      {/* Mobile Top Bar */}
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

      {apiBanner && (
        <div
          role="alert"
          className="max-w-6xl w-full mx-auto px-page-margin md:px-8 pt-3"
        >
          <div className="rounded border-[1.5px] border-light-error bg-light-error-container/50 p-3 flex items-center justify-between gap-3">
            <span className="font-body text-body-sm">{apiBanner}</span>
            <button
              type="button"
              onClick={() => void hydrateData()}
              className="px-3 py-1 rounded border-[1.5px] border-light-outline-variant font-label text-label-sm shrink-0"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Main Route Outlet */}
      <div className="flex-1">
        {isLoading ? (
          <div className="max-w-6xl mx-auto px-page-margin md:px-8 py-12 font-body text-body-md text-light-on-surface-variant">
            Loading campus marketplace...
          </div>
        ) : selectedListing && selectedOwner ? (
          <ListingDetailsView
            listing={selectedListing}
            owner={selectedOwner}
            currentUser={currentUser}
            isSaved={savedIds.includes(selectedListing.id)}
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
            savedIds={savedIds}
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
            savedIds={savedIds}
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
            colleges={colleges}
            isDark={isDark}
            verificationHint={verificationHint}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            onSwitchAccount={handleSwitchAccount}
            onLogin={handleLogin}
            onLogout={handleLogout}
            onRegisterStudent={handleRegisterStudent}
            onRequestUnsupportedCollege={handleRequestUnsupportedCollege}
            onVerifyAccount={handleVerifyAccount}
            onResendOtp={handleResendOtp}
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
            onRevealUserEmails={handleRevealUserEmails}
            onBackToExplore={() => handleNavigateTab('explore')}
          />
        )}
      </div>

      {/* Mobile 3-Tab Bottom Navigation Bar */}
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
