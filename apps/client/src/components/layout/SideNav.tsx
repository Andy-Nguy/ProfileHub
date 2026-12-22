import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { AppRoutes, DASHBOARD_NAV_ITEMS } from '../../consts/routes';
import { profileAPI, ProfileResponse } from '../../services/profile.service';

interface SideNavProps {
  user?: {
    name: string;
    level: string;
    avatarUrl: string;
  };
}

export const SideNav: React.FC<SideNavProps> = ({ user }) => {
  const { user: authUser, isAuthenticated } = useAuth();
  const location = useLocation();
  const { t } = useTranslation('common');
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    if (!isAuthenticated) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    profileAPI
      .getMyProfile()
      .then((data) => {
        if (!cancelled) {
          setProfile(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load profile in SideNav:', err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const workspaceName = 'Hub Workspace';
  const resolvedHandle =
    user?.name ||
    profile?.displayName ||
    (isAuthenticated && authUser ? authUser.displayName || authUser.username : null);

  const userAvatarUrl =
    user?.avatarUrl ||
    profile?.avatarUrl ||
    (isAuthenticated && authUser?.username
      ? `https://api.dicebear.com/7.x/avataaars/svg?seed=${authUser.username}`
      : 'https://i.pravatar.cc/150?u=1');

  const shareUrl = authUser?.username ? `${window.location.origin}/u/${authUser.username}` : null;

  const handleSharePortfolio = async () => {
    if (!shareUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(t('nav.portfolioCopied'));
    } catch {
      toast.error(t('nav.copyFailed'));
    }
  };

  return (
    <aside className="hidden md:flex flex-col py-[32px] space-y-[8px] fixed left-0 top-16 h-[calc(100vh-64px)] overflow-y-auto bg-surface-container-low shadow-md w-72 z-40">
      {/* Workspace Brand Widget */}
      <div className="px-4 mb-6">
        <div className="flex items-center space-x-3.5 p-4 rounded-2xl bg-gradient-to-br from-surface-container-lowest to-surface-container-high/60 border border-outline-variant/60 shadow-md relative overflow-hidden">
          <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full bg-primary/5 blur-xl pointer-events-none" />

          {profileLoading ? (
            <div className="flex items-center gap-3.5 w-full animate-pulse" aria-hidden="true">
              <div className="w-14 h-14 rounded-full bg-surface-container-high flex-shrink-0" />
              <div className="flex-1 space-y-2 min-w-0">
                <div className="h-4 w-28 rounded bg-surface-container-high" />
                <div className="h-3 w-20 rounded bg-surface-container-high" />
              </div>
            </div>
          ) : (
            <>
              <div className="relative flex-shrink-0">
                <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-primary/20 to-secondary/25 opacity-80 scale-105 blur-[2px]" />
                <img
                  src={userAvatarUrl}
                  alt={workspaceName}
                  className="w-14 h-14 rounded-full object-cover bg-surface-container-highest relative z-10 border-2 border-surface shadow-inner"
                />
                {isAuthenticated && (
                  <span className="absolute bottom-0 right-0 z-20 block h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-surface shadow-sm animate-pulse" />
                )}
              </div>

              <div className="min-w-0 flex-1 relative z-10">
                <h2 className="text-[17px] font-extrabold text-on-surface tracking-tight truncate leading-tight">
                  {workspaceName}
                </h2>

                {resolvedHandle ? (
                  <p
                    className="text-xs text-on-surface-variant font-semibold tracking-wide truncate mt-1 flex items-center"
                    title={resolvedHandle}
                  >
                    <span className="text-secondary select-none font-bold text-sm">@</span>
                    <span className="opacity-90">{resolvedHandle.replace(/\s+/g, '')}</span>
                  </p>
                ) : (
                  <p className="text-xs text-on-surface-variant font-medium truncate mt-1">
                    {t('nav.guestLabel')}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 flex flex-col space-y-2">
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const isActive =
            location.pathname === item.to ||
            (item.to === AppRoutes.DISCOVERY && location.pathname.startsWith('/u/'));
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-full mx-2 flex items-center px-4 py-3 group transition-all ${
                isActive
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined mr-3">{item.icon}</span>
              <span className="font-label-lg text-label-lg">{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Share Portfolio Button */}
      {shareUrl && (
        <div className="px-gutter mt-auto pt-6">
          <button
            type="button"
            onClick={handleSharePortfolio}
            className="w-full bg-primary text-on-primary font-label-lg text-label-lg py-3 rounded-full hover:bg-surface-tint transition-colors shadow-sm flex items-center justify-center gap-2"
            style={{ boxShadow: '0 1px 3px 0 rgba(0,0,0,.1)' }}
          >
            <span className="material-symbols-outlined text-sm" style={{ fontSize: '18px' }}>
              share
            </span>
            {t('nav.sharePortfolio')}
          </button>
        </div>
      )}
    </aside>
  );
};
