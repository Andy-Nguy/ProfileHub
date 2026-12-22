export enum ApiRoutePrefixesEnum {
  AUTH = 'auth',
  PROFILES = 'profiles',
  COMPANIES = 'companies',
  EDUCATION = 'education',
  STORAGE = 'storage',
  HEALTH = 'health',
}

export enum AuthApiRoutesEnum {
  REGISTER = 'register',
  VERIFY_EMAIL = 'verify-email',
  RESEND_VERIFICATION = 'resend-verification',
  LOGIN = 'login',
  REFRESH = 'refresh',
  LOGOUT = 'logout',
  ME = 'me',
}

export enum ProfileApiRoutesEnum {
  MINE = 'mine',
  DISCOVER = 'discover',
  BY_USERNAME = 'u/:username',
  BY_ID = ':id',
  ONBOARDING = 'onboarding',
  ME = 'me',
  SKILLS = 'me/skills',
  SKILL_BY_ID = 'me/skills/:id',
  EXPERIENCES = 'me/experiences',
  EXPERIENCE_BY_ID = 'me/experiences/:id',
  EDUCATIONS = 'me/educations',
  EDUCATION_BY_ID = 'me/educations/:id',
  SOCIAL_LINKS = 'me/social-links',
  SOCIAL_LINK_BY_ID = 'me/social-links/:id',
}

export enum CompaniesApiRoutesEnum {
  SEARCH = 'search',
  BY_ID = ':id',
}

export enum EducationApiRoutesEnum {
  SEARCH = 'search',
}

export enum StorageApiRoutesEnum {
  AVATAR = 'avatar',
  INSTITUTION_LOGO = 'institution-logo',
}
