import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Project } from '../types';
import { useT } from '../i18n';
import { Icon } from './Icon';
import {
  listAllTags,
  listFolders,
  createFolder,
  updateFolderName,
  deleteFolder,
  assignProjectToFolder,
  unassignProjectFromFolder,
  getProjectsInFolder,
  getUnfiledProjects,
  searchProjectsByQuery,
  listArchivedProjects,
  archiveProject,
  restoreProject,
  permanentlyDeleteProject,
  emptyRecycleBin,
  type ProjectFolder,
} from '../state/projects';

type FilterMode = 'all' | 'folder' | 'tag' | 'unfiled' | 'archived';

interface ProjectOrganizerProps {
  projects: Project[];
  onFilterProjects: (filtered: Project[]) => void;
  onOpenProject: (id: string) => void;
  onRefreshProjects: () => void;
}

export function ProjectOrganizer({
  projects,
  onFilterProjects,
  onOpenProject,
  onRefreshProjects,
}: ProjectOrganizerProps) {
  const t = useT();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [showMode, setShowMode] = useState<FilterMode>('all');
  const [allTags, setAllTags] = useState<string[]>([]);
  const [folders, setFolders] = useState<ProjectFolder[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [archivedProjects, setArchivedProjects] = useState<Project[]>([]);
  const [archivedTotal, setArchivedTotal] = useState(0);

  // Load tags and folders
  useEffect(() => {
    void (async () => {
      const [tags, folderList] = await Promise.all([listAllTags(), listFolders()]);
      setAllTags(tags);
      setFolders(folderList);
    })();
  }, []);

  // Load archived projects when needed
  useEffect(() => {
    if (showArchived || showMode === 'archived') {
      void (async () => {
        const result = await listArchivedProjects();
        setArchivedProjects(result.projects);
        setArchivedTotal(result.total);
      })();
    }
  }, [showArchived, showMode]);

  // Build folder tree structure
  const folderTree = useMemo(() => {
    const rootFolders = folders.filter((f) => !f.parentId);
    const folderMap = new Map<string, ProjectFolder[]>();
    for (const folder of folders) {
      if (folder.parentId) {
        const children = folderMap.get(folder.parentId) ?? [];
        children.push(folder);
        folderMap.set(folder.parentId, children);
      }
    }
    return { rootFolders, folderMap };
  }, [folders]);

  // Get project tags from backend (simplified - using search for now)
  const getProjectTags = useCallback((projectId: string): string[] => {
    // This would ideally come from the project metadata or a separate API call
    // For now, we'll search and match
    return [];
  }, []);

  // Filter projects based on search, tag, and folder selection
  const filteredProjects = useMemo(() => {
    let result = projects;

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(query));
    }

    // Apply tag filter
    if (selectedTag) {
      // For now, we filter based on search query matching the tag
      // In a full implementation, we'd have project-tag mapping
      result = result.filter((p) => {
        const tags = getProjectTags(p.id);
        return tags.includes(selectedTag);
      });
    }

    // Apply folder filter
    if (showMode === 'folder' && selectedFolderId) {
      result = result.filter((p) => p.folderId === selectedFolderId);
    }

    if (showMode === 'unfiled') {
      result = result.filter((p) => !p.folderId);
    }

    return result;
  }, [projects, searchQuery, selectedTag, selectedFolderId, showMode, getProjectTags]);

  // Notify parent of filtered results
  useEffect(() => {
    onFilterProjects(filteredProjects);
  }, [filteredProjects, onFilterProjects]);

  // Handle search input change
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    setShowMode('all');
    setSelectedTag(null);
    setSelectedFolderId(null);
  }, []);

  // Handle tag selection
  const handleTagSelect = useCallback((tag: string) => {
    setSelectedTag((prev) => (prev === tag ? null : tag));
    setShowMode(selectedTag === tag ? 'all' : 'tag');
    setSearchQuery('');
    setSelectedFolderId(null);
  }, [selectedTag]);

  // Handle folder selection
  const handleFolderSelect = useCallback((folderId: string | null) => {
    setSelectedFolderId(folderId);
    setShowMode(folderId ? 'folder' : 'all');
    setSelectedTag(null);
    setSearchQuery('');
  }, []);

  // Handle show all projects
  const handleShowAll = useCallback(() => {
    setShowMode('all');
    setSelectedFolderId(null);
    setSelectedTag(null);
    setSearchQuery('');
  }, []);

  // Handle show unfiled projects
  const handleShowUnfiled = useCallback(() => {
    setShowMode('unfiled');
    setSelectedFolderId(null);
    setSelectedTag(null);
    setSearchQuery('');
  }, []);

  // Handle toggle archived
  const handleToggleArchived = useCallback(() => {
    setShowArchived((prev) => !prev);
    setShowMode((prev) => (prev === 'archived' ? 'all' : 'archived'));
  }, []);

  // Archive a project
  const handleArchiveProject = useCallback(async (projectId: string) => {
    if (!confirm(t('projectOrganizer.archiveConfirm'))) return;
    const result = await archiveProject(projectId);
    if (result.archived) {
      onRefreshProjects();
    }
  }, [t, onRefreshProjects]);

  // Restore a project
  const handleRestoreProject = useCallback(async (projectId: string) => {
    const success = await restoreProject(projectId);
    if (success) {
      setArchivedProjects((prev) => prev.filter((p) => p.id !== projectId));
      setArchivedTotal((prev) => prev - 1);
      onRefreshProjects();
    }
  }, [onRefreshProjects]);

  // Permanently delete a project
  const handlePermanentlyDeleteProject = useCallback(async (projectId: string, projectName: string) => {
    if (!confirm(t('projectOrganizer.permanentlyDeleteConfirm', { name: projectName }))) return;
    const success = await permanentlyDeleteProject(projectId);
    if (success) {
      setArchivedProjects((prev) => prev.filter((p) => p.id !== projectId));
      setArchivedTotal((prev) => prev - 1);
    }
  }, [t]);

  // Empty recycle bin
  const handleEmptyRecycleBin = useCallback(async () => {
    if (!confirm(t('projectOrganizer.emptyRecycleBinConfirm'))) return;
    const count = await emptyRecycleBin();
    if (count > 0) {
      setArchivedProjects([]);
      setArchivedTotal(0);
    }
  }, [t]);

  // Toggle folder expansion
  const toggleFolderExpand = useCallback((folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  }, []);

  // Toggle show archived
  const toggleShowArchived = useCallback(() => {
    setShowArchived((prev) => !prev);
    setShowMode((prev) => (prev === 'archived' ? 'all' : 'archived'));
  }, []);

  // Start editing folder name
  const startEditFolder = useCallback((folder: ProjectFolder) => {
    setEditingFolderId(folder.id);
    setEditingFolderName(folder.name);
  }, []);

  // Cancel editing folder name
  const cancelEditFolder = useCallback(() => {
    setEditingFolderId(null);
    setEditingFolderName('');
  }, []);

  // Save folder name
  const saveFolderName = useCallback(async () => {
    if (!editingFolderId || !editingFolderName.trim()) {
      cancelEditFolder();
      return;
    }
    const result = await updateFolderName(editingFolderId, editingFolderName.trim());
    if (result) {
      setFolders((prev) =>
        prev.map((f) => (f.id === editingFolderId ? { ...f, name: editingFolderName.trim() } : f)),
      );
    }
    cancelEditFolder();
  }, [editingFolderId, editingFolderName, cancelEditFolder]);

  // Create new folder
  const handleCreateFolder = useCallback(async () => {
    if (!newFolderName.trim()) {
      setIsCreatingFolder(false);
      return;
    }
    const result = await createFolder(newFolderName.trim());
    if (result) {
      setFolders((prev) => [...prev, result]);
      setNewFolderName('');
      setIsCreatingFolder(false);
    }
  }, [newFolderName]);

  // Delete folder
  const handleDeleteFolder = useCallback(async (folderId: string) => {
    const success = await deleteFolder(folderId);
    if (success) {
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      if (selectedFolderId === folderId) {
        setSelectedFolderId(null);
        setShowMode('all');
      }
    }
  }, [selectedFolderId]);

  // Format deleted date
  const formatDeletedDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleDateString();
  };

  // Render folder tree recursively
  const renderFolderTree = (parentId: string | null, depth: number = 0): React.ReactNode => {
    const foldersAtLevel = parentId
      ? folderTree.folderMap.get(parentId) ?? []
      : folderTree.rootFolders;

    return foldersAtLevel.map((folder) => {
      const hasChildren = folderTree.folderMap.has(folder.id);
      const isExpanded = expandedFolders.has(folder.id);
      const isSelected = selectedFolderId === folder.id;
      const isEditing = editingFolderId === folder.id;

      return (
        <div key={folder.id}>
          <div
            className={`project-folder-item ${isSelected ? 'project-folder-item-selected' : ''}`}
            style={{ paddingLeft: `${depth * 16 + 8}px` }}
          >
            {hasChildren ? (
              <button
                className="project-folder-toggle"
                onClick={() => toggleFolderExpand(folder.id)}
                aria-label={isExpanded ? 'Collapse' : 'Expand'}
              >
                <Icon name={isExpanded ? 'chevron-down' : 'chevron-right'} size={14} />
              </button>
            ) : (
              <span className="project-folder-toggle-placeholder" />
            )}
            <button
              className="project-folder-name"
              onClick={() => handleFolderSelect(folder.id)}
              title={folder.name}
            >
              <Icon name="folder" size={14} />
              {isEditing ? (
                <input
                  type="text"
                  className="project-folder-edit-input"
                  value={editingFolderName}
                  onChange={(e) => setEditingFolderName(e.target.value)}
                  onBlur={saveFolderName}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveFolderName();
                    if (e.key === 'Escape') cancelEditFolder();
                  }}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span className="project-folder-label">{folder.name}</span>
              )}
            </button>
            {!isEditing && (
              <div className="project-folder-actions">
                <button
                  className="project-folder-action-btn"
                  onClick={() => startEditFolder(folder)}
                  title={t('projectOrganizer.renameFolder')}
                >
                  <Icon name="pencil" size={12} />
                </button>
                <button
                  className="project-folder-action-btn project-folder-action-delete"
                  onClick={() => handleDeleteFolder(folder.id)}
                  title={t('projectOrganizer.deleteFolder')}
                >
                  <Icon name="trash" size={12} />
                </button>
              </div>
            )}
          </div>
          {hasChildren && isExpanded && (
            <div className="project-folder-children">
              {renderFolderTree(folder.id, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="project-organizer">
      {/* Search */}
      <div className="project-search-section">
        <div className="project-search-wrapper">
          <Icon name="search" size={16} className="project-search-icon" />
          <input
            type="text"
            className="project-search-input"
            placeholder={t('projectOrganizer.search')}
            value={searchQuery}
            onChange={handleSearchChange}
          />
          {searchQuery && (
            <button
              className="project-search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <Icon name="x" size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Quick filters */}
      <div className="project-quick-filters">
        <button
          className={`project-filter-btn ${showMode === 'all' && !searchQuery ? 'project-filter-btn-active' : ''}`}
          onClick={handleShowAll}
        >
          <Icon name="grid" size={14} />
          {t('projectOrganizer.allProjects')}
        </button>
        <button
          className={`project-filter-btn ${showMode === 'unfiled' ? 'project-filter-btn-active' : ''}`}
          onClick={handleShowUnfiled}
        >
          <Icon name="folder-open" size={14} />
          {t('projectOrganizer.unfiled')}
        </button>
        <button
          className={`project-filter-btn ${showMode === 'archived' ? 'project-filter-btn-active' : ''}`}
          onClick={toggleShowArchived}
        >
          <Icon name="archive" size={14} />
          {t('projectOrganizer.archived')}
          {archivedTotal > 0 && (
            <span className="project-archived-count">{archivedTotal}</span>
          )}
        </button>
      </div>

      {/* Archived / Recycle Bin Section */}
      {showMode === 'archived' && (
        <div className="recycle-bin-section">
          <div className="recycle-bin-header">
            <span>{t('projectOrganizer.recyclBinTitle')}</span>
            {archivedProjects.length > 0 && (
              <button
                className="recycle-bin-empty-btn"
                onClick={handleEmptyRecycleBin}
                title={t('projectOrganizer.emptyRecycleBin')}
              >
                <Icon name="trash" size={12} />
                {t('projectOrganizer.emptyRecycleBin')}
              </button>
            )}
          </div>
          {archivedProjects.length === 0 ? (
            <div className="recycle-bin-empty">
              {t('projectOrganizer.recyclBinEmpty')}
            </div>
          ) : (
            <div className="recycle-bin-list">
              {archivedProjects.map((project) => (
                <div key={project.id} className="recycle-bin-item">
                  <div className="recycle-bin-item-info">
                    <span className="recycle-bin-item-name">{project.name}</span>
                    <span className="recycle-bin-item-date">
                      {t('projectOrganizer.archivedOn')} {formatDeletedDate(project.deletedAt!)}
                    </span>
                  </div>
                  <div className="recycle-bin-item-actions">
                    <button
                      className="recycle-bin-action-btn restore"
                      onClick={() => handleRestoreProject(project.id)}
                      title={t('projectOrganizer.restore')}
                    >
                      <Icon name="rotate-ccw" size={12} />
                      {t('projectOrganizer.restore')}
                    </button>
                    <button
                      className="recycle-bin-action-btn delete"
                      onClick={() => handlePermanentlyDeleteProject(project.id, project.name)}
                      title={t('projectOrganizer.permanentlyDelete')}
                    >
                      <Icon name="trash" size={12} />
                      {t('projectOrganizer.permanentlyDelete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tags */}
      {allTags.length > 0 && (
        <div className="project-tags-section">
          <div className="project-tags-header">
            <span>{t('projectOrganizer.tags')}</span>
          </div>
          <div className="project-tags-list">
            {allTags.map((tag) => (
              <button
                key={tag}
                className={`project-tag-chip ${selectedTag === tag ? 'project-tag-chip-active' : ''}`}
                onClick={() => handleTagSelect(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Folders */}
      <div className="project-folder-section">
        <div className="project-folder-header">
          <span>{t('projectOrganizer.folders')}</span>
          <button
            className="project-folder-add-btn"
            onClick={() => setIsCreatingFolder(true)}
            title={t('projectOrganizer.newFolder')}
          >
            <Icon name="plus" size={14} />
          </button>
        </div>

        {isCreatingFolder && (
          <div className="project-folder-create">
            <Icon name="folder" size={14} />
            <input
              type="text"
              className="project-folder-edit-input"
              placeholder={t('projectOrganizer.newFolderPlaceholder')}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onBlur={handleCreateFolder}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateFolder();
                if (e.key === 'Escape') {
                  setIsCreatingFolder(false);
                  setNewFolderName('');
                }
              }}
              autoFocus
            />
          </div>
        )}

        <div className="project-folder-tree">
          {folderTree.rootFolders.length === 0 && !isCreatingFolder ? (
            <div className="project-folder-empty">
              {t('projectOrganizer.noFolders')}
            </div>
          ) : (
            renderFolderTree(null)
          )}
        </div>
      </div>

      {/* Results count */}
      <div className="project-organizer-results">
        {showMode === 'archived' ? (
          <>
            {archivedProjects.length} {archivedProjects.length === 1 ? 'project' : 'projects'} {t('projectOrganizer.archivedCount')}
          </>
        ) : (
          <>
            {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'}
            {searchQuery && ` matching "${searchQuery}"`}
            {selectedTag && ` tagged "${selectedTag}"`}
          </>
        )}
      </div>
    </div>
  );
}
