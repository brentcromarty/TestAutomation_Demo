import { test, expect } from '@playwright/test';

const LOGIN_ENDPOINT = '/api/auth/login';

const USERNAME = 'brent.cromarty';
const VIEWER_ROLE = 'viewer';
const RESPONDER_ROLE = 'responder';
const MISSING_USERNAME = 'username is required';
const INVALID_ROLE = 'role must be responder or viewer';

test.describe('Auth API', () => {
  // Validate login for both supported roles
  for (const role of [VIEWER_ROLE, RESPONDER_ROLE]) {
    test(`Login as ${role} role`, async ({ request }) => {
      const postResponse = await request.post(LOGIN_ENDPOINT, {
        data: { username: `  ${USERNAME}  `, role }, // also verifies backend .trim()
      });

      expect(postResponse.status()).toBe(200);
      const signedInUser = await postResponse.json();
      expect(signedInUser).toMatchObject({
        token: `mock-token-${role}`,
        role,
        username: USERNAME,
      });
    });
  }

  test('Invalid Login (missing username)', async ({ request }) => {
    //Post request blank username
    const postResponse = await request.post(LOGIN_ENDPOINT, {
      data: { username: '', role: RESPONDER_ROLE },
    });

    //Validate status code and JSON response
    expect(postResponse.status()).toBe(400);
    const errorResponse = await postResponse.json();
    expect(errorResponse).toHaveProperty('error');
    expect(errorResponse.error).toBe(MISSING_USERNAME);
  });

  test('Invalid Login (missing role)', async ({ request }) => {
    //Post request blank role
    const postResponse = await request.post(LOGIN_ENDPOINT, {
      data: { username: USERNAME, role: '' },
    });

    //Validate status code and JSON response
    expect(postResponse.status()).toBe(400);
    const errorResponse = await postResponse.json();
    expect(errorResponse).toHaveProperty('error');
    expect(errorResponse.error).toBe(INVALID_ROLE);
  });

  test('Invalid Login (invalid role)', async ({ request }) => {
    //Post request invalid role
    const postResponse = await request.post(LOGIN_ENDPOINT, {
      data: { username: USERNAME, role: 'Superadmin' },
    });

    //Validate status code and JSON response
    expect(postResponse.status()).toBe(400);
    const errorResponse = await postResponse.json();
    expect(errorResponse).toHaveProperty('error');
    expect(errorResponse.error).toBe(INVALID_ROLE);
  });
});
