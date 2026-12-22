export interface ICompany {
  id: string;
  name: string;
  domain: string | null;
  logoUrl: string | null;
  createdAt: string | Date;
}

export interface ICreateCompanyDto {
  name: string;
  domain?: string | null;
}
