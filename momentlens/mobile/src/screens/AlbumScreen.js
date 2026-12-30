import React, { useCallback, useState } from 'react';
import { Alert, Dimensions, Image, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../AuthContext';
import { imageSource, request } from '../api';
import { Button, ErrorText, styles, colors } from '../ui';

const COLUMNS = 3;
const THUMB = (Dimensions.get('window').width - 32 - (COLUMNS - 1) * 4) / COLUMNS;

// Rows of photos, grouped by sub-event (V1-03 structure, V1-09 browsing).
function rowsOf(list) {
  const rows = [];
  for (let i = 0; i < list.length; i += COLUMNS) rows.push(list.slice(i, i + COLUMNS));
  return rows;
}

export default function AlbumScreen({ route }) {
  const { eventId } = route.params;
  const { token } = useAuth();
  const [event, setEvent] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState('');

  const isAdmin = event?.myRole === 'admin';

  const load = useCallback(async () => {
    try {
      const ev = await request(`/api/events/${eventId}`, { token });
      setEvent(ev);
      setPhotos(await request(`/api/events/${eventId}/photos`, { token }));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [eventId, token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleDoNotPublish = async (photo) => {
    try {
      await request(`/api/photos/${photo.id}`, {
        method: 'PATCH',
        token,
        body: { doNotPublish: !photo.doNotPublish },
      });
      load();
    } catch (e) {
      Alert.alert('Could not update', e.message);
    }
  };

  const groups = event
    ? [{ id: null, name: 'Main event' }, ...event.subEvents].map((s) => ({
        title: s.name,
        photos: photos.filter((p) => p.subEventId === s.id),
      }))
    : [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ErrorText>{error}</ErrorText>
      {event && (
        <Text style={styles.muted}>
          Album is {event.albumOpen ? 'open' : 'closed'}
          {isAdmin ? ' · Admin view shows all photos' : ''}
        </Text>
      )}

      {groups.map((group) =>
        group.photos.length === 0 ? null : (
          <View key={group.title} style={styles.card}>
            <Text style={styles.h2}>{group.title}</Text>
            {rowsOf(group.photos).map((row, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 4 }}>
                {row.map((p) => (
                  <View key={p.id} style={{ width: THUMB }}>
                    <Image
                      source={imageSource(`/api/photos/${p.id}/file`, token)}
                      style={{ width: THUMB, height: THUMB, borderRadius: 6, backgroundColor: colors.border }}
                    />
                    {isAdmin && (
                      <Button
                        title={p.doNotPublish ? 'DNP: on' : 'DNP: off'}
                        variant={p.doNotPublish ? 'danger' : 'secondary'}
                        onPress={() => toggleDoNotPublish(p)}
                      />
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        )
      )}

      {photos.length === 0 && !error && <Text style={styles.muted}>No photos yet.</Text>}
      <Button title="Refresh" variant="secondary" onPress={load} />
    </ScrollView>
  );
}
