import io
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from database import get_db, async_session
from models import Student, Parent, User
from dependencies import get_current_user
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation

router = APIRouter(prefix="/api/import", tags=["import"])

HEADER_FONT = Font(name='微软雅黑', bold=True, size=11)
HEADER_FILL = PatternFill(start_color='4472C4', end_color='4472C4', fill_type='solid')
HEADER_FONT_WHITE = Font(name='微软雅黑', bold=True, size=11, color='FFFFFF')
THIN_BORDER = Border(
    left=Side(style='thin'), right=Side(style='thin'),
    top=Side(style='thin'), bottom=Side(style='thin')
)
EXAMPLE_FILL = PatternFill(start_color='FFF2CC', end_color='FFF2CC', fill_type='solid')
OPTION_FILL = PatternFill(start_color='E8F0FE', end_color='E8F0FE', fill_type='solid')

# Preset options matching frontend
GENDER_OPTIONS = ['男', '女']
CHARACTER_TAGS = [
    '活泼开朗', '热情大方', '阳光自信', '幽默风趣', '乐观积极',
    '外向活泼', '精力充沛', '善于表达',
    '内向安静', '文静乖巧', '温和谦让', '沉稳内敛', '细腻敏感',
    '稳重可靠', '斯文有礼',
    '争强好胜', '目标明确', '不服输', '追求完美', '敢于挑战',
    '责任感强', '有领导力',
    '想象力丰富', '好奇心强', '爱思考', '善于观察', '点子多',
    '乐于助人', '善解人意', '善于合作', '人缘好', '讲义气', '会照顾人',
    '特立独行', '敏感细腻', '情绪易波动', '慢热型', '有点倔强',
    '情绪稳定', '好动多语', '话少但靠谱', '爱较真', '喜欢独处',
    '自信心强', '自信心弱', '竞争意识强', '喜欢动手',
]
INTEREST_OPTIONS = [
    '篮球', '足球', '乒乓球', '羽毛球', '跆拳道', '游泳', '跑步', '跳绳', '轮滑', '武术',
    '绘画', '钢琴', '小提琴', '古筝', '书法', '舞蹈', '合唱', '陶艺', '手工', '摄影',
    '数学思维', '编程', '机器人', '天文', '阅读', '写作', '英语', '科学实验', '围棋', '象棋',
    '动漫', '乐高', '魔方', '桌游', '模型制作', '登山', '露营', '放风筝', '配音', '电子竞技',
    '滑板', '钓鱼', '种植', '观察昆虫',
]
SOCIAL_TAG_OPTIONS = [
    '朋友多', '偏独处', '容易冲突', '受欢迎', '被边缘化倾向',
    '人缘好', '讲义气', '会照顾人', '热心肠', '调解小能手',
    '小太阳', '开心果', '孩子王', '暖心宝', '知心姐姐',
    '安静美少年', '低调实力派', '纪律模范', '学霸光环', '体育明星',
    '文艺骨干', '科技达人', '英语小达人', '行走的百科全书',
    '班级网红', '段子手', '帅气担当', '手工巧手', '古诗词小能手',
    '小小书法家', '冷面笑匠', '时间管理大师', '零食分享家',
]
RELATION_TYPES = ['母亲', '父亲', '爷爷', '奶奶', '外公', '外婆', '其他亲属']
EDUCATION_STYLES = ['协同型', '焦虑型', '放手型', '严格型', '质疑型']
AVAILABILITY_OPTIONS = ['工作日有空', '周末有空', '线上', '线下', '可担任家长志愿者']


def _style_header(ws, headers, widths):
    for col, (header, width) in enumerate(zip(headers, widths), 1):
        cell = ws.cell(row=1, column=col, value=header)
        cell.font = HEADER_FONT_WHITE
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = THIN_BORDER
        ws.column_dimensions[openpyxl.utils.get_column_letter(col)].width = width


def _add_dropdown(ws, col_letter, options, min_row=2, max_row=500):
    """Add Excel data validation dropdown to a column."""
    dv = DataValidation(
        type="list",
        formula1='"' + ','.join(options) + '"',
        allow_blank=True,
        showDropDown=False,
    )
    dv.error = "请从下拉列表中选择"
    dv.errorTitle = "无效输入"
    dv.prompt = "请从下拉列表中选择"
    dv.promptTitle = "选项"
    dv.sqref = f"{col_letter}{min_row}:{col_letter}{max_row}"
    ws.add_data_validation(dv)


