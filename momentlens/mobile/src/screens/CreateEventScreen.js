import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { useAuth } from '../AuthContext';
import { request } from '../api';
import { Button, ErrorText, Field, styles, colors } from '../ui';

// V1-03: Admin creates an event. The venue is optional; guest uploads can use the QR code alone.
export default function CreateEventScreen({ navigation }) {
  const { token } = useAuth();
  const [name, setName] = useState('');
  const [approval, setApproval] = useState('manual');
  const [radius, setRadius] = useState('150');
  const [venue, setVenue] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const useCurrentLocation = async () => {
    setError('');
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setError('Allow location access to set the venue, or skip this and use the QR code instead.');
      return;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setVenue({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      const event = await request('/api/events', {
        method: 'POST',
        token,
        body: {
          name,
          approval,
          venue: venue ? { ...venue, radiusM: Number(radius) } : null,
        },
      });
      navigation.replace('EventDetail', { eventId: event.id });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const choice = (value, label) => (
    <View style={{ flex: 1 }}>
      <Button title={label} variant={approval === value ? 'primary' : 'secondary'} onPress={() => setApproval(value)} />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Field placeholder="Event name, e.g. Ali and Sara's Wedding" value={name} onChangeText={setName} />

      <Text style={styles.h2}>How are new members approved?</Text>
      <View style={styles.row}>
        {choice('manual', 'Admin approves')}
        {choice('auto', 'Auto-approve')}
      </View>

      <Text style={styles.h2}>Venue (for GPS check-in)</Text>
      <Text style={styles.muted}>
        {venue ? `Set to your current location (${venue.lat.toFixed(4)}, ${venue.lng.toFixed(4)})` : 'Not set. Guests can still verify with the QR code.'}
      </Text>
      <Button title="Use my current location as venue" variant="secondary" onPress={useCurrentLocation} />
      <Field
        placeholder="Check-in radius in metres (20 to 5000)"
        keyboardType="number-pad"
        value={radius}
        onChangeText={setRadius}
      />
      <Text style={styles.muted}>Radius is in metres.</Text>

      <ErrorText>{error}</ErrorText>
      <Button title="Create event" onPress={submit} disabled={busy || !name.trim()} />
      <Text style={[styles.muted, { color: colors.muted }]}>You can add sub-events and invitations after creating the event.</Text>
    </ScrollView>
  );
}
