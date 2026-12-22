export interface IUploadAvatarResponse {
  avatarUrl: string;
}

export interface IUploadInstitutionLogoResponse {
  institutionLogoUrl: string;
}

// Backwards-compatible alias
export type UploadAvatarResponse = IUploadAvatarResponse;
