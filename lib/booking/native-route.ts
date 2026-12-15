import { appleLoginAvailable } from './apple-login';
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  backendFetch,
  BackendError,
  loadCatalogue,
  canonicalOrigin,
} from '@/lib/booking/server';
import { getMode } from '@/lib/booking/mode';
import {
  resolveTarget,
  sameOrigin,
  guestCookie,
  validToken,
  permittedQuery,
} from '@/lib/booking/proxy-policy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const ownerCookie = 'humbites_owner_session';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const response = (body: unknown, status = 200) =>
  status === 204
    ? new NextResponse(null, {
        status,
        headers: { 'Cache-Control': 'no-store' },
      })
    : NextResponse.json(body, {
        status,
        headers: {
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        },
      });
const failure = (status: number, code: string, message: string) =>
  response({ error: { code, message } }, status);
const cookieOptions = (request: Request) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: (canonicalOrigin() ?? new URL(request.url)).protocol === 'https:',
  path: '/api/booking',
  maxAge: 60 * 60 * 24 * 30,
});
function setCookie(
  result: NextResponse,
  request: Request,
  name: string,
  value: string,
  maxAge?: number,
) {
  result.cookies.set(name, value, {
    ...cookieOptions(request),
    ...(maxAge === undefined ? {} : { maxAge }),
  });
}
async function jsonBody(request: Request): Promise<unknown> {
  if (!request.headers.get('content-type')?.includes('application/json'))
    throw new BackendError(
      400,
      'INVALID_INPUT',
      'Send opplysningene som JSON.',
    );
  const bytes = await readLimited(
    request,
    65536,
    'Opplysningene er for lange.',
  );
  if (!request.body) return {};
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new BackendError(400, 'INVALID_INPUT', 'Kontroller opplysningene.');
  }
}
async function readLimited(request: Request, limit: number, tooLarge: string) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > limit) {
        await reader.cancel();
        throw new BackendError(413, 'BODY_TOO_LARGE', tooLarge);
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}

