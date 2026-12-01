import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { listEquipment } from '../services/equipmentService';
import EquipmentUpload from '../components/EquipmentUpload';

export default function EquipmentListScreen({ onOpen, onAdd, canUpload }) {
  const [search, setSearch] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (query) => {
    setLoading(true);
    setError('');
    try {
      const page = await listEquipment({ search: query });
      setItems(page.items || []);
    } catch (err) {
      setError(err.message || 'Could not load equipment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load('');
  }, [load]);

  return (
    <ScrollView className="flex-1 bg-ink" contentContainerClassName="p-5">
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-white">Equipment</Text>
        <Pressable onPress={onAdd} className="rounded-lg bg-gold px-3 py-2">
          <Text className="font-bold text-ink">Add</Text>
        </Pressable>
      </View>
      <TextInput
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => load(search)}
        placeholder="Search by name"
        placeholderTextColor="#8A8A8A"
        className="mb-4 rounded-xl bg-panel px-3.5 py-3 text-white"
      />
      {canUpload ? <EquipmentUpload onUploaded={() => load(search)} /> : null}
      {loading ? <ActivityIndicator color="#F5C542" /> : null}
      {error ? <Text className="mb-3 text-blush">{error}</Text> : null}
      {!loading && items.length === 0 ? (
        <Text className="text-mist">No equipment yet.</Text>
      ) : null}
      {items.map((item) => (
        <Pressable
          key={item.asset_id}
          onPress={() => onOpen(item.asset_id)}
          className="mb-3 rounded-xl bg-panel p-4"
        >
          <Text className="text-base font-bold text-white">{item.name}</Text>
          <Text className="mt-1 text-mist">{item.asset_id} · {item.asset_type}</Text>
          <Text className="capitalize text-gold">{item.status}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
