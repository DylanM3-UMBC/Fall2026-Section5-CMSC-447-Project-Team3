import { supabase } from '@/lib/supabase';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useUser } from '../../../hooks/useUser';

export default function ProfileScreen() {
    const router = useRouter();
    // Template for the profile screen with sections for profile settings, contact information, password change, and account preferences.
    // Profile Details State
    const { user, name } = useUser();
    const [fullName, setFullName] = useState('');
    const [username, setUsername] = useState('');
    const [campusId, setCampusId] = useState('AB12345');
    const [major, setMajor] = useState('');
    const [bio, setBio] = useState('');

    // Contact Info State
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');

    useEffect(() => {
    if (name && name !== 'Your account') {
        setFullName(name);
    }
    if (user?.email) {
        setEmail(user.email);
    }
    if (user?.user_metadata) {
        setUsername(user.user_metadata.username || '');
        setMajor(user.user_metadata.major || '');
        setBio(user.user_metadata.bio || '');
        setPhone(user.user_metadata.phone || '');
    }
}, [user, name]);

    // Password Change State
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // Account Preferences State
    const [emailNotifications, setEmailNotifications] = useState(true);
    const [taskReminders, setTaskReminders] = useState(true);
    const [publicProfile, setPublicProfile] = useState(false);

    const handleSaveProfile = async () => {
        if (!username.trim()) {
            Alert.alert('Missing Username', 'Please enter a valid username.');
            return;
        }

        // Split fullName back into first_name and last_name so index.tsx stays in sync
        const nameParts = fullName.trim().split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        const { error } = await supabase.auth.updateUser({
            data: {
            first_name: firstName,
            last_name: lastName,
            username: username.trim(),
            major: major.trim(),
            bio: bio.trim(),
            phone: phone.trim(),
            },
        });

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            Alert.alert('Saved', 'Your profile and contact information have been updated.');
        }
    };


    const handleChangePassword = () => {
        if (!currentPassword || !newPassword || !confirmPassword) {
            Alert.alert('Missing Fields', 'Please fill out all password fields.');
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert('Mismatch', 'New password and confirmation do not match.');
            return;
        }
        if (newPassword.length < 8) {
            Alert.alert('Weak Password', 'Password must be at least 8 characters long.');
            return;
        }

        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        Alert.alert('Success', 'Your password has been updated.');
    };

    return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.replace('/')} accessibilityRole="button">
            <Text style={styles.backLink}>← Dashboard</Text>
        </TouchableOpacity>
        {/* Page Header */}
        <View style={styles.headerBanner}>
        <View style={styles.avatar}>
            <Text style={styles.avatarText}>
            {fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </Text>
        </View>
        <View>
            <Text style={styles.headerTitle}>{fullName}</Text>
            <Text style={styles.headerUsername}>@{username || 'username'}</Text>
            <Text style={styles.headerSubtitle}>Campus ID: {campusId}</Text>
        </View>
        </View>

        {/* Section 1: Profile Settings */}
        <View style={styles.card}>
        <Text style={styles.sectionTitle}>Profile Settings</Text>

        <Text style={styles.label}>Full Name</Text>
        <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Enter full name"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>Username</Text>
        <TextInput
            style={styles.input}
            value={username}
            onChangeText={(text) => setUsername(text.replace(/\s+/g, '').toLowerCase())}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Enter username"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>Major / Department</Text>
        <TextInput
            style={styles.input}
            value={major}
            onChangeText={setMajor}
            placeholder="e.g., Information Systems"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>Bio</Text>
        <TextInput
            style={[styles.input, styles.textArea]}
            value={bio}
            onChangeText={setBio}
            placeholder="Tell others about yourself"
            placeholderTextColor="#777"
            multiline
            numberOfLines={3}
        />
        </View>

        {/* Section 2: Contact Information */}
        <View style={styles.card}>
        <Text style={styles.sectionTitle}>Contact Information</Text>

        <Text style={styles.label}>UMBC Email</Text>
        <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="username@umbc.edu"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="(410) 555-0199"
            placeholderTextColor="#777"
        />

        <TouchableOpacity style={styles.primaryButton} onPress={handleSaveProfile}>
            <Text style={styles.primaryButtonText}>Save Profile & Contact Info</Text>
        </TouchableOpacity>
        </View>

        {/* Section 3: Change Password */}
        <View style={styles.card}>
        <Text style={styles.sectionTitle}>Change Password</Text>

        <Text style={styles.label}>Current Password</Text>
        <TextInput
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="Enter current password"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>New Password</Text>
        <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="At least 8 characters"
            placeholderTextColor="#777"
        />

        <Text style={styles.label}>Confirm New Password</Text>
        <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            placeholder="Re-enter new password"
            placeholderTextColor="#777"
        />

        <TouchableOpacity style={styles.secondaryButton} onPress={handleChangePassword}>
            <Text style={styles.secondaryButtonText}>Update Password</Text>
        </TouchableOpacity>
        </View>

        {/* Section 4: Account Preferences */}
        <View style={styles.card}>
        <Text style={styles.sectionTitle}>Preferences</Text>

        <View style={styles.switchRow}>
            <View style={styles.switchTextGroup}>
            <Text style={styles.switchTitle}>Email Notifications</Text>
            <Text style={styles.switchSubtitle}>Receive updates on project changes</Text>
            </View>
            <Switch
            value={emailNotifications}
            onValueChange={setEmailNotifications}
            trackColor={{ false: '#ccccccda', true: '#00cdb8e0' }}
            thumbColor="#009688"
            />
        </View>

        <View style={styles.switchRow}>
            <View style={styles.switchTextGroup}>
            <Text style={styles.switchTitle}>Task Reminders</Text>
            <Text style={styles.switchSubtitle}>Weekly digest of pending tasks</Text>
            </View>
            <Switch
            value={taskReminders}
            onValueChange={setTaskReminders}
            trackColor={{ false: '#ccccccda', true: '#00cdb8e0' }}
            thumbColor="#009688"
            />
        </View>

        <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
            <View style={styles.switchTextGroup}>
            <Text style={styles.switchTitle}>Public Profile</Text>
            <Text style={styles.switchSubtitle}>Allow team members to view your bio</Text>
            </View>
            <Switch
            value={publicProfile}
            onValueChange={setPublicProfile}
            trackColor={{ false: '#ccccccda', true: '#00cdb8e0' }}
            thumbColor="#009688"
            />
        </View>
        </View>
    </ScrollView>
    );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F4F4',
  },
  content: {
    padding: 20,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
  },
  backLink: {
    color: '#222',
    fontSize: 16,
    fontWeight: '600',
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000000',
    padding: 20,
    borderRadius: 10,
    borderLeftWidth: 6,
    borderLeftColor: '#FDB515',
    gap: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FDB515',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#000000',
    fontSize: 20,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  headerUsername: {
    color: '#FDB515',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 1,
  },
  headerSubtitle: {
    color: '#CCCCCC',
    fontSize: 13,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E2E2',
    ...Platform.select({
      web: { boxShadow: '0 2px 6px rgba(0,0,0,0.05)' },
      default: { elevation: 2 },
    }),
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: '#FDB515',
    paddingBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111111',
  },
  textArea: {
    minHeight: 75,
    textAlignVertical: 'top',
  },
  primaryButton: {
    backgroundColor: '#FDB515',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryButtonText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: '#000000',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 18,
    },
    secondaryButtonText: {
    color: '#FDB515',
    fontWeight: '700',
    fontSize: 14,
    },
    switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    },
    switchTextGroup: {
    flex: 1,
    paddingRight: 12,
    },
    switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111111',
    },
    switchSubtitle: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
    },
});
