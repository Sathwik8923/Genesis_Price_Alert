import { isTokenValid, installAuthInterceptor, consumeAuthNotice, setAuthNotice } from './auth';

const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const makeToken = (payload) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig`;
const inOneHour = Math.floor(Date.now() / 1000) + 3600;
const anHourAgo = Math.floor(Date.now() / 1000) - 3600;

describe('isTokenValid', () => {
  test('future exp -> valid', () => expect(isTokenValid(makeToken({ exp: inOneHour }))).toBe(true));
  test('past exp -> invalid', () => expect(isTokenValid(makeToken({ exp: anHourAgo }))).toBe(false));
  test('no exp -> invalid', () => expect(isTokenValid(makeToken({ userId: 1 }))).toBe(false));
  test('garbage -> invalid', () => expect(isTokenValid('not-a-token')).toBe(false));
  test('empty/null -> invalid', () => { expect(isTokenValid('')).toBe(false); expect(isTokenValid(null)).toBe(false); });
});

describe('notice', () => {
  test('is shown once, then gone', () => {
    setAuthNotice('hello');
    expect(consumeAuthNotice()).toBe('hello');
    expect(consumeAuthNotice()).toBeNull();
  });
});

describe('401 interceptor', () => {
  let replaceMock;
  const realFetch = window.fetch;
  const respond = (status) => { window.fetch = jest.fn().mockResolvedValue({ status }); installAuthInterceptor(); };

  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear();
    delete window.__authInterceptorInstalled;
    replaceMock = jest.fn();
    delete window.location;
    window.location = { replace: replaceMock };
  });
  afterAll(() => { window.fetch = realFetch; });

  test('401 from our API while logged in -> clears login, sets notice, redirects to /login', async () => {
    localStorage.setItem('token', 'abc'); localStorage.setItem('loggedInUser', 'Sam');
    respond(401);
    await window.fetch('/api/tracked');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('loggedInUser')).toBeNull();
    expect(consumeAuthNotice()).toMatch(/session expired/i);
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  test('401 when NOT logged in -> nothing happens', async () => {
    respond(401);
    await window.fetch('/api/tracked');
    expect(replaceMock).not.toHaveBeenCalled();
  });

  test('200 while logged in -> nothing happens', async () => {
    localStorage.setItem('token', 'abc');
    respond(200);
    await window.fetch('/api/tracked');
    expect(localStorage.getItem('token')).toBe('abc');
    expect(replaceMock).not.toHaveBeenCalled();
  });

  test('503 (DB problem) while logged in -> stays logged in', async () => {
    localStorage.setItem('token', 'abc');
    respond(503);
    await window.fetch('/api/tracked');
    expect(localStorage.getItem('token')).toBe('abc');
    expect(replaceMock).not.toHaveBeenCalled();
  });

  test('401 from a foreign site -> ignored', async () => {
    localStorage.setItem('token', 'abc');
    respond(401);
    await window.fetch('https://some-other-site.example/x');
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
