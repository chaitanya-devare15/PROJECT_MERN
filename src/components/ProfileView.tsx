import React, { useEffect, useState } from 'react';
import { SUPPORTED_COLLEGES } from '../data/initialData';
import { AccountProfile, CollegeItem, StudentPrivacy } from '../types/reloop';
import { OwnerAvatar } from './OwnerAvatar';

interface ProfileViewProps {
  currentUser: AccountProfile | null;
  accounts: AccountProfile[];
  colleges: CollegeItem[];
  isDark: boolean;
  verificationHint?: string;
  onToggleTheme: () => void;
  onSwitchAccount: (accountId: string | null) => Promise<void> | void;
  onLogin: (payload: {
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onLogout: () => Promise<void> | void;
  onRegisterStudent: (payload: {
    name: string;
    email: string;
    password: string;
    college: string;
    department: string;
    hostel: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onRequestUnsupportedCollege: (
    institutionName: string,
    email?: string
  ) => Promise<{ ok: boolean; message: string }>;
  onVerifyAccount: (
    accountId: string,
    otpCode: string
  ) => Promise<{ ok: boolean; message: string }>;
  onResendOtp: () => Promise<{ ok: boolean; message: string }>;
  onUpdateProfile: (
    accountId: string,
    updates: {
      name: string;
      department: string;
      hostel: string;
      privacy: StudentPrivacy;
    }
  ) => Promise<void> | void;
  onOpenAdmin: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  accounts,
  colleges,
  isDark,
  verificationHint,
  onToggleTheme,
  onSwitchAccount,
  onLogin,
  onLogout,
  onRegisterStudent,
  onRequestUnsupportedCollege,
  onVerifyAccount,
  onResendOtp,
  onUpdateProfile,
  onOpenAdmin,
}) => {
  const collegeNames =
    colleges.length > 0 ? colleges.map((c) => c.name) : SUPPORTED_COLLEGES;

  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginFeedback, setLoginFeedback] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCollege, setRegCollege] = useState(collegeNames[0] || 'NIT Trichy');
  const [unsupportedCollege, setUnsupportedCollege] = useState('');
  const [regDept, setRegDept] = useState('');
  const [regHostel, setRegHostel] = useState('');
  const [regFeedback, setRegFeedback] = useState('');

  const [otpInput, setOtpInput] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState('');

  const [editName, setEditName] = useState(currentUser?.name || '');
  const [editDept, setEditDept] = useState(currentUser?.department || '');
  const [editHostel, setEditHostel] = useState(currentUser?.hostel || '');
  const [privacy, setPrivacy] = useState<StudentPrivacy>(
    currentUser?.privacy || {
      showDepartment: true,
      showHostel: true,
      allowHandoverContact: true,
    }
  );
  const [saveFeedback, setSaveFeedback] = useState('');

  useEffect(() => {
    if (currentUser) {
      setEditName(currentUser.name);
      setEditDept(currentUser.department);
      setEditHostel(currentUser.hostel);
      setPrivacy(currentUser.privacy);
    }
  }, [currentUser]);

  const handleSelectAccount = async (accountId: string | null) => {
    setSaveFeedback('');
    setVerifyFeedback('');
    setLoginFeedback('');
    await onSwitchAccount(accountId);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onLogin({ email: loginEmail, password: loginPassword });
    setLoginFeedback(res.message);
    if (res.ok) {
      setLoginPassword('');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regCollege === 'UNSUPPORTED') {
      const res = await onRequestUnsupportedCollege(
        unsupportedCollege,
        regEmail || undefined
      );
      setRegFeedback(res.message);
      return;
    }
    const res = await onRegisterStudent({
      name: regName,
      email: regEmail,
      password: regPassword,
      college: regCollege,
      department: regDept,
      hostel: regHostel,
    });
    setRegFeedback(res.message);
    if (res.ok) {
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegDept('');
      setRegHostel('');
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const res = await onVerifyAccount(currentUser.id, otpInput);
    setVerifyFeedback(res.message);
    if (res.ok) {
      setOtpInput('');
    }
  };

  const handleResendClick = async () => {
    const res = await onResendOtp();
    setVerifyFeedback(res.message);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    await onUpdateProfile(currentUser.id, {
      name: editName.trim() || currentUser.name,
      department: editDept.trim() || currentUser.department,
      hostel: editHostel.trim() || currentUser.hostel,
      privacy,
    });
    setSaveFeedback('Profile & privacy preferences updated.');
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-page-margin md:px-8 pt-gutter-lg md:pt-8 pb-24 md:pb-12 flex flex-col gap-gutter-xl">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md border-b-[1.5px] border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Account, Affiliation &amp; Role Access
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-[28px] md:leading-[34px] text-light-on-surface dark:text-dark-on-surface">
            Profile &amp; Verification
          </h1>
        </div>

        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-3.5 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
            <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => void onLogout()}
              className="px-3.5 py-2 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md"
            >
              Sign out
            </button>
          )}

