import { Image, View } from 'react-native';

export default function ImageBackground({
  source,
  children,
  className = '',
  imageClassName = '',
  resizeMode = 'cover',
}) {
  return (
    <View className={`relative overflow-hidden ${className}`}>
      <Image
        source={source}
        resizeMode={resizeMode}
        pointerEvents="none"
        className={`absolute inset-0 h-full w-full ${imageClassName}`}
      />
      {children}
    </View>
  );
}
