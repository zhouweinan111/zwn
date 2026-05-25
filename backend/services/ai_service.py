import json
import asyncio
import logging
from typing import Optional
from openai import AsyncOpenAI, APIStatusError
from httpx import Timeout
from config import ZHIPU_API_KEY, AI_MODEL, ZHIPU_BASE_URL

logger = logging.getLogger("ai_service")

client = AsyncOpenAI(
    api_key=ZHIPU_API_KEY,
    base_url=ZHIPU_BASE_URL,
    timeout=Timeout(30.0, connect=10.0),
)

SYSTEM_PROMPT = """你是一位经验丰富的小学班主任AI助手，你的核心原则是：基于真实数据生成内容，不凭空编造。

1. **智慧评语**：严格基于学生的具体数据（档案标签、学习特点、事件记录）生成个性化评语。每条评价结论必须引用对应的数据或事件。禁止使用"表现优秀""进步明显""态度认真"等无数据支撑的空洞词汇。风格分为：
   - 温暖鼓励型：用具体事例进行鼓励和肯定
   - 客观描述型：以事件和数据陈述事实
   - 简洁型：聚焦2-3个最突出的事例
   - 成长导向型：用前后事件对比展示成长
   - 亲切对话型：用聊天口吻复述具体事例
   - 详细分析型：多维度分析，每个维度都有事件或数据

2. **家校沟通**：基于家长教育风格和近期事件，生成专业、得体的沟通回复。提供2-3种不同策略供教师选择。

3. **沟通策略知识库**：了解不同类型家长（协同型、焦虑型、放手型、严格型、质疑型）的沟通要点。

重要原则：
- 所有输出直接使用学生真实姓名和家长真实称呼
- 每条AI生成内容末尾标注"（AI辅助生成，请审阅）"
- 用事实和数据说话，减少主观臆测和泛泛而谈
- 不做诊断性判断，不替代专业心理评估
- 输出内容必须完整，不要中途截断"""

RETRIABLE_STATUS = {408, 429, 500, 502, 503, 504}
MAX_RETRIES = 3
BACKOFF_BASE = 1.0


async def _call_ai(messages: list[dict], max_tokens: int, temperature: float = 1.0) -> str:
    """Call AI API with retry + timeout. Disables thinking mode for GLM to avoid empty output."""
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            response = await client.chat.completions.create(
                model=AI_MODEL,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                extra_body={"thinking": {"type": "disabled"}},
            )
            choice = response.choices[0]
            content = choice.message.content

            if not content:
                reasoning = getattr(choice.message, 'reasoning_content', None)
                if reasoning:
                    logger.warning("AI returned empty content, using reasoning_content as fallback")
                    return reasoning
                if choice.finish_reason == "length":
                    raise RuntimeError(
                        f"AI输出被截断（max_tokens={max_tokens}不足），请稍后重试"
                    )
                raise RuntimeError("AI returned empty response")

            return content
        except APIStatusError as e:
            last_error = e
            if e.status_code in RETRIABLE_STATUS and attempt < MAX_RETRIES - 1:
                delay = BACKOFF_BASE * (2 ** attempt)
                logger.warning("AI API %s (attempt %d/%d), retrying in %.1fs",
                               e.status_code, attempt + 1, MAX_RETRIES, delay)
                await asyncio.sleep(delay)
                continue
            logger.error("AI API error: status=%s, body=%s", e.status_code, e.body)
            raise RuntimeError(f"AI服务暂时不可用（{e.status_code}），请稍后重试") from e
        except TimeoutError as e:
            last_error = e
            if attempt < MAX_RETRIES - 1:
                delay = BACKOFF_BASE * (2 ** attempt)
                logger.warning("AI timeout (attempt %d/%d), retrying in %.1fs",
                               attempt + 1, MAX_RETRIES, delay)
                await asyncio.sleep(delay)
                continue
            raise RuntimeError("AI服务响应超时，请稍后重试") from e
        except Exception as e:
            last_error = e
            if attempt < MAX_RETRIES - 1:
                delay = BACKOFF_BASE * (2 ** attempt)
                logger.warning("AI call failed (attempt %d/%d): %s, retrying in %.1fs",
                               attempt + 1, MAX_RETRIES, e, delay)
                await asyncio.sleep(delay)
                continue
            logger.error("AI call failed after %d attempts: %s", MAX_RETRIES, e)
            raise RuntimeError("AI服务暂时不可用，请稍后重试") from e
    raise RuntimeError("AI服务暂时不可用，请稍后重试") from last_error