          {currentUser?.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md whitespace-nowrap"
            >
              Open Admin Console
            </button>
          )}
        </div>
      </header>

      {/* Role & Persona Switcher for Testing PRD Roles (dev-only API) */}
      <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
            Active session switcher
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Test Student, Peer, Pending, Guest &amp; Admin flows
          </span>
        </div>
        <div className="flex flex-wrap gap-gutter-xs">
          <button
            type="button"
            onClick={() => void handleSelectAccount(null)}
            className={`px-3 py-2 rounded border-[1.5px] font-label text-label-sm transition-colors ${
              currentUser === null
                ? 'border-light-primary bg-light-surface-variant text-light-primary dark:border-dark-primary dark:bg-dark-surface-variant dark:text-dark-primary'
                : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Guest (Unregistered)
          </button>
          {accounts
            .filter(
              (a) =>
                ['user-aarav', 'user-ananya', 'user-vikram', 'user-admin'].includes(
                  a.id
                ) || a.id.startsWith('user-reg-')
            )
            .map((acc) => {
              const active = currentUser?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => void handleSelectAccount(acc.id)}
                  className={`px-3 py-2 rounded border-[1.5px] font-label text-label-sm transition-colors ${
                    active
                      ? 'border-light-secondary bg-light-secondary-container text-light-on-secondary-container dark:border-dark-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {acc.name} ·{' '}
                  {acc.role === 'admin' ? 'Admin' : acc.verificationStatus}
                </button>
              );
            })}
        </div>
      </section>

      {/* Guest Registration / Sign In Flow (FR-AUTH-01 to 06) */}
      {!currentUser ? (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`px-4 py-2 rounded border-[1.5px] font-label text-label-md ${
                authMode === 'register'
                  ? 'border-light-secondary bg-light-secondary-container text-light-on-secondary-container'
                  : 'border-light-outline-variant bg-light-surface-container-lowest'
              }`}
            >
              Create student account
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`px-4 py-2 rounded border-[1.5px] font-label text-label-md ${
                authMode === 'login'
                  ? 'border-light-secondary bg-light-secondary-container text-light-on-secondary-container'
                  : 'border-light-outline-variant bg-light-surface-container-lowest'
              }`}
            >
              Sign in with password
            </button>
          </div>

          {authMode === 'login' ? (
            <form
              onSubmit={handleLoginSubmit}
              className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Sign in to ReLoop
              </h2>
              {loginFeedback && (
                <div className="rounded border-[1.5px] border-light-secondary bg-light-secondary-container/50 p-gutter-md font-body text-body-sm">
                  {loginFeedback}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <label htmlFor="login-email" className="font-label text-label-md">
                    College email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="e.g. aarav.t@nitt.edu"
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="login-password" className="font-label text-label-md">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="self-start px-5 py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
              >
                Sign in
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Student Registration &amp; College Selection
              </h2>
              {regFeedback && (
                <div className="rounded border-[1.5px] border-light-secondary bg-light-secondary-container/50 p-gutter-md font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {regFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-name" className="font-label text-label-md">
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Priya S."
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-email" className="font-label text-label-md">
                    College email / identifier
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required={regCollege !== 'UNSUPPORTED'}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="e.g. priya.s@nitt.edu"
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-college" className="font-label text-label-md">
                    Institution
                  </label>
                  <select
                    id="reg-college"
                    value={regCollege}
                    onChange={(e) => setRegCollege(e.target.value)}
                    className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  >
                    {collegeNames.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                    <option value="UNSUPPORTED">My college is not listed</option>
                  </select>
                </div>

                {regCollege === 'UNSUPPORTED' ? (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="reg-unsupported" className="font-label text-label-md">
                      Request college support
                    </label>
                    <input
                      id="reg-unsupported"
                      type="text"
                      required
                      value={unsupportedCollege}
                      onChange={(e) => setUnsupportedCollege(e.target.value)}
                      placeholder="Enter your institution name"
                      className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="reg-password" className="font-label text-label-md">
                        Password (min 8 chars)
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create a secure password"
                        className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="reg-dept" className="font-label text-label-md">
                        Department &amp; program
                      </label>
                      <input
                        id="reg-dept"
                        type="text"
                        required
                        value={regDept}
                        onChange={(e) => setRegDept(e.target.value)}
                        placeholder="e.g. B.Tech CSE"
                        className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="reg-hostel" className="font-label text-label-md">
                        Hostel / Residence
                      </label>
                      <input
                        id="reg-hostel"
                        type="text"
                        required
                        value={regHostel}
                        onChange={(e) => setRegHostel(e.target.value)}
                        placeholder="e.g. Opal Hostel"
                        className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                      />
                    </div>
                  </>
                )}
              </div>

              <button
                type="submit"
                className="self-start px-5 py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-lg"
              >
                {regCollege === 'UNSUPPORTED'
                  ? 'Submit campus request'
                  : 'Create pending student account'}
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {/* Current Account Summary & Verification Status */}
          <section className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <OwnerAvatar owner={currentUser} />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {currentUser.name}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                      currentUser.verificationStatus === 'Verified'
                        ? 'bg-success text-on-success'
                        : currentUser.verificationStatus === 'Suspended'
                          ? 'bg-light-error text-light-on-error'
                          : 'bg-warning text-on-warning'
                    }`}
                  >
                    {currentUser.verificationStatus}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {currentUser.email} · {currentUser.college} (system-linked)
                </p>
              </div>
            </div>

            {currentUser.verificationStatus === 'Pending' && (
              <div className="flex flex-col gap-1.5 items-end">
                <form onSubmit={handleVerifySubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder={
                      verificationHint ? `OTP: ${verificationHint}` : 'Enter 6-digit OTP'
                    }
                    aria-label="Campus verification OTP"
                    className="w-40 rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-mono text-mono-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md whitespace-nowrap"
                  >
                    Verify affiliation
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResendClick()}
                    className="px-3 py-2 rounded border-[1.5px] border-light-outline-variant font-label text-label-sm whitespace-nowrap"
                  >
                    Send OTP
                  </button>
                </form>
                {verificationHint && (
                  <span className="font-mono text-[11px] text-light-on-surface-variant">
                    Dev verification OTP: {verificationHint}
                  </span>
                )}
              </div>
            )}
          </section>

          {verifyFeedback && (
            <div className="rounded border-[1.5px] border-light-secondary bg-light-secondary-container/40 p-gutter-md font-body text-body-sm">
              {verifyFeedback}
            </div>
          )}

          {/* Profile & Privacy Controls (FR-USER-01, 02, 04) */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Editable profile &amp; privacy controls
            </h3>

            {saveFeedback && (
              <div className="rounded border-[1.5px] border-success p-gutter-sm font-body text-body-sm text-success">
                {saveFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-1">
                <label htmlFor="prof-name" className="font-label text-label-sm">
                  Display name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="prof-dept" className="font-label text-label-sm">
                  Department
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value)}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="prof-hostel" className="font-label text-label-sm">
                  Hostel / Block
                </label>
                <input
                  id="prof-hostel"
                  type="text"
                  value={editHostel}
                  onChange={(e) => setEditHostel(e.target.value)}
                  className="rounded border-[1.5px] border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Privacy visibility on listings
              </span>
              <label className="flex items-center gap-2 font-body text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacy.showDepartment}
                  onChange={(e) =>
                    setPrivacy((p) => ({ ...p, showDepartment: e.target.checked }))
                  }
                />
                <span>Show department &amp; program to verified campus peers</span>
              </label>
              <label className="flex items-center gap-2 font-body text-body-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacy.showHostel}
                  onChange={(e) =>
                    setPrivacy((p) => ({ ...p, showHostel: e.target.checked }))
                  }
                />
                <span>Show hostel block on listing cards</span>
              </label>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your institutional email ({currentUser.email}) is never exposed publicly on listings.
              </p>
            </div>

            <button
              type="submit"
              className="self-start px-5 py-2.5 rounded bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md"
            >
              Save profile &amp; privacy
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
