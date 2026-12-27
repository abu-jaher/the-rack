import axios from 'axios';
import { API_BASE, authHeaders, getGuestId, getAuthToken, clearSession } from './session';

const api = axios.create({ baseURL: API_BASE });

// Every request carries the sign-in token (if any) and the guest id.
api.interceptors.request.use((config) => {
  config.headers = { ...config.headers, ...authHeaders() };
  config.params = { guestId: getGuestId(), ...config.params };
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && getAuthToken() && !error.config.url.startsWith('/users/')) {
    clearSession();
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});

export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.error || fallback;

export default api;
