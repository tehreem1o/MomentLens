import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../AuthContext';
import { request, ROLE_LABEL } from '../api';
import { Button, ErrorText, styles } from '../ui';

// Lists the events the user belongs to, with their role and approval status.
export default function EventsScreen({ navigation }) {
  const { token, user, logout } = useAuth();
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setEvents(await request('/api/events', { token }));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const open = (event) => {
    if (event.myStatus !== 'approved') {
      Alert.alert('Waiting for approval', 'The Admin has not approved your request to join yet.');
      return;
    }
    navigation.navigate('EventDetail', { eventId: event.id });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.muted}>Signed in as {user?.name}</Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}><Button title="Join with code" variant="secondary" onPress={() => navigation.navigate('Join')} /></View>
        <View style={{ flex: 1 }}><Button title="Create event" onPress={() => navigation.navigate('CreateEvent')} /></View>
      </View>
      <Button title="My profile and reference photos" variant="secondary" onPress={() => navigation.navigate('Profile')} />

      <ErrorText>{error}</ErrorText>
      {events.length === 0 && !error && (
        <Text style={styles.muted}>You have not joined any events yet. Ask an Admin for an invitation code.</Text>
      )}

      {events.map((event) => (
        <Pressable key={event.id} onPress={() => open(event)} style={styles.card}>
          <Text style={styles.h2}>{event.name}</Text>
          <Text style={styles.muted}>
            {ROLE_LABEL[event.myRole]} · {event.myStatus === 'approved' ? 'Approved' : 'Waiting for approval'}
          </Text>
        </Pressable>
      ))}

      <Button title="Log out" variant="danger" onPress={logout} />
    </ScrollView>
  );
}