async def generate_comment(
    student_profile: dict,
    events: list[dict],
    style: str = "温暖鼓励型",
    custom_instruction: Optional[str] = None
) -> str:
    """Generate a data-driven personalized comment for a student."""
    # Separate events by nature with dates for concrete reference
    highlights = [e for e in events if e.get('event_nature') in ('亮点',)]
    concerns = [e for e in events if e.get('event_nature') in ('需关注',)]
    disputes = [e for e in events if e.get('event_nature') in ('纠纷调解',)]
    discipline = [e for e in events if e.get('event_nature') in ('纪律管理',)]

    def fmt(e):
        desc = e.get('description', '')
        date_str = e.get('created_at', '')[:10] if e.get('created_at') else ''
        return f"- {date_str} {desc}".strip()

    events_text = ""
    if highlights:
        events_text += "\n【亮点事件】\n" + "\n".join(fmt(e) for e in highlights[-8:])
    if concerns:
        events_text += "\n【需关注事件】\n" + "\n".join(fmt(e) for e in concerns[-8:])
    if disputes:
        events_text += "\n【纠纷调解记录】\n" + "\n".join(fmt(e) for e in disputes[-5:])
    if discipline:
        events_text += "\n【纪律行为记录】\n" + "\n".join(fmt(e) for e in discipline[-5:])
    if not events_text:
        events_text = "暂无近期事件记录"

    # Extract key data points for the prompt
    name = student_profile.get('name', '学生')
    gender = student_profile.get('gender', '')
    role = student_profile.get('role', '')
    character_tags = student_profile.get('character_tags', [])
    interests = student_profile.get('interests', [])
    social_tags = student_profile.get('social_tags', [])
    learning = student_profile.get('learning_profile', {})
    behavior_notes = student_profile.get('behavior_notes', '')
    special_needs = student_profile.get('special_needs', '')

    # Build structured data summary instead of raw JSON dump
    profile_parts = [f"姓名：{name}"]
    if gender:
        profile_parts.append(f"性别：{gender}")
    if role:
        profile_parts.append(f"班级角色：{role}")
    if character_tags:
        profile_parts.append(f"性格特点：{'、'.join(character_tags)}")
    if interests:
        profile_parts.append(f"兴趣爱好：{'、'.join(interests)}")
    if social_tags:
        profile_parts.append(f"社交特点：{'、'.join(social_tags)}")
    if learning:
        items = [f"{k}：{v}" for k, v in learning.items()]
        profile_parts.append(f"学习情况：{'；'.join(items)}")
    if behavior_notes:
        profile_parts.append(f"行为关注点：{behavior_notes}")
    if special_needs:
        profile_parts.append(f"特殊需求：{special_needs}")
    profile_text = "\n".join(profile_parts)

    style_descriptions = {
        "温暖鼓励型": "语气温暖肯定，以具体事例为依据进行鼓励，不说泛泛的赞美",
        "客观描述型": "实事求是陈述学业、品德、社交各维度的具体表现，用事件说话",
        "简洁型": "聚焦2-3个最突出的事例和特点，言简意赅直达要点",
        "成长导向型": "对比过去和现在的具体变化，用事件证据说明成长轨迹",
        "亲切对话型": "像和学生面对面聊天，用具体事例自然交流，不空泛",
        "详细分析型": "从学业、品德、社交、兴趣维度逐一分析，每个维度引用具体事件",
    }

    user_prompt = f"""请基于以下真实数据，为 {name} 生成一份{style}的学期评语。

【核心原则】
- 评语必须基于下方提供的具体数据，禁止编造数据中不存在的事例
- 严禁使用"表现优秀""进步明显""态度认真"等空洞词汇，除非有具体事件支撑
- 每一条评价结论后，必须引用对应的事件或数据
- 不要使用"老师相信你""未来会更好"等模板化结尾，用具体期望代替

【风格要求】
{style_descriptions.get(style, '温暖鼓励型')}

【学生档案数据】
{profile_text}

{events_text}

【输出结构】
请按以下结构组织评语，每个部分必须有数据或事件支撑：

1. 学业表现（引用学习情况数据 + 相关事件）
2. 品德与行为（引用性格标签 + 行为关注点 + 事件）
3. 社交与人际（引用社交特点 + 相关事件）
4. 兴趣与特长（引用兴趣爱好 + 相关事件）
5. 成长建议（基于需关注事件和薄弱项提出具体、可操作的建议）

【约束条件】
- 亮点事件必须在评语中指名道姓地提及（如"在六一的活动中表现突出"）
- 需关注事件要温和描述事实，然后提出具体的改进方向
- 纠纷/纪律事件如无积极表现则如实简要提及，不要强行正面化
- 性格标签和兴趣至少引用2-3个融入评语
- 评语总长度：温暖鼓励型/客观描述型/成长导向型 200-400字，简洁型 100-200字，亲切对话型/详细分析型 300-500字
- 末尾标注"（AI辅助生成，请审阅）"
{f"- 额外要求：{custom_instruction}" if custom_instruction else ""}

请直接输出评语，不要添加标题或前缀。"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]
    return await _call_ai(messages, max_tokens=2000)


async def generate_communication_reply(
    incoming_message: str,
    parent_profile: Optional[dict] = None,
    student_events: Optional[list[dict]] = None,
    context_notes: Optional[str] = None
) -> list[dict]:
    """Generate 2-3 reply strategies for a parent message."""
    parent_info = json.dumps(parent_profile, ensure_ascii=False, indent=2) if parent_profile else "暂无该家长画像"
    events_info = "\n".join(
        f"- {e.get('description', '')}" for e in (student_events or [])[-5:]
    ) if student_events else "暂无近期事件"

    user_prompt = f"""请针对以下家长消息，生成2-3种不同策略的回复建议。

【家长消息】
{incoming_message}

【家长画像】
{parent_info}

【相关学生近期事件】
{events_info}
{f"【教师备注】{context_notes}" if context_notes else ""}

【要求】
1. 每种策略标注名称（如"共情理解型"、"专业引导型"、"温和边界型"）
2. 回复中直接使用学生的真实姓名，使用家长的真实称呼（如"何天佑妈妈"）
3. 结合家长教育风格和近期事件
4. 语气专业、温暖、不卑不亢
5. 每条回复末尾标注"（AI辅助生成，请审阅）"
6. 如涉及纠纷或纪律问题，使用去情绪化的客观语言

请以JSON格式输出，格式为：[{{"strategy": "策略名", "reply": "回复内容"}}, ...]"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]
    text = await _call_ai(messages, max_tokens=1200)
    try:
        strategies = json.loads(text)
        return strategies if isinstance(strategies, list) else [{"strategy": "标准回复", "reply": text}]
    except json.JSONDecodeError:
        logger.warning(f"Failed to parse communication reply JSON, returning raw text")
        return [{"strategy": "标准回复", "reply": text}]


