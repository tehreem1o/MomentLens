import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../AuthContext';
import { imageSource, photoForm, request } from '../api';
import { Button, ErrorText, Field, styles, colors } from '../ui';

// V1-10: profile information, profile photo, and event-scoped reference photos.
export default function ProfileScreen() {
  const { token, user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [guestEvents, setGuestEvents] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    request('/api/events', { token })
      .then((list) => setGuestEvents(list.filter((e) => e.myRole === 'guest' && e.myStatus === 'approved')))
      .catch((e) => setError(e.message));
  }, [token]);

  const saveName = async () => {
    try {
      updateUser(await request('/api/me', { method: 'PATCH', token, body: { name } }));
      setMessage('Name saved.');
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  const changeProfilePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    const a = result.assets[0];
    try {
      const updated = await request('/api/me/photo', {
        method: 'POST',
        token,
        form: photoForm({ uri: a.uri, name: a.fileName, mimeType: a.mimeType }),
      });
      updateUser(updated);
      setMessage('Profile photo updated.');
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.h2}>Profile</Text>
        <Field value={name} onChangeText={setName} placeholder="Your name" />
        <Button title="Save name" variant="secondary" onPress={saveName} disabled={!name.trim()} />
        {user?.hasProfilePhoto && (
          <Image source={imageSource('/api/me/photo', token)} style={{ width: 96, height: 96, borderRadius: 48, alignSelf: 'center' }} />
        )}
        <Button title="Change profile photo" variant="secondary" onPress={changeProfilePhoto} />
      </View>

      <Text style={styles.h2}>Reference photos</Text>
      <Text style={styles.muted}>
        These are kept per event and are never used for matching across events.
      </Text>
      {guestEvents.length === 0 && (
        <Text style={styles.muted}>Reference photos are added for events where you are an approved Guest.</Text>
      )}
      {guestEvents.map((event) => (
        <ReferenceSection key={event.id} eventId={event.id} eventName={event.name} token={token} />
      ))}

      <ErrorText>{error}</ErrorText>
      {message ? <Text style={styles.muted}>{message}</Text> : null}
      <Text style={[styles.muted, { color: colors.muted }]}>
        Replace a reference photo by deleting it and adding a new one.
      </Text>
    </ScrollView>
  );
}

function ReferenceSection({ eventId, eventName, token }) {
  const [refs, setRefs] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    request(`/api/events/${eventId}/reference-photos`, { token })
      .then(setRefs)
      .catch((e) => setError(e.message));
  }, [eventId, token]);

  useEffect(() => { load(); }, [load]);

  const add = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled) return;
    const a = result.assets[0];
    try {
      await request(`/api/events/${eventId}/reference-photos`, {
        method: 'POST',
        token,
        form: photoForm({ uri: a.uri, name: a.fileName, mimeType: a.mimeType }),
      });
      setError('');
      load();
    } catch (e) {
      Alert.alert('Could not add photo', e.message);
    }
  };

  const remove = async (ref) => {
    try {
      await request(`/api/reference-photos/${ref.id}`, { method: 'DELETE', token });
      load();
    } catch (e) {
      Alert.alert('Could not delete photo', e.message);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.h2}>{eventName} ({refs.length} saved)</Text>
      <View style={styles.row}>
        {refs.map((r) => (
          <View key={r.id} style={{ gap: 4 }}>
            <Image source={imageSource(`/api/reference-photos/${r.id}/file`, token)} style={{ width: 90, height: 90, borderRadius: 8 }} />
            <Button title="Delete" variant="danger" onPress={() => remove(r)} />
          </View>
        ))}
      </View>
      <Button title="Add reference photo" variant="secondary" onPress={add} />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}
