import { authenticatedFetch } from '@/lib/api';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type UserResult = {
  id: number;
  first_name: string;
  last_name: string;
};

type ShareProjectModalProps = {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectTitle?: string;
};

export default function ShareProjectModal({
  visible,
  onClose,
  projectId,
  projectTitle = 'Project',
}: ShareProjectModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<UserResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    const name = searchQuery.trim();
    if (!visible || name.length < 2) {
      setResults([]);
      setSearchError('');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setSearchError('');
    const timer = setTimeout(async () => {
      try {
        const response = await authenticatedFetch(`/profiles/search?name=${encodeURIComponent(name)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not search users.');
        if (!cancelled) setResults(data.profiles);
      } catch (error) {
        if (!cancelled) {
          setResults([]);
          setSearchError(error instanceof Error ? error.message : 'Could not search users.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, visible]);

  const handleSelectUser = async (selectedUser: UserResult) => {
    if (saving) return;
    const fullName =
      [selectedUser.first_name, selectedUser.last_name].filter(Boolean).join(' ') || 'User';
    setSaving(true);
    try {
      const response = await authenticatedFetch(`/projects/${projectId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: selectedUser.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not share project.');
      const message = data.message || `${projectTitle} shared with ${fullName}`;
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Shared!', message);
      setSearchQuery('');
      setResults([]);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not share project.';
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Could Not Share', message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Share {projectTitle}</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by first or last name..."
            placeholderTextColor="#777"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Results List */}
          {searchError ? (
            <Text style={styles.emptyText}>{searchError}</Text>
          ) : loading ? (
            <ActivityIndicator size="small" color="#FDB515" style={{ marginVertical: 20 }} />
          ) : (
            <FlatList
              data={results}
              keyExtractor={(item) => item.id.toString()}
              style={styles.list}
              ListEmptyComponent={
                searchQuery.length >= 2 ? (
                  <Text style={styles.emptyText}>No matching users found.</Text>
                ) : (
                  <Text style={styles.emptyText}>Type at least 2 characters to search.</Text>
                )
              }
              renderItem={({ item }) => {
                const displayName =
                  [item.first_name, item.last_name].filter(Boolean).join(' ') || 'User';

                return (
                  <View style={styles.userRow}>
                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{displayName}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.shareBtn}
                      disabled={saving}
                      onPress={() => handleSelectUser(item)}
                    >
                      <Text style={styles.shareBtnText}>Share</Text>
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    maxHeight: '75%',
    borderTopWidth: 5,
    borderTopColor: '#FDB515',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111111',
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#666666',
    padding: 4,
  },
  searchInput: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111111',
    marginBottom: 12,
  },
  list: {
    maxHeight: 280,
  },
  emptyText: {
    textAlign: 'center',
    color: '#777777',
    fontSize: 13,
    marginVertical: 20,
  },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },
  userInfo: {
    flex: 1,
    paddingRight: 10,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
  },
  shareBtn: {
    backgroundColor: '#FDB515',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
  },
  shareBtnText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 13,
  },
});
