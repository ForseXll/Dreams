import { expect, test } from '@playwright/test';

const guestUserResponse = { error: 'Unauthorized' };

function mockGuestSession(page) {
  return page.route('**/auth/me', async (route) => {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify(guestUserResponse),
    });
  });
}

test('shop page renders items from the REST API', async ({ page }) => {
  await mockGuestSession(page);
  await page.route('**/api/items**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          {
            id: 101,
            title: 'Nebula Lamp',
            description: 'Ambient light for late-night browsing.',
            image: '/favicon.png',
            largeImage: '/favicon.png',
            price: 12900,
            userId: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        total: 1,
        skip: 0,
        take: 4,
      }),
    });
  });

  await page.goto('/shop');

  await expect(page.getByText('Nebula Lamp')).toBeVisible();
  await expect(page.getByText('Ambient light for late-night browsing.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dreams' })).toBeVisible();
});

test('signup page shows the auth forms', async ({ page }) => {
  const meResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/auth/me') &&
      response.request().method() === 'GET'
  );

  await page.goto('/signup');
  const meResponse = await meResponsePromise;

  expect(meResponse.status()).toBe(401);
  await expect(page.getByRole('heading', { name: 'Create an account' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
});

test('account page renders authenticated user details', async ({ page }) => {
  await page.route('**/auth/me', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 7,
        name: 'Morgan',
        email: 'morgan@example.com',
        permissions: ['USER', 'PERMISSIONUPDATE'],
      }),
    });
  });

  await page.route('**/api/cart', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        cartItems: [],
        total: 0,
        itemCount: 0,
      }),
    });
  });

  await page.goto('/account');

  await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible();
  await expect(page.getByText('morgan@example.com', { exact: true })).toBeVisible();
  await expect(page.getByText('PERMISSIONUPDATE', { exact: true })).toBeVisible();
});

test('managed images fall back to originals without affecting local images', async ({ page }) => {
  await mockGuestSession(page);
  const origin = process.env.NEXT_PUBLIC_IMAGE_ORIGIN || 'https://dreams-images.dev-lab-50c12166.workers.dev';
  const original = origin + '/items/' + 'a'.repeat(64) + '/v42/original.jpg';
  const localImage = '/favicon.png';
  const items = [original, localImage].map((image, i) => ({
    id: i + 1, image, largeImage: image, title: i ? 'Local' : 'Managed', description: '', price: 100,
  }));
  await page.route('**/api/items**', route => route.fulfill({ json: { items, total: 2, skip: 0, take: 4 } }));
  const responses: string[] = [];
  await page.route(origin + '/**', async route => {
    const url = route.request().url();
    responses.push(url);
    if (url !== original) return route.fulfill({ status: 503 });
    return route.fulfill({ path: 'public/favicon.png' });
  });
  await page.route('**/_next/image**', route => route.fulfill({ path: 'public/favicon.png' }));
  await page.goto('/shop');
  const managed = page.getByRole('img', { name: 'Managed' });
  await expect(managed).toHaveAttribute('src', original);
  await expect.poll(() => managed.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('img', { name: 'Local' })).toHaveAttribute('src', /favicon\.png/);
  if (process.env.NEXT_PUBLIC_IMAGE_TRANSFORMATIONS !== 'false') {
    expect(responses.some(url => /cdn-cgi\/image\/width=(192|384|768|1536),/.test(url))).toBeTruthy();
  }
});

test('authorized upload uses the staged PUT and previews the completed image', async ({ page }) => {
  await page.route('**/auth/me', route => route.fulfill({ json: {
    id: 7, name: 'Morgan', email: 'morgan@example.com', permissions: ['USER', 'ITEMCREATE'],
  } }));
  await page.route('**/api/cart', route => route.fulfill({ json: { cartItems: [], total: 0, itemCount: 0 } }));
  const uploadId = 'cc2ae661-7729-449a-b24d-a9ac41c681f9';
  const uploadUrl = 'https://staging.example.org/test';
  const origin = process.env.NEXT_PUBLIC_IMAGE_ORIGIN || 'https://dreams-images.dev-lab-50c12166.workers.dev';
  const image = origin + '/items/' + 'b'.repeat(64) + '/original.png';
  await page.route('**/api/uploads/authorize', route => route.fulfill({ json: { provider: 'r2', uploadId, uploadUrl } }));
  let uploaded = false;
  await page.route(uploadUrl, route => {
    uploaded = route.request().method() === 'PUT' && route.request().headers()['content-type'] === 'image/png';
    return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.route('**/api/uploads/complete', route => {
    expect(uploaded).toBe(true);
    expect(route.request().postDataJSON()).toEqual({ uploadId });
    return route.fulfill({ json: { image, largeImage: image } });
  });
  await page.route(origin + '/**', route => route.fulfill({ path: 'public/favicon.png' }));
  await page.goto('/sell');
  await page.locator('#file').setInputFiles('public/favicon.png');
  const preview = page.getByAltText('Upload Preview');
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  if (process.env.NEXT_PUBLIC_IMAGE_TRANSFORMATIONS === 'false') {
    await expect(preview).toHaveAttribute('src', image);
    return;
  }
  const candidates = (await preview.getAttribute('srcset'))?.split(', ') ?? [];
  expect(candidates.length).toBeGreaterThan(1);
  for (const candidate of candidates) {
    const [url, descriptor] = candidate.split(' ');
    const width = Number(descriptor.slice(0, -1));
    expect([192, 384, 768, 1536]).toContain(width);
    expect(url).toBe(origin + '/cdn-cgi/image/width=' + width + ',fit=scale-down,format=auto' + image.slice(origin.length));
  }
  expect(await preview.evaluate((img: HTMLImageElement) => img.currentSrc)).toContain('/cdn-cgi/image/');
});

test('mobile storefront supports reduced motion, cart dismissal and safe delete cancellation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.route('**/auth/me', (route) =>
    route.fulfill({
      json: { id: 7, name: 'Morgan', email: 'morgan@example.com', permissions: ['USER'] },
    }),
  );
  await page.route('**/api/cart', (route) =>
    route.fulfill({ json: { cartItems: [], total: 0, itemCount: 0 } }),
  );
  await page.route('**/api/items**', (route) =>
    route.fulfill({
      json: {
        items: [{ id: 1, title: 'Moon', price: 1200, image: '/favicon.png', userId: 7 }],
        total: 5,
      },
    }),
  );
  await page.goto('/shop');
  const cart = page.getByRole('button', { name: 'Cart', exact: true });
  await cart.click();
  const drawer = page.getByRole('dialog', { name: 'Cart' });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS('animation-name', 'none');
  await page.keyboard.press('Escape');
  await expect(cart).toBeFocused();
  const actions = page.getByRole('button', { name: 'Actions for Moon' });
  await actions.click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(actions).toBeFocused();
  await expect(page.getByRole('link', { name: 'Next page' })).toHaveAttribute(
    'href',
    '/shop?page=2',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
