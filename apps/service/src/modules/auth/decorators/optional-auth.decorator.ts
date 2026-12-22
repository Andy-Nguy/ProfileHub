import { SetMetadata } from '@nestjs/common';

export const OPTIONAL_AUTH_KEY = 'optionalAuth';

/**
 * Decorator to mark a route as optionally authenticated.
 * Valid Bearer tokens populate `request.user`; missing or invalid tokens leave it `null`.
 */
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH_KEY, true);
