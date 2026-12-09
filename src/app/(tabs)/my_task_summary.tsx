import { useEffect, useState } from "react";
import { Link } from 'expo-router';
import { FlatList, Image, ImageStyle, ScrollView, StyleSheet, Text, TextStyle, TouchableOpacity, useWindowDimensions, View, ViewStyle } from "react-native";
import { EmptyPlaceholder, FileCard, PickerWrapper, UploadedFile } from '../../../components/pdfprojectItemComponent';
import ProfileMenu from '../../../components/ProfileMenu';


const current = new Date();
const current_day: string = current.toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',  
  year: 'numeric'
});

interface DashboardStyles {
  screenContainer: ViewStyle;
  stickyHeaderWrapper: ViewStyle;
  topNavbar: ViewStyle;
  innerNavbar: ViewStyle;
  navLogo: ImageStyle;
  mainScroll: ViewStyle;
  scrollContent: ViewStyle;
  centerLayoutWrapper: ViewStyle;
  heroSection: ViewStyle;
  dateText: TextStyle;
  gridRow: ViewStyle;
  taskSummaryReportSection: ViewStyle;
  sectionTitle: TextStyle;
  uploadTaskReportButton: ViewStyle;
  UploadTaskReportLinkButton: ViewStyle;
  UploadText: TextStyle;
  profilebannerBox: ViewStyle;
  profileBannerImage: ImageStyle;
}

export default function my_task_summary() {
  const { width } = useWindowDimensions(); 
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // getHours() always returns 0-23 regardless of 12h/24h phone settings, 0 to 11 = AM | 12 to 23 = PM
  const isPM = currentTime.getHours() >= 12;
  useEffect(() => {
      setHasHydrated(true);
    }, []);

  const styles = createStyles(width);

  const [files, setFiles] = useState<UploadedFile[]>([]);

  const addFile = (f: any) => setFiles((p) => [...p, {
    id: Math.random().toString(36).substring(2, 9),
    name: f.name || 'Unnamed PDF',
    uri: f.uri,
    size: f.size,
    uploadedAt: new Date().toLocaleTimeString(),
  }]);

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
                    <TouchableOpacity accessibilityLabel="Go to dashboard">
                      <Image
                        source={require("../../../assets/images/myumbclogo.png")}
                        style={styles.navLogo}
                      />
                    </TouchableOpacity>
                  </Link>
                  <ProfileMenu />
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
                <View style={[styles.heroSection, { left: "5%", bottom: -7 }]}>
                  <Text style={styles.dateText}>{current_day}</Text>
                </View>
                <PickerWrapper onFilePicked={addFile}>
                  {(openPicker) => (
                    <TouchableOpacity onPress={openPicker} style={styles.UploadTaskReportLinkButton}>
                      <Text style={styles.UploadText}>Upload</Text>
                    </TouchableOpacity>
                  )}
                </PickerWrapper>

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
                </View>

                {/* LOWER ZONE: 2-Column Side-by-Side Content Grid */}
                <View style={styles.gridRow}>
                  {/* LOWER LEFT: Task Summary Report Feed Section */}
                  <View style={styles.taskSummaryReportSection}>
                    <Text style={styles.sectionTitle}>My Task Summary Reports</Text>
                    <FlatList
                      data={files}
                      keyExtractor={(item) => item.id}
                      ListEmptyComponent={<EmptyPlaceholder />}
                      renderItem={({ item }) => <FileCard item={item} onDelete={(id) => setFiles((p) => p.filter(x => x.id !== id))} />}
                    />  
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
    screenContainer: {
      flex: 1,
      backgroundColor: '#fff',
    },
    stickyHeaderWrapper: {
      position: 'sticky',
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
      justifyContent: 'space-between',
      paddingHorizontal: 15,
    },
    navLogo: {
      width: 136,
      height: 48,
      resizeMode: 'contain',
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
    },
    heroSection: {
      width: '100%',
      marginBottom: 32,
      paddingHorizontal: 15,
    },
    dateText: {
      fontSize: 14,
      fontWeight: 'bold',
      color: '#007BFF', 
      marginBottom: 8,
    },
    gridRow: {
      width: '100%',
      flexDirection: 'row', 
      paddingHorizontal: 15,
    },
    taskSummaryReportSection: {
      flex: 7.2, 
      paddingRight: 24,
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


    
  
  TaskContainer: {
    top: 20,
    width: "100%",
    height: "45%",

    backgroundColor: "transparent",
    borderColor: "#d7d9dd",
    borderStyle: "solid",
    borderWidth: 1,
    borderRadius: 3,

    // Soft drop shadow styling for mobile
    boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.3)',
    elevation: 2,      

    alignItems: 'center',
    justifyContent: "center",
    paddingTop: 20,

  },
  TaskReportTitle: {
    position: "absolute",
    top: "2%",
    left: "5%",
    marginBottom: 20,
    color: "#000",
    fontSize: 33,
    fontWeight: "bold",
  },
  uploadTaskReportButton: {
    position: "absolute",
    bottom: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderWidth: 2,
    borderRadius: 0,
    borderTopColor: "#d7d9dd",
    borderBottomColor: "transparent",
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    justifyContent: "center",
    alignItems: "flex-start"
  },
  UploadTaskReportLinkButton: {
    right: "5%",
    position: 'absolute',
    backgroundColor: '#080808', //#0066CC
    maxWidth: 81,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 6,
  },
  UploadText: {
    color: '#FDB515',
    fontWeight: 'bold',
    fontSize: 13,
  },
  });
};
