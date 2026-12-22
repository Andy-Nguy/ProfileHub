import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppFooter } from '../components/layout/AppFooter';
import { BasicInfoDialog } from '../components/profile/dialogs/BasicInfoDialog';
import { AboutDialog } from '../components/profile/dialogs/AboutDialog';
import { SkillsDialog } from '../components/profile/dialogs/SkillsDialog';
import { ExperienceDialog } from '../components/profile/dialogs/ExperienceDialog';
import { EducationDialog } from '../components/profile/dialogs/EducationDialog';
import { AvatarEditDialog } from '../components/profile/dialogs/AvatarEditDialog';
import { SkillsSection } from '../components/profile/SkillsSection';
import { ProfileResponse, profileAPI } from '../services/profile.service';
import { useAuth } from '../contexts/AuthContext';
import { IEducation, IExperience, ISocialLink } from '@profilehub/types';
import { M3Card, EndorsementButton, ProfileHeader, TimelineSection } from '@profilehub/ui';
import { DashboardLoader } from '../components/shared/LottieLoader';
import { useMinimumLoading } from '../hooks/useMinimumLoading';

/**
 * ProfilePage — unified single-page profile view.
 *
 * • Viewing own profile → shows "Edit Profile" button → opens ProfileEditDialog
 * • Viewing someone else's profile → shows Endorse / Connect actions only
 * • Route: /u/:username  (no username = own profile)
 */
