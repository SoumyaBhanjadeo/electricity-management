import api from '../config/axiosConfig';

export async function listEquipment({ search, offset = 0, limit = 50 } = {}) {
  const { data } = await api.get('/records', {
    params: {
      offset,
      limit,
      search: search || undefined,
    },
  });
  return data;
}

export async function getEquipment(assetId) {
  const { data } = await api.get(`/records/${encodeURIComponent(assetId)}`);
  return data;
}

export async function createEquipment(equipment) {
  const { data } = await api.post('/records', equipment);
  return data;
}

export async function updateEquipment(assetId, equipment) {
  const { data } = await api.put(`/records/${encodeURIComponent(assetId)}`, equipment);
  return data;
}

export async function deleteEquipment(assetId) {
  const { data } = await api.delete(`/records/${encodeURIComponent(assetId)}`);
  return data;
}
