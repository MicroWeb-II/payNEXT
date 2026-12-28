const { test, expect } = require('@playwright/test');

test('guest navigation stays within the viewport on phones, tablets and desktops', async ({ page }) => {
  await page.goto('/#/home');
  const nav = page.locator('#nav-guest');
  await expect(nav.getByRole('link')).toHaveCount(5);

  for (const width of [320, 360, 375, 390, 414, 768, 769, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    const clipped = await nav.getByRole('link').evaluateAll(links =>
      links.filter(link => {
        const { left, right } = link.getBoundingClientRect();
        return left < 0 || right > document.documentElement.clientWidth;
      }).map(link => link.textContent.trim())
    );
    expect.soft(clipped, 'Clipped navigation at ' + width + 'px').toEqual([]);
  }

  await page.setViewportSize({ width: 320, height: 800 });
  await nav.getByRole('link', { name: 'Get Started' }).click();
  await expect(page.locator('#register-submit-btn')).toBeVisible();
  await nav.getByRole('link', { name: 'Login' }).click();
  await expect(page.locator('#login-submit-btn')).toBeVisible();
});
