import api from '../config/axiosConfig';

export async function getEquipmentLocations() {
  const { data } = await api.get('/map/equipment-locations');
  return data;
}
