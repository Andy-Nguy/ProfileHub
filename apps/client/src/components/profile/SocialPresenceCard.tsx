import React from 'react';
import { useTranslation } from 'react-i18next';
import { ISocialLink, SocialPlatform } from '@profilehub/types';

export interface SocialPresenceCardProps {
  socialLinks: ISocialLink[];
  isOwnProfile: boolean;
  displayName: string;
}

const PLATFORM_ICON: Record<SocialPlatform, string> = {
  [SocialPlatform.GITHUB]: 'code',
  [SocialPlatform.LINKEDIN]: 'work',
  [SocialPlatform.TWITTER]: 'chat',
  [SocialPlatform.DRIBBBLE]: 'sports_basketball',
  [SocialPlatform.PERSONAL]: 'language',
};

export const SocialPresenceCard: React.FC<SocialPresenceCardProps> = ({
  socialLinks,
  isOwnProfile,
  displayName,
}) => {
  const { t } = useTranslation('profile');

  return (
    <div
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
          : t('page.socialPresenceOther', { name: displayName })}
      </p>
      <div className="flex gap-3 flex-wrap">
        {socialLinks.map((link) => {
          const icon = PLATFORM_ICON[link.platform.toLowerCase() as SocialPlatform] ?? 'link';
          return (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full bg-on-primary-fixed text-primary-fixed flex items-center justify-center hover:opacity-80 transition-opacity"
              title={link.platform}
              aria-label={link.platform}
            >
              <span className="material-symbols-outlined">{icon}</span>
            </a>
          );
        })}
        {socialLinks.length === 0 && (
          <p className="text-on-primary-fixed-variant text-body-md">{t('page.noSocialLinks')}</p>
        )}
      </div>
    </div>
  );
};
