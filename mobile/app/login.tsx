import React, { useState } from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../src/features/auth/AuthProvider';
import { login, errorText } from '../src/services/api';
import { Screen, Card, Field, Button, Label, styles, colors } from '../src/components/Screen';
export default function Login() {
  const { session, ready } = useAuth();
  const { changed } = useLocalSearchParams<{changed?:string}>();
  const [name, setName] = useState(''), [password, setPassword] = useState('');
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function submit() {
    if (!name.trim() || !password) { setError('Enter your username or email and password.'); return; }
    setBusy(true); setError('');
    try { await login(name.trim(), password); } catch (err) { setError(errorText(err, 'Sign in failed.')); } finally { setBusy(false); }
  }
  if (ready && session) return <Redirect href="/chat"/>;
  return <Screen><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={[styles.page, { justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
      <Text style={{ color: colors.accent, fontWeight: '800', letterSpacing: 3 }}>COMMONS</Text>
      <Text style={styles.title}>Your group workspace</Text><Label muted>Sign in to join the conversation.</Label>
      {changed==='1' && <Text accessibilityRole="alert" style={{color:colors.accent}}>Password changed. Sign in with your new password.</Text>}
      <Card><Label>Username or email</Label><Field value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} autoComplete="username"/>
        <Label>Password</Label><Field value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoComplete="current-password" onSubmitEditing={() => void submit()}/>
        <Button title={show ? 'Hide password' : 'Show password'} secondary onPress={() => setShow(!show)}/>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Button title="Sign in" busy={busy} onPress={() => void submit()}/>
      </Card>
      <Label muted>Accounts are managed by your group administrator.</Label>
    </ScrollView></KeyboardAvoidingView></Screen>;
}
