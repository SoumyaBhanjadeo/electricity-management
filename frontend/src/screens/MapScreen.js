import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { assetsInViewport, SURVEY_VIEWPORT } from '../db/database';
import { pullAndFlush } from '../sync/syncEngine';

export default function MapScreen() {
  const [places, setPlaces] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      try {
        await pullAndFlush();
      } catch (err) {
        setError(err.message || 'Could not sync changes.');
      }
      const rows = await assetsInViewport(SURVEY_VIEWPORT);
      setPlaces(rows.map((row) => ({
        id: row.asset_id,
        name: row.name,
        type: row.asset_type,
        longitude: row.longitude,
        latitude: row.latitude,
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
      <Text className="mb-4 text-mist">Equipment saved on this phone inside the survey area.</Text>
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
