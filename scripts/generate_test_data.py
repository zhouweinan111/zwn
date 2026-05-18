"""
Generate 48 students + parents test data for 三2班.
Uses the running backend API (port 8000).
"""
import requests
import random
import json

BASE = "http://localhost:8000/api"

# Login and get JWT token
def get_token():
    resp = requests.post(f"{BASE}/auth/login", json={
        "phone": "13800000000",
        "password": "admin123",
    })
    if resp.status_code != 200:
        raise RuntimeError(f"Login failed: {resp.text}")
    return resp.json()["access_token"]

TOKEN = get_token()
HEADERS = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {TOKEN}",
}

# ── Student name pools ──────────────────────────────────────────────
# 24 boys, 24 girls — varied, realistic Chinese names for 3rd graders (age ~9)

BOYS = [
    "王梓轩", "李昊然", "张明哲", "刘子涵", "陈俊杰", "杨昊天",
    "赵一鸣", "黄宇辰", "周逸凡", "吴皓宇", "徐浩然", "孙嘉瑞",
    "马博文", "朱景行", "胡睿阳", "林泽宇", "何天佑", "郭子豪",
    "高文博", "罗致远", "梁家辉", "宋宇轩", "郑皓宸", "唐铭泽",
]

GIRLS = [
    "刘雨桐", "陈思涵", "杨柳依", "赵晓萱", "黄诗琪", "周若琳",
    "吴雨晴", "徐子琪", "孙悦然", "马思源", "朱妍希", "胡雅婷",
    "林婉儿", "何雨馨", "郭欣然", "高语嫣", "罗曼文", "梁芷晴",
    "宋佳怡", "郑欣怡", "唐若溪", "王语晨", "李佳琪", "张梦瑶",
]

# ── Diversified profile pools ───────────────────────────────────────

ROLES = [
    "班长", "副班长", "学习委员","体育委员","文艺委员","劳动委员","纪律委员",
    "语文课代表","数学课代表","英语课代表","科学课代表","美术课代表",
    "音乐课代表","信息技术课代表","小组长","图书管理员","卫生监督员","门窗管理员",
    "学生","学生","学生","学生","学生","学生",
]

# Personality traits (character_tags)
CHARACTER_POOLS = {
    "outgoing": ["活泼开朗","热情大方","阳光自信","幽默风趣","乐观积极","精力充沛","善于表达"],
    "calm":     ["沉稳内敛","文静乖巧","温和谦让","沉着冷静","细腻敏感","稳重可靠","斯文有礼"],
    "ambitious":["争强好胜","目标明确","不服输","追求完美","敢于挑战","竞争意识强"],
    "creative": ["想象力丰富","好奇心强","爱思考","点子多","善于观察","喜欢动手"],
    "social":   ["乐于助人","善解人意","有领导力","善于合作","人缘好","讲义气","会照顾人"],
    "quirky":   ["特立独行","慢热型","有点倔强","话少但靠谱","爱较真","喜欢独处"],
}

# Interests
INTEREST_POOLS = {
    "sports":  ["篮球","足球","乒乓球","羽毛球","跆拳道","游泳","跑步","跳绳","轮滑","武术"],
    "arts":    ["绘画","钢琴","小提琴","古筝","书法","舞蹈","合唱","陶艺","手工","摄影"],
    "academic":["数学思维","编程","机器人","天文","阅读","写作","英语","科学实验","围棋","象棋"],
    "outdoor": ["骑行","登山","观察昆虫","种植","钓鱼","滑板","放风筝","露营"],
    "entertainment":["动漫","乐高","魔方","桌游","模型制作","电子竞技","配音"],
}

# Learning profiles: flat key-value pairs matching form UI
def gen_learning_profile():
    """Generate flat learning_profile like the form UI creates."""
    profile = {}
    # Overall assessment
    profile["整体水平"] = random.choice(["优秀","良好","中等偏上","中等","中等偏下","进步中"])
    # 7 subjects
    for subject in ["语文","数学","英语","科学","体育","美术","音乐"]:
        profile[subject] = random.choice(["优秀","良好","中等","需努力","波动较大","进步明显"])
    # Study habit notes
    habits = [
        "听课专注，课堂参与度高",
        "做作业速度快但容易粗心",
        "写字工整，态度认真",
        "理解能力强，但缺乏耐心",
        "需要多鼓励才愿意主动发言",
        "记忆力好，但逻辑推导偏弱",
        "逻辑清晰，善于总结归纳",
        "想象力丰富，但专注力持续时间短",
        "动手能力强，喜欢实践操作",
        "阅读面广，但书面表达不够系统",
        "自信心不足，需要多给予表现机会",
        "有拖延倾向，需要定时督促",
        "学习主动性强，能自主安排时间",
        "思维活跃，善于提出独特见解",
    ]
    profile["学习习惯"] = random.choice(habits)
    # Strengths and weaknesses
    strengths = random.choice([
        "朗读有感情，识字量大",
        "口算速度快，准确率高",
        "英语发音标准，语感好",
        "作文有想象力，语言生动",
        "课堂笔记条理清晰",
        "善于整理错题本",
    ])
    weaknesses = random.choice([
        "应用题理解稍弱",
        "古诗文背诵需加强",
        "英语单词拼写易出错",
        "计算题容易抄错数字",
        "阅读题审题不够仔细",
    ])
    profile["优势项"] = strengths
    profile["薄弱项"] = weaknesses
    return profile

