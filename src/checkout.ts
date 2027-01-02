/**
 * The web checkout route, `/<lang>/checkout?kind=…&workspace=…&package=…&offering=…`:
 * where a Windows app sends its buyers (`@sudobility/payments`,
 * `buildCheckoutUrl`). A web app mounts {@link CheckoutRoute} (or calls
 * {@link useCheckoutRedirect}) there; it sends the buyer on to the app's
 * own store with the request in the query, and the store page reads it
 * with {@link useCheckoutRequest} to open on that item.
 *
 * Router-agnostic: the app gives its router's location and `navigate`.
 * Registering the route, asking for sign-in and switching the workspace
 * stay with the app. `subscription_pages` has the same file.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  parseCheckoutUrl,
  resolveCheckoutTarget,
  type CheckoutRequest,
  type CheckoutTarget,
  type CheckoutTargetOptions,
  type CheckoutUrlInput,
} from '@sudobility/payments';

export {
  parseCheckoutUrl,
  resolveCheckoutTarget,
  type CheckoutRequest,
  type CheckoutTarget,
  type CheckoutTargetOptions,
  type CheckoutUrlInput,
};

const keyOf = (input: CheckoutUrlInput | null | undefined): string =>
  input === null || input === undefined
    ? ''
    : typeof input === 'string'
      ? input
      : `${input.pathname ?? ''}?${(input.search ?? '').replace(/^\?/, '')}`;

const LANGUAGE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

/**
 * The language a location's path starts with (`/zh-hant/…` → `zh-hant`),
 * lower-cased; undefined when the first segment is not a language or there
 * is no path (a bare query string).
 */
export function languageOfPath(
  input: CheckoutUrlInput | null | undefined
): string | undefined {
  if (input === null || input === undefined) return undefined;
  let path: string;
  if (typeof input === 'string') {
    const text = input.trim().replace(/[?#].*$/, '');
    // A bare query string (`kind=…`) has no path.
    path = text.includes('=')
      ? ''
      : text.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '');
  } else {
    path = input.pathname ?? '';
  }
  const first = path.split('/').find(Boolean);
  if (!first) return undefined;
  let segment: string;
  try {
    segment = decodeURIComponent(first);
  } catch {
    return undefined;
  }
  return LANGUAGE.test(segment) ? segment.toLowerCase() : undefined;
}

/**
 * The checkout request in a location (the router's `location`, its
 * `search`, or a URL), or null when there is none. Use it on the checkout
 * route and on the store page the route sends the buyer to.
 */
export function useCheckoutRequest(
  location: CheckoutUrlInput | null | undefined
): CheckoutRequest | null {
  const key = keyOf(location);
  return useMemo(() => parseCheckoutUrl(key), [key]);
}

/** What {@link useCheckoutRedirect} and {@link CheckoutRoute} take. */
export interface CheckoutRedirectOptions extends CheckoutTargetOptions {
  /** The router's location (`useLocation()`), its `search`, or a URL. */
  location: CheckoutUrlInput | null | undefined;
  /**
   * Goes to a path of this app, replacing the checkout route in history
   * (`path => navigate(path, { replace: true })`). `target` is null when
   * the path is the fallback.
   */
  navigate: (path: string, target: CheckoutTarget | null) => void;
  /**
   * Where to go when the URL is not a checkout request or the app has no
   * store of that kind. Defaults to `/<language>`.
   */
  fallbackPath?: string;
  /**
   * False holds the redirect (while the app loads its session or its
   * workspaces). Defaults to true.
   */
  enabled?: boolean;
  /**
   * Called before navigating when the request names a workspace, so the
   * app makes it the current one. The redirect waits for a promise; a
   * failure does not stop it.
   */
  onWorkspace?: (
    workspaceId: string,
    target: CheckoutTarget
  ) => void | Promise<void>;
}

export interface CheckoutRedirect {
  /** What the URL asks for; null when it is not a checkout request. */
  request: CheckoutRequest | null;
  /** The app's store for it; null when there is none. */
  target: CheckoutTarget | null;
}

/**
 * On the checkout route: sends the buyer to the app's store for the
 * request (once per destination), or to the fallback.
 */
export function useCheckoutRedirect(
  options: CheckoutRedirectOptions
): CheckoutRedirect {
  const {
    location,
    creditsPath,
    subscriptionPath,
    fallbackPath,
    enabled = true,
  } = options;
  const request = useCheckoutRequest(location);
  // The app's language when it gives one, else the URL's: the segment
  // before `/checkout`, else the one the path starts with.
  const pathLanguage = languageOfPath(keyOf(location));
  const language = options.language || request?.language || pathLanguage;
  const target = useMemo(
    () =>
      resolveCheckoutTarget(request, {
        creditsPath,
        subscriptionPath,
        language,
      }),
    [request, creditsPath, subscriptionPath, language]
  );
  const destination =
    target?.path ??
    fallbackPath ??
    `/${encodeURIComponent((language || 'en').toLowerCase())}`;

  // The latest callbacks, without running the redirect again for them.
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  });
  const sentTo = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || sentTo.current === destination) return;
    sentTo.current = destination;
    void (async () => {
      const { onWorkspace, navigate } = callbacks.current;
      if (target?.workspaceId && onWorkspace) {
        try {
          await onWorkspace(target.workspaceId, target);
        } catch (error) {
          console.error('[checkout] could not switch workspace:', error);
        }
      }
      navigate(destination, target);
    })();
  }, [enabled, destination, target]);

  return { request, target };
}

/**
 * The element for the checkout route. Renders `children` (a spinner, or
 * nothing) while it redirects.
 *
 *     <Route path="checkout" element={
 *       <CheckoutRoute location={location} creditsPath="credits"
 *         navigate={path => navigate(path, { replace: true })} />
 *     } />
 */
export function CheckoutRoute(
  props: CheckoutRedirectOptions & { children?: ReactNode }
): ReactNode {
  useCheckoutRedirect(props);
  return props.children ?? null;
}

/**
 * The credit store's props for a checkout request:
 * `<CreditStorePage {...creditCheckoutProps(request)} />` (also
 * `RevenueCatCreditStore`, `CreditPaywallDialog`). Empty for no request or
 * one that is not for credits.
 */
export function creditCheckoutProps(
  request: CheckoutRequest | null | undefined
): { initialPackageId?: string; initialOfferingId?: string } {
  if (!request || request.kind !== 'credits') return {};
  return {
    ...(request.packageId ? { initialPackageId: request.packageId } : {}),
    ...(request.offeringId ? { initialOfferingId: request.offeringId } : {}),
  };
}
