export const DASHBOARD_ARTIFACT_NAME = 'dashboard.html';

export interface DashboardRequest {
  projectId: string;
  projectName: string;
  brief: string;
}

export interface DashboardArtifact {
  name: string;
  html: string;
}
