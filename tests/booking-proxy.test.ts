import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET, POST, DELETE, PUT } from '../app/api/booking/[...path]/route';
import {
  resolveTarget,
  permittedQuery,
  sameOrigin,
  validToken,
  guestCookie,
} from '../lib/booking/proxy-policy';
import { backendUrl, loadCatalogue, backendFetch } from '../lib/booking/server';

const origin = 'http://localhost:3001';
const context = (path: string) => ({
  params: Promise.resolve({ path: path.split('/') }),
});
function request(
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return new NextRequest(`${origin}/api/booking/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Origin: origin,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function environment(run: () => Promise<void>) {
  const appleFlag = process.env.APPLE_LOGIN_ENABLED;
  const bed = process.env.BED_API_URL,
    site = process.env.SITE_URL,
    fetcher = globalThis.fetch;
  process.env.BED_API_URL = 'http://backend.invalid';
  delete process.env.SITE_URL;
  try {
    await run();
  } finally {
    if (bed === undefined) delete process.env.BED_API_URL;
    else process.env.BED_API_URL = bed;
    if (site === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = site;
    if (appleFlag === undefined) delete process.env.APPLE_LOGIN_ENABLED;
    else process.env.APPLE_LOGIN_ENABLED = appleFlag;
    globalThis.fetch = fetcher;
  }
}
test('chat lists and individual conversations require the owner session', () => {
  const list = 'owner/businesses/8/trucks/12/messages';
  const target = 'me/businesses/8/foodtrucks/12/messages';
  assert.deepEqual(resolveTarget('GET', list), { auth: 'owner', path: target });
  for (const method of ['GET', 'POST'])
    assert.deepEqual(resolveTarget(method, list + '/4'), {
      auth: 'owner',
      path: target + '/4',
    });
  assert.equal(resolveTarget('POST', list), null);
  assert.equal(resolveTarget('GET', list + '/not-an-id'), null);
  assert.equal(resolveTarget('DELETE', list + '/4'), null);
});

test('proxy policy rejects arbitrary URLs, traversal, wrong methods and undesired payment actions', () => {
  for (const path of [
    'https://evil.test',
    '../auth',
    'owner/businesses/1/trucks/2/bookings/a/delete',
    'requests/a/refund',
    'owner/businesses/1/trucks/2/menu/1/arbitrary',
  ])
    assert.equal(resolveTarget('POST', path), null);
  assert.deepEqual(
    resolveTarget('POST', 'owner/businesses/1/trucks/2/bookings/abc/accept'),
    { path: 'me/businesses/1/foodtrucks/2/bookings/abc/accept', auth: 'owner' },
  );
  assert.equal(
    resolveTarget('GET', 'owner/businesses/1/trucks/2/menu-options')?.auth,
    'owner',
  );
  assert.equal(
    resolveTarget('POST', 'requests/a/payment')?.path,
    'payments/bookings/a',
  );
});
test('browser mutations require same-origin and opaque guest tokens have a strict format', () => {
  assert.equal(
    sameOrigin(
      new Request(origin, { headers: { Origin: 'https://evil.test' } }),
    ),
    false,
  );
  assert.equal(sameOrigin(new Request(origin)), false);
  assert.equal(
    sameOrigin(new Request(origin, { headers: { Origin: origin } })),
    true,
  );
  assert.equal(validToken('a'.repeat(43)), true);
  assert.equal(validToken('a'.repeat(42)), false);
  assert.equal(validToken('a'.repeat(42) + '='), false);
});
test('retired preview flags cannot substitute a local catalogue for BED', async () =>
  environment(async () => {
    const previous = [process.env.HUMBITES_MODE, process.env.SHOWCASE_MODE];
    try {
      process.env.HUMBITES_MODE = 'demo';
      process.env.SHOWCASE_MODE = 'true';
      delete process.env.BED_API_URL;
      const response = await GET(request('catalogue'), context('catalogue'));
      assert.equal(response.status, 503);
    } finally {
      for (const [index, key] of ['HUMBITES_MODE', 'SHOWCASE_MODE'].entries()) {
        if (previous[index] === undefined) delete process.env[key];
        else process.env[key] = previous[index];
      }
    }
  }));

test('missing or malformed backend config fails without demo fallback', async () =>
  environment(async () => {
    delete process.env.BED_API_URL;
    await assert.rejects(loadCatalogue(), /ikke satt opp/);
    for (const url of [
      'file:///tmp',
      'http://u:p@host',
      'http://host/path',
      'http://host?token=a',
    ]) {
      process.env.BED_API_URL = url;
      assert.throws(() => backendUrl('foodtrucks'));
    }
  }));
test('live catalogue validates backend data and never substitutes examples on failure', async () =>
  environment(async () => {
    globalThis.fetch = async () =>
      Response.json({
        data: [
          {
            coordinates: { longitude: 10, latitude: 60 },
            id: '91',
            fixedFeeMinor: null,
            booking: { configured: false, enabled: false },
          },
        ],
        pagination: { totalPages: 1 },
      });
    assert.equal((await loadCatalogue())[0].id, '91');
    assert.equal((await loadCatalogue())[0].fixedFeeMinor, null);
    globalThis.fetch = async () =>
      Response.json({ data: [{ name: 'malformed' }] });
    await assert.rejects(loadCatalogue(), /leses/);
    globalThis.fetch = async () => {
      throw new Error('upstream private credentials');
    };
    await assert.rejects(
      loadCatalogue(),
      (error) =>
        error instanceof Error && !error.message.includes('credentials'),
    );
  }));
test('guest draft, authoritative quote, idempotent create and receipt restoration preserve credentials safely', async () =>
  environment(async () => {
    const draftId = '11111111-1111-4111-8111-111111111111',
      key = '22222222-2222-4222-8222-222222222222';
    const draft = await POST(request('drafts', { draftId }), context('drafts'));
    assert.equal(draft.status, 200);
    const name = `humbites_draft_${draftId}`,
      token = draft.cookies.get(name)?.value;
    assert.ok(validToken(token));
    assert.equal(draft.cookies.get(name)?.httpOnly, true);
    assert.equal(draft.cookies.get(name)?.sameSite, 'strict');
    const headers = {
      Cookie: `${name}=${token}`,
      'X-Draft-Id': draftId,
      'Idempotency-Key': key,
    };
    const calls: { url: string; headers: Headers; body: unknown }[] = [];
    globalThis.fetch = async (input, options) => {
      const url = String(input),
        head = new Headers(options?.headers);
      calls.push({
        url,
        headers: head,
        body: options?.body ? JSON.parse(String(options.body)) : null,
      });
      if (url.endsWith('/bookings/quote'))
        return Response.json({
          data: {
            quoteId: 'quote-one',
            expiresAt: '2099-01-01T00:00:00Z',
            quote: { totalMinor: 1200 },
          },
        });
      return Response.json(
        { data: { id: 'booking-one', status: 'PENDING' } },
        { status: url.endsWith('/bookings') ? 201 : 200 },
      );
    };
    const quote = await POST(
      request(
        'quotes',
        { foodtruckId: '91', event: {}, quantities: { item: 3 } },
        headers,
      ),
      context('quotes'),
    );
    assert.equal(quote.status, 200);
    const created = await POST(
      request(
        'requests',
        { quoteId: 'quote-one', contact: { name: 'Customer' } },
        headers,
      ),
      context('requests'),
    );
    assert.equal(created.status, 201);
    assert.equal(created.cookies.get(guestCookie('booking-one'))?.value, token);
    assert.equal(
      ((await created.json()) as { receiptToken?: string }).receiptToken,
      token,
    );
    assert.equal(calls[1].headers.get('X-Booking-Token'), token);
    assert.equal(calls[1].headers.get('Idempotency-Key'), key);
    assert.ok(calls.every((call) => !call.url.includes(token)));
    assert.ok(calls.every((call) => !call.headers.has('Cookie')));
    const restored = await POST(
      request('requests/booking-one/access', { token }),
      context('requests/booking-one/access'),
    );
    assert.equal(restored.status, 200);
    assert.equal(
      restored.cookies.get(guestCookie('booking-one'))?.httpOnly,
      true,
    );
    const unavailable = await GET(
      request('requests/booking-one'),
      context('requests/booking-one'),
    );
    assert.equal(unavailable.status, 401);
    const crossSite = await POST(
      request('drafts', { draftId }, { Origin: 'https://evil.test' }),
      context('drafts'),
    );
    assert.equal(crossSite.status, 403);
  }));
test('owner login captures rotated backend session and keeps it HttpOnly; mutations forward CSRF', async () =>
  environment(async () => {
    const calls: { url: string; headers: Headers }[] = [];
    let csrfCalls = 0;
    globalThis.fetch = async (input, options) => {
      const url = String(input),
        headers = new Headers(options?.headers);
      calls.push({ url, headers });
      if (url.endsWith('/auth/csrf')) {
        csrfCalls++;
        return Response.json(
          { csrfToken: `csrf-${csrfCalls}` },
          {
            headers:
              csrfCalls === 1
                ? { 'Set-Cookie': 'connect.sid=prelogin; Path=/; HttpOnly' }
                : {},
          },
        );
      }
      if (url.endsWith('/auth/login'))
        return new Response(null, {
          status: 302,
          headers: {
            Location: '/v1/auth/login-success',
            'Set-Cookie': 'connect.sid=rotated; Path=/; HttpOnly',
          },
        });
      if (url.endsWith('/auth/login-success'))
        return Response.json({ data: { id: 1, email: 'owner@example.test' } });
      return Response.json({ data: { status: 'ACCEPTED' } });
    };
    const logged = await POST(
      request('owner/login', {
        email: 'owner@example.test',
        password: 'test-only',
      }),
      context('owner/login'),
    );
    assert.equal(logged.status, 200);
    const session = logged.cookies.get('humbites_owner_session');
    assert.equal(session?.value, 'connect.sid=rotated');
    assert.equal(session?.httpOnly, true);
    assert.equal(
      ((await logged.json()) as { session?: string }).session,
      undefined,
    );
    assert.equal(calls[1].headers.get('X-CSRF-Token'), 'csrf-1');
    assert.equal(calls[2].headers.get('Cookie'), 'connect.sid=rotated');
    assert.equal(csrfCalls, 2);
    const path = 'owner/businesses/1/trucks/2/bookings/abc/accept';
    const decided = await POST(
      request(
        path,
        {},
        {
          Cookie: `humbites_owner_session=${encodeURIComponent(session!.value)}`,
        },
      ),
      context(path),
    );
    assert.equal(decided.status, 200);
    assert.equal(calls.at(-1)?.headers.get('X-CSRF-Token'), 'csrf-3');
  }));
test('successful bodyless menu/assignment/media mutations remain 204', async () =>
  environment(async () => {
    globalThis.fetch = async (input) =>
      String(input).endsWith('/auth/csrf')
        ? Response.json({ csrfToken: 'test-csrf' })
        : new Response(null, { status: 204 });
    for (const [method, path] of [
      ['DELETE', 'owner/businesses/1'],
      ['DELETE', 'owner/businesses/1/trucks/2'],
      ['DELETE', 'owner/businesses/1/trucks/2/menu/3'],
      ['PUT', 'owner/businesses/1/trucks/2/menu/3/assignment'],
      ['DELETE', 'owner/businesses/1/trucks/2/media/images/9'],
    ]) {
      const req = new NextRequest(`${origin}/api/booking/${path}`, {
        method,
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          Cookie: 'humbites_owner_session=connect.sid%3Dtest',
        },
        body: '{}',
      });
      const result = await (method === 'DELETE' ? DELETE : PUT)(
        req,
        context(path),
      );
      assert.equal(result.status, 204);
      assert.equal(await result.text(), '');
    }
  }));
test('production live requires canonical HTTPS and forwards only configured protocol for secure sessions', async () =>
  environment(async () => {
    const previous = process.env.NODE_ENV;
    Object.assign(process.env, { NODE_ENV: 'production' });
    try {
      await assert.rejects(() => backendFetch('auth/csrf'), /sikre adresse/);
      process.env.SITE_URL = 'http://example.test';
      await assert.rejects(() => backendFetch('auth/csrf'), /sikker adresse/);
      process.env.SITE_URL = 'https://food.example.test';
      let calls = 0;
      globalThis.fetch = async (input, options) => {
        calls++;
        const headers = new Headers(options?.headers);
        assert.equal(headers.get('X-Forwarded-Proto'), 'https');
        assert.equal(headers.get('X-Forwarded-Host'), 'food.example.test');
        assert.equal(headers.get('Origin'), 'https://food.example.test');
        assert.equal(headers.get('X-Forwarded-For'), null);
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/csrf'))
          return Response.json(
            { csrfToken: 'csrf' },
            {
              headers: {
                'Set-Cookie':
                  'connect.sid=secure-session; Secure; HttpOnly; Path=/',
              },
            },
          );
        if (path.endsWith('/login'))
          return new Response(null, {
            status: 302,
            headers: {
              Location: '/v1/auth/login-success',
              'Set-Cookie':
                'connect.sid=rotated-secure; Secure; HttpOnly; Path=/',
            },
          });
        return Response.json({ data: { id: 1, email: 'owner@example.test' } });
      };
      const logged = await POST(
        request('owner/login', {
          email: 'owner@example.test',
          password: 'test-only',
        }),
        context('owner/login'),
      );
      assert.equal(logged.status, 200);
      assert.equal(logged.cookies.get('humbites_owner_session')?.secure, true);
      assert.equal(calls, 4);
    } finally {
      if (previous === undefined)
        Reflect.deleteProperty(process.env, 'NODE_ENV');
      else Object.assign(process.env, { NODE_ENV: previous });
    }
  }));

test('business creation requires an owner session and forwards CSRF and contact details', async () =>
  environment(async () => {
    const path = 'owner/businesses';
    const body = {
      name: 'Test AS',
      organizationNumber: '123456789',
      email: 'test@example.com',
      phoneNumber: '+4791234567',
    };
    assert.equal((await POST(request(path, body), context(path))).status, 401);
    assert.equal(resolveTarget('DELETE', path), null);
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith('/auth/csrf'))
        return Response.json({ csrfToken: 'test-csrf' });
      assert.ok(String(url).endsWith('/me/businesses'));
      assert.equal(init?.method, 'POST');
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('Cookie'), 'connect.sid=test');
      assert.equal(headers.get('X-CSRF-Token'), 'test-csrf');
      assert.deepEqual(JSON.parse(String(init?.body)), body);
      return Response.json({ data: { ...body, id: 7 } }, { status: 201 });
    };
    const res = await POST(
      request(path, body, {
        Cookie: 'humbites_owner_session=connect.sid%3Dtest',
      }),
      context(path),
    );
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { data: { ...body, id: 7 } });
  }));

test('only the owner truck collection accepts truck creation', () => {
  assert.deepEqual(resolveTarget('POST', 'owner/businesses/12/trucks'), {
    auth: 'owner',
    path: 'me/businesses/12/foodtrucks',
  });
  assert.equal(resolveTarget('POST', 'owner/businesses/12/trucks/3'), null);
});

test('portal relays owner photos without exposing the signed URL or forwarding cookies', async () =>
  environment(async () => {
    const path = 'owner/businesses/1/trucks/2/media/images';
    const upload = (purpose: string, body: Uint8Array) =>
      POST(
        new NextRequest(`${origin}/api/booking/${path}`, {
          method: 'POST',
          headers: {
            Origin: origin,
            Cookie: 'humbites_owner_session=connect.sid%3Dtest',
            'Content-Type': 'image/png',
            'X-Image-Purpose': purpose,
          },
          body: new Uint8Array(body),
        }),
        context(path),
      );
    let url = 'https://test.r2.cloudflarestorage.com/file?signature=mock';
    let status = 200;
    let puts = 0;
    const bytes = new Uint8Array([137, 80, 78, 71]);
    globalThis.fetch = async (input, init) => {
      if (String(input).endsWith('/auth/csrf'))
        return Response.json({ csrfToken: 'csrf' });
      if (String(input).endsWith('/foodtrucks/2/images')) {
        assert.equal(new Headers(init?.headers).get('X-CSRF-Token'), 'csrf');
        assert.deepEqual(JSON.parse(String(init?.body)), {
          contentType: 'image/png',
          contentLength: bytes.length,
          purpose: 'GALLERY',
        });
        return Response.json({ data: { id: 42, uploadUrl: url } });
      }
      assert.equal(String(input), url);
      assert.equal(init?.method, 'PUT');
      assert.equal(init?.redirect, 'manual');
      assert.deepEqual(
        [...new Headers(init?.headers)],
        [['content-type', 'image/png']],
      );
      assert.deepEqual(init?.body, bytes);
      puts++;
      return new Response(null, { status });
    };
    const result = await upload('GALLERY', bytes);
    assert.deepEqual(await result.json(), { data: { id: 42 } });
    status = 307;
    const redirected = await upload('GALLERY', bytes);
    assert.equal(redirected.status, 502);
    assert.match(await redirected.text(), /STORAGE_REJECTED/);
    status = 403;
    assert.equal((await upload('GALLERY', bytes)).status, 502);
    url = 'https://example.org/untrusted';
    assert.equal((await upload('GALLERY', bytes)).status, 502);
    assert.equal((await upload('LOGO', new Uint8Array(5242881))).status, 413);
    assert.equal((await upload('GALLERY', new Uint8Array())).status, 400);
    assert.equal(puts, 3);
  }));

test('commission management is unavailable through the portal proxy', () => {
  assert.equal(resolveTarget('GET', 'owner/businesses/commissions'), null);
  assert.equal(resolveTarget('PATCH', 'owner/businesses/12/commission'), null);
  assert.equal(resolveTarget('PATCH', 'admin/businesses/12/commission'), null);
});

test('business deletion only targets an individual business with owner auth', () => {
  assert.deepEqual(resolveTarget('DELETE', 'owner/businesses/12'), {
    path: 'me/businesses/12',
    auth: 'owner',
  });
  for (const suffix of ['', '/0', '/-1', '/undefined', '/12/all']) {
    assert.equal(resolveTarget('DELETE', 'owner/businesses' + suffix), null);
  }
});

test('truck management requires an owner and an individual truck', () => {
  for (const method of ['PATCH', 'DELETE']) {
    assert.deepEqual(resolveTarget(method, 'owner/businesses/12/trucks/3'), {
      path: 'me/businesses/12/foodtrucks/3',
      auth: 'owner',
    });
    assert.equal(resolveTarget(method, 'owner/businesses/12/trucks'), null);
  }
});

test('partner registration sends only account fields and keeps BED user data private', async () =>
  environment(async () => {
    const account = {
      firstName: 'Ola',
      lastName: 'Nordmann',
      email: 'ola@example.test',
      password: 'test-only',
    };
    let status = 201;
    globalThis.fetch = async (input, options) => {
      if (String(input).endsWith('/auth/csrf'))
        return Response.json(
          { csrfToken: 'token' },
          { headers: { 'Set-Cookie': 'connect.sid=initial; Path=/' } },
        );
      assert.ok(String(input).endsWith('/auth'));
      assert.equal(options?.method, 'POST');
      const headers = new Headers(options.headers);
      assert.equal(headers.get('cookie'), 'connect.sid=initial');
      assert.equal(headers.get('x-csrf-token'), 'token');
      assert.deepEqual(JSON.parse(String(options.body)), account);
      return Response.json({ password: 'private' }, { status });
    };
    const register = () =>
      POST(
        request('owner/register', { ...account, role: 'admin' }),
        context('owner/register'),
      );
    const created = await register();
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { created: true });
    status = 400;
    const rejected = await register();
    assert.equal(rejected.status, 400);
    assert.match(await rejected.text(), /REGISTRATION_FAILED/);
  }));

for (const provider of ['google', 'apple']) {
  test(
    provider +
      ' uses a temporary session, then installs only a rotated owner session',
    async () =>
      environment(async () => {
        const site = 'https://portal.example.test';
        process.env.SITE_URL = site;
        process.env.APPLE_LOGIN_ENABLED = 'true';
        const agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
        const prefix = 'owner/social/' + provider;
        const callback = prefix + '/callback';
        const apple = provider === 'apple';
        const url = apple
          ? 'https://appleid.apple.com/auth/authorize'
          : 'https://accounts.google.com/o/oauth2/v2/auth';
        const options = {
          method: 'POST',
          headers: { Origin: site, 'user-agent': agent },
        };
        globalThis.fetch = async (input, init) => {
          const path = new URL(String(input)).pathname;
          if (path.endsWith('/csrf'))
            return Response.json(
              { csrfToken: 'csrf' },
              { headers: { 'set-cookie': 'connect.sid=temp; HttpOnly' } },
            );
          const headers = new Headers(init?.headers);
          assert.equal(headers.get('cookie'), 'connect.sid=temp');
          assert.equal(headers.get('x-csrf-token'), 'csrf');
          if (path.endsWith('/start')) return Response.json({ url });
          assert.ok(path.endsWith('/finish'));
          const body = JSON.parse(String(init?.body));
          assert.equal(body.provider, provider);
          assert.equal(body.code, 'one-time');
          assert.equal(body.state, 'state');
          return new Response(null, {
            status: 204,
            headers: { 'set-cookie': 'connect.sid=owner; HttpOnly' },
          });
        };
        const base = site + '/api/booking/';
        const started = await POST(
          new NextRequest(base + prefix + '/start', options),
          context(prefix + '/start'),
        );
        assert.equal(started.headers.get('location'), url);
        const temp = started.cookies.get('__Host-humbites_social_' + provider)!;
        assert.equal(temp.sameSite, apple ? 'none' : 'lax');
        assert.ok(temp.httpOnly && temp.secure);
        const finish = async (params: string, cookie: string) => {
          const req = new NextRequest(
            base + callback + (apple ? '' : '?' + params),
            {
              method: apple ? 'POST' : 'GET',
              headers: {
                cookie,
                'user-agent': agent,
                'sec-fetch-site': 'cross-site',
              },
              body: apple ? params : undefined,
            },
          );
          return (apple ? POST : GET)(req, context(callback));
        };
        const cookie = temp.name + '=' + encodeURIComponent(temp.value);
        const cancelled = await finish('error=access_denied', cookie);
        assert.equal(
          cancelled.headers.get('location'),
          site + '/login?social=cancelled',
        );
        assert.ok(!cancelled.cookies.get('humbites_owner_session'));
        const expired = await finish('code=one-time&state=state', '');
        assert.equal(
          expired.headers.get('location'),
          site + '/login?social=expired',
        );
        const completed = await finish('code=one-time&state=state', cookie);
        assert.equal(completed.headers.get('location'), site + '/portal');
        assert.equal(
          completed.cookies.get('humbites_owner_session')?.value,
          'connect.sid=owner',
        );
        assert.equal(completed.cookies.get(temp.name)?.maxAge, 0);
      }),
  );
}

test('Apple stays off by default and requires HTTPS and an Apple device when enabled', async () =>
  environment(async () => {
    const site = 'https://portal.example.test';
    process.env.SITE_URL = site;
    delete process.env.APPLE_LOGIN_ENABLED;
    let calls = 0;
    globalThis.fetch = async () => {
      calls++;
      return new Response(null, { status: 503 });
    };
    const start = (agent: string) =>
      POST(
        request('owner/social/apple/start', {}, { 'user-agent': agent }),
        context('owner/social/apple/start'),
      );
    await start('Mozilla/5.0 (Macintosh; Intel Mac OS X)');
    process.env.APPLE_LOGIN_ENABLED = 'true';
    await start('Mozilla/5.0 (Windows NT 10.0)');
    await start('Mozilla/5.0 (Linux; Android 14)');
    process.env.SITE_URL = origin;
    await start('Mozilla/5.0 (iPad; CPU OS 17)');
    assert.equal(calls, 0);
    process.env.SITE_URL = site;
    await start('Mozilla/5.0 (Macintosh; Intel Mac OS X)');
    await start('Mozilla/5.0 (iPad; CPU OS 17)');
    assert.equal(calls, 2);
  }));

test('only owner PATCH is routed for image ordering', () => {
  const path = 'owner/businesses/1/trucks/2/media/images/order';
  assert.deepEqual(resolveTarget('PATCH', path), {
    auth: 'owner',
    path: 'me/businesses/1/foodtrucks/2/images/order',
  });
  assert.equal(resolveTarget('GET', path), null);
});

test('editing a business requires owner authentication and one numeric ID', () => {
  assert.deepEqual(resolveTarget('PATCH', 'owner/businesses/15'), {
    path: 'me/businesses/15',
    auth: 'owner',
  });
  for (const suffix of ['', '/0', '/-1', '/undefined', '/15/all']) {
    assert.equal(resolveTarget('PATCH', 'owner/businesses' + suffix), null);
  }
});

test('owner reset always uses codes without a login session', () =>
  environment(async () => {
    const email = 'owner@example.org';
    for (const [step, status] of [
      ['request', 200],
      ['request', 429],
      ['confirm', 400],
      ['confirm', 200],
    ] as const) {
      const path = 'owner/reset/' + step;
      const fields =
        step === 'confirm'
          ? { token: '123456', newPassword: 'new-password' }
          : {};
      globalThis.fetch = async (url, init) => {
        assert.ok(String(url).endsWith('/auth/reset/' + step));
        assert.equal(new Headers(init?.headers).has('cookie'), false);
        assert.deepEqual(JSON.parse(String(init?.body)), {
          email,
          tokenType: 'code',
          ...fields,
        });
        return Response.json({}, { status });
      };
      const result = await POST(
        request(path, { email, ...fields, tokenType: 'uuid' }),
        context(path),
      );
      assert.equal(result.status, status);
      if (status === 400) assert.match(await result.text(), /Koden er feil/);
      if (status === 429) assert.match(await result.text(), /For mange forsøk/);
      assert.equal(result.headers.has('set-cookie'), false);
    }
  }));

test('notification configuration requires the owner session and a truck', () => {
  const path = 'owner/businesses/8/trucks/12/messages/notifications';
  assert.deepEqual(resolveTarget('POST', path), {
    auth: 'owner',
    path: 'me/businesses/8/foodtrucks/12/messages/notifications',
  });
  assert.equal(resolveTarget('GET', path), null);
  assert.equal(resolveTarget('POST', path + '/1'), null);
});

test('seller can request closed chats without changing truck or identity', () => {
  const path = 'owner/businesses/8/trucks/12/messages';
  assert.equal(
    permittedQuery('GET', path, new URLSearchParams('page=1&closed=1')),
    '?page=1&closed=1',
  );
  assert.equal(
    permittedQuery(
      'GET',
      path,
      new URLSearchParams('page=1&closed=1&hidden=1'),
    ),
    null,
  );
});

test('account operations are restricted to the current owner', () => {
  for (const [method, path] of [
    ['GET', 'profile'],
    ['PATCH', 'profile'],
    ['POST', 'profile/email'],
    ['POST', 'profile/email/confirm'],
    ['POST', 'profile/disconnect'],
  ]) {
    assert.deepEqual(resolveTarget(method, 'owner/' + path), {
      auth: 'owner',
      path: 'me/' + path,
    });
  }
  assert.equal(resolveTarget('PATCH', 'owner/profile/12'), null);
  assert.equal(resolveTarget('DELETE', 'owner/profile'), null);
});

test('connecting Google uses an authenticated start and an isolated callback', () =>
  environment(async () => {
    const prefix = 'owner/social/google/';
    const handle = 'b'.repeat(64);
    const url = 'https://accounts.google.com/o/oauth2/v2/auth';
    const session = 'connect.sid=owner';
    const start = prefix + 'connect';
    const callback = prefix + 'callback';
    globalThis.fetch = async (input, init) => {
      const path = new URL(String(input)).pathname;
      const cookie = new Headers(init?.headers).get('cookie');
      if (path.endsWith('/csrf'))
        return Response.json(
          { csrfToken: 'test' },
          {
            headers: {
              'set-cookie': (cookie || 'connect.sid=temp') + '; HttpOnly',
            },
          },
        );
      if (path.endsWith('/connect')) {
        assert.equal(cookie, session);
        return Response.json({ url, handle });
      }
      assert.ok(path.endsWith('/connected'));
      assert.equal(cookie, 'connect.sid=temp');
      assert.deepEqual(JSON.parse(String(init?.body)), {
        provider: 'google',
        handle,
        code: 'result',
        state: 'expected',
      });
      return new Response(null, { status: 204 });
    };
    const result = await POST(
      request(
        start,
        {},
        { cookie: 'humbites_owner_session=' + encodeURIComponent(session) },
      ),
      context(start),
    );
    assert.equal(result.headers.get('location'), url);
    const temp = result.cookies.get('humbites_social_google')!;
    assert.equal(temp.value, 'profile.' + handle);
    assert.ok(temp.httpOnly);
    const response = await GET(
      request(callback + '?code=result&state=expected', undefined, {
        cookie: temp.name + '=' + temp.value,
      }),
      context(callback),
    );
    assert.equal(
      response.headers.get('location'),
      origin + '/account?social=connected',
    );
    assert.equal(response.cookies.get('humbites_owner_session'), undefined);
  }));

test('Connect onboarding is scoped to one business and the owner session', () => {
  for (const method of ['GET', 'POST'])
    assert.deepEqual(resolveTarget(method, 'owner/businesses/9/connect'), {
      path: 'me/businesses/9/connect', auth: 'owner',
    });
  assert.equal(resolveTarget('DELETE', 'owner/businesses/9/connect'), null);
  assert.equal(resolveTarget('POST', 'owner/businesses/0/connect'), null);
});

test('the requests inbox reads payment status using the owner session only', () => {
  assert.deepEqual(resolveTarget('GET', 'owner/payments/a'), {
    path: 'me/payments/a',
    auth: 'owner',
  });
  assert.equal(resolveTarget('GET', 'requests/a/payment')?.auth, 'guest');
  assert.equal(resolveTarget('POST', 'owner/payments/a'), null);
});
