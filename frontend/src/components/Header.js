import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ImageBackground from './ImageBackground';

const appIcon = require('../../assets/electricity_app_icon.webp');

export default function Header({ username, onOpenProfile, onBack, title }) {
  const initial = (username || '?').trim().charAt(0).toUpperCase();

  return (
    <View className="flex-row items-center justify-between bg-ink px-4 py-3.5">
      {onBack ? (
        <View className="min-w-0 flex-1 flex-row items-center">
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="h-10 w-10 items-center justify-center rounded-full bg-gold"
          >
            <Ionicons name="chevron-back" size={18} color="black" />
          </Pressable>
          {title ? (
            <Text className="ml-3 shrink text-xl font-bold text-white" numberOfLines={1}>
              {title}
            </Text>
          ) : null}
        </View>
      ) : (
        <View className="shrink flex-row items-center">
          <ImageBackground
            source={appIcon}
            resizeMode="contain"
            className="mr-2.5 h-10 w-10"
          />
          <View>
            <Text className="text-base font-bold text-white">Electricity Management</Text>
            <Text className="mt-0.5 text-[13px] text-mist">{username}</Text>
          </View>
        </View>
      )}
      <Pressable
        onPress={onOpenProfile}
        accessibilityRole="button"
        accessibilityLabel="Open profile"
        className="ml-3 h-10 w-10 items-center justify-center rounded-full bg-gold"
      >
        <Text className="text-base font-bold text-ink">{initial}</Text>
      </Pressable>
    </View>
  );
}
