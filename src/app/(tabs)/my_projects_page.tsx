import type { DocumentPickerAsset } from 'expo-document-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

import { exportSheetsToPdf } from '../../../components/project_ant_src/pdfExporter';
import PdfRenderBridge from '../../../components/project_ant_src/pdfRenderBridge';
import { splitPdfIntoSheets } from '../../../components/project_ant_src/pdfSplitter';
import SheetEditor from '../../../components/project_ant_src/SheetEditor';
import { Project, SheetFile, Stroke, TaskPin } from '../../../components/project_ant_src/types';
import { authenticatedFetch } from '../../lib/api';
import { MAX_FILE_SIZE } from '../../lib/supabase';

import ShareProjectModal from '../../../components/ShareProjectModal';
import AppHeader from '../../../components/AppHeader';

type SavedFloor = {
  floor_id: number;
  project_id: number;
  floor_plan_pdf: string;
  page_number: number;
  pdf_name: string | null;
};

function floorTitle(floor: SavedFloor, fallbackName: string): string {
  const pdfName = (floor.pdf_name || fallbackName).replace(/\.pdf$/i, '');
  return `Floor ${floor.page_number} - ${pdfName}`;
}

function matchSavedFloors(sheets: SheetFile[], floors: SavedFloor[]): SheetFile[] {
  return sheets.flatMap((sheet) => {
    const floor = floors.find((row) => row.page_number === sheet.sheetNumber);
    return floor ? [{ ...sheet, id: String(floor.floor_id), title: floorTitle(floor, 'PDF') }] : [];
  });
}

function withSheets(project: Project, sheets: SheetFile[]): Project {
  return {
    ...project,
    sheets,
    sheetCount: sheets.length,
    taskCount: sheets.reduce((count, sheet) => count + sheet.pins.length, 0),
  };
}

