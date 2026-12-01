import api from '../config/axiosConfig';

function filePart(asset) {
  const name = asset.name || 'equipment.csv';
  const type = asset.mimeType || 'application/octet-stream';
  if (asset.file) {
    return asset.file;
  }
  return {
    uri: asset.uri,
    name,
    type,
  };
}

export async function uploadEquipmentSheet(asset) {
  const form = new FormData();
  form.append('file', filePart(asset));
  const { data } = await api.post('/upload', form, {
    transformRequest: (body, headers) => {
      if (headers && typeof headers.delete === 'function') {
        headers.delete('Content-Type');
      } else if (headers) {
        delete headers['Content-Type'];
      }
      return body;
    },
  });
  return data;
}
