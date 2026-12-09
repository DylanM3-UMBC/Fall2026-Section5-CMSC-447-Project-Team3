import { Link } from 'expo-router';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import ProfileMenu from './ProfileMenu';

const NAV_ITEMS = [
  { label: 'Dashboard', route: '/' },
  { label: 'My Projects', route: '/my_projects_page' },
  { label: 'Task Summary Reports', route: '/my_task_summary' },
] as const;

export default function AppHeader({ avatarUri, onProjectsPress }: {
  avatarUri?: string | null;
  onProjectsPress?: () => void;
}) {
  const { width } = useWindowDimensions();
  const contentWidth = width > 1200 ? 1160 : width * 0.95;

  return (
    <View style={styles.header}>
      <View style={[styles.inner, { width: contentWidth }]}>
        <Link href="/" asChild>
          <TouchableOpacity style={styles.logoButton} accessibilityLabel="Go to dashboard">
            <Image source={require('../assets/images/myumbclogo.png')} style={styles.logo} />
          </TouchableOpacity>
        </Link>

        <ScrollView
          horizontal
          style={styles.links}
          contentContainerStyle={styles.linksContent}
          showsHorizontalScrollIndicator={false}
        >
          {NAV_ITEMS.map((item) => {
            const button = (
              <TouchableOpacity onPress={item.route === '/my_projects_page' ? onProjectsPress : undefined}>
                <Text style={styles.linkText}>{item.label}</Text>
              </TouchableOpacity>
            );
            return item.route === '/my_projects_page' && onProjectsPress
              ? <View key={item.label}>{button}</View>
              : <Link key={item.label} href={item.route} asChild>{button}</Link>;
          })}
        </ScrollView>

        <ProfileMenu avatarUri={avatarUri} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
    height: 56,
    backgroundColor: '#000',
    borderBottomWidth: 4,
    borderBottomColor: '#F8B125',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  logoButton: {
    width: 136,
    height: 52,
    justifyContent: 'center',
  },
  logo: {
    width: 136,
    height: 48,
    resizeMode: 'contain',
  },
  links: {
    flex: 1,
    marginLeft: 18,
    marginRight: 16,
  },
  linksContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    paddingRight: 4,
  },
  linkText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
});
