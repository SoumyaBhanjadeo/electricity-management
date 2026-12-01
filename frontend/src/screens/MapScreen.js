import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { getEquipmentLocations } from '../services/mapService';

export default function MapScreen() {
  const [places, setPlaces] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const collection = await getEquipmentLocations();
      const features = collection.features || [];
      setPlaces(features.map((feature) => ({
        id: feature.properties?.asset_id || feature.id,
        name: feature.properties?.name || 'Unnamed equipment',
        type: feature.properties?.asset_type || '',
        longitude: feature.geometry?.coordinates?.[0],
        latitude: feature.geometry?.coordinates?.[1],
      })));
    } catch (err) {
      setError(err.message || 'Could not load the map.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <Text className="mb-1 text-2xl font-bold text-white">Map</Text>
      <Text className="mb-4 text-mist">Equipment locations from the database.</Text>
      {loading ? <ActivityIndicator color="#F5C542" /> : null}
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}
      {!loading && places.length === 0 ? <Text className="text-mist">No locations yet.</Text> : null}
      {places.map((place) => (
        <View key={place.id} className="mb-3 rounded-xl bg-panel p-4">
          <Text className="font-bold text-white">{place.name}</Text>
          <Text className="mt-1 capitalize text-mist">{place.type}</Text>
          <Text className="mt-1 text-gold">
            {place.latitude}, {place.longitude}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}