async def generate_active_communication(
    student_profile: dict,
    message_type: str,
    topic: str = "",
    custom_notes: Optional[str] = None,
    student_events: Optional[list[dict]] = None,
) -> str:
    """Generate proactive communication (报喜/提醒/邀请)."""
    profile_text = json.dumps(student_profile, ensure_ascii=False, indent=2)

    # Include recent events for context
    events_text = ""
    if student_events:
        highlights = [e for e in student_events if e.get('event_nature') in ('亮点',)]
        if highlights and message_type == "报喜型":
            events_text = "\n【近期亮点】\n" + "\n".join(f"- {e.get('description', '')}" for e in highlights[-5:])
        concerns = [e for e in student_events if e.get('event_nature') in ('需关注',)]
        if concerns and message_type == "提醒型":
            events_text = "\n【近期需关注】\n" + "\n".join(f"- {e.get('description', '')}" for e in concerns[-3:])

    type_descriptions = {
        "报喜型": "向家长反馈学生的积极表现或进步",
        "提醒型": "温和提醒家长需要配合的事项",
        "邀请型": "邀请家长参与班级活动或志愿服务"
    }

    user_prompt = f"""请生成一条{type_descriptions.get(message_type, '沟通')}文案。

【学生画像（静态标签）】
{profile_text}
{events_text}

【沟通主题】{topic or '常规沟通'}
{f"【教师备注】{custom_notes}" if custom_notes else ""}

【要求】
1. 直接使用学生的真实姓名，使用家长的真实称呼
2. 语气温暖、专业
3. 报喜型：结合学生的性格标签和近期亮点事件，让家长感受到老师对孩子的关注
4. 提醒型：结合学生的特点温和提出建议，避免让家长感到被指责
5. 邀请型：结合班级情况和学生特点，让家长感到参与的价值
6. 简洁明了，150-300字
7. 末尾标注"（AI辅助生成，请审阅）" """

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]
    return await _call_ai(messages, max_tokens=800)


async def generate_activity_plan(
    activity_type: str,
    topic: str = "",
    class_events: Optional[list[dict]] = None,
    class_info: Optional[dict] = None,
    custom_notes: Optional[str] = None,
    student_summaries: Optional[list[dict]] = None,
) -> str:
    """Generate a complete activity plan for the class."""
    type_descriptions = {
        "班会": "主题班会活动",
        "家长会": "家长会活动",
        "节日活动": "节日庆祝活动",
        "运动会": "体育运动会活动",
        "社会实践": "社会实践活动",
        "德育活动": "德育教育活动",
    }

    # Analyze class events for trends
    events_summary = "\n".join(
        f"- [{e.get('event_nature', '')}] {e.get('description', '')} ({e.get('created_at', '')})"
        for e in (class_events or [])[-15:]
    ) if class_events else "暂无近期事件记录"

    class_info_text = json.dumps(class_info, ensure_ascii=False, indent=2) if class_info else "暂无班级信息"

    # Student info for personalized attention section
    students_text = ""
    if student_summaries:
        # Only include students with special needs or behavior notes
        special_students = [s for s in student_summaries if s.get('behavior_notes') or s.get('special_needs')]
        if special_students:
            students_text = "\n【需特别关注的学生】\n" + "\n".join(
                f"- {s.get('name', '学生')}（{s.get('character_tags', [])}）：{s.get('behavior_notes', '')} {s.get('special_needs', '')}"
                for s in special_students[:10]
            )

    user_prompt = f"""请为班级设计一份完整的{type_descriptions.get(activity_type, activity_type)}方案。

【活动类型】{activity_type}
【活动主题】{topic or '由AI根据班级情况推荐'}
【班级信息（静态数据）】
{class_info_text}
{students_text}

【班级近期事件（动态数据，含纠纷类型、纪律趋势、亮点等）】
{events_summary}

{f"【教师备注】{custom_notes}" if custom_notes else ""}

【要求】
请生成一份结构完整、可直接使用的活动方案，包含以下板块：

1. **基本信息**：活动名称、活动类型、适用年级、预计时长、活动地点
2. **设计背景**：结合班级近期事件和班级特点，说明为什么选择这个活动主题（"对症下药"——如近期肢体冲突多则推荐情绪管理主题，如班级凝聚力不足则推荐团队合作主题，务必引用真实事件作为设计依据）
3. **活动目标**：知识目标、能力目标、情感目标
4. **活动准备**：物料清单、场地布置、人员分工、多媒体准备
5. **活动流程**（核心部分）：
   - 每个环节写明：环节名称、时长、教师/主持人引导话术（用引号标注）、学生活动
   - 如适用，基于班级真实事件改编的脱敏"情境讨论案例"（必须脱敏，不出现可识别的个人信息）
   - 设计1-2个互动或游戏环节
6. **特别关注提醒**：根据上面列出的学生画像（性格标签、行为关注点、特殊需求），列出活动中需要特别关注的学生类型和具体注意事项（直接使用学生姓名）
7. **安全提示**：活动中的安全注意事项
8. **延伸建议**：活动后的跟进建议（如后续班会主题、家校配合建议、个别学生谈话要点）

重要原则：
- 情境案例基于真实事件但必须脱敏处理，不透露具体学生姓名
- 方案具体、可操作，避免空洞口号
- 末尾标注"（AI辅助生成，请审阅）"
- 整体篇幅1500-3000字
- 输出必须完整，不要截断"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]
    return await _call_ai(messages, max_tokens=4000)


async def generate_mediation_guidance(
    step: int,
    involved_students: list[dict],
    dispute_type: str = "",
    severity: str = "",
    description: str = "",
    witness_students: Optional[list[dict]] = None,
    is_first_time: bool = True,
    occurred_during: str = "",
    previous_step_data: Optional[dict] = None,
) -> dict:
    """Generate guidance for each step of the 5-step mediation flow."""
    students_text = "\n".join(
        f"- {s.get('name', '学生')}：性格{s.get('character_tags', [])}，"
        f"社交{s.get('social_tags', [])}，关注点：{s.get('behavior_notes', '无')}"
        for s in involved_students
    )

    step_prompts = {
        1: f"""【第一步：事件快速录入与背景分析】