def _add_options_sheet(wb, sheet_name, categories: dict):
    """Add a reference sheet listing all available options per field."""
    ws = wb.create_sheet(sheet_name)
    row = 1
    for category, options in categories.items():
        cell = ws.cell(row=row, column=1, value=category)
        cell.font = Font(name='微软雅黑', bold=True, size=11)
        row += 1
        for opt in options:
            cell = ws.cell(row=row, column=1, value=opt)
            cell.font = Font(name='微软雅黑', size=10)
            cell.fill = OPTION_FILL
            cell.border = THIN_BORDER
            row += 1
        row += 1
    ws.column_dimensions['A'].width = 30


# ===================== Student + Parent Integrated Template =====================

@router.get("/students/template")
async def download_student_template():
    """Download Excel template for batch import with parent dimension."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "学生与家长导入"

    headers = [
        '姓名 *',
        '性别',
        '班级角色',
        '性格标签（多个用逗号分隔）',
        '兴趣爱好（多个用逗号分隔）',
        '社交特点（多个用逗号分隔）',
        '整体水平',
        '优势项',
        '薄弱项',
        '学习习惯',
        '行为关注点',
        '特殊需求',
        # 家长信息（与添加学生表单一致）
        '家长标识（姓名+关系）',
        '家长关系类型',
        '教育风格',
        '沟通注意点',
        '可参与活动（多个用逗号分隔）',
    ]
    widths = [16, 8, 12, 30, 30, 30, 15, 15, 15, 15, 25, 25, 22, 12, 14, 30, 35]
    _style_header(ws, headers, widths)
    ws.row_dimensions[1].height = 30
    ws.freeze_panes = 'A2'

    # Example row
    example_data = [
        '张三', '男', '班长',
        '外向活泼,责任感强',
        '运动,科学',
        '朋友多',
        '中等偏上', '数学,英语', '语文,古诗文', '需加强时间管理',
        '课间活动需注意安全', '花粉过敏',
        '张三妈妈', '母亲', '协同型',
        '对成绩敏感，沟通时注意措辞',
        '工作日有空,线上',
    ]
    for col, val in enumerate(example_data, 1):
        cell = ws.cell(row=2, column=col, value=val)
        cell.fill = EXAMPLE_FILL
        cell.border = THIN_BORDER
        cell.font = Font(name='微软雅黑', size=10)
    ws.row_dimensions[2].height = 22

    # Add data validation dropdowns for every column with preset options
    _add_dropdown(ws, 'B', GENDER_OPTIONS)           # 性别
    _add_dropdown(ws, 'D', CHARACTER_TAGS)           # 性格标签
    _add_dropdown(ws, 'E', INTEREST_OPTIONS)         # 兴趣爱好
    _add_dropdown(ws, 'F', SOCIAL_TAG_OPTIONS)       # 社交特点
    _add_dropdown(ws, 'N', RELATION_TYPES)           # 家长关系类型
    _add_dropdown(ws, 'O', EDUCATION_STYLES)         # 教育风格
    _add_dropdown(ws, 'Q', AVAILABILITY_OPTIONS)     # 可参与活动

    # Add options reference sheet
    _add_options_sheet(wb, "可选选项参考", {
        "性别": GENDER_OPTIONS,
        "性格标签": CHARACTER_TAGS,
        "兴趣爱好": INTEREST_OPTIONS,
        "社交特点": SOCIAL_TAG_OPTIONS,
        "家长关系类型": RELATION_TYPES,
        "教育风格": EDUCATION_STYLES,
        "可参与活动": AVAILABILITY_OPTIONS,
    })

    # Instructions sheet
    ws2 = wb.create_sheet("填写说明")
    instructions = [
        ["字段", "说明", "是否必填"],
        ["姓名", "学生的姓名姓名，如张三→zhangsan，不可重复", "是"],
        ["性别", "从下拉列表选择 男 或 女", "否"],
        ["班级角色", "如：班长、学习委员、小组长等", "否"],
        ["性格标签", "多个用逗号分隔，可选值见[可选选项参考]表", "否"],
        ["兴趣爱好", "多个用逗号分隔，可选值见[可选选项参考]表", "否"],
        ["社交特点", "多个用逗号分隔，可选值见[可选选项参考]表", "否"],
        ["整体水平", "如：优秀、中等偏上、中等、中等偏下、需加强", "否"],
        ["优势项", "如：数学、语文、英语发音标准", "否"],
        ["薄弱项", "如：计算题容易抄错、古诗文背诵需加强", "否"],
        ["学习习惯", "如：专注、容易分心、拖延、认真、马虎", "否"],
        ["行为关注点", "需要特别关注的行为方面", "否"],
        ["特殊需求", "如过敏情况、服药需求、身体限制等", "否"],
        ["", "", ""],
        ["--- 以下为家长信息 ---", "", ""],
        ["家长标识", "学生姓名+关系，如：zhangsan妈妈", "否"],
        ["家长关系类型", "从下拉列表选择，如：母亲、父亲等", "否"],
        ["教育风格", "从下拉列表选择：协同型、焦虑型、放手型、严格型、质疑型", "否"],
        ["沟通注意点", "自定义文本，如：对成绩敏感，沟通时注意措辞", "否"],
        ["可参与活动", "多个用逗号分隔，可选值见[可选选项参考]表", "否"],
        ["", "", ""],
        ["提示", "如需为一个学生导入多位家长，请在下方重复填写该学生的姓名并填写不同家长信息。", ""],
    ]
    for i, row in enumerate(instructions, 1):
        for j, val in enumerate(row, 1):
            cell = ws2.cell(row=i, column=j, value=val)
            cell.border = THIN_BORDER
            cell.font = Font(name='微软雅黑', size=10)
            if i == 1:
                cell.font = HEADER_FONT_WHITE
                cell.fill = HEADER_FILL
    ws2.column_dimensions['A'].width = 22
    ws2.column_dimensions['B'].width = 60
    ws2.column_dimensions['C'].width = 10

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=student_import_template.xlsx"}
    )


@router.post("/students/upload")
async def upload_students(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Batch import students and their parents from Excel file."""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(400, "请上传 .xlsx 或 .xls 格式文件")

    content = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(content))
    ws = wb.active

    created_students = []
    created_parents = []
    errors = []

    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
        if not row[0]:
            continue

        pinyin = str(row[0]).strip()
        gender = str(row[1] or '').strip()
        role = str(row[2] or '').strip()
        character_tags_raw = str(row[3] or '').strip()
        interests_raw = str(row[4] or '').strip()
        social_tags_raw = str(row[5] or '').strip()
        overall_level = str(row[6] or '').strip()
        strengths = str(row[7] or '').strip()
        weaknesses = str(row[8] or '').strip()
        study_habit = str(row[9] or '').strip()
        behavior_notes = str(row[10] or '').strip()
        special_needs = str(row[11] or '').strip() if len(row) > 11 else ''

        # Parent fields
        parent_pinyin = str(row[12] or '').strip() if len(row) > 12 else ''
        parent_relation = str(row[13] or '').strip() if len(row) > 13 else ''
        parent_education = str(row[14] or '').strip() if len(row) > 14 else ''
        parent_notes = str(row[15] or '').strip() if len(row) > 15 else ''
        parent_availability_raw = str(row[16] or '').strip() if len(row) > 16 else ''

        # Check if student already exists for this user
        existing = await db.execute(
            select(Student).where(and_(Student.name == pinyin, Student.user_id == current_user.id))
        )
        student = existing.scalar_one_or_none()

        if not student:
            character_tags = [t.strip() for t in character_tags_raw.split(',') if t.strip()] if character_tags_raw else []
            interests = [t.strip() for t in interests_raw.split(',') if t.strip()] if interests_raw else []
            social_tags = [t.strip() for t in social_tags_raw.split(',') if t.strip()] if social_tags_raw else []

            learning_profile = {}
            if overall_level:
                learning_profile['整体水平'] = overall_level
            if strengths:
                learning_profile['优势项'] = strengths
            if weaknesses:
                learning_profile['薄弱项'] = weaknesses
            if study_habit:
                learning_profile['学习习惯'] = study_habit

            student = Student(
                name=pinyin,
                gender=gender,
                role=role,
                character_tags=character_tags,
                interests=interests,
                social_tags=social_tags,
                learning_profile=learning_profile,
                behavior_notes=behavior_notes,
                special_needs=special_needs,
                user_id=current_user.id,
            )
            db.add(student)
            await db.flush()
            created_students.append(pinyin)

        # Import parent if provided
        if parent_pinyin or parent_relation:
            parent_availability = [a.strip() for a in parent_availability_raw.split(',') if a.strip()] if parent_availability_raw else []
            parent = Parent(
                student_id=student.id,
                name=parent_pinyin,
                relation_type=parent_relation,
                education_style=parent_education,
                communication_notes=parent_notes,
                availability=parent_availability,
                user_id=current_user.id,
            )
            db.add(parent)
            created_parents.append(f"{parent_pinyin}({pinyin})")

    await db.commit()
    return {
        "created": len(created_students),
        "students": created_students,
        "parents": created_parents,
        "errors": errors,
    }


