import React, { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { useAuth } from '../AuthContext';
import { request } from '../api';
import { Button, ErrorText, Field, styles } from '../ui';

// V1-05: join with a role-specific invitation code. The code decides the role, not the user.
export default function JoinEventScreen({ navigation }) {
  const { token } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const join = async () => {
    setError('');
    setBusy(true);
    try {
      const result = await request('/api/join', { method: 'POST', token, body: { code } });
      if (result.myStatus === 'pending') {
        Alert.alert('Request sent', 'The Admin must approve your request before you can see the event.');
      }
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.text}>Enter the invitation code you received. Guest and Photographer codes are different.</Text>
      <Field
        placeholder="Invitation code"
        autoCapitalize="characters"
        autoCorrect={false}
        value={code}
        onChangeText={setCode}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Join event" onPress={join} disabled={busy || !code.trim()} />
    </ScrollView>
  );
}
