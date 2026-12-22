import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ISocialLink, SocialPlatform } from '@profilehub/types';

export interface ProfileHeaderProps {
  avatarUrl?: string | null;
  coverUrl?: string | null;
  displayName: string;
  headline?: string | null;
  location?: string | null;
  industry?: string | null;
  username?: string | null;
  socialLinks?: ISocialLink[];
  connectionCount?: number;
  className?: string;
  showActions?: boolean;
  isOwnProfile?: boolean;
  onAvatarClick?: () => void;
  onConnect?: () => void;
  onMessage?: () => void;
  avatarUploading?: boolean;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const GRADIENT_PAIRS = [
  ['#6366f1', '#8b5cf6'],
  ['#3b82f6', '#06b6d4'],
  ['#10b981', '#06b6d4'],
  ['#f59e0b', '#ef4444'],
  ['#8b5cf6', '#ec4899'],
  ['#0ea5e9', '#6366f1'],
];

function getGradient(name: string) {
  const idx = name.charCodeAt(0) % GRADIENT_PAIRS.length;
  return GRADIENT_PAIRS[idx];
}

const SOCIAL_CONFIG: Record<SocialPlatform, { icon: string; labelKey: string; color: string }> = {
  [SocialPlatform.GITHUB]: { icon: 'code', labelKey: 'social.github', color: '#24292e' },
  [SocialPlatform.LINKEDIN]: { icon: 'work', labelKey: 'social.linkedin', color: '#0a66c2' },
  [SocialPlatform.TWITTER]: { icon: 'chat', labelKey: 'social.twitter', color: '#1d9bf0' },
  [SocialPlatform.DRIBBBLE]: {
    icon: 'sports_basketball',
    labelKey: 'social.dribbble',
    color: '#ea4c89',
  },
  [SocialPlatform.PERSONAL]: { icon: 'language', labelKey: 'social.personal', color: '#6366f1' },
};

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  avatarUrl,
  coverUrl,
  displayName,
  headline,
  location,
  industry,
  username,
  socialLinks = [],
  connectionCount,
  className = '',
  showActions = true,
  isOwnProfile = false,
  onAvatarClick,
  onConnect,
  onMessage,
  avatarUploading = false,
}) => {
  const { t } = useTranslation('profile');
  const [imgError, setImgError] = useState(false);
  const [coverError, setCoverError] = useState(false);

  const initials = getInitials(displayName || 'U');
  const [gradFrom, gradTo] = getGradient(displayName || 'U');
  const showFallback = !avatarUrl || imgError;
  const hasVisibleActions = showActions && (Boolean(onConnect) || Boolean(onMessage));

  return (
    <div
      className={`bg-surface-container-lowest rounded-2xl border border-surface-variant overflow-hidden ${className}`}
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' }}
    >
      <div className="h-32 md:h-44 w-full relative overflow-hidden">
        {coverUrl && !coverError ? (
          <img
            src={coverUrl}
            alt={t('page.coverAlt')}
            className="w-full h-full object-cover"
            onError={() => setCoverError(true)}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${gradFrom}33 0%, ${gradTo}55 50%, ${gradFrom}22 100%)`,
            }}
          >
            <div
              className="absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage: `radial-gradient(circle, ${gradFrom} 1px, transparent 1px)`,
                backgroundSize: '24px 24px',
              }}
            />
            <div
              className="absolute -top-8 -left-8 w-48 h-48 rounded-full opacity-30 blur-3xl"
              style={{ background: gradFrom }}
            />
            <div
              className="absolute -bottom-8 -right-8 w-48 h-48 rounded-full opacity-20 blur-3xl"
              style={{ background: gradTo }}
            />
          </div>
        )}
      </div>

      <div className="px-5 md:px-7 pb-6 relative">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-12 md:-mt-14 mb-4 gap-4">
          <div
            className={`relative flex-shrink-0 w-24 h-24 md:w-28 md:h-28 ${
              isOwnProfile && !avatarUploading ? 'cursor-pointer group' : 'cursor-default'
            }`}
            onClick={isOwnProfile && !avatarUploading ? onAvatarClick : undefined}
            role={isOwnProfile && !avatarUploading ? 'button' : undefined}
            aria-label={isOwnProfile ? t('page.editPhotoAria') : undefined}
            tabIndex={isOwnProfile && !avatarUploading ? 0 : undefined}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && isOwnProfile && !avatarUploading) {
                e.preventDefault();
                onAvatarClick?.();
              }
            }}
          >
            {showFallback ? (
              <div
                className="w-full h-full rounded-full flex items-center justify-center text-white font-bold text-2xl md:text-3xl border-[3px] border-white shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${gradFrom}, ${gradTo})`,
                  opacity: avatarUploading ? 0.6 : 1,
                }}
              >
                {initials}
              </div>
            ) : (
              <img
                src={avatarUrl!}
                alt={displayName}
                className="w-full h-full rounded-full object-cover border-[3px] border-white shadow-md"
                style={{ opacity: avatarUploading ? 0.6 : 1 }}
                onError={() => setImgError(true)}
              />
            )}

            {avatarUploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-full">
                <div className="w-8 h-8 rounded-full border-4 border-white/30 border-t-white animate-spin" />
              </div>
            )}

            {isOwnProfile && !avatarUploading && (
              <div
                className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200"
                style={{ background: 'rgba(0,0,0,0.42)' }}
              >
                <div className="flex flex-col items-center gap-0.5">
                  <span
                    className="material-symbols-outlined text-white"
                    style={{ fontSize: '24px' }}
                  >
                    photo_camera
                  </span>
                  <span className="text-white text-[10px] font-medium tracking-wide">
                    {t('page.editPhotoBadge')}
                  </span>
                </div>
              </div>
            )}

            {isOwnProfile && !avatarUploading && (
              <div
                className="absolute bottom-0 right-0 w-6 h-6 rounded-full border-2 border-white flex items-center justify-center shadow-md z-10"
                style={{ background: `linear-gradient(135deg, ${gradFrom}, ${gradTo})` }}
              >
                <span className="material-symbols-outlined text-white" style={{ fontSize: '12px' }}>
                  edit
                </span>
              </div>
            )}
          </div>

          {hasVisibleActions && (
            <div className="flex gap-2.5 mt-2 sm:mt-0 pb-1">
              {onConnect && (
                <button
                  type="button"
                  id="profile-connect-btn"
                  onClick={onConnect}
                  className="flex items-center gap-2 bg-primary text-on-primary text-sm font-semibold py-2 px-5 rounded-full hover:opacity-90 transition-all shadow-sm"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    person_add
                  </span>
                  {t('page.connect')}
                </button>
              )}
              {onMessage && (
                <button
                  type="button"
                  id="profile-message-btn"
                  onClick={onMessage}
                  className="flex items-center gap-2 border border-outline-variant text-on-surface text-sm font-semibold py-2 px-5 rounded-full hover:bg-surface-container-low transition-colors"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    mail
                  </span>
                  {t('page.message')}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold text-on-surface leading-tight">
              {displayName}
            </h1>
            {username && (
              <span className="text-sm text-on-surface-variant/70 font-medium">@{username}</span>
            )}
          </div>

          {headline && (
            <p className="text-sm md:text-base text-on-surface-variant leading-snug">{headline}</p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            {location && (
              <span className="flex items-center gap-1 text-xs text-on-surface-variant/70">
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                  location_on
                </span>
                {location}
              </span>
            )}
            {industry && (
              <span className="flex items-center gap-1 text-xs text-on-surface-variant/70">
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                  business
                </span>
                {industry}
              </span>
            )}
            {connectionCount !== undefined && connectionCount > 0 && (
              <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                  group
                </span>
                {t('page.connectionsCount', { count: connectionCount })}
              </span>
            )}
          </div>

          {socialLinks && socialLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {socialLinks.map((link) => {
                const key = link.platform.toLowerCase() as SocialPlatform;
                const config = SOCIAL_CONFIG[key];
                const label = config ? t(config.labelKey) : link.platform;
                const icon = config?.icon ?? 'link';
                const color = config?.color ?? '#6366f1';

                return (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={label}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-outline-variant text-xs font-medium text-on-surface-variant hover:border-primary hover:text-primary transition-all group"
                  >
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: '14px', color }}
                    >
                      {icon}
                    </span>
                    <span className="group-hover:underline">{label}</span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