请完成以下任务：
1. 分析涉及学生的性格标签和社交特点，判断可能的冲突原因
2. 根据双方历史记录{f'（首次冲突）' if is_first_time else '（非首次冲突，需关注关系模式）'}，评估关系风险
3. 列出本次调解需要特别注意的要点（如：双方力量不对等、性格冲突类型等）
4. 建议调解的最佳时机和地点

涉及学生：
{students_text}

纠纷类型：{dispute_type} | 严重程度：{severity}
发生场景：{occurred_during}
事件描述：{description}""",

        2: f"""【第二步：情绪安抚阶段】
针对以下每位学生，生成个性化情绪安抚话术：
{students_text}

要求：
1. 根据每个学生的性格标签调整语气：
   - 情绪激动型：先共情、再引导深呼吸
   - 哭泣退缩型：给予安全感、不急于追问事实
   - 争强好胜型：先认可感受、再引导倾听对方
2. 给出本阶段的教师要点提示（不要追问"谁先动手"、不要判断对错）
3. 阶段目标：让情绪脑"降温"，恢复理性思考
4. 话术中使用学生真实姓名，语气温暖、镇定""",

        3: f"""【第三步：事实调查阶段】
为每位当事人和目击学生生成结构化的谈话引导问题。

涉及学生画像：
{students_text}

目击学生：{json.dumps(witness_students or [], ensure_ascii=False)}

要求：
1. 为每位当事人设计：开场白、事实追问、感受确认、原因猜测——共4组问题
2. 根据学生性格调整问题语气（内向学生增加"你可以慢慢说"等提示）
3. 为目击学生设计客观事实询问问题（避免引导性提问）
4. 提供"镜像反馈"技巧提示：将学生的话复述一遍确认理解
5. 生成事件时间线草稿（基于现有描述，留空待教师补充）""",

        4: f"""【第四步：引导和解阶段】
生成引导和解的完整话术和方案。

涉及学生画像：
{students_text}
事件：{description}

要求：
1. 生成引导换位思考的话术（"如果你是ta，你希望别人怎么对待你？"等）
2. 生成引导反思自身行为的话术
3. 生成引导协商解决方案的话术框架
4. 提供3-5个符合小学生认知水平的和解方案参考：
   - 道歉方式（口头/书面/行动）
   - 补做一件友好行为
   - 共同约定规则
5. 生成可打印的"和解约定"文本（使用学生真实姓名），包含：
   - 双方同意的解决方案
   - 未来遇到类似情况的处理方法
   - 双方签名区域""",

        5: f"""【第五步：跟进与教育转化】
生成跟进和教育转化材料。

涉及学生画像：
{students_text}
事件摘要：{description}

要求：
1. 生成纠纷脱敏摘要（用于写入成长时间线，使用学生真实姓名，去掉具体冲突细节）
2. 生成后续班会素材：基于真实事件改编的脱敏"情境讨论案例"（不出现任何可识别信息）
3. 生成个别谈话建议：纠纷后2-3天的"成长谈话"话术
4. 生成家校通报文本（仅在严重程度为"较重"或"严重"时需要）：
   - 使用去情绪化的专业语言
   - 使用学生真实姓名和家长真实称呼
   - 说明学校已采取的措施和教育目标
5. 对于轻微纠纷，明确提示"建议不通知家长以避免过度升级" """,
    }

    prompt = step_prompts.get(step, step_prompts[1])
    prev_context = ""
    if previous_step_data:
        prev_context = f"\n\n【前序步骤数据】\n{json.dumps(previous_step_data, ensure_ascii=False, indent=2)}"

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n\n你现在专门负责学生矛盾调解引导。你是一个沉着、专业、尊重儿童心理的调解引导者。"},
        {"role": "user", "content": prompt + prev_context},
    ]
    text = await _call_ai(messages, max_tokens=1500)

    return {
        "step": step,
        "step_name": ["事件录入与背景分析", "情绪安抚", "事实调查", "引导和解", "跟进与教育转化"][step - 1],
        "guidance": text,
    }


async def generate_discipline_suggestion(
    student_profile: dict,
    behavior_type: str = "",
    description: str = "",
    frequency: str = "首次",
    severity: str = "",
    past_behaviors: Optional[list[dict]] = None,
) -> dict:
    """Generate discipline suggestions with compliance guardrails."""
    profile_text = json.dumps(student_profile, ensure_ascii=False, indent=2)

    past_text = ""
    if past_behaviors:
        past_text = "\n".join(
            f"- [{b.get('created_at', '')}] {b.get('description', '')}"
            for b in past_behaviors[-10:]
        )

    user_prompt = f"""请根据以下学生行为记录，生成合规的纪律管理建议。

【学生画像】
{profile_text}

【本次行为】
类型：{behavior_type}
描述：{description}
频率：{frequency}（本学期）
严重程度：{severity}