# ===================== Parent-Only Template =====================

@router.get("/parents/template")
async def download_parent_template():
    """Download Excel template for standalone parent import."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "家长导入"

    headers = [
        '学生姓名 *',
        '家长标识（学生姓名+关系）*',
        '关系类型 *',
        '教育风格',
        '沟通注意点',
        '可参与活动（多个用逗号分隔）',
    ]
    widths = [18, 22, 14, 14, 30, 35]
    _style_header(ws, headers, widths)
    ws.row_dimensions[1].height = 25
    ws.freeze_panes = 'A2'

    example_data = [
        '张三', '张三妈妈', '母亲',
        '协同型', '对成绩敏感，沟通时注意措辞',
        '工作日有空,线上',
    ]
    for col, val in enumerate(example_data, 1):
        cell = ws.cell(row=2, column=col, value=val)
        cell.fill = EXAMPLE_FILL
        cell.border = THIN_BORDER
        cell.font = Font(name='微软雅黑', size=10)
    ws.row_dimensions[2].height = 22

    # Dropdown validation for every column
    _add_dropdown(ws, 'C', RELATION_TYPES)        # 关系类型
    _add_dropdown(ws, 'D', EDUCATION_STYLES)      # 教育风格
    _add_dropdown(ws, 'F', AVAILABILITY_OPTIONS)  # 可参与活动

    _add_options_sheet(wb, "可选选项参考", {
        "家长关系类型": RELATION_TYPES,
        "教育风格": EDUCATION_STYLES,
        "可参与活动": AVAILABILITY_OPTIONS,
    })

    ws2 = wb.create_sheet("填写说明")
    instructions = [
        ["字段", "说明", "是否必填"],
        ["学生姓名", "关联学生的姓名，必须在系统中已存在", "是"],
        ["家长标识", "学生姓名+关系，如：zhangsan妈妈", "是"],
        ["关系类型", "从下拉列表选择", "是"],
        ["教育风格", "从下拉列表选择", "否"],
        ["沟通注意点", "自定义文本", "否"],
        ["可参与活动", "多个用逗号分隔，可选值见[可选选项参考]表", "否"],
    ]
    for i, row in enumerate(instructions, 1):
        for j, val in enumerate(row, 1):
            cell = ws2.cell(row=i, column=j, value=val)
            cell.border = THIN_BORDER
            cell.font = Font(name='微软雅黑', size=10)
            if i == 1:
                cell.font = HEADER_FONT_WHITE
                cell.fill = HEADER_FILL
    ws2.column_dimensions['A'].width = 22
    ws2.column_dimensions['B'].width = 55
    ws2.column_dimensions['C'].width = 10

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=parent_import_template.xlsx"}
    )


@router.post("/parents/upload")
async def upload_parents(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Batch import parents from Excel file."""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(400, "请上传 .xlsx 或 .xls 格式文件")

    content = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(content))
    ws = wb.active

    created = []
    errors = []
    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
        if not row[0] or not row[1]:
            continue

        student_pinyin = str(row[0]).strip()
        parent_pinyin = str(row[1]).strip()
        relation_type = str(row[2] or '').strip()
        education_style = str(row[3] or '').strip()
        communication_notes = str(row[4] or '').strip()
        availability_raw = str(row[5] or '').strip()

        # Find student (must belong to current user)
        result = await db.execute(
            select(Student).where(and_(Student.name == student_pinyin, Student.user_id == current_user.id))
        )
        student = result.scalar_one_or_none()
        if not student:
            errors.append(f"第{row_idx}行: 学生'{student_pinyin}'不存在，已跳过")
            continue

        availability = [a.strip() for a in availability_raw.split(',') if a.strip()] if availability_raw else []

        parent = Parent(
            student_id=student.id,
            name=parent_pinyin,
            relation_type=relation_type,
            education_style=education_style,
            communication_notes=communication_notes,
            availability=availability,
            user_id=current_user.id,
        )
        db.add(parent)
        created.append(parent_pinyin)

    await db.commit()
    return {"created": len(created), "parents": created, "errors": errors}
