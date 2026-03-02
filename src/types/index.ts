export interface ChartData {
  type: 'barras' | 'linea' | 'pie';
  title: string;
  x_key: string;
  y_key: string;
  data: Record<string, string | number | null>[];
}

export interface TableData {
  columns: string[];
  records: Record<string, unknown>[];
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  chart?: ChartData;
  table?: TableData;
  timestamp: Date;
}

export interface UploadedFileInfo {
  name: string;
  rows: number;
}

export interface UploadResponse {
  status: string;
  rows: number;
  total_rows: number;
  files_count: number;
  preview: Record<string, unknown>[];
  uploaded_files: UploadedFileInfo[];
}

export interface ChatApiResponse {
  response: string;
  chart?: ChartData;
  table?: TableData;
}
