import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { applicationsApi } from '../../api/applications';
import { getErrorMessage } from '../../api/client';
import { authApi } from '../../api/auth';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { downloadBlob } from '../../utils/download';
import { PasswordValues, ProfileValues, validatePasswordChange, validateProfile } from '../../utils/settings';

function Notice({ tone, children }: { tone: 'success' | 'error'; children: string }) {
  const classes = tone === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700';
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm ${classes}`}>
      {children}
    </p>
  );
}

export function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ProfileValues>({
    name: user?.name ?? '',
    targetRole: user?.target_role ?? '',
    location: user?.location ?? '',
  });
  const [profileErrors, setProfileErrors] = useState<Partial<Record<keyof ProfileValues, string>>>({});
  const [profileNotice, setProfileNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState<PasswordValues>({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordErrors, setPasswordErrors] = useState<Partial<Record<keyof PasswordValues, string>>>({});
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileNotice(null);
    const errors = validateProfile(profile);
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSavingProfile(true);
    try {
      const updated = await authApi.updateProfile({
        name: profile.name.trim(),
        target_role: profile.targetRole.trim() || null,
        location: profile.location.trim() || null,
      });
      updateUser(updated);
      setProfileNotice({ tone: 'success', text: 'Profile saved.' });
    } catch (err) {
      setProfileNotice({ tone: 'error', text: getErrorMessage(err, 'Could not save your profile.') });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    const errors = validatePasswordChange(passwords);
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsChangingPassword(true);
    try {
      await authApi.changePassword(passwords.currentPassword, passwords.newPassword);
      // The server signs out every session after a password change, so return to sign-in.
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Could not change your password.'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const exportData = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      downloadBlob(await applicationsApi.exportCsv(), 'applications.csv');
    } catch (err) {
      setExportError(getErrorMessage(err, 'Export failed. Please try again.'));
    } finally {
      setIsExporting(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-ink">Settings</h1>
        <p className="text-sm text-ink-muted">Your profile, password, and data.</p>
      </header>

      <section aria-labelledby="profile-heading" className="space-y-5 rounded-card bg-white p-6 shadow-card">
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h2 id="profile-heading" className="text-base font-semibold text-ink">Profile</h2>
        </div>
        <form onSubmit={saveProfile} noValidate className="space-y-4">
          {profileNotice && <Notice tone={profileNotice.tone}>{profileNotice.text}</Notice>}
          <Input id="profile-name" label="Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} error={profileErrors.name} />
          <div className="grid gap-4 md:grid-cols-2">
            <Input id="profile-role" label="Target role" placeholder="e.g. Java Full Stack Developer" value={profile.targetRole} onChange={(e) => setProfile({ ...profile, targetRole: e.target.value })} error={profileErrors.targetRole} />
            <Input id="profile-location" label="Preferred location" placeholder="e.g. Chennai or Remote" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} error={profileErrors.location} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="dark" isLoading={isSavingProfile}>Save profile</Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="password-heading" className="space-y-5 rounded-card bg-white p-6 shadow-card">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <h2 id="password-heading" className="text-base font-semibold text-ink">Change password</h2>
        </div>
        <p className="text-sm text-ink-muted">Changing your password signs you out on every device.</p>
        <form onSubmit={changePassword} noValidate className="space-y-4">
          {passwordError && <Notice tone="error">{passwordError}</Notice>}
          <Input id="current-password" label="Current password" type="password" autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} error={passwordErrors.currentPassword} />
          <div className="grid gap-4 md:grid-cols-2">
            <Input id="new-password" label="New password" type="password" autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} error={passwordErrors.newPassword} />
            <Input id="confirm-password" label="Confirm new password" type="password" autoComplete="new-password" value={passwords.confirmPassword} onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })} error={passwordErrors.confirmPassword} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="dark" isLoading={isChangingPassword}>Update password</Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="data-heading" className="space-y-4 rounded-card bg-white p-6 shadow-card">
        <h2 id="data-heading" className="text-base font-semibold text-ink">Your data</h2>
        <p className="text-sm text-ink-muted">Download every application, with its job details, as a spreadsheet-friendly CSV file.</p>
        {exportError && <Notice tone="error">{exportError}</Notice>}
        <Button variant="secondary" onClick={exportData} isLoading={isExporting}>
          <Download className="h-4 w-4" aria-hidden="true" /> Export applications (CSV)
        </Button>
      </section>

      <section aria-labelledby="session-heading" className="flex flex-col gap-3 rounded-card bg-white p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="session-heading" className="text-base font-semibold text-ink">Sign out</h2>
          <p className="text-sm text-ink-muted">Ends your session on this device.</p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </Button>
      </section>
    </div>
  );
}
