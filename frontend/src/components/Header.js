import { Pressable, Text, View } from 'react-native';
import ImageBackground from './ImageBackground';

const appIcon = require('../../assets/electricity_app_icon.webp');

export default function Header({ username, onSignOut }) {
  return (
    <View className="flex-row items-center justify-between bg-ink px-4 py-3.5">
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
      <Pressable
        onPress={onSignOut}
        className="ml-3 rounded-[10px] border border-gold px-3 py-2"
      >
        <Text className="text-sm font-bold text-gold">Sign out</Text>
      </Pressable>
    </View>
  );
}