// The destination must come from BED's authenticated upload response, never the browser.
async function storeImage(data: unknown, bytes: Buffer, contentType: string) {
  const upload = (data as { data?: { id?: unknown; uploadUrl?: unknown } })
    ?.data;
  const url =
    typeof upload?.uploadUrl === 'string' ? URL.parse(upload.uploadUrl) : null;
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.endsWith('.r2.cloudflarestorage.com') ||
    !/^\d+$/.test(String(upload?.id))
  ) {
    return failure(
      502,
      'INVALID_UPLOAD',
      'Kunne ikke bekrefte opplastingsadressen.',
    );
  }
  try {
    const sent = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: new Uint8Array(bytes),
      // Workers supports manual redirects. Reject 3xx below without forwarding the file.
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });
    if (!sent.ok)
      return failure(
        502,
        'STORAGE_REJECTED',
        `Bildelageret avviste opplastingen (HTTP ${sent.status}).`,
      );
  } catch {
    return failure(
      502,
      'STORAGE_UNAVAILABLE',
      'Fikk ikke kontakt med bildelageret. Prøv igjen.',
    );
  }
  return response({ data: { id: upload?.id } });
}
function captureSession(upstream: Response, current = '') {
  for (const cookie of upstream.headers.getSetCookie()) {
    const pair = cookie.split(';')[0];
    if (pair.startsWith('connect.sid=')) return pair;
  }
  return current;
}
async function csrf(
  session: string,
): Promise<{ token: string; session: string }> {
  const result = await backendFetch('auth/csrf', {
    headers: session ? { Cookie: session } : {},
  });
  if (!result.ok)
    throw new BackendError(
      502,
      'AUTH_UNAVAILABLE',
      'Innlogging er ikke tilgjengelig akkurat nå.',
    );
  const data = (await result.json()) as { csrfToken: string };
  return { token: data.csrfToken, session: captureSession(result, session) };
}
async function upstreamJson(upstream: Response) {
  if (upstream.status === 204) return null;
  let body: unknown;
  try {
    body = await upstream.json();
  } catch {
    throw new BackendError(
      502,
      'INVALID_RESPONSE',
      'Tjenesten ga et svar vi ikke kunne bruke.',
    );
  }
  if (upstream.status >= 500)
    return {
      error: {
        code: upstream.status === 503 ? 'UNAVAILABLE' : 'UPSTREAM',
        message:
          'Tjenesten er ikke tilgjengelig akkurat nå. Prøv igjen senere.',
      },
    };
  return body;
}
async function socialAuth(
  request: NextRequest,
  provider: string,
  step: string,
) {
  const site = canonicalOrigin() ?? new URL(request.url);
  const secure = site.protocol === 'https:';
  const cookie = (secure ? '__Host-' : '') + 'humbites_social_' + provider;
  const stored = request.cookies.get(cookie)?.value;
  const connecting =
    step === 'connect' ||
    (step === 'callback' && stored?.startsWith('profile.'));
  const redirect = (target: URL) => {
    const result = NextResponse.redirect(target, 303);
    result.headers.set('Cache-Control', 'no-store');
    result.headers.set('Referrer-Policy', 'no-referrer');
    return result;
  };
  const back = (reason = '') => {
    const url = new URL(
      connecting ? '/account' : reason ? '/login' : '/portal',
      site,
    );
    if (reason) url.searchParams.set('social', reason);
    const result = redirect(url);
    result.cookies.set(cookie, '', {
      path: '/',
      secure,
      httpOnly: true,
      maxAge: 0,
    });
    return result;
  };
  if (
    provider === 'apple' &&
    !appleLoginAvailable(request.headers.get('user-agent'))
  )
    return back('unavailable');
  const callback = step === 'callback';
  if (request.method !== (callback && provider === 'google' ? 'GET' : 'POST'))
    return failure(405, 'METHOD', 'Ugyldig forespørsel.');
  if (!callback && !sameOrigin(request))
    return failure(403, 'ORIGIN_REJECTED', 'Last siden på nytt og prøv igjen.');
  try {
    const starting = step === 'start' || step === 'connect';
    const session = connecting
      ? starting
        ? request.cookies.get(ownerCookie)?.value
        : ''
      : starting
        ? ''
        : stored;
    if ((step === 'connect' && !session) || (!starting && !stored))
      return back('expired');
    const body: Record<string, string> = { provider };
    if (!starting) {
      const params =
        request.method === 'GET'
          ? request.nextUrl.searchParams
          : new URLSearchParams(
              (await readLimited(request, 16384, 'Ugyldig svar.')).toString(),
            );
      if (callback) {
        if (params.has('error')) return back('cancelled');
        if (connecting) body.handle = stored!.slice('profile.'.length);
        body.code = params.get('code') ?? '';
        body.state = params.get('state') ?? '';
        if (!body.code || !body.state) return back('failed');
        if (provider === 'apple' && params.has('user')) {
          const name = JSON.parse(params.get('user')!)?.name;
          body.firstName = name?.firstName;
          body.lastName = name?.lastName;
        }
      } else {
        body.password = params.get('password') ?? '';
      }
    }
    const initial = await csrf(session ?? '');
    const upstream = await backendFetch(
      'auth/social/' +
        (callback ? (connecting ? 'connected' : 'finish') : step),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: initial.session,
          'X-CSRF-Token': initial.token,
        },
        body: JSON.stringify(body),
      },
    );
    if (!upstream.ok) {
      if (upstream.status === 409) return back('existing');
      if (step === 'link') return back('unlinked');
      return back(starting ? 'unavailable' : 'failed');
    }
    const nextSession = captureSession(upstream, initial.session);
    if (starting) {
      const { url, handle } = (await upstream.json()) as {
        url: string;
        handle?: string;
      };
      if (connecting && (!handle || !/^[a-f0-9]{64}$/.test(handle)))
        return back('failed');
      const destination = new URL(url);
      const expected =
        provider === 'google'
          ? 'https://accounts.google.com'
          : 'https://appleid.apple.com';
      if (
        destination.origin !== expected ||
        !nextSession ||
        (!secure && provider === 'apple')
      )
        return back('unavailable');
      const result = redirect(destination);
      result.cookies.set(
        cookie,
        connecting ? 'profile.' + handle : nextSession,
        {
          path: '/',
          httpOnly: true,
          secure,
          maxAge: 600,
          sameSite: provider === 'apple' ? 'none' : 'lax',
        },
      );
      return result;
    }
    if (connecting)
      return back(upstream.status === 204 ? 'connected' : 'failed');
    if (callback && upstream.status === 202)
      return redirect(new URL('/login?confirm=' + provider, site));
    if (
      upstream.status !== 204 ||
      !nextSession ||
      nextSession === initial.session
    )
      return back('failed');
    const result = back();
    setCookie(result, request, ownerCookie, nextSession, 60 * 60 * 8);
    return result;
  } catch {
    return back(step === 'start' ? 'unavailable' : 'failed');
  }
}

