import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

/** Logo KHEddAR (même dessin que le web) : sac jaune et repère de localisation. */
export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path d="M16 15v-2a8 8 0 0 1 16 0v2" fill="none" stroke="#f8cb02" strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M8 15h32l-2.5 25a4 4 0 0 1-4 3.6h-19a4 4 0 0 1-4-3.6z" fill="#f8cb02" />
      <Path d="M24 20.5a7 7 0 0 0-7 7c0 5.2 7 11 7 11s7-5.8 7-11a7 7 0 0 0-7-7z" fill="#033c24" />
      <Circle cx={24} cy={27.5} r={2.6} fill="#f8cb02" />
    </Svg>
  );
}

export function Wordmark({ size = 28, light = true }: { size?: number; light?: boolean }) {
  return (
    <Text style={{ fontSize: size, fontWeight: '800', color: light ? '#fff' : '#033c24', writingDirection: 'ltr' }}>
      KHEdd<Text style={{ color: '#f8cb02' }}>AR</Text>
    </Text>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <LogoMark size={size} />
      <Wordmark size={size * 0.6} />
    </View>
  );
}