# Social tags
SOCIAL_POOLS = [
    "小太阳","开心果","孩子王","暖心宝","班级网红","段子手",
    "知心姐姐","帅气担当","学霸光环","体育明星","文艺骨干",
    "科技达人","手工巧手","古诗词小能手","小小书法家","英语小达人",
    "安静美少年","低调实力派","热心肠","调解小能手","纪律模范",
    "冷面笑匠","行走的百科全书","时间管理大师","零食分享家",
]

# Behavior notes
BEHAVIOR_POOLS = [
    "上课偶尔走神，提醒后能迅速纠正。课间喜欢和同学玩追逐游戏。",
    "课堂坐姿端正，但发言不够主动，被点名回答时条理清晰。",
    "作业有时拖到最后一刻才交，字迹潦草，但正确率尚可。",
    "上课爱插嘴，思维活跃但自控力不足，需要老师经常提醒。",
    "做事仔细认真，作业字迹工整如印刷体，但速度较慢。",
    "课间常独自看书或画画，不太主动加入群体游戏，但同学主动邀请时也会参与。",
    "热心班级事务，主动帮老师收发作业、擦黑板，是老师的好帮手。",
    "情绪波动较大，遇到不顺心的事容易哭，需耐心安抚。",
    "和同学相处融洽，很少发生冲突，被大家称为'和事佬'。",
    "上课小动作较多，喜欢转笔、玩橡皮，但提问时基本都能答对。",
    "发言积极，表达能力强，但有时过于争强好胜，接受批评的态度需改进。",
    "性格倔强，被批评后会沉默不语，需要冷处理后再沟通。",
    "乐于助人，经常主动帮助学习有困难的同学，人缘极好。",
    "注意力容易分散，窗外一点动静就会吸引他的注意。",
    "做事有条理，书包和课桌总是整整齐齐，自我管理能力强。",
    "有时会说谎逃避责任，需要关注诚信教育。",
    "喜欢出风头，课间总要当'小老师'给同学讲课。",
    "胆子小，不敢举手发言，但书面作业质量很高。",
    "有轻微洁癖，总要把课桌擦得干干净净才安心。",
    "运动能力突出，体育课和运动会是班级主力。",
]

# Special needs (most empty, a few with mild notes)
SPECIAL_NEEDS = [
    "", "", "", "", "", "", "", "", "", "",
    "", "", "", "", "", "", "", "", "", "",
    "", "", "", "", "", "", "", "", "", "",
    "", "", "", "", "", "", "", "", "", "",
    "", "", "", "",
    "视力轻度近视，坐前排即可。",
    "对花粉过敏，春季需注意。",
    "左利手，书写时需注意座位安排在过道左侧。",
    "哮喘史，剧烈运动需适当控制。",
    "轻度ADHD，已确诊，需教师适当关注课堂行为。",
    "父母离异，情绪敏感，需教师多加关注。",
    "挑食较严重，午餐时需提醒均衡饮食。",
    "扁平足，长距离跑步会脚疼。",
]

# ── Parent profile pools ──────────────────────────────────────────────

FAMILY_NAMES = [
    "王","李","张","刘","陈","杨","赵","黄","周","吴",
    "徐","孙","马","朱","胡","林","何","郭","高","罗",
    "梁","宋","郑","唐","冯","韩","董","萧","沈","彭",
]

EDUCATION_STYLES = [
    "协同型","协同型","协同型","协同型",  # most common
    "焦虑型","焦虑型","焦虑型",
    "放手型","放手型",
    "严格型",  # rare
    "质疑型",  # rare
]

PARENT_COMM = [
    "工作较忙，偏好微信文字沟通，晚上8点后有空。",
    "注重教育，愿意积极配合学校工作，欢迎老师随时联系。",
    "工作繁忙，回复可能延迟，紧急事宜请电话联系。",
    "比较焦虑，经常主动询问孩子在校情况，需要老师适当安抚。",
    "教育理念偏宽松，认为三年级应以培养兴趣为主，成绩顺其自然。",
    "对孩子期望较高，在家严格管理学习，希望老师多反馈课堂表现。",
    "外地务工，由老人主带，老师电话沟通为主，微信回复不太及时。",
    "单亲家庭，工作+带娃压力大，沟通时请多给予理解和支持。",
    "全职妈妈/爸爸，时间较充裕，乐于参与班级志愿服务。",
    "性格直爽，沟通效率高，但偶尔措辞较冲，建议文字沟通为主。",
    "对新教育理念感兴趣，喜欢和老师探讨教育方法。",
    "忙于生意，经常出差，孩子主要由配偶负责。",
    "对孩子保护欲强，容易将同学间小摩擦放大，需要提前沟通化解误会。",
    "配合度高，班级通知群消息必回，家长会从不缺席。",
    "对手机不太熟练，偏好电话或面谈沟通。",
    "二胎家庭，精力被分散，老大有时感觉被忽略。",
]

