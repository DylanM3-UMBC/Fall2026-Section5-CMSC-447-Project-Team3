import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ImageStyle, ScrollView, StyleSheet, Text, TextStyle, TouchableOpacity, useWindowDimensions, View, ViewStyle } from 'react-native';
import { showImagePicker } from '../../../components/imageProfilePicker';
import ProfileMenu from "../../../components/ProfileMenu";
import WeeklyTaskChart from '../../../components/weeklyTaskChart';
import { useUser } from '../../../hooks/useUser';
import { authenticatedFetch } from '../../lib/api';

type DashboardProject = {
  project_id: number;
  project_name: string;
  sheet_count: number;
  task_count: number;
  is_owner: boolean;
};

interface DashboardStyles {
  screenContainer: ViewStyle;
  stickyHeaderWrapper: ViewStyle;
  topNavbar: ViewStyle;
  innerNavbar: ViewStyle;
  mainScroll: ViewStyle;
  scrollContent: ViewStyle;
  centerLayoutWrapper: ViewStyle;
  heroSection: ViewStyle;
  gridRow: ViewStyle;
  leftProjectColumn: ViewStyle;
  rightGroupsColumn: ViewStyle;
  sidebarContainer: ViewStyle;
  groupCardItem: ViewStyle;
  TaskSummaryButton: ViewStyle
  profilebannerBox: ViewStyle
  scrollBoxWrapper: ViewStyle
  tabBar: ViewStyle
  tabButton: ViewStyle
  activeTabButton: ViewStyle
  createProjectButton: ViewStyle;
  imageContainer: ViewStyle;
  placeholderImage: ViewStyle;  
  editBadge: ViewStyle;
  chartCardContainer: ViewStyle;
  projectList: ViewStyle;
  projectRow: ViewStyle;
  projectRowName: TextStyle;
  projectRowMeta: TextStyle;
  projectRowArrow: TextStyle;
  navLinks: ViewStyle;
  navItem: ViewStyle;

  navLogo: ImageStyle;
  navLogoButton: ViewStyle;
  navLinksContent: ViewStyle;
  profileBannerImage: ImageStyle
  profileImage: ImageStyle;   

  
  profileName: TextStyle;
  sectionTitleProjects: TextStyle
  sectionTitle: TextStyle;
  TaskSummaryText: TextStyle
  groupCardText: TextStyle;
  tabText: TextStyle
  activeTabText: TextStyle
  placeholderText_Project: TextStyle
  createProjectText: TextStyle;
  placeholderText: TextStyle;
  editText: TextStyle;
  navText: TextStyle;
}

const myWeeklyTasks = [
  { day: 'Mon', tasks: 0 },
  { day: 'Tue', tasks: 0 },
  { day: 'Wed', tasks: 0 },
  { day: 'Thu', tasks: 0 },
  { day: 'Fri', tasks: 0 },
  { day: 'Sat', tasks: 0 },
  { day: 'Sun', tasks: 0 },
];

const NAV_ITEMS = [
  { label: 'Dashboard', route: '/' },
  { label: 'My Projects', route: '/my_projects_page' },
  { label: 'Task Summary Reports', route: '/my_task_summary' },
] as const;

const SIDEBAR_DATA = [
  { title: 'UMBC Campus', icon: '🎓' },
  { title: 'Security', icon: '🛡️' },
  { title: 'Alerts', icon: '📢' },
  { title: 'Events', icon: '📅' },
];

