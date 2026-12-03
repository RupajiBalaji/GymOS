import { test, expect } from '@playwright/test';

test.describe('GymOS Frontend-Only E2E Flows', () => {
  test('unauthenticated QR visit redirects to login and returns after demo login', async ({ page }) => {
    await page.goto('/g/ironforge-kukatpally/checkin?k=ironforgekey2026demo01');
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByRole('button', { name: /Enter as Member/i }).click();
    await expect(page).toHaveURL(/\/g\/ironforge-kukatpally\/checkin/);
    await expect(page.getByText(/WELCOME, PRIYA/i)).toBeVisible();
  });

  test('desk adds member + records plan, and member signs up with same email -> sees pass', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /Enter as Desk/i }).click();
    await expect(page).toHaveURL(/\/gym\/ironforge-kukatpally/);

    await page.goto('/gym/ironforge-kukatpally/members/new');
    await page.getByLabel('Full Name *').fill('Kiran Demo');
    await page.getByLabel(/Mobile Number/i).fill('9876501234');
    await page.getByLabel(/Email/i).fill('kiran.demo@gymos.test');
    await page.getByRole('button', { name: /Save & Record Payment/i }).click();
    await expect(page.getByRole('heading', { name: 'Kiran Demo' })).toBeVisible();

    // Sign up as kiran.demo@gymos.test -> auto-links pass
    await page.goto('/signup');
    await page.getByLabel('Full Name').fill('Kiran Demo');
    await page.getByLabel('Email').fill('kiran.demo@gymos.test');
    await page.getByLabel('Password').fill('Demo@12345');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText('IronForge Fitness')).toBeVisible();
  });

  test('QR check-in states: expired and bad_key', async ({ page }) => {
    await page.goto('/g/ironforge-kukatpally/checkin?k=wrongkey&as=member1@gymos.test');
    await expect(page.getByText('Outdated QR Poster')).toBeVisible();

    await page.goto('/g/ironforge-kukatpally/checkin?k=ironforgekey2026demo01&as=expired.ironforge@gymos.test');
    await expect(page.getByText('Plan Expired')).toBeVisible();
  });

  test('role isolation: owner A blocked from gym B, desk blocked from owner pages, member blocked from staff/admin', async ({ page }) => {
    // Owner of IronForge blocked from Pulse Arena
    await page.goto('/gym/pulse-arena-madhapur?as=owner.ironforge@gymos.test');
    await expect(page.getByText(/403/)).toBeVisible();

    // Desk blocked from owner-only pages
    await page.goto('/gym/ironforge-kukatpally/audit?as=desk.ironforge@gymos.test');
    await expect(page.getByText(/403/)).toBeVisible();

    // Member blocked from staff & admin
    await page.goto('/gym/ironforge-kukatpally?as=member1@gymos.test');
    await expect(page.getByText(/403/)).toBeVisible();

    await page.goto('/admin?as=member1@gymos.test');
    await expect(page.getByText(/403/)).toBeVisible();
  });

  test('/demo studio: member QR scan updates desk live check-in feed', async ({ page }) => {
    await page.goto('/demo');
    await expect(page.getByText('Live Demo Studio')).toBeVisible();
    await page.getByRole('button', { name: /1\. Member scans QR/i }).click();
    const memberFrame = page.frameLocator('iframe[title="Member App Live Preview"]');
    await expect(memberFrame.getByText(/WELCOME, PRIYA/i)).toBeVisible();

    const deskFrame = page.frameLocator('iframe[title="Staff Desk Live Preview"]');
    await expect(deskFrame.getByText('Priya Sharma')).toBeVisible();
  });
});
