import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { IEducation, IExperience } from '@profilehub/types';
import { AppFooter } from '../components/layout/AppFooter';
import { SkillsSection } from '../components/profile/SkillsSection';
import { M3Card } from '../components/profile/M3Card';
import { EndorsementButton } from '../components/profile/EndorsementButton';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { TimelineSection } from '../components/profile/TimelineSection';
import { ProfileNotFound } from '../components/profile/ProfileNotFound';
import { ProfileErrorCard } from '../components/profile/ProfileErrorCard';
import { ProfileActionRow } from '../components/profile/ProfileActionRow';
import { AboutCard } from '../components/profile/AboutCard';
import { SocialPresenceCard } from '../components/profile/SocialPresenceCard';
import { ProfileCompletionCard } from '../components/profile/ProfileCompletionCard';
import { ProfileDialogs, TimelineDialogState } from '../components/profile/ProfileDialogs';
import { DashboardLoader } from '../components/shared/LottieLoader';
import { useAuth } from '../contexts/AuthContext';
import { useMinimumLoading } from '../hooks/useMinimumLoading';
import { useMyProfile, useProfileMutations, usePublicProfile } from '../hooks/useProfile';
import { ApiError } from '../services/api.service';
import { formatYearRange } from '../utils/date';

export const ProfilePage: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { t } = useTranslation('profile');

  const myProfileQuery = useMyProfile({ enabled: !username });
  const publicProfileQuery = usePublicProfile(username);
  const activeQuery = username ? publicProfileQuery : myProfileQuery;
  const profile = activeQuery.data ?? null;
  const mutations = useProfileMutations();

  const [avatarOpen, setAvatarOpen] = useState(false);
  const [basicInfoOpen, setBasicInfoOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [expState, setExpState] = useState<TimelineDialogState<IExperience>>({ isOpen: false });
  const [eduState, setEduState] = useState<TimelineDialogState<IEducation>>({ isOpen: false });

  const isOwnProfile = !username || user?.username === username;
  const showLoading = useMinimumLoading(activeQuery.isPending);

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/u/${profile?.username || username || ''}`;
    navigator.clipboard
      .writeText(shareUrl)
      .then(() => toast.success(t('page.linkCopied')))
      .catch(() => toast.error(t('page.copyLinkFailed')));
  };

  if (showLoading) return <DashboardLoader label={t('page.loading')} />;

  const isNotFound =
    activeQuery.isError &&
    activeQuery.error instanceof ApiError &&
    activeQuery.error.response?.status === 404;

  if (isNotFound) return <ProfileNotFound username={username || user?.username || 'user'} />;
  if (activeQuery.isError || !profile) {
    return <ProfileErrorCard onRetry={() => void activeQuery.refetch()} />;
  }

  const isNewProfile = !profile.bio && profile.skills.length === 0;
  const presentLabel = t('page.present');

  return (
    <>
      {isOwnProfile && (
        <ProfileDialogs
          profile={profile}
          mutations={mutations}
          avatarOpen={avatarOpen}
          onCloseAvatar={() => setAvatarOpen(false)}
          basicInfoOpen={basicInfoOpen}
          onCloseBasicInfo={() => setBasicInfoOpen(false)}
          aboutOpen={aboutOpen}
          onCloseAbout={() => setAboutOpen(false)}
          skillsOpen={skillsOpen}
          onCloseSkills={() => setSkillsOpen(false)}
          expState={expState}
          onCloseExp={() => setExpState({ isOpen: false })}
          eduState={eduState}
          onCloseEdu={() => setEduState({ isOpen: false })}
        />
      )}

      <main className="flex-1 md:ml-72 flex flex-col min-h-[calc(100vh-64px)]">
        <div className="flex-1 bg-surface py-[32px] px-[16px] md:px-gutter">
          <div className="max-w-[1280px] mx-auto space-y-6">
            <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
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
                onAvatarClick={() => setAvatarOpen(true)}
                avatarUploading={mutations.uploadAvatar.isPending}
              />
              <ProfileActionRow
                isOwnProfile={isOwnProfile}
                isNewProfile={isNewProfile}
                likesCount={profile.likesCount}
                onEdit={() => setBasicInfoOpen(true)}
                onShare={handleShare}
              />
            </motion.section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {profile.bio && (
                  <AboutCard
                    bio={profile.bio}
                    isOwnProfile={isOwnProfile}
                    onEdit={() => setAboutOpen(true)}
                  />
                )}
                <TimelineSection
                  title={t('page.experience')}
                  icon="work"
                  items={profile.experiences.map((exp) => ({
                    id: exp.id,
                    title: exp.title,
                    subtitle: exp.company,
                    dateRange: formatYearRange(exp.startDate, exp.endDate, exp.isCurrent, presentLabel),
                    description: exp.description ?? undefined,
                    badge: exp.employmentType,
                    location: exp.location ?? undefined,
                    logoUrl: exp.companyDetails?.logoUrl ?? undefined,
                    onEdit: isOwnProfile ? () => setExpState({ isOpen: true, id: exp.id, data: exp }) : undefined,
                  }))}
                  onAdd={isOwnProfile ? () => setExpState({ isOpen: true }) : undefined}
                />
                <TimelineSection
                  title={t('page.education')}
                  icon="school"
                  items={profile.educations.map((edu) => ({
                    id: edu.id,
                    title: edu.institution,
                    subtitle: [edu.degree, edu.fieldOfStudy ? t('page.inFieldOfStudy', { field: edu.fieldOfStudy }) : '']
                      .filter(Boolean)
                      .join(' '),
                    dateRange: formatYearRange(edu.startDate, edu.endDate, edu.isCurrent, presentLabel),
                    description: edu.description ?? undefined,
                    logoUrl: edu.institutionLogoUrl ?? undefined,
                    onEdit: isOwnProfile ? () => setEduState({ isOpen: true, id: edu.id, data: edu }) : undefined,
                  }))}
                  onAdd={isOwnProfile ? () => setEduState({ isOpen: true }) : undefined}
                />
              </div>

              <div className="space-y-6">
                <SkillsSection
                  skills={profile.skills}
                  isOwner={isOwnProfile}
                  onEdit={isOwnProfile ? () => setSkillsOpen(true) : undefined}
                />
                <M3Card>
                  <h3 className="font-title-lg text-title-lg text-on-surface mb-4 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">verified</span>
                    {t('page.endorsements')}
                  </h3>
                  <div className="flex items-center justify-between">
                    <span className="font-body-lg text-body-lg text-on-surface-variant">{t('page.total')}</span>
                    <EndorsementButton count={profile.likesCount} isEndorsed={isOwnProfile} />
                  </div>
                </M3Card>
                <SocialPresenceCard
                  socialLinks={profile.socialLinks}
                  isOwnProfile={isOwnProfile}
                  displayName={profile.displayName}
                />
                {isOwnProfile && (
                  <ProfileCompletionCard
                    completionPercent={profile.completionPercent}
                    onCompleteClick={() => setBasicInfoOpen(true)}
                  />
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