async function savePdfFloors(projectId: string, asset: DocumentPickerAsset): Promise<SavedFloor[]> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    if (!asset.file) throw new Error('Could not read the selected PDF.');
    form.append('pdf', asset.file, asset.name);
  } else {
    form.append('pdf', {
      uri: asset.uri,
      name: asset.name,
      type: 'application/pdf',
    } as unknown as Blob);
  }

  const response = await authenticatedFetch(`/projects/${projectId}/floors`, {
    method: 'POST',
    body: form,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not save PDF.');
  return data.floors;
}

async function loadFloorTasks(projectId: string, floorId: string): Promise<TaskPin[]> {
  const response = await authenticatedFetch(`/projects/${projectId}/floors/${floorId}/tasks`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not load tasks.');
  return data.tasks;
}

async function saveFloorTasks(projectId: string, floorId: string, tasks: TaskPin[]): Promise<TaskPin[]> {
  const response = await authenticatedFetch(`/projects/${projectId}/floors/${floorId}/tasks`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tasks }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not save tasks.');
  return data.tasks;
}

export default function my_projects_page() {
  const { projectId } = useLocalSearchParams<{ projectId?: string }>();
  const [shareProject, setShareProject] = useState<{ id: string; name: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [targetIdVar, setTargetIdVar] = useState<string>(" ");
  const [targetIDTitleVar, setTargetIDTitleVar] = useState<string>(" ");
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Level 1 State: List of all projects
  const [projects, setProjects] = useState<Project[]>(Array.of());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [isProcessingPdf, setIsProcessingPdf] = useState<boolean>(false);
  const [isDeletingSheet, setIsDeletingSheet] = useState(false);
  const [pendingMobilePdf, setPendingMobilePdf] = useState<{
    base64: string;
    baseName: string;
    asset?: DocumentPickerAsset;
    floors?: SavedFloor[];
    remaining?: SavedFloor[][];
    projectId: string;
  } | null>(null);


  // New Project Modal State
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState<boolean>(false);
  const [newProjectName, setNewProjectName] = useState<string>('');

  // Loading / Processing State
  const [isSplitting, setIsSplitting] = useState<boolean>(false);
  const [progress, setProgress] = useState<string>('');

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const activeProjectAvailable = activeProject !== null;
  const activeSheet = activeProject?.sheets.find((s) => s.id === activeSheetId) || null;
  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const queueMobileFloorPdf = async (projectId: string, groups: SavedFloor[][]) => {
    const [floors, ...remaining] = groups;
    if (!floors) {
      setIsProcessingPdf(false);
      return;
    }
    const path = `${FileSystem.cacheDirectory}floor-${Date.now()}.pdf`;
    const download = await FileSystem.downloadAsync(floors[0].floor_plan_pdf, path);
    const base64 = await FileSystem.readAsStringAsync(download.uri, { encoding: 'base64' });
    setPendingMobilePdf({ base64, baseName: floors[0].pdf_name || 'PDF', floors, remaining, projectId });
  };

  useEffect(() => {
    if (projectId) setActiveProjectId(projectId);
  }, [projectId]);

  useEffect(() => {
    if (!activeProjectId) return;
    const project = projects.find((item) => item.id === activeProjectId);
    if (!project || project.sheets.length > 0) return;
    let cancelled = false;

    const loadFloors = async () => {
      setIsSplitting(true);
      setProgress('Loading floors...');
      try {
        const response = await authenticatedFetch(`/projects/${activeProjectId}/floors`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load floors.');
        const groups = Object.values(
          (data.floors as SavedFloor[]).reduce<Record<string, SavedFloor[]>>((result, floor) => {
            (result[floor.floor_plan_pdf] ??= []).push(floor);
            return result;
          }, {}),
        );
        if (cancelled || groups.length === 0) return;

        if (Platform.OS !== 'web') {
          setIsProcessingPdf(true);
          await queueMobileFloorPdf(activeProjectId, groups);
          return;
        }

        const sheets: SheetFile[] = [];
        for (const floors of groups) {
          const rendered = await splitPdfIntoSheets(floors[0].floor_plan_pdf, floors[0].pdf_name || 'PDF.pdf');
          sheets.push(...matchSavedFloors(rendered, floors));
        }
        const sheetsWithTasks = await Promise.all(sheets.map(async (sheet) => ({
          ...sheet,
          pins: await loadFloorTasks(activeProjectId, sheet.id),
        })));
        if (!cancelled) setProjects((prev) => prev.map((item) =>
          item.id === activeProjectId ? withSheets({
            ...item,
            nextTaskNumber: Math.max(1, ...sheetsWithTasks.flatMap((sheet) => sheet.pins.map((pin) => pin.number + 1))),
          }, sheetsWithTasks) : item
        ));
      } catch (error) {
        if (!cancelled) alert(error instanceof Error ? error.message : 'Could not load floors.');
        setIsProcessingPdf(false);
      } finally {
        setIsSplitting(false);
        setProgress('');
      }
    };

    void loadFloors();
    return () => { cancelled = true; };
  }, [activeProjectId, activeProjectAvailable]);
  
  // Delete a project from the dashboard
  const handleDeleteProject = async (projectId: string, projectName: string) => {
    try {
      const response = await authenticatedFetch("/projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete project.");
      console.log(`deleted project data returned:`, JSON.stringify(data, null, 2))

      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
        setActiveSheetId(null);
      }

      setShowPreview(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not create project.');
    }
  };


  // Delete an individual split sheet from the active project
  const handleDeleteSheet = async (sheetId: string) => {
    if (!activeProject || isDeletingSheet) return;
    setIsDeletingSheet(true);
    try {
      const response = await authenticatedFetch(`/projects/${activeProject.id}/floors/${sheetId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete floor.');

      setProjects((prev) => prev.map((proj) =>
        proj.id === activeProject.id
          ? withSheets(proj, proj.sheets.filter((s) => s.id !== sheetId))
          : proj
      ));
      if (activeSheetId === sheetId) setActiveSheetId(null);
      setShowPreview(false);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not delete floor.');
    } finally {
      setIsDeletingSheet(false);
    }
  };

  // Create a brand new project card starting with nextTaskNumber = 1
  const handleCreateProject = async () => {
    if (!newProjectName.trim()) {
      alert('Enter a project name.');
      return;
    }
    try {
      const response = await authenticatedFetch("/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project_name: newProjectName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create project.");
      // console.log(`new project data returned:`, JSON.stringify(data, null, 2))

      const newProject: Project = {
        id: String(data.project.project_id),
        name: data.project.project_name,
        createdAt: new Date(data.project.created_on).toLocaleDateString(),
        sheets: Array.of(),
        sheetCount: 0,
        taskCount: 0,
        isOwner: true,
        nextTaskNumber: 1,
      };

      setProjects((prev) => [...prev, newProject]);
      setNewProjectName('');
      setIsNewProjectModalOpen(false);
      setActiveProjectId(newProject.id);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Could not create project.');
    }
  };

  // Upload & split a PDF inside the currently open project
  const handleUploadPdf = async () => {
    if (!activeProject || isSplitting || isProcessingPdf) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_FILE_SIZE) {
        throw new Error('PDF must be 10 MB or smaller.');
      }

      if (Platform.OS !== 'web') {
        setIsProcessingPdf(true);
        const base64 = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: 'base64',
        });
        const baseName = asset.name.replace(/\.pdf$/i, '');
        setPendingMobilePdf({ base64, baseName, asset, projectId: activeProject.id });
        return;
      }

      setIsSplitting(true);
      setProgress('Opening PDF...');

      const newSheets = await splitPdfIntoSheets(
        asset.uri,
        asset.name,
        (current, total) => setProgress(`Splitting page ${current} of ${total}...`)
      );

      setProgress('Saving PDF...');
      const savedFloors = await savePdfFloors(activeProject.id, asset);
      const sheetsWithIds = newSheets.map((sheet) => {
        const floor = savedFloors.find((row) => row.page_number === sheet.sheetNumber);
        if (!floor) throw new Error(`No saved floor for page ${sheet.sheetNumber}.`);
        return { ...sheet, id: String(floor.floor_id), title: floorTitle(floor, asset.name) };
      });

      setProjects((prev) =>
        prev.map((proj) =>
          proj.id === activeProject.id
            ? withSheets(proj, [...proj.sheets, ...sheetsWithIds])
            : proj
        )
      );
    } catch (error: any) {
      console.error('PDF split failed:', error);
      alert(`Error: ${error?.message || error}`);
      setIsProcessingPdf(false);
    } finally {
      setIsSplitting(false);
      setProgress('');
    }
    
  };

  // Save strokes, task pins, and updated task counter back to the active project
  const handleSaveSheetData = (
    sheetId: string,
    updatedStrokes: Stroke[],
    updatedPins: TaskPin[],
    boardWidth: number,
    boardHeight: number,
    updatedNextNumber: number
  ) => {
    if (!activeProject) return;

    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== activeProject.id) return proj;
        return withSheets({
          ...proj,
          nextTaskNumber: updatedNextNumber,
        }, proj.sheets.map((sheet) =>
            sheet.id === sheetId
              ? {
                  ...sheet,
                  strokes: updatedStrokes,
                  pins: updatedPins,
                  boardWidth,
                  boardHeight,
                }
              : sheet
          ));
      })
    );
    setActiveSheetId(null);
  };

  // Export only the currently open project's task report PDF
  const handleExportProjectPdf = async () => {
    if (!activeProject || activeProject.sheets.length === 0) return;
    try {
      setIsSplitting(true);
      setProgress('Building project task report PDF...');
      await exportSheetsToPdf(activeProject.sheets, (current, total) =>
        setProgress(`Rendering report ${current} of ${total}...`)
      );
    } catch (error: any) {
      console.error('Export failed:', error);
      alert(`Export Error: ${error?.message || error}`);
    } finally {
      setIsSplitting(false);
      setProgress('');
    }
  };

  useEffect(() => {
    const loadProjects = async () => {
      try {
        const response = await authenticatedFetch("/projects");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load projects.");

        setProjects(data.projects.map((row: any) => ({
          id: String(row.project_id),
          name: row.project_name,
          createdAt: new Date(row.created_on).toLocaleDateString(),
          sheets: [],
          sheetCount: row.sheet_count,
          taskCount: row.task_count,
          isOwner: row.is_owner,
          nextTaskNumber: 1,
        })));
        // console.log("loaded projects:", data.projects);
      } catch (error) {
        alert(error instanceof Error ? error.message : "Could not load projects.");
      }
    };

    void loadProjects();
  }, []);

  // =========================================================================
  // LEVEL 3: SHEET EDITOR (Annotate & Drop Task Pins inside Active Project)
  // =========================================================================
  if (activeProject && activeSheet) {
    return (
      <SheetEditor
        sheet={activeSheet}
        startingTaskNumber={activeProject.nextTaskNumber}
        onDeleteSheet={handleDeleteSheet}
        onPersistPins={async (nextPins) => {
          const saved = await saveFloorTasks(activeProject.id, activeSheet.id, nextPins);
          setProjects((prev) => prev.map((project) =>
            project.id === activeProject.id
              ? withSheets({
                  ...project,
                  nextTaskNumber: Math.max(project.nextTaskNumber, ...saved.map((pin) => pin.number + 1)),
                }, project.sheets.map((sheet) =>
                    sheet.id === activeSheet.id ? { ...sheet, pins: saved } : sheet
                  ))
              : project
          ));
          return saved;
        }}
        onSaveAndClose={(
          updatedStrokes,
          updatedPins,
          updatedTextNotes,
          boardWidth,
          boardHeight,
          updatedNextNumber
        ) => {
          setProjects((prev) =>
            prev.map((proj) =>
              proj.id === activeProject.id
                ? withSheets({
                    ...proj,
                    nextTaskNumber: updatedNextNumber,
                  }, proj.sheets.map((s) =>
                      s.id === activeSheet.id
                        ? {
                            ...s,
                            strokes: updatedStrokes,
                            pins: updatedPins,
                            textNotes: updatedTextNotes,
                            boardWidth,
                            boardHeight,
                          }
                        : s
                    ))
                : proj
            )
          );
          setActiveSheetId(null);
        }}
      />
    );
  }

  // =========================================================================
  // LEVEL 2: PROJECT WORKSPACE (Sheets Grid for the Selected Project)
  // =========================================================================
  if (activeProject) {
    return (
      <View style={styles.container}>
        <View style={styles.fullWidthHeader}>
          <AppHeader onProjectsPress={() => {
            setActiveSheetId(null);
            setActiveProjectId(null);
          }} />
        </View>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => {
                setActiveSheetId(null);
                setActiveProjectId(null);
              }}
            >
              <Text style={styles.backBtnText}>← All Projects</Text>
            </TouchableOpacity>
            <View>
              <Text style={styles.title}>{activeProject.name}</Text>
              <Text style={styles.subtitle}>
                {activeProject.sheets.length} sheet(s) • Next Task #
                {activeProject.nextTaskNumber}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {activeProject.sheets.length > 0 && (
              <TouchableOpacity
                style={[styles.uploadBtn, styles.exportBtn]}
                onPress={handleExportProjectPdf}
                disabled={isSplitting}
              >
                <Text style={[styles.uploadBtnText, { color: '#FDB515' }]}>Generate Task Report</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.uploadBtn}
              onPress={handleUploadPdf}
              disabled={isSplitting || isProcessingPdf}
            >
              <Text style={styles.uploadBtnText}>+ Upload PDF</Text>
            </TouchableOpacity>
          </View>

          {pendingMobilePdf && (
            <PdfRenderBridge
              key={pendingMobilePdf.floors?.[0]?.floor_plan_pdf ?? pendingMobilePdf.asset?.uri}
              pdfBase64={pendingMobilePdf.base64}
              baseName={pendingMobilePdf.baseName}
              onComplete={(renderedSheets) => {
                void (async () => {
                  try {
                    const { asset, projectId, floors, remaining } = pendingMobilePdf;
                    const savedFloors = floors ?? await savePdfFloors(projectId, asset!);
                    const sheetsWithIds = renderedSheets.map((sheet) => {
                      const floor = savedFloors.find((row) => row.page_number === sheet.sheetNumber);
                      if (!floor && floors) return null;
                      if (!floor) throw new Error(`No saved floor for page ${sheet.sheetNumber}.`);
                      return { ...sheet, id: String(floor.floor_id), title: floorTitle(floor, asset?.name || 'PDF') };
                    }).filter((sheet): sheet is SheetFile => sheet !== null);
                    const sheetsWithTasks = await Promise.all(sheetsWithIds.map(async (sheet) => ({
                      ...sheet,
                      pins: await loadFloorTasks(projectId, sheet.id),
                    })));
                    setProjects((prev) => prev.map((proj) =>
                      proj.id === projectId
                        ? withSheets({
                            ...proj,
                            nextTaskNumber: Math.max(proj.nextTaskNumber, ...sheetsWithTasks.flatMap((sheet) => sheet.pins.map((pin) => pin.number + 1))),
                          }, [...proj.sheets, ...sheetsWithTasks])
                        : proj
                    ));
                    if (remaining?.length) {
                      await queueMobileFloorPdf(projectId, remaining);
                    } else {
                      setPendingMobilePdf(null);
                      setIsProcessingPdf(false);
                    }
                  } catch (error) {
                    alert(error instanceof Error ? error.message : 'Could not save PDF.');
                    setPendingMobilePdf(null);
                    setIsProcessingPdf(false);
                  }
                })();
              }}
              onError={(errMsg) => {
                alert('Could not render PDF pages: ' + errMsg);
                setPendingMobilePdf(null);
                setIsProcessingPdf(false);
              }}
            />
         )}
        </View>

        {isSplitting && (
          <View style={styles.progressBox}>
            <ActivityIndicator size="small" color="#0066CC" />
            <Text style={styles.progressText}>{progress}</Text>
          </View>
        )}

        <ScrollView
          style={styles.mainScroll}
          contentContainerStyle={styles.sheetsScrollContent}
          showsVerticalScrollIndicator={true}
          persistentScrollbar={true}
        >
          {activeProject.sheets.length === 0 ? (
            !isSplitting ? (
              <Text style={styles.emptyText}>
                Click "+ Upload PDF" to add blueprint sheets to "{activeProject.name}".
              </Text>
            ) : null
          ) : (
            <View style={styles.sheetsGrid}>
              {activeProject.sheets.map((item) => (
                <View key={item.id} style={styles.card}>
                  <TouchableOpacity
                    onPress={() => setActiveSheetId(item.id)}
                  >
                    <Image source={{ uri: item.thumbnailUri }} style={styles.thumbnail} />
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.cardSub}>
                      {item.strokes.length > 0 || (item.pins?.length || 0) > 0
                        ? `${item.strokes.length} markup(s) • ${item.pins?.length || 0} task(s)`
                        : 'Tap to annotate'}
                    </Text>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.deleteCardBtn}
                        onPress={(e) => {
                          e.stopPropagation();
                          setTargetIdVar(item.id);
                          setTargetIDTitleVar(item.title);
                          setShowPreview(true);
                        }}
                      >
                        <Text style={styles.deleteCardBtnText}>Delete Sheet</Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        <Modal visible={showPreview} transparent animationType="fade">
          <View style={styles.modalContainer}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitleTwo}>Delete Sheets</Text>
              <Text style={styles.descriptionInput}>
                Are you sure you want to delete "{targetIDTitleVar?.length > 60 ? `${targetIDTitleVar.slice(0, 60)}...` : targetIDTitleVar}" and all its annotations?
              </Text>
              <View style={styles.modalButtonsTwo}>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => {
                  setShowPreview(false);
                  }}
                  disabled={isDeletingSheet}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.DeleteButton]}
                  onPress={() => { void handleDeleteSheet(targetIdVar); }}
                  disabled={isDeletingSheet}
                >
                  <Text style={styles.DeleteButtonText}>{isDeletingSheet ? 'Deleting...' : 'Delete'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // =========================================================================
  // LEVEL 1: PROJECTS DASHBOARD (Create & Select Project Boxes)
  // =========================================================================
  return (
    <View style={styles.dashboardContainer}>
      <AppHeader />
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
        persistentScrollbar={true}
      >
        <View style={styles.dashboardHeader}>
          <View style={styles.dashboardHeaderInner}>
            <View>
              <Text style={styles.title}>Projects ({projects.length})</Text>
              <Text style={styles.subtitle}>
                Select a project workspace or create a new one
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.uploadBtn}
                onPress={() => {
                  setNewProjectName('');
                  setIsNewProjectModalOpen(true);
                }}
              >
                <Text style={styles.uploadBtnText}>+ New Project</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
        {/* Full-Width Banner with Centered Search Bar */}
        <View style={styles.profilebannerBox}>
          <Image
            source={require('../../../assets/images/Spring_Campus16.png')}
            style={styles.profileBannerImage}
          />
          <View style={styles.bannerOverlay}>
            <View style={styles.bannerSearchContainer}>
              <Text style={styles.bannerSearchIcon}>🔍</Text>
              <TextInput
                style={styles.bannerSearchInput}
                placeholder="Search projects..."
                placeholderTextColor="#6C757D"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={styles.bannerClearText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Centered & Compact Content Container */}
        <View style={styles.centeredSection}>
          <Text style={styles.sectionHeading}>Your Projects</Text>

          {projects.length === 0 ? (
            <Text style={styles.emptyText}>
              No projects yet. Click "+ New Project" to create your first workspace!
            </Text>
          ) : filteredProjects.length === 0 ? (
            <Text style={styles.emptyText}>
              No projects match "{searchQuery}".
            </Text>
          ) : (
            <View style={styles.projectsGrid}>
              {filteredProjects.map((item) => {
                const coverThumbnail = item.sheets.at(0)?.thumbnailUri;

                return (
                  <View key={item.id} style={styles.projectCard}>
                    <TouchableOpacity onPress={() => setActiveProjectId(item.id)}>
                      {coverThumbnail ? (
                        <Image
                          source={{ uri: coverThumbnail }}
                          style={styles.projectCover}
                        />
                      ) : (
                        <View style={styles.projectPlaceholder}>
                          <Text style={styles.projectPlaceholderIcon}>📁</Text>
                          <Text style={styles.projectPlaceholderText}>
                            {item.sheetCount > 0 ? 'Open project to preview' : 'Empty Project'}
                          </Text>
                        </View>
                      )}

                      <Text style={styles.projectTitle} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.projectMeta}>
                        {item.sheetCount} sheet(s) • {item.taskCount} task(s)
                      </Text>
                      <Text style={styles.projectDate}>
                        Created {item.createdAt}
                      </Text>

                      <View style={styles.cardActions}>
                        {item.isOwner ? (
                          <>
                            <TouchableOpacity
                              style={styles.shareCardBtn}
                              onPress={(e) => {
                                e.stopPropagation();
                                setShareProject({ id: item.id, name: item.name });
                              }}
                            >
                              <Text style={styles.shareCardBtnText}>Share</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.deleteCardBtn}
                              onPress={(e) => {
                                e.stopPropagation();
                                setTargetIdVar(item.id);
                                setTargetIDTitleVar(item.name);
                                setShowPreview(true);
                              }}
                            >
                              <Text style={styles.deleteCardBtnText}>Delete</Text>
                            </TouchableOpacity>
                          </>
                        ) : (
                          <Text style={styles.projectMeta}>Shared with you</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Delete Project Confirmation Modal */}
      <Modal visible={showPreview} transparent animationType="fade">
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitleTwo}>Delete Project</Text>
            <Text style={styles.descriptionInput}>
              Are you sure you want to delete "
              {targetIDTitleVar?.length > 60
                ? `${targetIDTitleVar.slice(0, 60)}...`
                : targetIDTitleVar}
              " and all its sheets?
            </Text>
            <View style={styles.modalButtonsTwo}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowPreview(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.DeleteButton]}
                onPress={() => {
                  handleDeleteProject(targetIdVar, targetIDTitleVar);
                  setShowPreview(false);
                }}
              >
                <Text style={styles.DeleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* New Project Modal */}
      <Modal
        visible={isNewProjectModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsNewProjectModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create New Project</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Project name (e.g., Building A Renovation)"
              placeholderTextColor="#868E96"
              value={newProjectName}
              onChangeText={setNewProjectName}
              autoFocus
              onSubmitEditing={handleCreateProject}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setIsNewProjectModalOpen(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleCreateProject}
              >
                <Text style={styles.modalSaveText}>Create Project</Text>
              </TouchableOpacity>
            </View>
            
          </View>
        </View>
      </Modal>
      <ShareProjectModal
        visible={shareProject !== null}
        onClose={() => setShareProject(null)}
        projectId={shareProject?.id ?? ''}
        projectTitle={shareProject?.name ?? 'Project'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  dashboardContainer: {
    flex: 1,
    backgroundColor: '#F4F6F8',
  },
  dashboardHeader: {
    width: '100%',
    backgroundColor: 'transparent',
    paddingVertical: 12,
  },
  dashboardHeaderInner: {
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    bottom: 3
  },
  mainScroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    paddingBottom: 60,
  },
  sheetsScrollContent: {
    paddingBottom: 60,
  },
  sheetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  profilebannerBox: {
    width: '100%',
    aspectRatio: 3.5,
    overflow: 'hidden',
    marginBottom: 20,
  },
  profileBannerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  bannerOverlay: {
    width: '100%',
    top: 280,
    right: 10,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 460,
    height: 48,
    borderRadius: 10,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#E5E8EB',
  },
  bannerSearchIcon: {
    fontSize: 16,
    marginRight: 10,
    color: '#6C757D',
  },
  bannerSearchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1A1F24',
    height: '100%',
  },
  bannerClearText: {
    fontSize: 14,
    color: '#868E96',
    paddingLeft: 8,
    fontWeight: '700',
  },
  centeredSection: {
    width: '100%',
    maxWidth: 1425,
    alignSelf: 'flex-start',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 30,
    marginTop: 20,
    marginHorizontal: 50,
    
    backgroundColor: "transparent",
    borderColor: "#d7d9dd",
    borderStyle: "solid",
    borderWidth: 1,
    borderRadius: 3,

    boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.3)',
    elevation: 2,      
    
    flexShrink: 0,
    flexGrow: 0,
    minHeight: 500,
    minWidth: 700,
  },
  sectionHeading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1F24',
    marginBottom: 16,
  },
  projectsGrid: {
    marginLeft: '8%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  container: { flex: 1, backgroundColor: '#F4F6F8', padding: 24 },
  fullWidthHeader: { marginHorizontal: -24, marginTop: -24, marginBottom: 24 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerActions: { flexDirection: 'row', gap: 10 },
  backBtn: {
    backgroundColor: '#E9ECEF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CED4DA',
  },
  backBtnText: { color: '#212529', fontWeight: '700', fontSize: 14 },

  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1F24',
  },
  subtitle: {
    fontSize: 13,
    color: '#6C757D',
    marginTop: 1,
  },
  uploadBtn: {
    backgroundColor: '#FDB515', //#0066CC
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 6,
  },
  uploadBtnText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 13,
  },
  exportBtn: { backgroundColor: '#000000'}, //'#2E7D32'
  progressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E6F0FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 10,
  },
  progressText: { color: '#004C99', fontWeight: '600' },
  grid: { 
    gap: 16 
  },
  emptyText: { textAlign: 'center', color: '#6C757D', marginTop: 180, fontSize: 16 },
  sheetContainer: {flex: 1, maxWidth: 1000,},
  card: {
    width: 240,
    flexGrow: 1,
    maxWidth: 300,
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DDE2E7',
  },
  thumbnail: {
    width: '100%',
    height: 200,
    resizeMode: 'contain',
    backgroundColor: '#EAECEF',
    borderRadius: 6,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1A1F24' },
  cardSub: { fontSize: 12, color: '#0066CC', marginTop: 4 },
  projectCard: {
    width: 220,
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E8EB',
  },
  projectCover: {
    width: '100%',
    height: 110,
    resizeMode: 'contain',
    backgroundColor: '#EAECEF',
    borderRadius: 6,
    marginBottom: 10,
  },
  projectPlaceholder: {
    width: '100%',
    height: 110,
    backgroundColor: '#F1F3F5',
    borderRadius: 6,
    marginBottom: 10,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  projectPlaceholderIcon: { fontSize: 28 },
  projectPlaceholderText: { fontSize: 12, color: '#868E96', fontWeight: '600' },
  projectTitle: { fontSize: 15, fontWeight: '700', color: '#1A1F24' },
  projectMeta: { fontSize: 12, color: '#0066CC', fontWeight: '600', marginTop: 4 },
  projectDate: { fontSize: 11, color: '#868E96', marginTop: 3 },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF0F2',
  },
  shareCardBtn: {
    flex: 1,
    backgroundColor: '#E6F0FA',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#B8D4F5',
  },
  shareCardBtnText: {
    color: '#0066CC',
    fontWeight: '700',
    fontSize: 12,
  },
  deleteCardBtn: {
    flex: 1,
    backgroundColor: '#FFF0F0',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F5C2C7',
  },
  deleteCardBtnText: {
    color: '#C92A2A',
    fontWeight: '700',
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 22,
    gap: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1A1F24' },
  modalInput: {
    backgroundColor: '#F8F9FA',
    color: '#1A1F24',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#CED4DA',
  },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: { paddingVertical: 10, paddingHorizontal: 16 },
  modalCancelText: { color: '#6C757D', fontWeight: '600' },
  modalSaveBtn: {
    backgroundColor: '#0066CC',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  modalSaveText: { color: '#FFF', fontWeight: '700' },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
  },
  modalTitleTwo: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
    textAlign: "center",
    color: "#f63c3c",
  },
  descriptionInput: {
    width: "100%",
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    color: "#a72525",
    fontWeight: "600",
  },
  modalButtonsTwo: {
    flexDirection: "row",
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#ffffff",
  },
  cancelButtonText: {
    color: "#000000",
    fontSize: 16,
    fontWeight: "600",
  },
  DeleteButton: {
    backgroundColor: "#ff0000",
  },
  DeleteButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
