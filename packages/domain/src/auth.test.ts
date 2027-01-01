import assert from 'node:assert/strict';
import test from 'node:test';

import { canAccessProtectedArea, resolveUserRole, SaveMyProfileInputSchema } from './auth.ts';

const shopId = 'c41b8424-ccce-4d64-9a9f-d321f81c2f77';

test('profile input validates phone, locale, and shop-scoped optional address', () => {
  const profile = {
    fullName: 'Lakshmi',
    phoneNumber: '+919876543210',
    preferredLanguage: 'te',
    fallbackLanguages: ['en'],
    shopId,
    address: {
      addressLine1: '12 Market Road',
      locality: 'Old Town',
      city: 'Vijayawada',
      state: 'Andhra Pradesh',
      postalCode: '520001',
    },
  };

  assert.equal(SaveMyProfileInputSchema.safeParse(profile).success, true);
  assert.equal(
    SaveMyProfileInputSchema.safeParse({ ...profile, address: undefined, shopId: undefined })
      .success,
    true,
  );
  assert.equal(
    SaveMyProfileInputSchema.safeParse({ ...profile, shopId: undefined }).success,
    false,
  );
  assert.equal(
    SaveMyProfileInputSchema.safeParse({ ...profile, phoneNumber: '9876543210' }).success,
    false,
  );
  assert.equal(
    SaveMyProfileInputSchema.safeParse({ ...profile, fallbackLanguages: ['te'] }).success,
    false,
  );
  assert.equal(
    SaveMyProfileInputSchema.safeParse({
      ...profile,
      preferredLanguage: 'or',
      fallbackLanguages: ['bn'],
    }).success,
    true,
  );
});

test('active shop roles determine access; profile-supplied roles are not accepted', () => {
  assert.equal(resolveUserRole([]), 'customer');
  assert.equal(resolveUserRole(['staff']), 'staff');
  assert.equal(resolveUserRole(['staff', 'owner']), 'owner');

  assert.equal(canAccessProtectedArea(null, 'account'), false);
  assert.equal(canAccessProtectedArea('customer', 'account'), true);
  assert.equal(canAccessProtectedArea('staff', 'account'), false);
  assert.equal(canAccessProtectedArea('owner', 'account'), false);
  assert.equal(canAccessProtectedArea('customer', 'orders'), true);
  assert.equal(canAccessProtectedArea('customer', 'staff'), false);
  assert.equal(canAccessProtectedArea('staff', 'staff'), true);
  assert.equal(canAccessProtectedArea('staff', 'orders'), false);
  assert.equal(canAccessProtectedArea('staff', 'owner'), false);
  assert.equal(canAccessProtectedArea('owner', 'staff'), true);
  assert.equal(canAccessProtectedArea('owner', 'orders'), false);
  assert.equal(canAccessProtectedArea('owner', 'owner'), true);
});
