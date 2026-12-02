import { supabase } from '@/lib/supabase'; // Adjust path to match your project
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type UserResult = {
  id: number;
  created_on: string;
  first_name: string;
  last_name: string;
  user_record: string;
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

  // 1. Search by first_name or last_name in your profile table
  const handleSearch = async (text: string) => {
    setSearchQuery(text);

    if (text.trim().length < 2) {
      setResults([]);
      return;
    }

    setLoading(true);
    // Double-check whether your Supabase table is named 'profile' or 'profiles'
    const { data, error } = await supabase
      .from('profile')
      .select('id, created_on, first_name, last_name, user_record')
      .or(`first_name.ilike.%${text}%,last_name.ilike.%${text}%`)
      .limit(10);

    if (error) {
      console.error('Search error:', error.message);
    } else {
      setResults(data || []);
    }
    setLoading(false);
  };

  // 2. Share the project using the selected user's UUID (user_record)
  const handleSelectUser = async (selectedUser: UserResult) => {
    const fullName =
      [selectedUser.first_name, selectedUser.last_name].filter(Boolean).join(' ') || 'User';

    // Replace 'project_members' and column names with your team's project-sharing table
    const { error } = await supabase.from('project').insert({
      project_id: projectId,
      user_id: selectedUser.user_record,
    });

    if (error) {
      Alert.alert('Could Not Share', error.message);
    } else {
      Alert.alert('Shared!', `${projectTitle} shared with ${fullName}`);
      setSearchQuery('');
      setResults([]);
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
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
            onChangeText={handleSearch}
            placeholder="Search by first or last name..."
            placeholderTextColor="#777"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Results List */}
          {loading ? (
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