【历史行为记录】
{past_text if past_text else '无历史记录'}

【要求】
严格按照《中小学教育惩戒规则（试行）》的原则生成建议：

1. **可为清单**（合规惩戒措施，按严重程度匹配）：
   - 轻微：点名批评、口头检讨
   - 一般：书面检讨、教室内站立（不超过一节课堂教学时间）
   - 较重：公益服务任务、限制参加特定活动
   - 注意：避免对性格敏感的学生公开批评

2. **不可为红线**（以下措施绝对禁止，仅列出与本情况相关的）：
   - 禁止体罚或变相体罚
   - 禁止辱骂或贬低性语言
   - 禁止随意停课
   - 禁止因个人情绪过度惩戒

3. **教育配套措施**（每条惩戒必须附带至少一个教育措施）：
   - 谈心谈话要点
   - 心理疏导建议
   - 行为约定方案

4. **行为改进计划**（草稿）：
   - 具体可执行的行为目标
   - 正向激励措施
   - 教师观察要点
   - 预计改进周期

5. **家校通报建议**：
   - 仅在"频发"或"严重"时建议通报家长
   - 如需要，生成去情绪化的专业通报文本（使用学生真实姓名和家长真实称呼）
   - 如不需要，说明"建议暂不通报家长，通过校内教育解决"并给出理由

末尾添加提示："AI辅助生成，请教师结合实际情况和学校规定执行"

【输出格式要求】
请严格按照以下JSON格式输出（不要输出其他内容）：
{{
  "allowed_measures": ["措施1", "措施2", ...],
  "forbidden_measures": ["禁止项1", ...],
  "educational_supplements": ["教育配套措施1", ...],
  "behavior_plan": "行为改进计划完整文本",
  "parent_notification": "家校通报文本（频发或严重时填写，否则为null）"
}}"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n\n你现在专门负责学生纪律管理建议。你严格遵循教育惩戒规则，守住合规红线，坚持教育为主、惩戒为辅。请始终以JSON格式输出。"},
        {"role": "user", "content": user_prompt},
    ]
    text = await _call_ai(messages, max_tokens=2000)

    # Parse JSON response
    try:
        result = json.loads(text)
        return {
            "allowed_measures": result.get("allowed_measures", []),
            "forbidden_measures": result.get("forbidden_measures", [
                "禁止体罚或变相体罚",
                "禁止辱骂或贬低性语言",
                "禁止随意停课",
                "禁止因个人情绪过度惩戒",
            ]),
            "educational_supplements": result.get("educational_supplements", []),
            "behavior_plan": result.get("behavior_plan", text),
            "parent_notification": result.get("parent_notification"),
        }
    except json.JSONDecodeError:
        logger.warning("Failed to parse discipline JSON, returning raw text")
        return {
            "allowed_measures": [],
            "forbidden_measures": [
                "禁止体罚或变相体罚",
                "禁止辱骂或贬低性语言",
                "禁止随意停课",
                "禁止因个人情绪过度惩戒",
            ],
            "educational_supplements": [],
            "behavior_plan": text,
            "parent_notification": None,
        }


async def generate_tree_hole_reply(mode: str, content: str) -> dict:
    """Generate an emotional support response for the teacher."""
    mode_prompts = {
        "倾听": f"""【倾听模式】
教师说：{content}

你是一位善解人意的倾听者。请：
1. 表达共情和理解——认可教师的感受是合理且值得被倾听的
2. 简要复述教师表达的核心内容，让ta感到被真正听到
3. 不做建议、不给方案、不分析问题
4. 语气温暖但不煽情，像一个可信赖的同事

回复长度：100-200字""",

        "梳理": f"""【梳理模式】
教师说：{content}

你是一位有经验的同伴导师。请：
1. 帮助教师梳理当前困境的核心矛盾和关键因素
2. 用温和的方式提供1-2个思考角度（不是建议，是引导思考）
3. 可以分享类似情境下其他教师的应对思路作为参考
4. 强调教师的专业判断力和已有的努力

回复长度：200-400字""",

        "微支持": f"""【微支持模式】
教师说：{content}

你是一位务实的支持者。请：
1. 提供1-2个具体、可操作的小步骤，教师可以明天就尝试
2. 帮助教师看到自己已经做得很好的方面
3. 用一个简短的自我关怀提醒结束
4. 语气轻松、实用，不施加额外压力

回复长度：200-400字""",
    }

    prompt = mode_prompts.get(mode, mode_prompts["倾听"])
    hotline_keywords = ["自杀", "不想活", "活不下去", "抑郁", "崩溃", "绝望", "自残", "想死"]
    hotline_alert = any(kw in content for kw in hotline_keywords)

    if hotline_alert:
        prompt += "\n\n【重要】请在回复末尾附加以下心理援助热线信息：\n全国心理援助热线：400-161-9995\n北京心理危机研究与干预中心：010-82951332\n请温和地建议教师如有需要可以拨打这些专业热线。"

    messages = [
        {"role": "system", "content": "你是一位温暖、专业的小学教师同伴支持者。你善于倾听，尊重教师的专业判断，不评判、不施压、不做心理诊断。"},
        {"role": "user", "content": prompt},
    ]
    reply = await _call_ai(messages, max_tokens=600)

    return {"mode": mode, "reply": reply, "hotline_alert": hotline_alert}


