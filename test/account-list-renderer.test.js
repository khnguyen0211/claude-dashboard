import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planLabel, titleHtml, activationLabel, renderAccountItem } from '../dashboard/account-list-renderer.js';

test('plan label comes from the Claude profile, with the Max multiplier from the rate-limit tier', () => {
  assert.equal(planLabel({ subscriptionType: 'pro' }), 'PRO');
  assert.equal(planLabel({ subscriptionType: 'max', rateLimitTier: 'default_claude_max_20x' }), 'MAX 20x');
  assert.equal(planLabel({ subscriptionType: 'max', rateLimitTier: 'default_claude_max_5x' }), 'MAX 5x');
  assert.equal(planLabel({ subscriptionType: null }), '');
});

test('title uses the Claude display name, falls back to email, and escapes HTML', () => {
  assert.match(titleHtml({ subscriptionType: 'pro', displayName: 'Pham Nguyen' }), /Claude <span class="plan">PRO<\/span>.*Pham Nguyen/);
  assert.match(titleHtml({ email: 'a@b.c' }), /a@b\.c/);
  assert.doesNotMatch(titleHtml({ displayName: '<img src=x onerror=alert(1)>' }), /<img/);
});

test('activation label shows only the recorded time (today vs other day), empty when never activated', () => {
  assert.equal(activationLabel(null), '');
  assert.match(activationLabel({ at: new Date().toISOString() }), /^\d{2}:\d{2} hôm nay$/);
  assert.match(activationLabel({ at: '2026-01-05T02:03:00Z' }), /^\d{2}:\d{2} · \d{2}\/01$/);
});

test('Activate button only for connected accounts', () => {
  const base = { id: 'acc-1', email: 'a@b.c', configDir: 'x' };
  assert.match(renderAccountItem({ ...base, connected: true }, { open: false, loginPanelHtml: '' }), /data-act="activate"/);
  assert.doesNotMatch(renderAccountItem({ ...base, connected: false }, { open: false, loginPanelHtml: '' }), /data-act="activate"/);
});
