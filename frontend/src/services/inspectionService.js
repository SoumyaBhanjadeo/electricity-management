import api from '../config/axiosConfig';

export async function listInspections(assetId) {
  const { data } = await api.get(`/records/${encodeURIComponent(assetId)}/history`);
  return data;
}

export async function addInspection(assetId, inspection) {
  const { data } = await api.post(
    `/records/${encodeURIComponent(assetId)}/history`,
    inspection,
  );
  return data;
}
