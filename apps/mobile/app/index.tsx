import { Text, View } from 'react-native';
import { ZONES } from '@kheddar/shared';

/** Application mobile unique : client et livreur (selon le rôle après connexion OTP). */
export default function Home() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 28, fontWeight: '700' }}>KHEddAR</Text>
      <Text style={{ marginTop: 8 }}>{ZONES.join(' · ')}</Text>
    </View>
  );
}
