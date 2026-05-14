export interface Student {
  id: number;
  name: string;
  gender: string;
  role: string;
  character_tags: string[];
  interests: string[];
  learning_profile: Record<string, string>;
  social_tags: string[];
  behavior_notes: string;
  special_needs: string;
  created_at: string;
  updated_at: string;
}

export interface Parent {
  id: number;
  student_id: number;
  name: string;  // 姓名+关系，如"张三妈妈"
  relation_type: string;
  education_style: string;
  communication_notes: string;
  availability: string[];
  student_name?: string;
  created_at: string;
  updated_at: string;
}

export interface ImportResult {
  created: number;
  students?: string[];
  parents?: string[];
  errors: string[];
}

export interface ClassInfo {
  id: number;
  grade: number;
  student_count: number;
  class_name: string;
  class_style_keywords: string[];
  development_goals: string;
  resources: string;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: number;
  student_id: number | null;
  parent_id: number | null;
  event_type: string;
  event_nature: string;
  description: string;
  severity: string;
  related_student_ids: number[];
  created_at: string;
}

export interface StudentProfile extends Student {
  parents: Parent[];
  events: Event[];
}

export interface TimelineItem {
  type: 'event' | 'comment' | 'communication';
  event_nature?: string;
  description?: string;
  content?: string;
  incoming_message?: string;
  style?: string;
  date: string;
}

export interface CommunicationStrategy {
  strategy: string;
  reply: string;
}

export interface KnowledgeBase {
  parent_types: Record<string, {
    id: number;
    description: string;
    tips: string;
  }>;
  common_scenarios: Array<{
    id: number;
    scenario: string;
    principle: string;
  }>;
}

export const EVENT_NATURES: Record<string, string> = {
  '亮点': '✨ 亮点',
  '需关注': '⚠️ 需关注',
  '日常': '📝 日常',
  '纠纷调解': '⚖️ 纠纷调解',
  '纪律管理': '📋 纪律管理',
};

export const EVENT_TYPES: Record<string, string> = {
  '个体': '学生个体事件',
  '家长': '家长沟通事件',
  '班级': '班级集体事件',
  '活动': '活动事件',
  '纠纷': '矛盾纠纷事件',
  '纪律': '纪律行为事件',
};

export const COMMENT_STYLES = ['温暖鼓励型', '客观描述型', '简洁型', '成长导向型', '亲切对话型', '详细分析型'];

export const COMMUNICATION_TYPES = ['报喜型', '提醒型', '邀请型'];

export const ACTIVITY_TYPES = ['班会', '家长会', '节日活动', '运动会', '社会实践', '德育活动'];

export const DISPUTE_TYPES = ['文具/物品争执', '游戏规则分歧', '言语冲突', '肢体冲突', '排挤孤立', '其他'];

export const SEVERITY_LEVELS = ['轻微', '一般', '较重', '严重'];

export const BEHAVIOR_TYPES = ['课堂纪律', '课间安全', '作业相关', '人际行为', '破坏公物'];

export const FREQUENCY_LABELS = ['首次', '偶发', '频发'];

export const TREEHOLE_MODES = ['倾听', '梳理', '微支持'];

export const OBSERVATION_TYPES = ['行为观察', '情绪观察', '社交观察', '学习状态', '其他'];

export interface Semester {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
}

export interface SemesterReport {
  semester: { id: number; name: string; start_date: string; end_date: string };
  statistics: {
    total_events: number;
    event_nature_counts: Record<string, number>;
    total_comments: number;
    total_communications: number;
    total_activities: number;
    student_count: number;
    most_active_student_ids: number[];
  };
  timeline: Array<{ type: string; date: string; [key: string]: unknown }>;
  ai_analysis: string | null;
}

export const MEDIATION_STEPS = [
  { step: 1, name: '事件快速录入', icon: '📝' },
  { step: 2, name: '情绪安抚', icon: '🤗' },
  { step: 3, name: '事实调查', icon: '🔍' },
  { step: 4, name: '引导和解', icon: '🤝' },
  { step: 5, name: '跟进与教育转化', icon: '🌱' },
];

export const EDUCATION_STYLES = [
  { value: '协同型', label: '协同型 - 积极配合学校工作' },
  { value: '焦虑型', label: '焦虑型 - 对孩子过度关注' },
  { value: '放手型', label: '放手型 - 较少主动参与' },
  { value: '严格型', label: '严格型 - 对孩子要求高' },
  { value: '质疑型', label: '质疑型 - 容易持怀疑态度' },
];

export const CHARACTER_TAGS = [
  '内向安静', '外向活泼', '敏感细腻', '好动多语', '责任感强',
  '善于合作', '争强好胜', '自信心强', '自信心弱', '情绪稳定', '情绪易波动',
];

export const INTEREST_OPTIONS = [
  '阅读', '绘画', '运动', '音乐', '科学', '手工', '表演', '写作',
];
