import { Pressable, Text, View } from 'react-native';

export default function ProfileScreen({ session, onSignOut }) {
  const initial = (session.username || '?').trim().charAt(0).toUpperCase();
  const roleLabel = session.role === 'admin' ? 'Admin' : 'Surveyor';

  return (
    <View className="flex-1 bg-ink px-5 pt-6">
      <View className="items-center rounded-xl bg-panel px-5 py-8">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-gold">
          <Text className="text-3xl font-bold text-ink">{initial}</Text>
        </View>
        <Text className="mt-4 text-xl font-bold text-white">{session.username}</Text>
        <Text className="mt-1 text-base text-gold">{roleLabel}</Text>
      </View>
      <Pressable
        onPress={onSignOut}
        className="mt-6 items-center rounded-xl border border-gold py-3.5"
      >
        <Text className="text-base font-bold text-gold">Sign out</Text>
      </Pressable>
    </View>
  );
}
