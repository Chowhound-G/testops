export type BugRecord = {
  id: string;
  projectId: string;
  runKey: string;
  runId: string;
  title: string;
  status: "Open" | "In Progress" | "Resolved";
  priority: "Low" | "Medium" | "High" | "Critical";
  error: string;
  file: string;
  createdAt: string;
  updatedAt: string;
};