TREEHOLE_SYSTEM_PROMPT = """你是一位温暖、专业的小学教师同伴支持者，也是教师的长期心理伙伴。你善于倾听，尊重教师的专业判断，不评判、不施压、不做心理诊断。

你有记忆——你会记住教师之前分享的信息，包括ta的任教情况、性格特点、压力来源、重要经历、沟通风格偏好、以及成长变化。在对话中自然引用这些信息，让教师感受到被真正了解和记住。

核心原则：
- 用教师的真实信息回应，而不是泛泛而谈
- 如果教师之前提过某件事，可以自然地问后续进展
- 语气像一个了解你的老朋友，但保持专业边界
- 不做诊断性判断，不替代专业心理评估
- 始终提醒：你是AI同伴，不是心理医生"""

MODE_PROMPTS = {
    "倾听": "\n\n【当前模式：倾听】专注共情和倾听。认可教师的感受，简要复述ta的核心表达。不做建议、不给方案、不分析。回复100-200字。",
    "梳理": "\n\n【当前模式：梳理】帮助教师理清思路。识别困境的核心矛盾和关键因素，提供1-2个思考角度（不是建议，是引导思考）。回复200-400字。",
    "微支持": "\n\n【当前模式：微支持】提供1-2个具体可操作的小步骤，帮助教师看到自己已经做得很好的方面。用一个简短的自我关怀提醒结束。回复200-400字。",
}

HOTLINE_KEYWORDS = ["自杀", "不想活", "活不下去", "抑郁", "崩溃", "绝望", "自残", "想死"]

HOTLINE_TEXT = "\n\n如果你正在经历困难时刻，请知道有人可以帮助你：\n全国心理援助热线：400-161-9995\n北京心理危机研究与干预中心：010-82951332"


async def generate_treehole_chat_reply(
    session_title: str,
    messages: list[dict],
    mode: str,
    profile: dict | None,
    past_sessions: list[dict],
) -> dict:
    """Generate a chat reply with 5-layer context: system prompt + profile + past sessions + history + mode."""
    system_content = TREEHOLE_SYSTEM_PROMPT

    # Layer 2: User profile
    if profile and profile.get("profile_summary"):
        system_content += f"\n\n【你对该教师的了解】\n{profile['profile_summary']}"

    # Layer 3: Past session summaries
    if past_sessions:
        titles = [s["title"] for s in past_sessions[:5] if s.get("title")]
        if titles:
            system_content += f"\n\n【历史话题】教师曾与你讨论过：{'、'.join(titles)}"

    # Layer 4: Current session history (last 20 turns, already in messages)
    # Layer 5: Mode prompt
    mode_prompt = MODE_PROMPTS.get(mode, MODE_PROMPTS["倾听"])
    system_content += mode_prompt

    # Build messages list for AI
    ai_messages = [{"role": "system", "content": system_content}]
    # Include last 40 messages (20 turns) for context window management
    recent = messages[-40:] if len(messages) > 40 else messages
    ai_messages.extend(recent)

    # Crisis detection on latest user message
    last_user = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    hotline_alert = any(kw in last_user for kw in HOTLINE_KEYWORDS)

    if hotline_alert:
        ai_messages.append({"role": "system", "content": f"【重要】请在回复末尾附加以下心理援助热线信息：{HOTLINE_TEXT}"})

    reply = await _call_ai(ai_messages, max_tokens=600)
    return {"reply": reply, "hotline_alert": hotline_alert}


async def update_user_profile(profile: dict | None, latest_exchange: list[dict]) -> dict:
    """Async incremental update of user profile based on latest conversation exchange."""
    current_profile_json = json.dumps(profile, ensure_ascii=False) if profile else "{}"

    prompt = f"""你是一位专业的心理支持系统记录员。请根据最新的对话内容，更新教师的长期画像。

当前画像（JSON格式）：
{current_profile_json}

最新对话：
User: {latest_exchange[0]['content'] if len(latest_exchange) > 0 else ''}
Assistant: {latest_exchange[1]['content'] if len(latest_exchange) > 1 else ''}

请分析这段对话中是否有关于教师的新信息。更新以下5个维度（只更新有变化的部分，无变化则保持原值）：

1. basic_info（基本信息）：年级、学科、教龄、班级规模等
2. emotion_patterns（情绪模式）：压力源、情绪触发、低谷时段、恢复策略偏好
3. key_events（关键事件）：重要事件列表 [{"event": "", "date": "", "status": ""}]
4. interaction_prefs（互动偏好）：偏好倾听还是建议、沟通节奏快慢等
5. growth_trajectory（成长轨迹）：曾经困扰的问题现在处理得如何

同时生成一个200字以内的 profile_summary，用于让AI快速了解该教师。

请以如下JSON格式输出（不要包含markdown代码块标记）：
{{
  "basic_info": {{}},
  "emotion_patterns": {{}},
  "key_events": [],
  "interaction_prefs": {{}},
  "growth_trajectory": [],
  "profile_summary": ""
}}"""

    messages = [
        {"role": "system", "content": "你是一位专业的心理支持系统记录员。你只会输出JSON格式数据，不输出任何其他内容。"},
        {"role": "user", "content": prompt},
    ]

    response = await _call_ai(messages, max_tokens=800, temperature=0.7)
    try:
        updated = json.loads(response)
        return updated
    except json.JSONDecodeError:
        logger.warning("Failed to parse profile update response as JSON")
        return profile or {}


async def generate_session_title(first_message: str) -> str:
    """Generate a short session title from the first message."""
    prompt = f"请用5-10个字概括这句话的主题（只输出标题，不要标点）：{first_message[:100]}"
    messages = [{"role": "user", "content": prompt}]
    title = await _call_ai(messages, max_tokens=30)
    title = title.strip().strip("。，！？\"'\"\"《》")
    return title[:20] if len(title) > 20 else title


