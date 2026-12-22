import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Cropper, { Area, Point } from 'react-easy-crop';
import getCroppedImg from '../../../utils/cropImage';
import { notifyApiError } from '../../../services/api.service';
import { BaseDialog } from './BaseDialog';

export interface AvatarEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatarUrl: string | null | undefined;
  onUpload: (file: File) => Promise<void>;
  isUploading: boolean;
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result as string));
    reader.addEventListener('error', reject);
    reader.readAsDataURL(file);
  });
}

const ACCEPTED = 'image/jpeg,image/png,image/webp,image/gif';
const MAX_BYTES = 10 * 1024 * 1024;

export const AvatarEditDialog: React.FC<AvatarEditDialogProps> = ({
  isOpen,
  onClose,
  currentAvatarUrl,
  onUpload,
  isUploading,
}) => {
  const { t } = useTranslation(['profile', 'common']);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [fileErrorKey, setFileErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setImageSrc(null);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
      setCroppedAreaPixels(null);
      setFileErrorKey(null);
    }
  }, [isOpen]);

  const processFile = useCallback(async (file: File) => {
    setFileErrorKey(null);
    if (!file.type.startsWith('image/')) {
      setFileErrorKey('dialogs.avatar.errorInvalidType');
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileErrorKey('dialogs.avatar.errorMaxSize');
      return;
    }
    try {
      const dataUrl = await readFile(file);
      setImageSrc(dataUrl);
      setZoom(1);
      setRotation(0);
      setCrop({ x: 0, y: 0 });
    } catch (err) {
      notifyApiError(err);
    }
  }, []);

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleSave = useCallback(async () => {
    if (!imageSrc || !croppedAreaPixels) return;

    let file: File | null = null;
    try {
      file = await getCroppedImg(imageSrc, croppedAreaPixels, rotation);
    } catch (err) {
      notifyApiError(err);
      return;
    }

    if (!file) return;

    try {
      await onUpload(file);
      onClose();
    } catch {
      // Upload error feedback is handled by the mutation hook; keep dialog open.
    }
  }, [imageSrc, croppedAreaPixels, rotation, onUpload, onClose]);

  const handleCancelEdit = () => {
    setImageSrc(null);
    setZoom(1);
    setRotation(0);
    setFileErrorKey(null);
  };

  const handleRotate = (deg: number) => {
    setRotation((prev) => (prev + deg + 360) % 360);
  };

  const displayAvatar =
    currentAvatarUrl ||
    'https://ui-avatars.com/api/?name=User&background=6366f1&color=fff&size=300';

  const footer = !imageSrc ? (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center gap-2 text-sm font-semibold text-on-primary bg-primary hover:bg-surface-tint px-5 py-2.5 rounded-xl shadow-sm transition-all"
      >
        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
          upload
        </span>
        {t('dialogs.avatar.uploadPhoto')}
      </button>
      <button
        type="button"
        onClick={onClose}
        className="text-sm font-semibold text-on-surface-variant hover:text-on-surface px-4 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors"
      >
        {t('common:close')}
      </button>
    </div>
  ) : (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={handleCancelEdit}
        disabled={isUploading}
        className="flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant hover:text-on-surface px-4 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors disabled:opacity-50"
      >
        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
          arrow_back
        </span>
        {t('common:back')}
      </button>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={isUploading}
          className="text-sm font-semibold text-on-surface-variant hover:text-on-surface px-4 py-2.5 rounded-xl hover:bg-surface-container-high transition-colors disabled:opacity-50"
        >
          {t('common:cancel')}
        </button>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isUploading}
          className="flex items-center gap-2 text-sm font-semibold text-on-primary bg-primary hover:bg-surface-tint disabled:opacity-60 px-5 py-2.5 rounded-xl shadow-sm transition-colors"
        >
          {isUploading ? (
            <>
              <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              {t('dialogs.avatar.saving')}
            </>
          ) : (
            <>
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                check
              </span>
              {t('dialogs.avatar.applyPhoto')}
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <BaseDialog
      isOpen={isOpen}
      onClose={onClose}
      title={imageSrc ? t('dialogs.avatar.titleCrop') : t('dialogs.avatar.titleView')}
      subtitle={imageSrc ? t('dialogs.avatar.subtitleCrop') : t('dialogs.avatar.subtitleView')}
      footer={footer}
      maxWidthClassName="md:max-w-[520px]"
      zIndexClassName="z-[200]"
    >
      {!imageSrc ? (
        <div className="py-2 flex flex-col items-center justify-center gap-6">
          <div className="relative group">
            <div className="w-48 h-48 md:w-56 md:h-56 rounded-full overflow-hidden border-4 border-white shadow-xl ring-1 ring-gray-100 bg-gray-50">
              <img
                src={displayAvatar}
                alt={t('dialogs.avatar.currentPhotoAlt')}
                className="w-full h-full object-cover select-none"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://ui-avatars.com/api/?name=User&background=6366f1&color=fff&size=300';
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-1 rounded-full bg-black/40 flex flex-col items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white"
            >
              <span className="material-symbols-outlined text-2xl">photo_camera</span>
              <span className="text-xs font-semibold tracking-wider">
                {t('dialogs.avatar.changePhoto')}
              </span>
            </button>
          </div>

          <div className="text-center">
            <p className="text-sm font-medium text-on-surface">
              {t('dialogs.avatar.visibilityHint')}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              {t('dialogs.avatar.qualityHint')}
            </p>
          </div>

          {fileErrorKey && (
            <div
              role="alert"
              className="w-full flex items-center gap-2 text-error text-sm bg-error/10 rounded-xl px-4 py-3 border border-error/20"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                error
              </span>
              <span>{t(fileErrorKey)}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div
            className="relative w-full bg-gray-900 rounded-2xl overflow-hidden shadow-inner"
            style={{ height: '340px' }}
          >
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={1}
              cropShape="round"
              showGrid={false}
              onCropChange={setCrop}
              onCropComplete={onCropComplete}
              onZoomChange={setZoom}
              style={{
                containerStyle: { borderRadius: '16px' },
                cropAreaStyle: {
                  border: '3px solid rgba(255, 255, 255, 0.95)',
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.65)',
                },
              }}
            />
          </div>

          <div className="bg-surface-container-low rounded-2xl p-4 space-y-4 border border-outline-variant/50">
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-on-surface-variant w-12 shrink-0">
                {t('dialogs.avatar.zoom')}
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, z - 0.1))}
                className="text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
                aria-label={t('dialogs.avatar.zoomOut')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                  remove
                </span>
              </button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 h-1.5 rounded-full accent-primary cursor-pointer bg-surface-variant"
                aria-label={t('dialogs.avatar.zoom')}
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
                className="text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
                aria-label={t('dialogs.avatar.zoomIn')}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                  add
                </span>
              </button>
              <span className="text-xs font-bold text-on-surface-variant w-10 text-right shrink-0">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-on-surface-variant w-12 shrink-0">
                {t('dialogs.avatar.rotate')}
              </span>
              <div className="flex items-center gap-2 flex-1">
                <button
                  type="button"
                  onClick={() => handleRotate(-90)}
                  className="flex items-center gap-1 text-xs font-medium text-on-surface bg-surface hover:bg-surface-container-high px-3.5 py-1.5 rounded-lg transition-colors border border-outline-variant shadow-sm"
                  aria-label={t('dialogs.avatar.rotateLeft')}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    rotate_left
                  </span>
                  {t('dialogs.avatar.rotateLeft')}
                </button>
                <button
                  type="button"
                  onClick={() => handleRotate(90)}
                  className="flex items-center gap-1 text-xs font-medium text-on-surface bg-surface hover:bg-surface-container-high px-3.5 py-1.5 rounded-lg transition-colors border border-outline-variant shadow-sm"
                  aria-label={t('dialogs.avatar.rotateRight')}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                    rotate_right
                  </span>
                  {t('dialogs.avatar.rotateRight')}
                </button>
                {rotation !== 0 && (
                  <button
                    type="button"
                    onClick={() => setRotation(0)}
                    className="text-xs font-semibold text-error hover:opacity-80 transition-opacity px-2 py-1.5 ml-auto"
                  >
                    {t('dialogs.avatar.reset')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-on-surface-variant text-center">
            {t('dialogs.avatar.cropHint')}
          </p>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={ACCEPTED}
        onChange={(e) => void onFileChange(e)}
      />
    </BaseDialog>
  );
};
