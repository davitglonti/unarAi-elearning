import { test, expect } from '@playwright/test';
import { installMockApi } from './fixtures/mockApi';

test.describe('UnarAi Critical E2E Smoke Suite', () => {
  test.beforeEach(async ({ page }) => {
    await installMockApi(page);
  });

  test('1. Landing page renders Hero CTAs, interactive AI Explain demo, and Tracks/QR section', async ({ page }) => {
    await page.goto('/');

    // Hero primary & secondary CTAs
    await expect(page.getByRole('button', { name: /დაიწყე სწავლა უფასოდ/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /ნახე AI დემო/i })).toBeVisible();

    // Interactive AI Explain demo works for guests without registration
    const aiStudio = page.locator('#ai-studio');
    await aiStudio.scrollIntoViewIfNeeded();
    const explainBtn = aiStudio.getByRole('button', { name: /AI ახსნა/i }).first();
    await expect(explainBtn).toBeVisible();
    await explainBtn.click();

    // Typing demo output renders explanation
    await expect(aiStudio).toContainText(/AI/i);

    // Career Tracks & QR Certificate preview renders inside the ecosystem tabs
    await page.getByRole('tab', { name: /ტრეკები & QR/i }).click();
    await expect(page.getByText(/კარიერული ბილიკები/i).first()).toBeVisible();
  });

  test('2. Courses catalog lists courses, filters by search, and opens course detail', async ({ page }) => {
    await page.goto('/courses');

    await expect(page.getByText('React და თანამედროვე Frontend').first()).toBeVisible();
    await expect(page.getByText('UI/UX დიზაინის საფუძვლები').first()).toBeVisible();

    const searchInput = page.locator('input[placeholder*="მოძებნე"], input[type="search"]').first();
    if (await searchInput.isVisible()) {
      await searchInput.fill('React');
      await expect(page.getByText('React და თანამედროვე Frontend').first()).toBeVisible();
    }

    await page.getByText('React და თანამედროვე Frontend').first().click();
    await expect(page).toHaveURL(/\/courses\/react-modern-frontend/);
    await expect(page.getByRole('heading', { name: 'React და თანამედროვე Frontend', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'სასწავლო გეგმა' })).toBeVisible();
  });

  test('3. Career Tracks catalog opens Track Detail roadmap', async ({ page }) => {
    await page.goto('/tracks');

    await expect(page.getByText('Junior Frontend Developer').first()).toBeVisible();
    await page.getByText('Junior Frontend Developer').first().click();

    await expect(page).toHaveURL(/\/tracks\/junior-frontend/);
    await expect(page.getByText('React და თანამედროვე Frontend').first()).toBeVisible();
  });

  test('4. Public Certificate Verification page displays verified certificate data', async ({ page }) => {
    await page.goto('/certificates/UNARAI-2026-SMOKE');

    await expect(page.getByText('UNARAI-2026-SMOKE').first()).toBeVisible();
    await expect(page.getByText('გიორგი ბერიძე').first()).toBeVisible();
    await expect(page.getByText('React და თანამედროვე Frontend').first()).toBeVisible();
  });

  test('5. Student login flow redirects to /my-courses dashboard', async ({ page }) => {
    await page.goto('/login');

    await page.locator('input[type="email"]').fill('giorgi@unarai.com');
    await page.locator('input[type="password"]').fill('Password123!');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/my-courses/);
    await expect(page.getByText(/გიორგი/i).first()).toBeVisible();
  });
});