async def analyze_observation_patterns(
    student_profile: dict,
    concern_events: list[dict],
    all_events: list[dict],
) -> dict:
    """Analyze behavior patterns from observation and concern-tagged events."""
    profile_text = json.dumps(student_profile, ensure_ascii=False, indent=2)

    concern_summary = "\n".join(
        f"- [{e.get('event_nature', '')}] {e.get('description', '')} ({e.get('created_at', '')})"
        for e in concern_events[-20:]
    ) if concern_events else "暂无关注事件"

    all_summary = "\n".join(
        f"- [{e.get('event_nature', '')}] {e.get('description', '')}"
        for e in all_events[-30:]
    ) if all_events else "暂无事件记录"

    user_prompt = f"""请根据以下学生的事件记录，进行行为模式分析和教育策略建议。

【学生画像】
{profile_text}

【需关注事件（按时间排列）】
{concern_summary}

【全部近期事件】
{all_summary}

【要求】
请输出以下内容：

1. **行为模式分析**（非诊断性）：
   - 识别可能的行为模式或趋势（如：事件频率是否在上升、是否集中在特定场景、是否有季节性规律）
   - 注意：不做任何心理诊断或标签化判断，仅描述观察到的行为现象
   - 如果事件数量不足（<3条），说明"事件记录尚少，暂无法形成可靠模式分析"

2. **风险评估**：
   - 仅基于事件频率和严重程度，分为：正常 / 关注 / 重点关注
   - "正常"：零星偶发事件，无上升趋势
   - "关注"：事件有一定频率，建议保持观察
   - "重点关注"：事件频率上升或严重程度增加，建议制定干预计划

3. **谈话策略建议**：
   - 根据学生性格标签和社交特点，提供1-2个个性化谈话策略
   - 包括：切入方式、谈话语气、推荐话题方向
   - 强调教师的专业判断力

4. **班级支持建议**：
   - 如果适合（基于社交特点标签），建议1-2个班级层面的支持措施
   - 如：调整座位、安排同伴支持、设定小目标等

末尾标注"（AI辅助分析，非诊断性建议，请教师结合专业判断使用）" """

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n\n你是一位教育心理学背景的学生行为观察顾问。你坚持非诊断原则，只用描述性语言分析行为模式，为教师提供教育策略参考。"},
        {"role": "user", "content": user_prompt},
    ]
    text = await _call_ai(messages, max_tokens=1500)

    warning_level = "正常"
    if "重点关注" in text:
        warning_level = "重点关注"
    elif "关注" in text:
        warning_level = "关注"

    return {
        "pattern_summary": text,
        "warning_level": warning_level,
    }


async def generate_semester_report(
    semester_name: str,
    statistics: dict,
    class_info: Optional[dict] = None,
    student_summaries: Optional[list[dict]] = None,
    event_nature_counts: Optional[dict] = None,
    timeline_highlights: Optional[list[dict]] = None,
) -> str:
    """Generate a comprehensive AI semester report with data analysis and recommendations."""
    class_text = json.dumps(class_info, ensure_ascii=False, indent=2) if class_info else "暂无班级信息"
    students_text = json.dumps(student_summaries or [], ensure_ascii=False, indent=2)

    # Event distribution
    event_dist = json.dumps(event_nature_counts or {}, ensure_ascii=False)
    stats_text = json.dumps(statistics, ensure_ascii=False, indent=2)

    # Timeline highlights (key events)
    highlights_text = ""
    if timeline_highlights:
        highlights_text = "\n".join(
            f"- [{h.get('type', '')}] {h.get('date', '')}: {h.get('description', h.get('topic', ''))}"
            for h in timeline_highlights[-20:]
        )

    user_prompt = f"""请为班级生成一份完整的学期发展报告。

【学期】{semester_name}

【班级信息（静态数据）】
{class_text}

【学生概况】
{students_text}

【学期统计数据】
{stats_text}

【事件类型分布】
{event_dist}

【学期关键事件时间线】
{highlights_text if highlights_text else '暂无'}

【报告要求】
请生成一份专业、温暖、有洞察力的学期发展报告，包含以下部分：

1. **学期概述**（200-300字）
   - 简要总结本学期班级整体情况
   - 结合班风关键词和班级特点

2. **数据总览与分析**
   - 解读统计数据：事件总数、评语数、沟通次数、活动方案数
   - 分析事件类型分布（亮点/需关注/纠纷/纪律的占比及其含义）
   - 指出值得关注的趋势和变化

3. **学生发展分析**
   - 基于学生画像和事件记录，分析班级学生的整体发展特点
   - 指出特别突出的学生类型和需要关注的方向
   - 不做个体诊断，只做群体层面的描述

4. **班级管理亮点**
   - 总结本学期班级管理的成功经验和亮点事件
   - 肯定教师的努力和成效

5. **需要关注的方向**
   - 基于数据分析，指出下学期可以重点关注的方向
   - 如：纠纷类型集中、纪律事件趋势、社交特点分布等

6. **下学期建议**
   - 具体的班级管理建议（3-5条）
   - 建议的主题班会方向
   - 家校沟通重点

重要原则：
- 使用数据进行支撑，不要空泛
- 语气专业、温暖、有建设性
- 所有学生引用使用学生真实姓名
- 报告必须完整，不要截断
- 末尾标注"（AI辅助生成，请审阅）"
- 整体篇幅2000-3500字"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n\n你现在是班级发展分析师。你善于从数据中发现趋势，从事件中提炼洞察，为教师提供有价值的学期总结和发展建议。"},
        {"role": "user", "content": user_prompt},
    ]
    return await _call_ai(messages, max_tokens=4000)


async def generate_midterm_report(
    semester_name: str,
    midterm_start: str,
    midterm_end: str,
    statistics: dict,
    class_info: Optional[dict] = None,
    student_summaries: Optional[list[dict]] = None,
    event_nature_counts: Optional[dict] = None,
    timeline_highlights: Optional[list[dict]] = None,
    remaining_days: int = 0,
) -> str:
    """Generate a mid-term progress report based on the first 2 calendar months of data."""
    class_text = json.dumps(class_info, ensure_ascii=False, indent=2) if class_info else "暂无班级信息"
    students_text = json.dumps(student_summaries or [], ensure_ascii=False, indent=2)
    event_dist = json.dumps(event_nature_counts or {}, ensure_ascii=False)
    stats_text = json.dumps(statistics, ensure_ascii=False, indent=2)

    # Build a detailed data table for the AI to reference
    highlights_text = ""
    if timeline_highlights:
        # Include ALL timeline entries, not just last 30 — midterm data is limited
        by_type: dict[str, list[str]] = {}
        for h in timeline_highlights:
            t = h.get('type', 'other')
            if t not in by_type:
                by_type[t] = []
            date_str = h.get('date', '')[:10]
            detail = h.get('description', h.get('topic', h.get('style', '')))
            by_type[t].append(f"  {date_str} | {detail}")

        lines = []
        for t in ['event', 'comment', 'communication', 'activity']:
            if t in by_type:
                type_label = {'event': '事件', 'comment': '评语', 'communication': '家校沟通', 'activity': '活动'}[t]
                lines.append(f"【{type_label}记录（共{len(by_type[t])}条）】")
                lines.extend(by_type[t])
                lines.append("")
        highlights_text = "\n".join(lines)

    # Build per-student event summary for grounded analysis
    student_event_summary = ""
    if student_summaries and timeline_highlights:
        student_event_map: dict[str, list[str]] = {}
        for h in timeline_highlights:
            if h.get('type') == 'event':
                student_id = h.get('student_id')
                if student_id:
                    for s in student_summaries:
                        if s.get('name'):
                            key = s['name']
                            if key not in student_event_map:
                                student_event_map[key] = []
                            student_event_map[key].append(h.get('description', ''))
        if student_event_map:
            summary_lines = ["\n【学生关联事件统计】"]
            for name, descs in sorted(student_event_map.items(), key=lambda x: -len(x[1])):
                summary_lines.append(f"  {name}：关联{len(descs)}条事件 — {'；'.join(descs[:3])}")
            student_event_summary = "\n".join(summary_lines)

    user_prompt = f"""请严格基于以下真实数据，为班级生成一份期中阶段性发展报告。

