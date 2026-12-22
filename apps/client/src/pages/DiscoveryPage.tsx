import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AppFooter } from '../components/layout/AppFooter';
import { useDiscoveryFeed } from '../hooks/useApi';
import { IDiscoveryProfile } from '@profilehub/types';
import { LottieLoader } from '../components/shared/LottieLoader';
import { useMinimumLoading } from '../hooks/useMinimumLoading';
import { useDebounce } from '../hooks/useDebounce';

const DISCOVERY_PAGE_SIZE = 20;

export const DiscoveryPage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 150);
  const { t } = useTranslation(['profile', 'common']);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const { data, isFetching, error } = useDiscoveryFeed(page, DISCOVERY_PAGE_SIZE, debouncedSearch);
  const showLoading = useMinimumLoading(isFetching);

  const filtered = data?.items ?? [];
  const total = data?.total ?? 0;
  const limit = data?.limit ?? DISCOVERY_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <>
      {/* Main Content */}
      <main className="flex-1 md:ml-72 flex flex-col min-h-[calc(100vh-64px)]">
        <div className="flex-1 bg-surface py-[32px] px-[16px] md:px-gutter">
          <div className="max-w-[1280px] mx-auto">
            {/* ── Header + Search ─────────────── */}
            <motion.div
              className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div>
                <h1 className="font-headline-lg text-headline-lg text-on-background">
                  {t('profile:discovery.title')}
                </h1>
                <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">
                  {t('profile:discovery.subtitle')}
                </p>
              </div>

              <div className="relative w-full md:w-80">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant">
                  search
                </span>
                <input
                  type="text"
                  placeholder={t('profile:discovery.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-full border border-outline-variant bg-surface-container-lowest text-body-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                  style={{ boxShadow: '0 1px 3px 0 rgba(0,0,0,.06)' }}
                />
              </div>
            </motion.div>

            {/* ── Profile Grid ────────────────── */}
            {showLoading ? (
              <div className="flex items-center justify-center py-24 min-h-[300px]">
                <LottieLoader label={t('profile:discovery.loading')} />
              </div>
            ) : error ? (
              <div className="text-center py-24 text-error">
                <div className="text-xl">{t('profile:discovery.errorLoading')}</div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((profile: IDiscoveryProfile, i: number) => (
                  <motion.div
                    key={profile.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => navigate(`/u/${profile.username}`)}
                    className="cursor-pointer bg-surface-container-lowest rounded-xl border border-surface-variant p-6 hover:border-primary hover:shadow-md transition-all duration-300 flex flex-col gap-4"
                    style={{ boxShadow: '0 1px 3px 0 rgba(0,0,0,.06)' }}
                  >
                    {/* Avatar + Name */}
                    <div className="flex items-center gap-4">
                      <img
                        src={
                          profile.avatarUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.displayName)}&background=6366f1&color=fff&size=150`
                        }
                        alt={profile.displayName}
                        className="w-16 h-16 rounded-full object-cover shadow-sm"
                      />
                      <div>
                        <h3 className="font-title-lg text-title-lg text-on-background font-bold">
                          {profile.displayName}
                        </h3>
                        <p className="font-label-lg text-label-lg text-on-surface-variant">
                          @{profile.username}
                        </p>
                      </div>
                    </div>

                    {/* Headline */}
                    <p className="font-body-lg text-body-lg text-on-surface-variant line-clamp-2">
                      {profile.headline}
                    </p>

                    {/* Skills */}
                    <div className="flex flex-wrap gap-2 mt-auto pt-2">
                      {profile.skills?.map((skill) => (
                        <span
                          key={skill.name}
                          className="inline-flex items-center bg-surface-container border border-outline-variant rounded-lg px-3 py-1 font-label-lg text-label-lg text-on-surface"
                        >
                          {skill.name}
                        </span>
                      ))}
                    </div>

                    {/* Endorsements */}
                    <div className="flex items-center gap-1.5 text-primary pt-2 border-t border-outline-variant/30">
                      <span
                        className="material-symbols-outlined text-sm"
                        style={{ fontVariationSettings: "'FILL' 1", fontSize: '18px' }}
                      >
                        favorite
                      </span>
                      <span className="font-label-lg text-label-lg">
                        {profile.likesCount} {t('profile:discovery.endorsements')}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Empty state */}
            {!showLoading && !error && filtered.length === 0 && (
              <div className="text-center py-24">
                <span className="material-symbols-outlined text-6xl text-outline-variant block mb-4">
                  search_off
                </span>
                <p className="text-on-surface-variant font-headline-lg text-headline-lg">
                  {t('profile:discovery.noResults')}
                </p>
              </div>
            )}

            {/* Pagination */}
            {!showLoading && !error && totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-4">
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  className="px-5 py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface font-label-lg text-label-lg hover:border-primary hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                  {t('common:back')}
                </button>
                <span className="text-sm text-on-surface-variant font-medium">
                  {t('profile:discovery.pageOf', { page, total: totalPages })}
                </span>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  className="px-5 py-2.5 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface font-label-lg text-label-lg hover:border-primary hover:text-primary transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {t('common:next')}
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <AppFooter variant="compact" />
      </main>
    </>
  );
};
