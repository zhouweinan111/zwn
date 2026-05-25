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

export interface MidtermReport {
  semester: { id: number; name: string; start_date: string; end_date: string };
  midterm_start: string;
  midterm_end: string;
  remaining_days: number;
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
  // 外向活力型
  '活泼开朗', '热情大方', '阳光自信', '幽默风趣', '乐观积极',
  '外向活泼', '精力充沛', '善于表达',
  // 沉稳内敛型
  '内向安静', '文静乖巧', '温和谦让', '沉稳内敛', '细腻敏感',
  '稳重可靠', '斯文有礼',
  // 进取型
  '争强好胜', '目标明确', '不服输', '追求完美', '敢于挑战',
  '责任感强', '有领导力',
  // 创造思考型
  '想象力丰富', '好奇心强', '爱思考', '善于观察', '点子多',
  // 社交型
  '乐于助人', '善解人意', '善于合作', '人缘好', '讲义气', '会照顾人',
  // 个性型
  '特立独行', '敏感细腻', '情绪易波动', '慢热型', '有点倔强',
  '情绪稳定', '好动多语', '话少但靠谱', '爱较真', '喜欢独处',
  '自信心强', '自信心弱', '竞争意识强', '喜欢动手',
];

export const INTEREST_OPTIONS = [
  // 运动类
  '篮球', '足球', '乒乓球', '羽毛球', '跆拳道', '游泳', '跑步', '跳绳', '轮滑', '武术', '骑行',
  // 艺术类
  '绘画', '钢琴', '小提琴', '古筝', '书法', '舞蹈', '合唱', '陶艺', '手工', '摄影',
  // 学术科技类
  '数学思维', '编程', '机器人', '天文', '阅读', '写作', '英语', '科学实验', '围棋', '象棋',
  // 休闲娱乐类
  '动漫', '乐高', '魔方', '桌游', '模型制作', '登山', '露营', '放风筝', '配音', '电子竞技',
  // 户外自然类
  '滑板', '钓鱼', '种植', '观察昆虫',
];

export const SOCIAL_TAGS = [
  '朋友多', '偏独处', '容易冲突', '受欢迎', '被边缘化倾向',
  '人缘好', '讲义气', '会照顾人', '热心肠', '调解小能手',
  '小太阳', '开心果', '孩子王', '暖心宝', '知心姐姐',
  '安静美少年', '低调实力派', '纪律模范', '学霸光环', '体育明星',
  '文艺骨干', '科技达人', '英语小达人', '行走的百科全书',
  '班级网红', '段子手', '帅气担当', '手工巧手', '古诗词小能手',
  '小小书法家', '冷面笑匠', '时间管理大师', '零食分享家',
];

export interface UserInfo {
  id: string;
  phone: string;
  role: 'teacher' | 'admin';
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  phone: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminStats {
  total_users: number;
  active_today: number;
  new_this_month: number;
}

// Tree Hole Chat
export interface TreeHoleSession {
  id: string;
  title: string;
  current_mode: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface TreeHoleMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string | null;
  created_at: string;
}

export interface TreeHoleChatResponse {
  message: TreeHoleMessage;
  hotline_alert: boolean;
}

export interface TreeHoleProfile {
  basic_info: Record<string, unknown>;
  emotion_patterns: Record<string, unknown>;
  key_events: Array<{ event: string; date?: string; status?: string }>;
  interaction_prefs: Record<string, unknown>;
  growth_trajectory: Array<Record<string, unknown>>;
  profile_summary: string;
  last_updated: string | null;
}
