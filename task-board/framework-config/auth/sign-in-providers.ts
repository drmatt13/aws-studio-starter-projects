import type { signInProviders } from "../inputs/sign-in-providers";

export type SignInProviderId = "google" | "microsoft" | "meta";
type Key = keyof typeof signInProviders;

/**
 * Each provider's entries in `signInProviders` and the name its Cognito identity provider takes.
 * The client app's sign-in buttons follow the deployed list, never this table directly.
 */
export const SIGN_IN_PROVIDERS = {
  google: { title: "Google", cognitoName: "Google", settings: { clientId: "googleClientId" }, secret: "googleClientSecret" },
  microsoft: { title: "Microsoft", cognitoName: "MicrosoftEntraID", settings: { clientId: "microsoftClientId", tenantId: "microsoftTenantId" }, secret: "microsoftClientSecret" },
  meta: { title: "Meta", cognitoName: "Facebook", settings: { appId: "metaAppId" }, secret: "metaAppSecret" },
} as const satisfies Readonly<Record<SignInProviderId, {
  readonly title: string;
  /** The Cognito identity provider name; the hosted UI's `identity_provider` parameter. */
  readonly cognitoName: string;
  /** Non-secret settings: field name to catalog key. */
  readonly settings: Readonly<Record<string, Key>>;
  readonly secret: Key;
}>>;

/** A provider's non-secret settings, resolved: what the Cognito stack builds it from. */
export type SignInProviderSettings = {
  readonly [Id in SignInProviderId]?: { readonly [Field in keyof (typeof SIGN_IN_PROVIDERS)[Id]["settings"]]: string };
};

/** Every catalog key a provider reads, its secret last. */
export const signInProviderKeys = (id: SignInProviderId): readonly Key[] =>
  [...Object.values(SIGN_IN_PROVIDERS[id].settings), SIGN_IN_PROVIDERS[id].secret];
