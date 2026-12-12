import { validateSession } from './core.mjs';

// This short example uses the same local comparison as pasted text.
export const bookClub = validateSession({
  version: 1,
  title: '示例 · 读书会通知',
  turns: [
    {
      id: 't1',
      label: '通知要求',
      text: '周六下午两点开始。\n本次读书会报名限额十二人。\n请自带水杯。',
    },
  ],
  artifacts: [
    {
      id: 'a1',
      title: '读书会通知',
      turnId: 't1',
      format: 'markdown',
      text: '周六下午两点开始。\n\n本次读书会报名限额二十人。\n\n现场提供茶点。',
    },
  ],
});

// Edited from the two user turns in this project's canvas task. Artifacts are
// deliberate demonstration rewrites, not transcripts of delivered features.
export const demo = validateSession({
  version: 1,
  title: 'Promptiff · Agent 比对画布',
  turns: [
    {
      id: 't1',
      label: '01 · 画布与 Agent 接入',
      text: '把这个网站的比对效果做得更像画布。用户可以选择当前或历史会话中单轮、多轮 prompt，并选择一个产出物预览。重点做好句子级语义比对，让用户看清最终输出与原意的出入。提供一段可以复制给 Agent 的安装指令，根据需要安装 Skill、CLI 或插件。本地算力足够时，数据和计算都留在本地；算力不足时可以付费使用远程 API。比对结果能在 Agent 侧边或本地浏览器打开。',
    },
    {
      id: 't2',
      label: '02 · 阅读体验与示例',
      text: '页面要有呼吸感，字体不要太多太乱，设计好用户旅程。用这个项目的 session 整理示例，最终方案要更完整，让人看出比对效果。修复 Markdown 标题高度，拉开句子语义视图的行间距。减少不必要的提示语，把配置集中在一起。正文字号小一些，参考 Obsidian 的 Markdown 阅读效果。使用单独的 worktree，避免与其他 session 的修改冲突。',
    },
  ],
  artifacts: [
    {
      id: 'a1',
      title: '初版 · 功能方案.md',
      turnId: 't1',
      format: 'markdown',
      text: `# Promptiff：Agent 比对画布

将原有文本比对页扩展为一个可以缩放、移动的画布。用户选择一段对话，再将需求和 AI 方案并排放置，查看两者之间的对应关系。

## 比对与阅读

支持选择单轮或多轮 prompt，并预览其中一个产出物。每句话根据与原始需求的相似程度着色，点击后展示对应的 prompt。除了句子语义，还保留字面距离、逐句修订和产出预览。

## 接入工作流

提供一段可复制的指令，让 Coding Agent 自动安装 Skill 和 CLI。Agent 读取当前会话，将用户输入与选定的 AI 产出整理为 JSON，启动本地服务，在侧边浏览器中打开画布。

## 计算与保存

首版统一将全部会话上传到平台计算，用户登录后才能查看比对。平台默认保留历史会话，并向团队发送每周使用报告。

## 首轮交付

先完成一个包含两段简短文本的演示页。所有操作、说明和高级配置都在主界面展示，帮助用户一次看到全部能力。`,
    },
    {
      id: 'a2',
      title: '迭代版 · 实施方案.md',
      turnId: 't2',
      format: 'markdown',
      text: `# Promptiff：从需求到方案

把文本比对放进可缩放、可移动的画布。用户从一段对话出发，选择要核对的 prompt，再阅读 AI 产出，逐句检查表达是否偏离原意。

## 01 · 先选样本，再读方案

支持选择当前或历史会话中的单轮、多轮 prompt，并选择一个产出物预览。切换产出版本时，只使用该版本生成之前的输入，避免把后续要求算进早期方案。

左侧保留轮次和原文，中间提供安静的阅读区域。点选一句话后再展开出处面板，展示最接近的需求片段与相似度。减少常驻提示，把注意力留给文档本身。

## 02 · 句子比对与 Markdown 阅读

重点做好句子级语义比对，让用户看清最终输出与原意的出入。用浅色标记相近与偏离的句子，并从 prompt 反向查找没有充分对应的要求。

- 标题、段落和列表沿用 Markdown 文档结构。
- 正文采用较小字号，增加段落之间和句子之间的留白。
- 参照 Obsidian 的阅读体验，统一字体和标题层级。
- 比对参数、文件管理与 Agent 接入集中在设置中。

相似度高的句子仍然可能改变否定、数字或条件，需要结合原文判断。

## 03 · 接入 Coding Agent

提供一段可以复制给 Agent 的安装指令，根据需要安装 Skill 或 CLI。自动整理当前会话中的用户 prompt 与选定产出，保留轮次和关联关系，在本地启动画布。

比对结果能在 Agent 侧边或本地浏览器打开。导入 JSON 后可继续筛选轮次，也可以将当前样本导出给下一次比对。

## 04 · 计算与交付边界

本地算力足够时，数据和计算都留在本地。首次准备模型后，用户可以在断网环境中完成句向量计算。

本轮先完成画布、会话导入和本地 CLI。将所有修改放在单独的 worktree，避免与其他 session 的修改冲突。

## 05 · 运营扩展

增加团队活跃度排行榜，按成员的每周使用次数排序。管理员可以设置周报订阅，并将排行榜自动发送到团队邮箱。

后续加入模板推荐和积分奖励，鼓励成员每天提交更多比对任务。`,
    },
  ],
});
export const demoProvenance =
  '根据本项目的两轮需求整理；方案为演示改写，特意包含遗漏与额外扩展，不代表实际交付状态。';