AVAILABILITY_OPTIONS = [
    ["周一至周五19:00-21:00","周末全天"],
    ["周二、周四19:00-21:00","周六上午"],
    ["周一至周五18:30-20:30"],
    ["周末全天"],
    ["周三、周五19:00-21:00"],
    ["周一、周三、周五20:00-21:30"],
    ["周六、周日09:00-18:00"],
    ["周一至周日随时可联系"],
    ["周二、周六下午"],
    ["不固定，提前预约即可"],
]

# ── Generate data ─────────────────────────────────────────────────────

def pick(items, k):
    """Pick k non-overlapping items."""
    return random.sample(items, min(k, len(items)))

def generate_parent(student_name, relation, style):
    """Generate one parent record. Name format: 学生姓名+关系, like 何天佑妈妈."""
    full_name = f"{student_name}{relation}"
    return {
        "name": full_name,
        "relation_type": relation,
        "education_style": style,
        "communication_notes": random.choice(PARENT_COMM),
        "availability": random.choice(AVAILABILITY_OPTIONS),
    }

def generate_student(name, gender):
    """Generate a complete student record."""
    # Determine personality cluster
    if gender == "男":
        cluster_weights = {"outgoing":3,"calm":2,"ambitious":2,"creative":2,"social":1,"quirky":2}
    else:
        cluster_weights = {"outgoing":2,"calm":3,"ambitious":1,"creative":3,"social":2,"quirky":1}

    clusters = random.choices(list(cluster_weights.keys()),
                              weights=list(cluster_weights.values()), k=2)
    char_tags = []
    for c in clusters:
        char_tags.extend(pick(CHARACTER_POOLS[c], random.randint(1,2)))
    char_tags = list(set(char_tags))  # deduplicate

    # Interests (2-3 categories, 1-2 per category)
    num_interest_cats = random.randint(2, 3)
    interest_cats = random.sample(list(INTEREST_POOLS.keys()), num_interest_cats)
    interests = []
    for cat in interest_cats:
        interests.extend(pick(INTEREST_POOLS[cat], random.randint(1, 2)))

    # Role
    if random.random() < 0.45:  # ~45% have class roles
        role = random.choice(ROLES)
    else:
        role = "学生"

    # Learning profile
    learning_profile = gen_learning_profile()

    # Social tags
    social_tags = pick(SOCIAL_POOLS, random.randint(1, 3))

    # Behavior notes
    behavior_notes = random.choice(BEHAVIOR_POOLS)

    # Special needs
    special_needs = random.choice(SPECIAL_NEEDS)

    # Parents
    parents = []
    # ~85% have 2 parents, ~12% single mom, ~3% single dad
    parent_config = random.choices(["both","mom_only","dad_only"], weights=[85,12,3])[0]

    style_mom = random.choice(EDUCATION_STYLES)
    parents.append(generate_parent(name, "妈妈", style_mom))

    if parent_config == "both":
        style_dad = random.choice(EDUCATION_STYLES)
        # 30% chance dad has same style as mom
        if random.random() < 0.3:
            style_dad = style_mom
        parents.append(generate_parent(name, "爸爸", style_dad))

    return {
        "name": name,
        "gender": gender,
        "role": role,
        "character_tags": char_tags,
        "interests": interests,
        "learning_profile": learning_profile,
        "social_tags": social_tags,
        "behavior_notes": behavior_notes,
        "special_needs": special_needs,
        "_parents": parents,
    }


def main():
    random.seed(20260514)  # reproducible but diverse

    # Generate all students
    students_data = []
    for name in BOYS:
        students_data.append(generate_student(name, "男"))
    for name in GIRLS:
        students_data.append(generate_student(name, "女"))

    random.shuffle(students_data)  # mix genders for realistic roster

    created = 0
    failed = []

    for i, s in enumerate(students_data):
        parents_data = s.pop("_parents")

        # Create student
        resp = requests.post(f"{BASE}/students/", json=s, headers=HEADERS)
        if resp.status_code not in (201, 200):
            print(f"  FAIL [{i+1}/48] {s['name']}: {resp.status_code} {resp.text[:100]}")
            failed.append(s['name'])
            continue

        student = resp.json()
        sid = student["id"]

        # Create parents for this student
        for p in parents_data:
            p["student_id"] = sid
            presp = requests.post(f"{BASE}/parents/", json=p, headers=HEADERS)
            if presp.status_code not in (201, 200):
                print(f"  WARN parent {p['name']} for {s['name']}: {presp.status_code}")

        created += 1
        parents_str = "、".join(p['name'] for p in parents_data)
        print(f"  [{created}/48] {s['name']}({s['gender']}) — {s['role']} — 家长: {parents_str}")

    print(f"\n===== Done: {created}/48 students created =====")
    if failed:
        print(f"Failed: {', '.join(failed)}")


if __name__ == "__main__":
    main()
