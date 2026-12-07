import { Link } from 'expo-router';
import { useState } from 'react';
import { API_URL } from '../../lib/supabase';
import {
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSendResetLink = async () => {
    if (sending) return;
    const trimmedEmail = email.trim().toLowerCase();
    setErrorMessage('');

    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          platform: Platform.OS === 'web' ? 'web' : 'native',
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not send reset link.');
      setEmail(trimmedEmail);
      setIsSubmitted(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not send reset link.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top UMBC Brand Banner */}
      <View style={styles.headerBanner}>
        <Text style={styles.logoContainer}>
          <Text style={styles.logoMy}>my</Text>
          <Text style={styles.logoUMBC}>UMBC</Text>
        </Text>
        <Text style={styles.headerSubtitle}>Account Recovery</Text>
      </View>

      {/* Main Card */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Forgot Password</Text>

        {!isSubmitted ? (
          <>
            <Text style={styles.description}>
              Enter the email address associated with your account, and we will
              send you a link to reset your password.
            </Text>

            <Text style={styles.label}>UMBC Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="username@umbc.edu"
              placeholderTextColor="#777"
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleSendResetLink}
              disabled={sending}
            >
              <Text style={styles.primaryButtonText}>{sending ? 'Sending...' : 'Send Reset Link'}</Text>
            </TouchableOpacity>
            {errorMessage ? <Text style={styles.description}>{errorMessage}</Text> : null}
          </>
        ) : (
          <View style={styles.successBox}>
            <Text style={styles.successTitle}>Check Your Inbox</Text>
            <Text style={styles.successText}>
              If an account exists for <Text style={styles.boldEmail}>{email}</Text>,
              you will receive password reset instructions shortly.
            </Text>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setIsSubmitted(false);
                setEmail('');
              }}
            >
              <Text style={styles.secondaryButtonText}>Try Another Email</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Back to Login Link */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Remembered your password? </Text>
          <Link href="/(auth)/login" asChild>
            <TouchableOpacity>
              <Text style={styles.loginLink}>Back to Sign In</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F4F4',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#000000',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderLeftWidth: 6,
    borderLeftColor: '#FDB515',
  },
  logoContainer: {
    flexDirection: 'row',
  },
  logoMy: {
    color: '#FFFFFF',
    fontSize: 24,
    fontStyle: 'italic',
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif',
  },
  logoUMBC: {
    color: '#E5A823',
    fontSize: 24,
    letterSpacing: -0.5,
    fontFamily: Platform.OS === 'ios' ? 'Times New Roman' : 'serif',
  },
  headerSubtitle: {
    color: '#CCCCCC',
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 22,
    borderWidth: 1,
    borderColor: '#E2E2E2',
    ...Platform.select({
      web: { boxShadow: '0 2px 6px rgba(0,0,0,0.05)' },
      default: { elevation: 2 },
    }),
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#FDB515',
    paddingBottom: 6,
  },
  description: {
    fontSize: 13,
    color: '#555555',
    lineHeight: 19,
    marginBottom: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111111',
  },
  primaryButton: {
    backgroundColor: '#FDB515',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryButtonText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: '#000000',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 14,
  },
  secondaryButtonText: {
    color: '#FDB515',
    fontWeight: '700',
    fontSize: 14,
  },
  successBox: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E2E2E2',
    borderLeftWidth: 4,
    borderLeftColor: '#FDB515',
    borderRadius: 6,
    padding: 14,
    marginTop: 4,
  },
  successTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 4,
  },
  successText: {
    fontSize: 13,
    color: '#444444',
    lineHeight: 19,
  },
  boldEmail: {
    fontWeight: '700',
    color: '#111111',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  footerText: {
    fontSize: 13,
    color: '#666666',
  },
  loginLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111111',
    textDecorationLine: 'underline',
  },
});