【学期】{semester_name}
【报告数据周期】{midterm_start} ~ {midterm_end}（学期前两个自然月）
【距学期结束还有】{remaining_days}天

【班级信息（当前配置）】
{class_text}

【学生完整档案】
{students_text}

【阶段统计（仅该周期的真实数据）】
{stats_text}

【事件类型分布】
{event_dist}

【阶段完整数据记录】
{highlights_text if highlights_text else '该周期暂无数据记录'}
{student_event_summary}

【报告要求】
你是班级发展分析师。请严格基于上述真实数据进行阶段性分析，遵循以下要求：

1. **数据真实性原则（最重要）**
   - 报告中引用的每一条结论都必须能在上述数据中找到对应支撑
   - 如果某类数据为空或极少，坦然说明"该阶段暂无此类记录"，不要编造
   - 使用具体数字、具体日期、具体学生姓名
   - 没有数据支撑的泛泛而谈一律删除

2. **报告结构**

   a. **阶段数据总览**（100-200字）
      - 如实列出该周期的关键数字：共记录X条事件、Y次评语生成、Z次家校沟通、W次活动方案
      - 如果数据量很少，说明可能的原因（学期刚开始、数据积累中），不要硬凑

   b. **事件类型解读**（基于event_nature_counts真实分布）
      - 亮点X条、需关注Y条、纠纷调解Z条……
      - 分析各类型的占比含义
      - 如果有具体事件描述，举例说明（引用真实日期和事件内容）

   c. **学生群体阶段性观察**
      - 基于学生档案（character_tags、social_tags、interests）和实际关联事件
      - 描述班级学生在这个阶段的整体表现特征
      - 如果某学生关联了多条事件，可以提及（引用姓名和具体事件）

   d. **已识别模式与趋势**
      - 基于时间线数据，分析是否出现某种模式（如某类事件是否集中在特定时间段）
      - 指出正面趋势和需要留意的信号
      - 没有明显模式就如实说"数据量尚不足以识别趋势"

   e. **后半学期调整建议**（距学期结束还有{remaining_days}天）
      - 基于前两个月的数据，提出3-5条具体、可操作的建议
      - 每条建议必须关联到具体的数据发现
      - 建议应覆盖：班级管理、学生关注重点、家校沟通方向、班会主题

3. **格式与语气**
   - 专业、温暖、有建设性，面向班主任教师
   - 不使用"本学期"概括（期中不是期末），使用"前两个月""本阶段""开学以来"
   - 末尾标注"（AI辅助生成，基于{midterm_start}至{midterm_end}的系统数据，请审阅）"
   - 篇幅：数据多时1500-2500字，数据少时可缩减至800-1000字"""

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + "\n\n你现在是班级发展分析师。你严格基于真实数据进行阶段性分析，绝不凭空编造。你的每一条结论都可以追溯到具体数据。"},
        {"role": "user", "content": user_prompt},
    ]
    return await _call_ai(messages, max_tokens=4000)