export const ProfilePage: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { t } = useTranslation('profile');

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [basicInfoOpen, setBasicInfoOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [expState, setExpState] = useState<{
    isOpen: boolean;
    id?: string;
    data?: IExperience;
  }>({ isOpen: false });
  const [eduState, setEduState] = useState<{
    isOpen: boolean;
    id?: string;
    data?: IEducation;
  }>({ isOpen: false });

  const fetchProfile = async () => {
    setLoading(true);
    try {
      if (username) {
        const data = await profileAPI.getPublicProfile(username);
        setProfile(data);
      } else {
        const data = await profileAPI.getMyProfile();
        setProfile(data);
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  const isOwnProfile = !username || user?.username === username;

  const handleAvatarUpload = async (file: File) => {
    if (!isOwnProfile) return;
    setAvatarUploading(true);
    try {
      const res = await profileAPI.uploadAvatar(file);
      // Update local profile state directly so UI responds instantly
      setProfile((prev: ProfileResponse | null) =>
        prev ? { ...prev, avatarUrl: res.avatarUrl } : prev,
      );
    } catch (error) {
      console.error('Avatar upload failed', error);
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/u/${profile?.username || username || ''}`;
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => {
        toast.success(t('page.linkCopied') || 'Profile link copied to clipboard!');
      })
      .catch(() => {
        toast.error('Failed to copy link to clipboard');
      });
  };

  useEffect(() => {
    fetchProfile();
  }, [username, user]);

  const showLoading = useMinimumLoading(loading);

  if (showLoading) {
    return <DashboardLoader label={t('page.loading')} />;
  }

  if (!profile) {
    return (
      <main className="flex-1 md:ml-72 min-h-[calc(100vh-64px)] flex flex-col justify-between bg-surface">
        <div className="flex-1 flex items-center justify-center p-6">
          <div
            className="bg-surface-container-lowest rounded-2xl border border-surface-variant p-10 text-center max-w-md w-full"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}
          >
            <span
              className="material-symbols-outlined text-on-surface-variant/30 mb-3"
              style={{ fontSize: '56px' }}
            >
              person_off
            </span>
            <h1 className="text-xl font-bold text-on-surface mb-2">{t('page.notFound')}</h1>
            <p className="text-on-surface-variant text-sm mb-6">
              {t('page.notFoundMessage', { username: username || user?.username || 'user' })}
            </p>
            <Link
              to="/discovery"
              className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm hover:underline"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                arrow_back
              </span>
              {t('page.backToDiscovery')}
            </Link>
          </div>
        </div>
        <AppFooter variant="compact" />
      </main>
    );
  }

  const isNewProfile = !profile.bio && profile.skills.length === 0;
  const formatYearRange = (
    startDate: string | Date,
    endDate: string | Date | null,
    isCurrent: boolean,
  ) => {
    const startYear = new Date(startDate).getFullYear();
    const endYear = isCurrent ? 'Present' : endDate ? new Date(endDate).getFullYear() : '';

    return `${startYear} - ${endYear}`;
  };

  return (
    <>
      {/* ── Dialogs ─────────────────────────────────── */}
      {isOwnProfile && profile && (
        <>
          <AvatarEditDialog
            isOpen={avatarDialogOpen}
            onClose={() => setAvatarDialogOpen(false)}
            currentAvatarUrl={profile.avatarUrl}
            onUpload={handleAvatarUpload}
            isUploading={avatarUploading}
          />
          <BasicInfoDialog
            isOpen={basicInfoOpen}
            onClose={() => setBasicInfoOpen(false)}
            profile={profile}
            onSuccess={fetchProfile}
          />
          <AboutDialog
            isOpen={aboutOpen}
            onClose={() => setAboutOpen(false)}
            profile={profile}
            onSuccess={fetchProfile}
          />
          <SkillsDialog
            isOpen={skillsOpen}
            onClose={() => setSkillsOpen(false)}
            profile={profile}
            onSuccess={fetchProfile}
          />
          <ExperienceDialog
            isOpen={expState.isOpen}
            onClose={() => setExpState({ isOpen: false })}
            experienceId={expState.id}
            initialData={expState.data}
            onSuccess={fetchProfile}
          />
          <EducationDialog
            isOpen={eduState.isOpen}
            onClose={() => setEduState({ isOpen: false })}
            educationId={eduState.id}
            initialData={eduState.data}
            onSuccess={fetchProfile}
          />
        </>
      )}

      {/* Main Content */}
      <main className="flex-1 md:ml-72 flex flex-col min-h-[calc(100vh-64px)]">
        <div className="flex-1 bg-surface py-[32px] px-[16px] md:px-gutter">
          <div className="max-w-[1280px] mx-auto space-y-6">
            {/* ── Profile Header ─────────────────────────────────── */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <ProfileHeader
                displayName={profile.displayName}
                headline={profile.headline}
                location={profile.location}
                industry={profile.industry}
                username={profile.username}
                socialLinks={profile.socialLinks}
                avatarUrl={profile.avatarUrl}
                coverUrl={profile.coverUrl}
                showActions={!isOwnProfile}
                isOwnProfile={isOwnProfile}
                onAvatarClick={() => setAvatarDialogOpen(true)}
                avatarUploading={avatarUploading}
              />

              {/* ── Action Row ─────────────────────────────────── */}
              <div className="flex items-center justify-end gap-3 mt-4">
                {isOwnProfile ? (
                  <>
                    {/* Own profile: Edit or Create */}
                    <button
                      onClick={() => setBasicInfoOpen(true)}
                      className="flex items-center gap-2 bg-primary text-on-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-tint transition-all shadow-sm"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        {isNewProfile ? 'bolt' : 'edit'}
                      </span>
                      {isNewProfile ? t('page.completeProfile') : t('page.editProfile')}
                    </button>

                    <button
                      onClick={handleShare}
                      className="flex items-center gap-2 border border-outline-variant text-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        share
                      </span>
                      {t('page.share')}
                    </button>
                  </>
                ) : (
                  <>
                    {/* Viewing someone else's profile */}
                    <Link
                      to="/discovery"
                      className="flex items-center gap-1.5 border border-outline-variant text-on-surface-variant hover:text-on-surface font-label-lg text-label-lg px-4 py-2 rounded-full hover:bg-surface-container-low transition-colors mr-auto"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        arrow_back
                      </span>
                      {t('page.backToDiscovery')}
                    </Link>

                    <button
                      onClick={handleShare}
                      className="flex items-center gap-2 border border-outline-variant text-primary font-label-lg text-label-lg px-5 py-2.5 rounded-full hover:bg-surface-container-low transition-colors"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        share
                      </span>
                      {t('page.share')}
                    </button>

                    <EndorsementButton count={profile.likesCount} isEndorsed={false} />
                  </>
                )}
              </div>
            </motion.section>

            {/* ── Main Grid ──────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left: About + Timeline */}
              <div className="lg:col-span-2 space-y-6">
                {profile.bio && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                  >
                    <M3Card>
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-title-lg text-title-lg text-on-surface">
                          {t('page.about')}
                        </h3>
                        {isOwnProfile && (
                          <button
                            onClick={() => setAboutOpen(true)}
                            className="text-on-surface-variant hover:text-primary hover:bg-surface-container-high rounded-full p-1.5 transition-colors"
                            aria-label="Edit about"
                          >
                            <span
                              className="material-symbols-outlined"
                              style={{ fontSize: '18px' }}
                            >
                              edit
                            </span>
                          </button>
                        )}
                      </div>
                      <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
                        {profile.bio}
                      </p>
                    </M3Card>
                  </motion.div>
                )}

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  <TimelineSection
                    title={t('page.experience')}
                    icon="work"
                    items={profile.experiences.map((exp: IExperience) => ({
                      id: exp.id,
                      title: exp.title,
                      subtitle: exp.company,
                      dateRange: formatYearRange(exp.startDate, exp.endDate, exp.isCurrent),
                      description: exp.description ?? undefined,
                      badge: exp.employmentType,
                      location: exp.location ?? undefined,
                      logoUrl: exp.companyDetails?.logoUrl ?? undefined,
                      onEdit: isOwnProfile
                        ? () => setExpState({ isOpen: true, id: exp.id, data: exp })
                        : undefined,
                    }))}
                    onAdd={isOwnProfile ? () => setExpState({ isOpen: true }) : undefined}
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  <TimelineSection
                    title={t('page.education')}
                    icon="school"
                    items={profile.educations.map((edu: IEducation) => ({
                      id: edu.id,
                      title: edu.institution,
                      subtitle: [edu.degree, edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : '']
                        .filter(Boolean)
                        .join(' '),
                      dateRange: formatYearRange(edu.startDate, edu.endDate, edu.isCurrent),
                      description: edu.description ?? undefined,
                      logoUrl: edu.institutionLogoUrl ?? undefined,
                      onEdit: isOwnProfile
                        ? () => setEduState({ isOpen: true, id: edu.id, data: edu })
                        : undefined,
                    }))}
                    onAdd={isOwnProfile ? () => setEduState({ isOpen: true }) : undefined}
                  />
                </motion.div>
              </div>

              {/* Right: Skills + Social */}
              <div className="space-y-6">
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <SkillsSection
                    skills={profile.skills}
                    isOwner={isOwnProfile}
                    onEdit={isOwnProfile ? () => setSkillsOpen(true) : undefined}
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 }}
                >
                  <M3Card>
                    <h3 className="font-title-lg text-title-lg text-on-surface mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary">verified</span>
                      {t('page.endorsements')}
                    </h3>
                    <div className="flex items-center justify-between">
                      <span className="font-body-lg text-body-lg text-on-surface-variant">
                        {t('page.total')}
                      </span>
                      <EndorsementButton count={profile.likesCount} isEndorsed={isOwnProfile} />
                    </div>
                  </M3Card>
                </motion.div>

                {/* Social Presence */}
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 }}
                  className="bg-primary-fixed rounded-[16px] p-6"
                  style={{ boxShadow: '0 1px 3px 0 rgba(0,0,0,.08)' }}
                >
                  <h3 className="font-title-lg text-title-lg text-on-primary-fixed mb-2 flex items-center gap-2">
                    <span className="material-symbols-outlined">share</span>
                    {t('page.socialPresence')}
                  </h3>
                  <p className="font-body-lg text-body-lg text-on-primary-fixed-variant mb-4">
                    {isOwnProfile
                      ? t('page.socialPresenceOwn')
                      : t('page.socialPresenceOther', { name: profile.displayName })}
                  </p>
                  <div className="flex gap-3 flex-wrap">
                    {profile.socialLinks.map((link: ISocialLink) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 rounded-full bg-on-primary-fixed text-primary-fixed flex items-center justify-center hover:opacity-80 transition-opacity"
                        title={link.platform}
                      >
                        <span className="material-symbols-outlined">
                          {link.platform === 'github'
                            ? 'code'
                            : link.platform === 'linkedin'
                              ? 'work'
                              : link.platform === 'twitter'
                                ? 'chat'
                                : 'link'}
                        </span>
                      </a>
                    ))}
                    {(!profile.socialLinks || profile.socialLinks.length === 0) && (
                      <p className="text-on-primary-fixed-variant text-body-md">
                        {t('page.noSocialLinks')}
                      </p>
                    )}
                  </div>
                </motion.div>

                {/* Own profile: Quick visibility toggle reminder */}
                {isOwnProfile && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 }}
                    className="bg-surface-container-low rounded-[16px] p-5 border border-outline-variant"
                  >
                    <p className="font-label-lg text-label-lg text-on-surface-variant mb-3">
                      {t('page.profileCompletion')}{' '}
                      <span className="text-primary font-bold">{profile.completionPercent}%</span>
                    </p>
                    <div className="w-full bg-surface-variant rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-primary h-2 rounded-full transition-all"
                        style={{ width: `${profile.completionPercent}%` }}
                      />
                    </div>
                    <button
                      onClick={() => setBasicInfoOpen(true)}
                      className="mt-4 w-full text-center font-label-lg text-label-lg text-primary hover:underline"
                    >
                      {t('page.completeProfileCta')}
                    </button>
                  </motion.div>
                )}
              </div>
            </div>
          </div>
        </div>

        <AppFooter variant="compact" />
      </main>
    </>
  );
};
