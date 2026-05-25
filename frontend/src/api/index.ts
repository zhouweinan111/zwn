import type {
  Student, Parent, ClassInfo, Event, StudentProfile,
  TimelineItem, CommunicationStrategy, KnowledgeBase,
  ImportResult, Semester, SemesterReport, MidtermReport,
  UserInfo, AdminUsersResponse, AdminStats,
  TreeHoleSession, TreeHoleMessage, TreeHoleChatResponse, TreeHoleProfile,
} from '../types';

const BASE = '/api';

// ── Token management ──

function getAccessToken(): string | null {
  return localStorage.getItem('access_token');
}

function getRefreshToken(): string | null {
  return localStorage.getItem('refresh_token');
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem('access_token', access);
  localStorage.setItem('refresh_token', refresh);
}

export function clearTokens() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
}

export function hasToken(): boolean {
  return Boolean(getAccessToken());
}

export function getCurrentUser(): UserInfo | null {
  const raw = localStorage.getItem('current_user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function setCurrentUser(user: UserInfo) {
  localStorage.setItem('current_user', JSON.stringify(user));
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (!(options?.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE}${url}`, { headers, ...options });
  if (res.status === 204) return undefined as T;
  if (res.status === 401) {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (refreshRes.ok) {
          const { access_token } = await refreshRes.json();
          localStorage.setItem('access_token', access_token);
          headers['Authorization'] = `Bearer ${access_token}`;
          const retryRes = await fetch(`${BASE}${url}`, { headers, ...options });
          if (retryRes.ok) return retryRes.json();
        }
      } catch {}
    }
    clearTokens();
    localStorage.removeItem('current_user');
    window.location.href = '/login';
    throw new Error('认证已过期，请重新登录');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || '请求失败');
  }
  return res.json();
}

// Students
export const studentsApi = {
  list: () => request<Student[]>('/students/'),
  get: (id: number) => request<Student>(`/students/${id}`),
  create: (data: Partial<Student>) => request<Student>('/students/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Student>) => request<Student>(`/students/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/students/${id}`, { method: 'DELETE' }),
};

// Parents
export const parentsApi = {
  list: (studentId?: number) => request<Parent[]>(`/parents/${studentId ? `?student_id=${studentId}` : ''}`),
  listWithStudent: (params?: { student_name?: string; availability?: string }) => {
    const qs = new URLSearchParams();
    if (params?.student_name) qs.set('student_name', params.student_name);
    if (params?.availability) qs.set('availability', params.availability);
    const query = qs.toString();
    return request<Parent[]>(`/parents/with-student${query ? `?${query}` : ''}`);
  },
  get: (id: number) => request<Parent>(`/parents/${id}`),
  create: (data: Partial<Parent>) => request<Parent>('/parents/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Parent>) => request<Parent>(`/parents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/parents/${id}`, { method: 'DELETE' }),
};

// Class
export const classApi = {
  get: () => request<ClassInfo>('/class/'),
  create: (data: Partial<ClassInfo>) => request<ClassInfo>('/class/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<ClassInfo>) => request<ClassInfo>(`/class/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

// Events
export const eventsApi = {
  list: (params?: { student_id?: number; event_type?: string; event_nature?: string; semester_id?: number }) => {
    const search = new URLSearchParams();
    if (params?.student_id) search.set('student_id', String(params.student_id));
    if (params?.event_type) search.set('event_type', params.event_type);
    if (params?.event_nature) search.set('event_nature', params.event_nature);
    if (params?.semester_id != null) search.set('semester_id', String(params.semester_id));
    const qs = search.toString();
    return request<Event[]>(`/events/${qs ? `?${qs}` : ''}`);
  },
  get: (id: number) => request<Event>(`/events/${id}`),
  create: (data: Partial<Event>) => request<Event>('/events/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Partial<Event>) => request<Event>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) => request<void>(`/events/${id}`, { method: 'DELETE' }),
};

// Comments
export const commentsApi = {
  generate: (data: { student_id: number; style?: string; custom_instruction?: string }) =>
    request<{ student_id: number; comment: string; style: string }>('/comments/generate', { method: 'POST', body: JSON.stringify(data) }),
  generateBatch: (data: { student_ids: number[]; style?: string }) =>
    request<Array<{ student_id: number; comment: string; style: string }>>('/comments/generate-batch', { method: 'POST', body: JSON.stringify(data) }),
  historyAll: () => request<Array<{ id: number; student_id: number; content: string; style: string; generated_at: string; starred: boolean }>>('/comments/history'),
  history: (studentId: number) => request<Array<{ id: number; student_id: number; content: string; style: string; generated_at: string; starred: boolean }>>(`/comments/history/${studentId}`),
  toggleStar: (id: number) => request<{ starred: boolean }>(`/comments/history/${id}/star`, { method: 'PATCH' }),
  deleteHistory: (id: number) => request<{ ok: boolean }>(`/comments/history/${id}/delete`, { method: 'DELETE' }),
};

// Communication
export const communicationApi = {
  reply: (data: { parent_id?: number; student_id?: number; incoming_message: string; context_notes?: string }) =>
    request<{ strategies: CommunicationStrategy[] }>('/communication/reply', { method: 'POST', body: JSON.stringify(data) }),
  active: (data: { student_id: number; parent_id?: number; message_type: string; topic: string }) =>
    request<{ message: string }>('/communication/active', { method: 'POST', body: JSON.stringify(data) }),
  knowledgeBase: () => request<KnowledgeBase>('/communication/knowledge-base'),
  createKnowledge: (data: { category: string; entry_key: string; field_1: string; field_2: string }) =>
    request<any>('/communication/knowledge-base', { method: 'POST', body: JSON.stringify(data) }),
  updateKnowledge: (id: number, data: { entry_key?: string; field_1?: string; field_2?: string }) =>
    request<any>(`/communication/knowledge-base/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteKnowledge: (id: number) => request<void>(`/communication/knowledge-base/${id}`, { method: 'DELETE' }),
  toggleStar: (id: number) => request<{ starred: boolean }>(`/communication/history/${id}/star`, { method: 'PATCH' }),
  getStarred: () => request<any[]>('/communication/starred'),
  history: (params?: { student_id?: number; parent_id?: number; semester_id?: number }) => {
    const search = new URLSearchParams();
    if (params?.student_id) search.set('student_id', String(params.student_id));
    if (params?.parent_id) search.set('parent_id', String(params.parent_id));
    if (params?.semester_id != null) search.set('semester_id', String(params.semester_id));
    const qs = search.toString();
    return request<any[]>(`/communication/history${qs ? `?${qs}` : ''}`);
  },
};

// Import / Export
export const importApi = {
  downloadStudentTemplate: async () => {
    const token = getAccessToken();
    const res = await fetch(`${BASE}/import/students/template`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('下载模板失败');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'student_import_template.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  },
  downloadParentTemplate: async () => {
    const token = getAccessToken();
    const res = await fetch(`${BASE}/import/parents/template`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('下载模板失败');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'parent_import_template.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  },
  uploadStudents: async (file: File): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAccessToken();
    const res = await fetch(`${BASE}/import/students/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: '上传失败' }));
      throw new Error(err.detail || '上传失败');
    }
    return res.json();
  },
  uploadParents: async (file: File): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', file);
    const token = getAccessToken();
    const res = await fetch(`${BASE}/import/parents/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: '上传失败' }));
      throw new Error(err.detail || '上传失败');
    }
    return res.json();
  },
};

// Tree Hole Chat
export const treeholeApi = {
  listSessions: () =>
    request<TreeHoleSession[]>('/treehole/sessions'),
  createSession: (firstMessage?: string) =>
    request<{ id: string; title: string; current_mode: string; created_at: string }>(
      '/treehole/sessions',
      { method: 'POST', body: JSON.stringify({ first_message: firstMessage || '' }) }
    ),
  getSession: (id: string) =>
    request<{ session: TreeHoleSession; messages: TreeHoleMessage[] }>(`/treehole/sessions/${id}`),
  sendMessage: (sessionId: string, data: { mode: string; content: string }) =>
    request<TreeHoleChatResponse>(`/treehole/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  deleteSession: (id: string) =>
    request<{ ok: boolean }>(`/treehole/sessions/${id}`, { method: 'DELETE' }),
  getProfile: () =>
    request<TreeHoleProfile>('/treehole/profile'),
};

// Observations
export const observationsApi = {
  analyze: (data: { student_id: number; observation_type?: string; description?: string }) =>
    request<{ student_id: number; student_pinyin: string; concern_events_count: number; concern_events: Array<{ event_nature: string; description: string; created_at: string }>; pattern_summary: string; warning_level: string }>(
      '/observations/analyze', { method: 'POST', body: JSON.stringify(data) }
    ),
  overview: (threshold?: number, semester_id?: number) => {
    const qs = new URLSearchParams();
    qs.set('threshold', String(threshold || 2));
    if (semester_id != null) qs.set('semester_id', String(semester_id));
    return request<Array<{ student_id: number; name: string; concern_count: number; character_tags: string[]; behavior_notes: string }>>(
      `/observations/overview?${qs}`
    );
  },
};

// Mediation
export const mediationApi = {
  guidance: (data: {
    step: number;
    involved_student_ids: number[];
    dispute_type?: string;
    severity?: string;
    description?: string;
    witness_student_ids?: number[];
    is_first_time?: boolean;
    occurred_during?: string;
    previous_step_data?: Record<string, unknown>;
  }) =>
    request<{ step: number; step_name: string; guidance: string }>('/mediation/guidance', { method: 'POST', body: JSON.stringify(data) }),
  discipline: (data: {
    student_id: number;
    behavior_type?: string;
    description?: string;
    frequency?: string;
    severity?: string;
  }) =>
    request<{ allowed_measures: string[]; forbidden_measures: string[]; educational_supplements: string[]; behavior_plan?: string; parent_notification?: string }>(
      '/mediation/discipline', { method: 'POST', body: JSON.stringify(data) }
    ),
  disciplineHistory: (studentId: number) =>
    request<Array<{ id: number; description: string; severity: string; created_at: string }>>(`/mediation/discipline/history/${studentId}`),
};

// Semesters
export const semestersApi = {
  list: () => request<Semester[]>('/semesters/'),
  current: () => request<Semester>('/semesters/current'),
  create: (data: { name: string; start_date: string; end_date: string }) =>
    request<Semester>('/semesters/', { method: 'POST', body: JSON.stringify(data) }),
  activate: (id: number) =>
    request<Semester>(`/semesters/${id}/activate`, { method: 'POST' }),
  getReport: (id: number, ai?: boolean) =>
    request<SemesterReport>(`/semesters/${id}/report${ai ? '?ai=true' : ''}`),
  getMidtermReport: (id: number, ai?: boolean) =>
    request<MidtermReport>(`/semesters/${id}/midterm-report${ai ? `?ai=${ai}` : ''}`),
  exportWord: (id: number) => {
    window.open(`/api/semesters/${id}/export-word`, '_blank');
  },
};

// Activities
export const activitiesApi = {
  generate: (data: { activity_type: string; topic?: string; custom_notes?: string }) =>
    request<{ id: number; activity_type: string; topic: string; plan: string }>('/activities/generate', { method: 'POST', body: JSON.stringify(data) }),
  history: (semester_id?: number) => {
    const qs = semester_id != null ? `?semester_id=${semester_id}` : '';
    return request<Array<{ id: number; activity_type: string; topic: string; generated_at: string; plan_preview: string }>>(`/activities/history${qs}`);
  },
  getPlan: (id: number) =>
    request<{ id: number; activity_type: string; topic: string; plan: string; generated_at: string }>(`/activities/history/${id}`),
  toggleStar: (id: number) => request<{ starred: boolean }>(`/activities/history/${id}/star`, { method: 'PATCH' }),
};

// Archive
export const archiveApi = {
  studentProfile: (id: number) => request<StudentProfile>(`/archive/student/${id}`),
  studentTimeline: (id: number) => request<TimelineItem[]>(`/archive/student/${id}/timeline`),
  classTimeline: () => request<Array<{ id: number; event_nature: string; description: string; date: string }>>('/archive/class-timeline'),
};

// ── Auth ──
export const authApi = {
  register: (phone: string, password: string) =>
    request<{ access_token: string; refresh_token: string; user: UserInfo }>(
      '/auth/register', { method: 'POST', body: JSON.stringify({ phone, password }) }
    ),
  login: (phone: string, password: string) =>
    request<{ access_token: string; refresh_token: string; user: UserInfo }>(
      '/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) }
    ),
};

// ── Admin ──
export const adminApi = {
  listUsers: (search?: string, page?: number, pageSize?: number) => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (page) qs.set('page', String(page));
    if (pageSize) qs.set('page_size', String(pageSize));
    return request<AdminUsersResponse>(`/admin/users?${qs}`);
  },
  updateUser: (id: string, data: { role?: string; is_active?: boolean }) =>
    request<{ ok: boolean }>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteUser: (id: string) =>
    request<{ ok: boolean }>(`/admin/users/${id}`, { method: 'DELETE' }),
  getStats: () => request<AdminStats>('/admin/stats'),
};