async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const path = (await params).path.join('/');
  const method = request.method;
  const social = path.match(
    /^owner\/social\/(apple|google)\/(start|callback|link|connect)$/,
  );
  if (social) return socialAuth(request, social[1], social[2]);
  const query = permittedQuery(method, path, request.nextUrl.searchParams);
  if (query === null)
    return failure(400, 'INVALID_INPUT', 'Ugyldige URL-parametere.');
  if (method !== 'GET' && !sameOrigin(request))
    return failure(403, 'ORIGIN_REJECTED', 'Last siden på nytt og prøv igjen.');
  try {
    if (method === 'GET' && path === 'catalogue')
      return response({ trucks: await loadCatalogue() });
    if (method === 'POST' && path === 'catalogue/search') {
      const body = await jsonBody(request);
      if (!body || typeof body !== 'object' || Array.isArray(body))
        return failure(400, 'INVALID_INPUT', 'Kontroller søket.');
      return response({
        trucks: await loadCatalogue(body as Record<string, unknown>),
      });
    }
    if (getMode() === 'demo')
      return failure(
        409,
        'DEMO_MODE',
        'Denne handlingen er ikke aktiv i demoen.',
      );
    if (method === 'POST' && path === 'drafts') {
      const body = (await jsonBody(request)) as { draftId?: unknown };
      if (typeof body.draftId !== 'string' || !uuid.test(body.draftId))
        return failure(400, 'INVALID_INPUT', 'Ugyldig forespørselsutkast.');
      const name = `humbites_draft_${body.draftId}`;
      const token = request.cookies.get(name)?.value;
      const result = response({ ready: true });
      if (!validToken(token))
        setCookie(
          result,
          request,
          name,
          randomBytes(32).toString('base64url'),
          86400,
        );
      return result;
    }
    const access = path.match(/^requests\/([A-Za-z0-9_-]{1,80})\/access$/);
    if (method === 'POST' && access) {
      const body = (await jsonBody(request)) as { token?: unknown };
      const token =
        body.token ?? request.cookies.get(guestCookie(access[1]))?.value;
      if (!validToken(token))
        return failure(
          401,
          'ACCESS_REQUIRED',
          'Åpne den private kvitteringslenken for å se forespørselen.',
        );
      const upstream = await backendFetch(`bookings/${access[1]}`, {
        headers: { 'X-Booking-Token': token },
      });
      const result = response(
        upstream.ok ? { token } : await upstreamJson(upstream),
        upstream.status,
      );
      if (upstream.ok)
        setCookie(result, request, guestCookie(access[1]), token);
      return result;
    }
    if (
      method === 'POST' &&
      (path === 'owner/reset/request' || path === 'owner/reset/confirm')
    ) {
      const body = (await jsonBody(request)) as {
        email?: unknown;
        token?: unknown;
        newPassword?: unknown;
      };
      const confirm = path === 'owner/reset/confirm';
      if (typeof body?.email !== 'string' || !body.email.trim())
        return failure(
          400,
          'INVALID_INPUT',
          'Skriv inn en gyldig e-postadresse.',
        );
      const upstream = await backendFetch(
        confirm ? 'auth/reset/confirm' : 'auth/reset/request',
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: body.email.trim(),
            tokenType: 'code',
            ...(confirm
              ? { token: body.token, newPassword: body.newPassword }
              : {}),
          }),
        },
      );
      if (upstream.ok) return response({ ok: true });
      if (upstream.status === 429)
        return failure(
          429,
          'RATE_LIMIT',
          'For mange forsøk. Prøv igjen senere.',
        );
      if (upstream.status === 400)
        return failure(
          400,
          'INVALID_INPUT',
          confirm
            ? 'Koden er feil eller utløpt. Kontroller koden eller be om en ny.'
            : 'Kontroller e-postadressen.',
        );
      return failure(
        502,
        'UPSTREAM',
        'Kunne ikke tilbakestille passordet. Prøv igjen senere.',
      );
    }
    if (path === 'owner/register' && method === 'POST') {
      const body = await jsonBody(request);
      if (!body || typeof body !== 'object')
        return failure(400, 'VALIDATION_ERROR', 'Kontroller opplysningene.');
      const { firstName, lastName, email, password } = body as Record<
        string,
        unknown
      >;
      const initial = await csrf('');
      const created = await backendFetch('auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: initial.session,
          'X-CSRF-Token': initial.token,
        },
        body: JSON.stringify({ firstName, lastName, email, password }),
      });
      if (created.status === 201) return response({ created: true }, 201);
      if (created.status === 400 || created.status === 422)
        return failure(
          400,
          'REGISTRATION_FAILED',
          'Kontroller opplysningene eller logg inn hvis du har konto.',
        );
      return failure(
        created.status === 429 ? 429 : 502,
        'REGISTRATION_UNAVAILABLE',
        'Prøv igjen senere.',
      );
    }
    if (path === 'owner/login' && method === 'POST') {
      const body = await jsonBody(request);
      const initial = await csrf('');
      const login = await backendFetch('auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: initial.session,
          'X-CSRF-Token': initial.token,
        },
        body: JSON.stringify(body),
      });
      const session = captureSession(login, initial.session);
      if (
        ![200, 302, 303].includes(login.status) ||
        login.headers.get('location')?.includes('failure')
      )
        return failure(401, 'INVALID_LOGIN', 'E-post eller passord er feil.');
      const verified = await backendFetch('auth/login-success', {
        headers: { Cookie: session },
      });
      if (!verified.ok)
        return failure(401, 'INVALID_LOGIN', 'E-post eller passord er feil.');
      const refreshed = await csrf(session);
      const result = response(await upstreamJson(verified));
      setCookie(result, request, ownerCookie, refreshed.session, 60 * 60 * 8);
      return result;
    }
    const session = request.cookies.get(ownerCookie)?.value || '';
    if (path === 'owner/session' && method === 'GET') {
      if (!session)
        return failure(401, 'LOGIN_REQUIRED', 'Logg inn for å fortsette.');
      const upstream = await backendFetch('auth/login-success', {
        headers: { Cookie: session },
      });
      return response(await upstreamJson(upstream), upstream.status);
    }
    if (path === 'owner/logout' && method === 'POST') {
      if (session) {
        try {
          const security = await csrf(session);
          await backendFetch('auth/logout', {
            method: 'POST',
            headers: {
              Cookie: security.session,
              'X-CSRF-Token': security.token,
            },
          });
        } catch {
          /* Always clear this browser's credential, even if BED is unavailable. */
        }
      }
      const result = response({ ok: true });
      setCookie(result, request, ownerCookie, '', 0);
      return result;
    }
    const target = resolveTarget(method, path);
    if (!target) return failure(404, 'NOT_FOUND', 'Handlingen finnes ikke.');
    const headers: Record<string, string> = { Accept: 'application/json' };
    let token: string | undefined;
    if (target.auth === 'guest') {
      const draftId = request.headers.get('x-draft-id');
      token = target.bookingId
        ? request.cookies.get(guestCookie(target.bookingId))?.value
        : draftId && uuid.test(draftId)
          ? request.cookies.get(`humbites_draft_${draftId}`)?.value
          : undefined;
      if (!validToken(token))
        return failure(
          401,
          'ACCESS_REQUIRED',
          'Åpne den private lenken eller opprett et nytt forespørselsutkast.',
        );
      headers['X-Booking-Token'] = token;
    }
    let nextSession = session;
    if (target.auth === 'owner') {
      if (!session)
        return failure(401, 'LOGIN_REQUIRED', 'Logg inn for å fortsette.');
      if (method !== 'GET') {
        const security = await csrf(session);
        nextSession = security.session;
        headers['X-CSRF-Token'] = security.token;
      }
      headers.Cookie = nextSession;
    }
    const key = request.headers.get('idempotency-key');
    if (key) {
      if (!uuid.test(key))
        return failure(400, 'INVALID_INPUT', 'Ugyldig forespørselsnøkkel.');
      headers['Idempotency-Key'] = key;
    }
    let body: string | undefined;
    let image: Buffer | undefined;
    const contentType = request.headers.get('content-type') ?? '';
    if (
      method === 'POST' &&
      target.auth === 'owner' &&
      path.endsWith('/media/images') &&
      request.headers.has('x-image-purpose')
    ) {
      const purpose = request.headers.get('x-image-purpose');
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(contentType) ||
        (purpose !== 'LOGO' && purpose !== 'GALLERY')
      )
        return failure(
          400,
          'INVALID_IMAGE',
          'Velg et bilde i JPEG-, PNG- eller WebP-format.',
        );
      image = await readLimited(
        request,
        5 * 1024 * 1024,
        'Bildet kan være maks 5 MiB.',
      );
      if (!image.length)
        return failure(400, 'EMPTY_IMAGE', 'Bildefilen er tom.');
      body = JSON.stringify({
        contentType,
        contentLength: image.length,
        purpose,
      });
      headers['Content-Type'] = 'application/json';
    } else if (method !== 'GET') {
      body = JSON.stringify(await jsonBody(request));
      headers['Content-Type'] = 'application/json';
    }
    const upstream = await backendFetch(target.path + query, {
      method,
      headers,
      body,
    });
    const data = await upstreamJson(upstream);
    const result =
      image && upstream.ok
        ? await storeImage(data, image, contentType)
        : response(data, upstream.status);
    if (target.auth === 'owner')
      setCookie(
        result,
        request,
        ownerCookie,
        captureSession(upstream, nextSession),
        60 * 60 * 8,
      );
    if (path === 'requests' && upstream.ok && validToken(token)) {
      const id = (data as { data?: { id?: unknown } })?.data?.id;
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id))
        return failure(
          502,
          'INVALID_RESPONSE',
          'Kvitteringen kunne ikke leses. Prøv samme innsending igjen.',
        );
      const created = response(
        { ...(data as object), receiptToken: token },
        upstream.status,
      );
      setCookie(created, request, guestCookie(id), token);
      return created;
    }
    return result;
  } catch (error) {
    return error instanceof BackendError
      ? failure(error.status, error.code, error.message)
      : failure(
          502,
          'UPSTREAM',
          'Tjenesten er ikke tilgjengelig akkurat nå. Prøv igjen.',
        );
  }
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
