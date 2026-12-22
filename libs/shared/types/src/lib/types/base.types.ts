export interface IBaseEntity {
  id: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface IApiResponse<T> {
  data: T;
  message?: string;
}

export interface IPaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ISuccessResponse {
  success: boolean;
}

export type SuccessResponse = ISuccessResponse;
