import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as ExpoLinking from 'expo-linking';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  EmailPasswordSignInSchema,
  PhoneOtpRequestSchema,
  PhoneOtpVerificationSchema,
} from '@maramaralu/domain';

import { Button, LanguageSelector, TextInputField } from '../src/components/ui';
import { useAuth } from '../src/auth/auth-provider';
import { colors, spacing, typography } from '../src/theme/tokens';

type SignInMode = 'phone' | 'email';

export default function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { client, error: configurationError, refresh } = useAuth();
  const [mode, setMode] = useState<SignInMode>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendPhoneCode() {
    setError(null);
    setMessage(null);
    const parsed = PhoneOtpRequestSchema.safeParse({ phoneNumber });
    if (!parsed.success) {
      setError(t('validation.phoneNumber'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: requestError } = await client.auth.signInWithOtp({
        phone: parsed.data.phoneNumber,
        options: { shouldCreateUser: true },
      });
      if (requestError) throw requestError;
      setCodeSent(true);
      setMessage(t('auth.codeSent'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function verifyPhoneCode() {
    setError(null);
    const parsed = PhoneOtpVerificationSchema.safeParse({
      phoneNumber,
      token: verificationCode,
    });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: verifyError } = await client.auth.verifyOtp({
        phone: parsed.data.phoneNumber,
        token: parsed.data.token,
        type: 'sms',
      });
      if (verifyError) throw verifyError;
      await refresh();
      router.replace('/onboarding');
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithEmail() {
    setError(null);
    const parsed = EmailPasswordSignInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: signInError } = await client.auth.signInWithPassword(parsed.data);
      if (signInError) throw signInError;
      await refresh();
      router.replace('/onboarding');
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  async function recoverPassword() {
    setError(null);
    const parsedEmail = EmailPasswordSignInSchema.shape.email.safeParse(email);
    if (!parsedEmail.success) {
      setError(t('validation.required'));
      return;
    }
    if (!client) {
      setError(configurationError ?? t('validation.generic'));
      return;
    }

    setBusy(true);
    try {
      const { error: recoveryError } = await client.auth.resetPasswordForEmail(parsedEmail.data, {
        redirectTo: ExpoLinking.createURL('update-password'),
      });
      if (recoveryError) throw recoveryError;
      setRecoverySent(true);
      setMessage(t('auth.recoverySent'));
    } catch (recoveryError) {
      setError(recoveryError instanceof Error ? recoveryError.message : t('validation.generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={styles.content}>
        <Text style={styles.brand}>{t('app.welcome')}</Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('auth.title')}
        </Text>
        <Text style={styles.description}>{t('auth.inviteOnly')}</Text>
        <LanguageSelector />
        <View style={styles.row}>
          <Button
            label={t('auth.customerSignIn')}
            variant={mode === 'phone' ? 'primary' : 'secondary'}
            onPress={() => {
              setMode('phone');
              setError(null);
              setMessage(null);
            }}
          />
          <Button
            label={t('auth.staffSignIn')}
            variant={mode === 'email' ? 'primary' : 'secondary'}
            onPress={() => {
              setMode('email');
              setError(null);
              setMessage(null);
            }}
          />
        </View>
        {mode === 'phone' ? (
          <View style={styles.form}>
            <TextInputField
              label={t('fields.phoneNumber')}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
            />
            {codeSent ? (
              <TextInputField
                label={t('auth.verificationCode')}
                value={verificationCode}
                onChangeText={setVerificationCode}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
              />
            ) : null}
            <Button
              label={codeSent ? t('auth.verifyCode') : t('auth.sendCode')}
              disabled={busy}
              onPress={() => void (codeSent ? verifyPhoneCode() : sendPhoneCode())}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <TextInputField
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            {!recoverySent ? (
              <TextInputField
                label={t('auth.password')}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="current-password"
                textContentType="password"
              />
            ) : null}
            <Button
              label={t('auth.signIn')}
              disabled={busy || recoverySent}
              onPress={() => void signInWithEmail()}
            />
            <Button
              label={t('auth.recoverPassword')}
              variant="secondary"
              disabled={busy}
              onPress={() => void recoverPassword()}
            />
          </View>
        )}
        {message ? (
          <Text accessibilityLiveRegion="polite" style={styles.success}>
            {message}
          </Text>
        ) : null}
        {busy ? <Text accessibilityLiveRegion="polite">{t('auth.loading')}</Text> : null}
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {configurationError && !client ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {configurationError}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  brand: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  heading: {
    color: colors.text,
    fontSize: typography.heading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  form: {
    gap: spacing.md,
  },
  success: {
    color: colors.primaryStrong,
    fontSize: typography.body,
    fontWeight: '700',
  },
  error: {
    color: colors.danger,
    fontSize: typography.body,
    fontWeight: '700',
  },
});
