import api from '../config/axiosConfig';

export async function getSummaryReport() {
  const { data } = await api.get('/reports/summary');
  return data;
}

export async function getRepairList() {
  const { data } = await api.get('/reports/repairs');
  return data;
}

export async function getFrequentVisits(limit = 10) {
  const { data } = await api.get('/reports/frequent-visits', { params: { limit } });
  return data;
}
