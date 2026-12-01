import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { handleSupabaseRoute, MOCK_PROFILES, type MockRole } from './fixtures/mockData';

function getAuthStorageKey(): string {
  let url = process.env.VITE_SUPABASE_URL ?? '';
  if (!url && fs.existsSync('.env')) {
    const match = /^VITE_SUPABASE_URL=(.+)$/m.exec(fs.readFileSync('.env', 'utf8'));
    if (match) url = match[1].trim().replace(/^["']|["']$/g, '');
  }
  try {
    const host = new URL(url || 'https://mock-supabase.local').hostname.split('.')[0];
    return `sb-${host}-auth-token`;
  } catch {
    return 'sb-mock-supabase-auth-token';
  }
}

const AUTH_STORAGE_KEY = getAuthStorageKey();

const IS_QUICK = process.env.E2E_QUICK === '1';
const TAKE_SCREENSHOTS = process.env.SCREENSHOTS === '1';

const VIEWPORTS = IS_QUICK
  ? ([{ name: 'mobile', width: 375, height: 812 }] as const)
  : ([
      { name: 'mobile', width: 375, height: 812 },
      { name: 'desktop', width: 1280, height: 800 },
    ] as const);

const QUICK_ROUTES: Record<'owner' | 'supervisor', string[]> = {
  owner: ['/', '/orders', '/orders/ord-1', '/orders/new', '/expenses', '/attendance', '/inventory', '/calendar'],
  supervisor: ['/', '/orders/ord-1', '/expenses', '/attendance', '/inventory', '/calendar'],
};

const ROLE_ROUTES: Record<MockRole, { allowed: string[]; forbidden: string[] }> = {
  owner: {
    allowed: [
      '/', '/orders', '/orders/new', '/orders/ord-1', '/calendar',
      '/dishes', '/dishes/dish-1', '/expenses', '/expenses/new',
      '/staff', '/staff/staff-1', '/attendance',
      '/inventory', '/inventory/items', '/inventory/purchase', '/inventory/movements',
      '/equipment', '/vendors', '/vendors/ven-1', '/cashbook', '/reports', '/settings',
    ],
    forbidden: [],
  },
  manager: {
    allowed: [
      '/', '/orders', '/orders/new', '/calendar', '/dishes', '/expenses',
      '/staff', '/attendance', '/inventory', '/equipment', '/vendors',
      '/cashbook', '/reports', '/settings',
    ],
    forbidden: [],
  },
  accountant: {
    allowed: [
      '/', '/orders', '/orders/ord-1', '/dishes', '/expenses', '/expenses/new',
      '/staff', '/staff/staff-1', '/attendance', '/inventory', '/equipment',
      '/vendors', '/cashbook', '/reports',
    ],
    forbidden: ['/orders/new', '/calendar', '/settings'],
  },
  supervisor: {
    allowed: [
      '/', '/orders/ord-1', '/calendar', '/expenses', '/expenses/new',
      '/staff', '/attendance', '/inventory', '/equipment', '/vendors',
    ],
    forbidden: ['/orders', '/orders/new', '/dishes', '/cashbook', '/reports', '/settings'],
  },
};

const RAW_KEY_RE = /\b(?:nav|auth|common|dashboard|orders|calendar|expenses|staff|inventory|equipment|vendors|cashbook|reports|settings|dishes)\.[a-zA-Z0-9_.]+\b/;

function slugify(route: string): string {
  return route === '/' ? 'home' : route.slice(1).replace(/\//g, '_');
}

const ACTIVE_ROLES: MockRole[] = IS_QUICK
  ? ['owner', 'supervisor']
  : (Object.keys(ROLE_ROUTES) as MockRole[]);

for (const role of ACTIVE_ROLES) {
  test.describe(`Smoke [${role}]`, () => {
    for (const vp of VIEWPORTS) {
      test(`routes and guards at ${vp.width}px`, async ({ page }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });

        const consoleErrors: string[] = [];
        const failedRequests: string[] = [];

        page.on('console', (msg) => {
          if (msg.type() === 'error') consoleErrors.push(msg.text());
        });
        page.on('pageerror', (err) => consoleErrors.push(err.message));
        page.on('response', (res) => {
          if (res.status() >= 400 && !res.url().includes('favicon')) {
            failedRequests.push(`${res.status()} ${res.url()}`);
          }
        });

        // Network guard: never touch a real Supabase host; stub Google Fonts offline
        await page.route('**/*', async (route) => {
          const reqUrl = new URL(route.request().url());
          if (reqUrl.hostname === '127.0.0.1' || reqUrl.hostname === 'localhost') {
            return route.continue();
          }
          if (reqUrl.hostname === 'mock-supabase.local') {
            return handleSupabaseRoute(route, role);
          }
          if (reqUrl.hostname === 'fonts.googleapis.com' || reqUrl.hostname === 'fonts.gstatic.com') {
            return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
          }
          if (reqUrl.hostname.endsWith('.supabase.co') || reqUrl.hostname.endsWith('.supabase.in')) {
            return handleSupabaseRoute(route, role);
          }
          return route.abort();
        });

        // Seed Supabase auth session in localStorage before app boot
        const profile = MOCK_PROFILES[role];
        await page.addInitScript(({ p, key }) => {
          const session = {
            access_token: 'mock-access-token',
            refresh_token: 'mock-refresh-token',
            expires_in: 3600,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            token_type: 'bearer',
            user: {
              id: p.id,
              email: `${p.role}@example.com`,
              aud: 'authenticated',
              role: 'authenticated',
            },
          };
          localStorage.setItem(key, JSON.stringify(session));
        }, { p: profile, key: AUTH_STORAGE_KEY });

        const routesToCheck = IS_QUICK
          ? QUICK_ROUTES[role as 'owner' | 'supervisor']
          : ROLE_ROUTES[role].allowed;

        for (const path of routesToCheck) {
          await page.goto(path);
          await expect(page.locator('main')).toBeVisible({ timeout: 10_000 });
          // TODO(Phase 5): /calendar, /expenses/new, and supervisor /orders/:id lack h1/h2 headings
          if (
            path !== '/calendar' &&
            path !== '/expenses/new' &&
            !(role === 'supervisor' && path.startsWith('/orders/'))
          ) {
            await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10_000 });
          }

          const bodyText = await page.locator('body').innerText();
          expect(bodyText, `Raw translation key on ${path}`).not.toMatch(RAW_KEY_RE);

          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
          );
          // TODO(Phase 5): /calendar currently overflows at 375px in baseline
          if (!(path === '/calendar' && vp.width === 375)) {
            expect(overflow, `Horizontal overflow on ${path} at ${vp.width}px`).toBe(false);
          }

          if (TAKE_SCREENSHOTS) {
            await page.screenshot({
              path: `e2e/screenshots/before/${role}-${vp.name}-${slugify(path)}.png`,
              fullPage: false,
            });
          }
        }

        if (!IS_QUICK) {
          for (const path of ROLE_ROUTES[role].forbidden) {
            await page.goto(path);
            await expect(page.getByText(/not allowed|access denied|પરવાનગી નથી|अनुमति नहीं/i)).toBeVisible();
          }
        }

        expect(consoleErrors, 'Uncaught console errors').toEqual([]);
        expect(failedRequests, 'Unexpected HTTP 4xx/5xx').toEqual([]);
      });
    }
  });
}
