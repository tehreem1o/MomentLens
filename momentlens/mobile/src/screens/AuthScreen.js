import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { Button, ErrorText, Field, styles, colors } from '../ui';

// V1-01: registration and login with understandable errors.
export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingTop: 80 }]}>
      <Text style={styles.title}>MomentLens</Text>
      <Text style={styles.muted}>One private album for every event.</Text>

      {mode === 'register' && <Field placeholder="Full name" value={name} onChangeText={setName} />}
      <Field
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field placeholder="Password (min. 8 characters)" secureTextEntry value={password} onChangeText={setPassword} />
      <ErrorText>{error}</ErrorText>

      <Button title={mode === 'login' ? 'Log in' : 'Create account'} onPress={submit} disabled={busy} />
      <View style={styles.row}>
        <Text style={styles.muted}>{mode === 'login' ? 'New here?' : 'Already have an account?'}</Text>
        <Text
          style={{ color: colors.primary, fontWeight: '600' }}
          onPress={() => {
            setError('');
            setMode(mode === 'login' ? 'register' : 'login');
          }}
        >
          {mode === 'login' ? 'Create an account' : 'Log in'}
        </Text>
      </View>
    </ScrollView>
  );
}
