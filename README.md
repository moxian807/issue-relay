# Issue Relay · 双语 Issue 工作台

A browser-only prototype for turning GitHub bug reports into maintainer-ready drafts in a bilingual workflow.

**Try it:** download or clone the repository and open `index.html` in a browser. No install, server, API key, or account is required. Select an English or Chinese example, load it, and switch the output language. You can also paste your own Markdown and export a draft for human review.

- Extracts issue title, reproduction steps, expected and actual behavior, and environment.
- Suggests localized follow-up questions when core details are missing.
- Gives English and Chinese versions of the two synthetic examples. Custom text stays in its original language; the local parser does not translate it.
- Does not call Grok, transmit report text, or post to GitHub.

**Proposed Grok integration:** extract and translate into a validated JSON schema on the server, preserve source evidence, and flag missing or ambiguous values rather than guessing. Keep preview and human approval before posting.

**Pasting GitHub forms:** Put the issue title on the first line or use `Issue title:`. The parser treats `### What happened?` as actual behavior and `### Browser, version, and OS` as environment. If the form starts with a field and has no title, the draft asks for one.

**Run checks** (Node.js 24): `node --test test.cjs`

---

Issue Relay 是一个中英双语 GitHub Issue 整理原型。打开 `index.html` 即可试用，支持整理复现步骤、标记缺失信息和导出 Markdown。真实输入留在浏览器内；原型未接入 Grok API，不会自动发布。

**粘贴 GitHub 表单时**，可在首行写标题，或使用「问题标题：」。解析器将「发生了什么？」归入实际行为，将「浏览器、版本和操作系统」归入环境。若表单直接从字段开始且缺少标题，草稿会提示补充。切换草稿语言后，复制或下载的 Markdown 会保留自填内容的原文。
