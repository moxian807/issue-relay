# Issue Relay · 双语 Issue 工作台

A browser-only prototype for turning GitHub bug reports into maintainer-ready drafts in a bilingual workflow.

**Try it:** download or clone the repository and open `index.html` in a browser. No install, server, API key, or account is required. Select an English or Chinese example, load it, and switch the output language. You can also paste your own Markdown and export a draft for human review.

- Extracts issue title, reproduction steps, expected and actual behavior, and environment.
- Suggests localized follow-up questions when core details are missing.
- Gives English and Chinese versions of the two synthetic examples. Custom text stays in its original language; the local parser does not translate it.
- Does not call Grok, transmit report text, or post to GitHub.

**Proposed Grok integration:** extract and translate into a validated JSON schema on the server, preserve source evidence, and flag missing or ambiguous values rather than guessing. Keep preview and human approval before posting.

**Run checks:** `node --test test.cjs`

---

Issue Relay 是一个中英双语 GitHub Issue 整理原型。打开 `index.html` 即可试用，支持整理复现步骤、标记缺失信息和导出 Markdown。真实输入留在浏览器内；原型未接入 Grok API，不会自动发布。