export default function Index() {
  const { user, name } = useUser();

  const router = useRouter();
  const [activeTab, setActiveTab] = useState('Your Projects');
  const [projects, setProjects] = useState<DashboardProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    setProjectsLoading(true);
    setProjectsError('');
    const loadProjects = async () => {
      try {
        const response = await authenticatedFetch('/projects');
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load projects.');
        if (active) setProjects(data.projects);
      } catch (error) {
        if (active) setProjectsError(error instanceof Error ? error.message : 'Could not load projects.');
      } finally {
        if (active) setProjectsLoading(false);
      }
    };
    void loadProjects();
    return () => { active = false; };
  }, []));

  const visibleProjects = projects.filter((project) =>
    activeTab === 'Your Projects' ? project.is_owner : !project.is_owner
  );

  // getHours() always returns 0-23 regardless of 12h/24h phone settings, 0 to 11 = AM | 12 to 23 = PM
  const isPM = currentTime.getHours() >= 12;
  
  
  // 1. All hook dependencies execute unconditionally at the top level
  const { width } = useWindowDimensions(); 
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  // 2. Generate styles safely
  const styles = createStyles(width);
  
  return (
    <View style={styles.screenContainer}>
      {!hasHydrated ? (
        // Render a basic layout shell matching the server tree size
        <View style={{ flex: 1, backgroundColor: '#fff' }} />
      ) : (
        <>
          {/* 1. STICKY MOUNT LAYER: Keeps header pinned at the top naturally */}
          <View style={styles.stickyHeaderWrapper}>
            <View style={styles.topNavbar}>
              <View style={styles.innerNavbar}>
                <Link href="/" asChild>
                  <TouchableOpacity style={styles.navLogoButton} accessibilityLabel="Go to dashboard">
                    <Image
                      source={require("../../../assets/images/myumbclogo.png")}
                      style={styles.navLogo}
                    />
                  </TouchableOpacity>
                </Link>

                <ScrollView
                  horizontal
                  style={styles.navLinks}
                  contentContainerStyle={styles.navLinksContent}
                  showsHorizontalScrollIndicator={false}
                >
                  {NAV_ITEMS.map((item) => (
                    <Link key={item.label} href={item.route} asChild>
                      <TouchableOpacity>
                        <Text style={styles.navText}>{item.label}</Text>
                      </TouchableOpacity>
                    </Link>
                  ))}
                </ScrollView>
                <View style={styles.navItem}>
                  <ProfileMenu avatarUri={profileImage} />
                </View>
                
              </View>
            </View>
          </View>

          {/* 2. MAIN SCROLL CONTAINER */}
          <ScrollView 
            style={styles.mainScroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={true}
            persistentScrollbar={true}
          >
            <View style={styles.centerLayoutWrapper}>
              
              {/* UPPER ZONE: Events & Dates */}
              <View style={styles.heroSection}>
                <View style={styles.profilebannerBox}>
                  <Image source={
                    isPM
                      ? require('../../../assets/images/umbc_night_book.png') // Shown from 12:00 PM to 11:59 PM
                      : require("../../../assets/images/umbc_day_sign.png")   // Shown from 12:00 AM to 11:59 AM 
                    } 
                    style={styles.profileBannerImage}
                  />
                </View>

                <TouchableOpacity style={styles.imageContainer} onPress={() => showImagePicker(setProfileImage)}>
                  {profileImage ? (<Image source={{uri: profileImage}} style={styles.profileImage} />) : ( 
                    <View style={styles.placeholderImage}>
                      <Text style={styles.placeholderText}>+</Text>
                    </View>
                  )} 
                  
                  <View style={styles.editBadge}>
                    <Text style={styles.editText}>Edit</Text>
                  </View>
                </TouchableOpacity>

                <Text style={styles.profileName}>{name}</Text>
              </View>

              {/* LOWER ZONE: 2-Column Side-by-Side Content Grid */}
              <View style={styles.gridRow}>
                
                {/* LOWER LEFT: Project Feed Section */}
                <View style={styles.leftProjectColumn}>
                  <Text style={styles.sectionTitleProjects}>My Projects</Text>
                                   
                  <View style={styles.tabBar}>
                    <TouchableOpacity 
                      onPress={() => setActiveTab('Your Projects')}
                      style={[styles.tabButton, activeTab === 'Your Projects' && styles.activeTabButton]}
                    >
                      <Text style={[styles.tabText, activeTab === 'Your Projects' && styles.activeTabText]}>
                        Your Projects
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      onPress={() => setActiveTab('Shared Projects')}
                      style={[styles.tabButton, activeTab === 'Shared Projects' && styles.activeTabButton]}
                    >
                      <Text style={[styles.tabText, activeTab === 'Shared Projects' && styles.activeTabText]}>
                        Shared Projects
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {activeTab === 'Your Projects' && (
                    <View style={styles.chartCardContainer}>
                      <WeeklyTaskChart
                        data={myWeeklyTasks}
                        height={240}
                        lineColor="#F8B125" //10B981
                        pointColor="#000000"
                      />
                    </View>
                  )}
                  <View style={styles.projectList}>
                    {projectsLoading ? (
                      <ActivityIndicator color="#F8B125" />
                    ) : projectsError ? (
                      <Text style={styles.placeholderText_Project}>{projectsError}</Text>
                    ) : visibleProjects.length === 0 ? (
                      <Text style={styles.placeholderText_Project}>
                        {activeTab === 'Your Projects' ? 'No projects yet.' : 'No projects shared with you yet.'}
                      </Text>
                    ) : (
                      visibleProjects.map((project) => (
                        <TouchableOpacity
                          key={project.project_id}
                          style={styles.projectRow}
                          onPress={() => router.push({
                            pathname: '/my_projects_page',
                            params: { projectId: String(project.project_id) },
                          })}
                        >
                          <View>
                            <Text style={styles.projectRowName}>{project.project_name}</Text>
                            <Text style={styles.projectRowMeta}>
                              {project.sheet_count} sheet(s) • {project.task_count} task(s)
                            </Text>
                          </View>
                          <Text style={styles.projectRowArrow}>›</Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                </View>

                
                {/* LOWER RIGHT: Sidebar Layout */}
                <View style={styles.rightGroupsColumn}>
                  {/* FIRST MODULE: Upper Task Summary Groups */}
                  <View style={styles.sidebarContainer}>
                    <Text style={styles.sectionTitle}>Task Summary Reports</Text>
                    <TouchableOpacity style={styles.TaskSummaryButton} onPress={() => router.push("/my_task_summary")}>
                      <Text style={styles.TaskSummaryText}>0 Reports</Text>
                    </TouchableOpacity>
                  </View>
                  {/* SECOND MODULE: Notifications Groups underneath */}
                  <View style={styles.sidebarContainer}>
                    <Text style={styles.sectionTitle}>Recent</Text>
                    <View style={styles.scrollBoxWrapper}>
                      {/* Clean, error-free alternative to FlatList that uses your exact dynamic properties */}
                      <ScrollView 
                        nestedScrollEnabled={true} 
                        showsVerticalScrollIndicator={true}
                      >
                        {SIDEBAR_DATA.map((singleItem, index) => (
                          <View key={index}>
                            {/* This acts exactly like your renderItem body, passing down your item object parameter natively */}
                            <View style={styles.groupCardItem}>
                              <Text style={styles.groupCardText}>
                                {singleItem.icon}  {singleItem.title}
                              </Text>
                            </View>
                          </View>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const createStyles = (width: number): DashboardStyles => {
  const isWebWide = width > 1200;
  const contentWidth = isWebWide ? 1160 : width * 0.95;

  return StyleSheet.create({
    screenContainer: {
      flex: 1,
      backgroundColor: '#fff',
    },
    stickyHeaderWrapper: {
      position: 'absolute',
      top: 0,
      zIndex: 100,
      width: '100%',
    },
    topNavbar: {
      width: '100%',
      height: 56,
      backgroundColor: '#000',
      borderBottomWidth: 4,
      borderBottomColor: '#F8B125', 
      justifyContent: 'center',
      alignItems: 'center',
    },
    innerNavbar: {
      width: contentWidth,
      height: 52,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 15,
    },
    scrollBoxWrapper: {
      height: 210, 
      width: '100%',
      backgroundColor: '#fff',
      borderRadius: 8,
    },
    navLogo: {
      width: 136,
      height: 48,
      resizeMode: 'contain',
    },
    navLogoButton: {
      width: 136,
      height: 52,
      justifyContent: 'center',
    },
    mainScroll: {
      flex: 1,
    },
    scrollContent: {
      alignItems: 'center',
      paddingBottom: 60,
    },
    centerLayoutWrapper: {
      width: contentWidth,
      paddingTop: 24, 
      borderWidth: 0,
    },
    heroSection: {
      width: '100%',
      bottom: 30,
      marginBottom: 12,
      paddingHorizontal: 15,
      borderWidth: 0,
    },
    profilebannerBox:{
      position: "relative",
      width: "100%",
      aspectRatio: 3.5, // Controls the exact banner shape
      top: 0,
      borderWidth: 3,
      borderColor: "transparent",
      borderRadius: 12,
      overflow: "hidden",
    },
    profileBannerImage: {
      width: "100%",
      height: "100%",       // Matches the exact height of profilebannerBox
      resizeMode: "cover",  // Fills edge-to-edge with zero white bars
    },
    profileName: {
      fontSize: 30,
      fontWeight: 'bold',
      color: '#000', 
      marginBottom: 0,
      marginLeft: 140,
    },
    gridRow: {
      width: '100%',
      flexDirection: 'row', 
      paddingHorizontal: 15,
    },
    leftProjectColumn: {
      flex: 7.2, 
      paddingRight: 24,
      borderWidth: 0,
    },
    rightGroupsColumn: {
      flex: 2.8, 
      flexDirection: 'column', // Stacks the modules vertically below each other
    },
    sidebarContainer: {
      width: '100%',
      marginBottom: 32, // Spacing gap separating the top widget block from the bottom widget block
    },
    sectionTitleProjects: {
      fontSize: 30,
      top: -12.2,
      fontWeight: 'bold',
      color: '#333',
      marginBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: '#E0E0E0',
      paddingBottom: 8,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: '#333',
      marginBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: '#E0E0E0',
      paddingBottom: 8,
    },
    TaskSummaryButton: {
      alignSelf: 'center',       
    },
    TaskSummaryText: {
      fontSize: 14,
      color: '#ff0000',
      fontWeight: '500',
      
    },
    groupCardItem: {
      width: '100%',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: '#F9F9F9',
      borderRadius: 6,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: "#000", //'#EAEAEA'
    },
    groupCardText: {
      fontSize: 14,
      color: '#444',
      fontWeight: '500',
    },
    tabBar: {  // Start of Tab bar For Project Container
      position: "absolute",
      top: "0%",
      left: "25%",

      flexDirection: 'row',
      marginBottom: 16,
      gap: 24,
    },
    tabButton: {
      paddingBottom: 8,
      borderBottomWidth: 3,
      borderBottomColor: 'transparent', // Invisible line when inactive
    },
    activeTabButton: {
      borderBottomColor: '#fdb515', // Solid black line indicator when active
    },
    tabText: {
      fontSize: 16,
      fontWeight: '600',
      color: '#9e9e9e', // Faded gray for inactive text
    },
    activeTabText: {
      color: '#000000', // Bold black text for active state
    },
    placeholderText_Project: {
      flex: 1,
      margin: "26%",
      alignItems: 'center',
      justifyContent: "center",
      textAlign: 'center',
      marginTop: "28%",
      color: '#333',
      fontSize: 14,
    },
    textLinkSpacing: {
      marginBottom: 12, 
      alignSelf: 'flex-start', 
    },
    createProjectButton: {
      alignSelf: 'flex-end', 
      padding: 8,
      paddingHorizontal: 20,
      paddingVertical: 6,
      marginBottom:0,
      marginTop: -70,
      borderRadius: 6,
      borderColor: "#10B981",
      borderWidth: 3,           
    },
    createProjectText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#10B981',             
    },
    imageContainer: {
      marginBottom: 32,
      position: "absolute",
      bottom: -30,
      left: 10,
      zIndex: 10,
    },
    profileImage: {
      right: 0,
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: "#f5f5f5",
    },
    placeholderImage: {
      right: 0,
      width: 120,
      height: 120,
      backgroundColor: "#f5f5f5",
      borderRadius: 60,
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
      borderWidth: 2,
      borderColor: "#e0e0e0",
      borderStyle: "solid"
    },
    placeholderText: {
      fontSize: 48,
      color: "#999",
    },
    editBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      backgroundColor: "#000",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    editText: {
      color: "#fff",
      fontSize: 12,
      fontWeight: "600",
    },
    chartCardContainer: {
      width: '100%',
      backgroundColor: "transparent",
      borderColor: "#d7d9dd",
      borderStyle: "solid",
      borderWidth: 1,
      borderRadius: 3,
      boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.3)',
    },
    projectList: {
      marginTop: 16,
      gap: 8,
    },
    projectRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: '#d7d9dd',
      borderRadius: 6,
      backgroundColor: '#fff',
    },
    projectRowName: {
      color: '#222',
      fontSize: 16,
      fontWeight: '600',
    },
    projectRowMeta: {
      color: '#666',
      fontSize: 13,
      marginTop: 4,
    },
    projectRowArrow: {
      color: '#666',
      fontSize: 24,
    },
    navLinks: {
      flex: 1,
      marginLeft: 18,
      marginRight: 16,
    },
    navLinksContent: {
      flexDirection: 'row',
      gap: 24,
      alignItems: 'center',
      paddingRight: 4,
    },
    navText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '500',
    },
    navItem: {
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
};
