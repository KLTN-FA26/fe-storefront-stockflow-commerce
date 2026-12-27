/**
 * Which request URLs belong to the design API the design mock serves. Apart from the mock itself
 * because the answer is needed before the mock has loaded: with only the design API mocked, every
 * other call goes to the BE without waiting for it (`mock-mode.ts`).
 */

/**
 * The design API (spec 2026-11-09 §5; projects: part E spec §4; a project's quote requests, e.g. the
 * merge withdrawal, flow audit §4.5), as a path of the mock's route table.
 */
const DESIGN_PATH =
  /^(?:\/designs(?:\/.*)?|\/design-projects(?:\/.*)?|\/design-project-quote-requests(?:\/.*)?|\/design-fonts|\/design-library-(?:items|texts|samples)\/studio(?:\/.*)?|\/catalog\/(?:products|variants)\/[^/]+\/customization|\/catalog\/designable-products|\/__mock(?:\/.*)?)$/;

/**
 * A design URL as the route table knows it, null for any other: without an origin
 * (`https://host`), the client's `/api` base (`client.ts`, rewritten to the BE by `next.config.ts`)
 * or the BE's `/api/v1`, a query string or a fragment — so a relative, a prefixed and an absolute
 * URL of one design endpoint reach the same route.
 */
export function designRoutePath(url: string): string | null {
  const path = url
    .replace(/^[a-z][a-z\d+.-]*:\/\/[^/?#]*/i, "")
    .replace(/[?#].*$/, "")
    .replace(/^\/api(?:\/v1)?(?=\/|$)/, "");
  return DESIGN_PATH.test(path) ? path : null;
}

/**
 * Whether a request URL belongs to the design API the mock serves: relative, under `/api` or
 * `/api/v1`, or absolute (origin, query string and fragment ignored).
 */
export function isDesignMockPath(url: string | undefined): boolean {
  return url !== undefined && designRoutePath(url) !== null;
}
