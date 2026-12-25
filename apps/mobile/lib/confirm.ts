import { Alert, Platform } from 'react-native';

/** Question oui/non. Alert.alert ne fait rien dans l'aperçu web : on y utilise la fenêtre du navigateur. */
export function confirm(q: { title: string; message?: string; yes: string; no: string; destructive?: boolean }): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm([q.title, q.message].filter(Boolean).join('\n\n')));
  return new Promise((resolve) => {
    Alert.alert(q.title, q.message, [
      { text: q.no, style: 'cancel', onPress: () => resolve(false) },
      { text: q.yes, style: q.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
