import * as Linking from 'expo-linking';
import { Link, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { supabase } from '../lib/supabase';

type ResetState = 'checking' | 'ready' | 'invalid' | 'done';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const linkingUrl = Linking.useURL();
  const processedUrl = useRef<string | null>(null);
  const [state, setState] = useState<ResetState>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const url = Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location.href
      : linkingUrl;
    if (!url || processedUrl.current === url) return;
    processedUrl.current = url;

    const acceptRecoveryLink = async () => {
      try {
        const parsed = new URL(url);
        const params = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        if (params.get('type') !== 'recovery' || !accessToken || !refreshToken) {
          throw new Error('This password reset link is invalid or has expired.');
        }

        const { data, error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (error || !data.session) throw error || new Error('Could not verify reset link.');

        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.history.replaceState(null, '', parsed.pathname);
        }
        setState('ready');
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Could not verify reset link.');
        setState('invalid');
      }
    };

    void acceptRecoveryLink();
  }, [linkingUrl]);

  const handleUpdatePassword = async () => {
    if (saving) return;
    setErrorMessage('');
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword('');
      setConfirmPassword('');
      setState('done');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Reset Password</Text>
        {state === 'checking' && <ActivityIndicator accessibilityLabel="Verifying reset link" />}
        {state === 'invalid' && (
          <>
            <Text style={styles.message}>{errorMessage}</Text>
            <Link href="/(auth)/forgot_password" style={styles.link}>Request another link</Link>
          </>
        )}
        {state === 'ready' && (
          <>
            <Text style={styles.message}>Enter a new password for your account.</Text>
            <TextInput
              style={styles.input}
              placeholder="New password"
              secureTextEntry
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
            />
            <TextInput
              style={styles.input}
              placeholder="Confirm new password"
              secureTextEntry
              autoComplete="new-password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
            <TouchableOpacity style={styles.button} onPress={handleUpdatePassword} disabled={saving}>
              <Text style={styles.buttonText}>{saving ? 'Updating...' : 'Update Password'}</Text>
            </TouchableOpacity>
          </>
        )}
        {state === 'done' && (
          <>
            <Text style={styles.message}>Your password has been updated.</Text>
            <TouchableOpacity style={styles.button} onPress={() => router.replace('/(tabs)')}>
              <Text style={styles.buttonText}>Continue to Projects</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F4F4' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 20, maxWidth: 480, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#E2E2E2', padding: 24, gap: 14 },
  title: { color: '#111111', fontSize: 22, fontWeight: '700', borderBottomWidth: 2, borderBottomColor: '#FDB515', paddingBottom: 8 },
  message: { color: '#444444', fontSize: 14, lineHeight: 21 },
  input: { borderWidth: 1, borderColor: '#CCCCCC', borderRadius: 6, padding: 12, backgroundColor: '#FAFAFA', color: '#111111' },
  error: { color: '#B00020', fontSize: 13 },
  button: { backgroundColor: '#FDB515', borderRadius: 6, padding: 13, alignItems: 'center' },
  buttonText: { color: '#000000', fontWeight: '700' },
  link: { color: '#0956A8', fontWeight: '600' },
});
