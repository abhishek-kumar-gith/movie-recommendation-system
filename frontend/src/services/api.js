import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
  timeout: 5000,
});

export async function getHealthStatus(signal) {
  const response = await api.get('/api/health', { signal });
  return response.data;
}
