export interface CompanyContactSettingsValues {
  companyName: string;
  shortName: string;
  slogan: string;
  description: string;
  hotline: string;
  email: string;
  address: string;
  workingHours: string;
  onlineSupportHours: string;
  responseCommitment: string;
}

export type CompanyContactSettingsFieldErrors = Partial<
  Record<keyof CompanyContactSettingsValues, string>
>;

export type UpdateCompanyContactSettingsResult =
  | {
      success: true;
      values: CompanyContactSettingsValues;
      message: string;
    }
  | {
      success: false;
      values: CompanyContactSettingsValues;
      fieldErrors?: CompanyContactSettingsFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export interface BrandSeoSettingsValues {
  zaloUrl: string;
  facebookUrl: string;
  logoRef: string;
  faviconRef: string;
  defaultSeoTitle: string;
  defaultMetaDescription: string;
}

export type BrandSeoSettingsFieldErrors = Partial<
  Record<keyof BrandSeoSettingsValues, string>
>;

export type UpdateBrandSeoSettingsResult =
  | {
      success: true;
      values: BrandSeoSettingsValues;
      message: string;
    }
  | {
      success: false;
      values: BrandSeoSettingsValues;
      fieldErrors?: BrandSeoSettingsFieldErrors;
      formError?: string;
      retryable?: boolean;
    };

export interface GlobalSettingsValues
  extends CompanyContactSettingsValues,
    BrandSeoSettingsValues {}

export interface PublishedGlobalSettings extends GlobalSettingsValues {
  source: "published" | "fallback";
  publishedAt: Date | null;
  publishedAtLabel: string;
  publishedByUserId: string | null;
  publishedByEmail: string | null;
}

export interface GlobalSettingsPublishState {
  draft: GlobalSettingsValues;
  published: PublishedGlobalSettings;
  draftUpdatedAt: Date | null;
  hasUnpublishedChanges: boolean;
}

export interface PublishBlocker {
  field: keyof GlobalSettingsValues;
  label: string;
  message: string;
  targetId: string;
  section: "companyContact" | "brandSeo";
}

export type PublishGlobalSettingsResult =
  | {
      success: true;
      publishedValues: PublishedGlobalSettings;
      message: string;
    }
  | {
      success: false;
      draft: GlobalSettingsValues;
      blockers?: PublishBlocker[];
      formError?: string;
      retryable?: boolean;
    };
