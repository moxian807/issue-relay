const test=require('node:test'),a=require('node:assert/strict'),{samples,make,parse}=require('./core.js');
test('English sample extracts details and has a Chinese counterpart',()=>{const x=make(samples.export.raw,'en'),y=make(samples.export.raw,'zh');a.equal(x.data.steps.length,3);a.equal(x.sample,true);a.match(y.data.title,/重复表头/);a.match(y.data.actual,/两行/);});
test('Chinese sample extracts details and has an English counterpart',()=>{a.match(make(samples.theme.raw,'en').data.title,/disappears/);a.match(make(samples.theme.raw,'zh').data.env,/iOS 18/);});
test('custom text is not translated or invented',()=>{const s='## Title\nExport button hidden\n\n**Steps to reproduce:**\n- Open reports\n2. Click Export\n\nActual: Blank page';const x=make(s,'zh');a.equal(x.sample,false);a.equal(x.data.title,'Export button hidden');a.deepEqual(x.data.steps,['Open reports','Click Export']);a.equal(x.data.expected,'');a.equal(x.data.actual,'Blank page');});
test('free text and unknown headings are retained',()=>{a.deepEqual(parse('Random problem\n## Notes\nContext A').notes,['## Notes','Context A']);});

const englishReport = `### What happened?
Export failed.
### Steps
1. Open reports
2. Export
### Expected
CSV downloads.
### Browser, version, and OS
Chrome 131, macOS 15
### Logs
Error 42`;

const chineseReport = `**问题标题：** 导出失败
### 发生了什么？
页面空白。
复现步骤：
1、打开报表
2、点击导出
预期结果：下载 CSV。
浏览器、版本和操作系统：Safari 18，iOS 18`;

test('GitHub form questions are fields and later notes cannot become the title', () => {
  a.deepEqual(parse(englishReport), {
    title: '', actual: 'Export failed.', steps: ['Open reports', 'Export'],
    expected: 'CSV downloads.', env: 'Chrome 131, macOS 15',
    notes: ['### Logs', 'Error 42']
  });
});

test('Chinese form fields support bold labels and full-width punctuation', () => {
  a.deepEqual(parse(chineseReport), {
    title: '导出失败', actual: '页面空白。', steps: ['打开报表', '点击导出'],
    expected: '下载 CSV。', env: 'Safari 18，iOS 18', notes: []
  });
});

test('leading titles and inline question labels work in both languages', () => {
  const report = parse('# Export error\nWhat happened?: Timeout\nBrowser, version, and OS: Firefox 130, Linux');
  a.equal(report.title, 'Export error');
  a.equal(report.actual, 'Timeout');
  a.equal(report.env, 'Firefox 130, Linux');
  a.equal(parse('Issue title: Export error\nActual: Timeout').title, 'Export error');
  a.equal(parse('发生了什么？\n超时').title, '');
  a.equal(parse('实际发生了什么？\n超时').actual, '超时');
});

// Exercise the same Markdown that the app sends to the clipboard and Blob.
function loadApp() {
  const elements = {};
  const element = () => ({
    append() {}, replaceChildren() {}, setAttribute() {}, addEventListener() {}, click() {}
  });
  const document = {
    documentElement: {},
    getElementById: id => elements[id] ??= element(),
    createElement: element
  };
  document.getElementById('sample').value = 'export';
  const exports = {};
  const script = require('node:fs').readFileSync(require.resolve('./app.js'), 'utf8');
  require('node:vm').runInNewContext(script, {
    window: { IssueRelay: require('./core.js') }, document, Blob,
    navigator: { clipboard: { writeText(text) { exports.copied = text; } } },
    URL: { createObjectURL(blob) { exports.download = blob; return 'blob:test'; } },
    setTimeout() {}
  });
  return { elements, exports };
}

test('copy and download preserve custom reports in both Markdown languages', async () => {
  const { elements, exports } = loadApp();
  for (const report of [englishReport, chineseReport]) {
    elements.report.value = report;
    elements.triage.onclick();
    for (const lang of ['zh', 'en']) {
      elements[lang + 'Tab'].onclick();
      await elements.copy.onclick();
      elements.download.onclick();
      const markdown = await exports.download.text();
      a.equal(markdown, exports.copied);
      const data = parse(report);
      const headings = lang === 'zh'
        ? ['问题概述', '复现步骤', '预期行为', '实际行为', '环境']
        : ['Issue summary', 'Steps to reproduce', 'Expected behavior', 'Actual behavior', 'Environment'];
      const title = data.title || (lang === 'zh' ? '未提供' : 'Not provided');
      const steps = data.steps.map((step, index) => (index + 1) + '. ' + step).join('\n');
      const values = [title, steps, data.expected, data.actual, data.env];
      headings.forEach((heading, index) => {
        a.ok(markdown.includes('## ' + heading + '\n' + values[index] + '\n'), heading);
      });
      for (const note of data.notes) a.ok(markdown.includes(note));
    }
  }
});

test('Markdown keeps separate list items and code fence lines in form answers', async () => {
  const { elements, exports } = loadApp();
  const actual = '```python\nif failed:\n    log()\n\n    retry()\n```';
  const env = '- Chrome 131\n  - macOS 15';
  elements.report.value = '### What happened?\n' + actual + '\n### Browser, version, and OS\n' + env;
  elements.triage.onclick();
  for (const lang of ['en', 'zh']) {
    elements[lang + 'Tab'].onclick();
    await elements.copy.onclick();
    a.ok(exports.copied.includes(actual));
    a.ok(exports.copied.includes(env));
  }
});

test('unanswered GitHub fields prompt for the environment in both languages', async () => {
  const { elements, exports } = loadApp();
  elements.report.value = '### Browser, version, and OS\n_No response_';
  elements.triage.onclick();
  await elements.copy.onclick();
  a.match(exports.copied, /Which app, version, and device were used\?/);
  elements.zhTab.onclick();
  await elements.copy.onclick();
  a.match(exports.copied, /使用的应用版本和设备是什么？/);
  a.equal(parse('### 环境\n\n_No response_').env, '');
  a.equal(parse('### 环境\n  _No response_  \n### Steps\n1. Open').env, '');
  a.equal(parse('环境：_No response_').env, '_No response_');
  for (const indent of ['    ', '\t']) {
    const code = indent + '_No response_';
    a.equal(parse('### Actual\n\n' + code).actual, code);
  }
  a.equal(parse('Title: _No response_').title, '_No response_');
  a.equal(parse('Actual: _No response_').actual, '_No response_');
  a.equal(parse('Actual: Server returned _No response_').actual, 'Server returned _No response_');
});

test('a fenced log line cannot start the Expected field', () => {
  const block = '```text\nExpected: A log line\n```';
  const report = '### What happened?\n' + block + '\n### Browser, version, and OS\nChrome 131';
  a.deepEqual(parse(report), {
    title: '', steps: [], expected: '', actual: block, env: 'Chrome 131', notes: []
  });
});

test('only a matching fence closes a block and restores bilingual headings', () => {
  for (const marker of ['`', '~']) {
    const fence = marker.repeat(4);
    const block = [
      '  ' + fence + 'text', '### 环境', '  原文', '', '# Log',
      marker.repeat(3), '标题：日志', marker === '~' ? '```' : '~~~',
      '### Steps', fence + ' trailing text', '预期：日志', '  ' + fence + marker
    ].join('\n');
    const report = ['### 发生了什么？', block, 'Steps: 1. Open', '预期：成功', '环境：Chrome'].join('\r\n');
    a.deepEqual(parse(report), {
      title: '', steps: ['Open'], expected: '成功', actual: block, env: 'Chrome', notes: []
    });
  }
});

test('unclosed fences keep the remaining lines in the current answer', () => {
  for (const fence of ['```', '~~~']) {
    const block = fence + 'log\n### Actual\n标题：日志\nEnvironment: Linux';
    const data = parse('预期行为：\n' + block);
    a.equal(data.expected, block);
    a.equal(data.title, '');
    a.equal(data.actual, '');
    a.equal(data.env, '');
  }
});

test('standalone code stays in notes and code in steps stays together', () => {
  const block = '~~~\n# Header\n1. Expected: literal\n~~~';
  const data = parse(block + '\n### Steps\n' + block + '\nActual: timeout');
  a.deepEqual(data.notes, [block]);
  a.equal(data.title, '');
  a.deepEqual(data.steps, [block]);
  a.equal(data.actual, 'timeout');
});

test('fences after inline labels protect log text and release later fields', () => {
  for (const [label, fence] of [['Actual: ', '```'], ['**实际行为：** ', '~~~~']]) {
    const block = fence + 'text\nExpected: A log line\n### 标题\n' + fence;
    const data = parse(label + block + '\nEnvironment: Chrome');
    a.equal(data.actual, block);
    a.equal(data.expected, '');
    a.equal(data.title, '');
    a.equal(data.env, 'Chrome');
  }
});

test('list fences remove only the list indentation and preserve later steps', () => {
  const data = parse('Steps:\n1. ```sh\n   echo ok\n   ```\n2. Verify\nActual: failed\nEnvironment: Chrome');
  a.deepEqual(data.steps, ['```sh\necho ok\n```', 'Verify']);
  a.equal(data.actual, 'failed');
  a.equal(data.env, 'Chrome');
  const bullet = parse('复现步骤：- ~~~~sh\n    echo ok\n  ~~~\n  环境：日志\n  ~~~~~\n- 验证\n环境：Linux');
  a.deepEqual(bullet.steps, ['~~~~sh\n  echo ok\n~~~\n环境：日志\n~~~~~', '验证']);
  a.equal(bullet.env, 'Linux');
});

test('copy and download indent fenced step and note continuations in both languages', async () => {
  const { elements, exports } = loadApp();
  const steps = Array.from({ length: 9 }, (_, i) => (i + 1) + '. Open');
  elements.report.value = [
    'Title: Export', 'Steps:', ...steps, '10. ```sh', '    echo ok', '      echo nested',
    '    ```', '11. Verify', 'Actual: failed', 'Environment: Chrome', '## Notes',
    '- ~~~~text', '  Expected: literal', '  ~~~~', 'More context'
  ].join('\n');
  elements.triage.onclick();
  for (const lang of ['en', 'zh']) {
    elements[lang + 'Tab'].onclick();
    await elements.copy.onclick();
    elements.download.onclick();
    const markdown = await exports.download.text();
    a.equal(markdown, exports.copied);
    const expected = lang === 'en' ? 'Expected behavior' : '预期行为';
    const questions = lang === 'en' ? 'Follow-up questions' : '建议追问';
    a.ok(markdown.includes('10. ```sh\n    echo ok\n      echo nested\n    ```\n11. Verify\n\n## ' + expected));
    a.ok(markdown.includes('- ~~~~text\n  Expected: literal\n  ~~~~\n- More context\n\n## ' + questions));
  }
});

test('list fences use four-column tab stops, including partial tabs and nested markers', () => {
  for (const [prefix, indent, extra] of [
    ['10.\t', ' \t', ''],
    ['1. ', '\t', ' '],
    ['-\t', '  \t', ''],
    ['  10.\t', '\t  \t', ''],
    ['\t- ', '\t\t', '  ']
  ]) {
    const report = [
      'Steps:', '1. Open', prefix + '~~~~sh', indent + 'echo ok', '',
      indent + '~~~', indent + 'Actual: literal', indent + '~~~~~',
      '11. Verify', 'Actual: failed', 'Environment: Chrome'
    ].join('\n');
    const data = parse(report);
    a.deepEqual(data.steps, ['Open', [
      '~~~~sh', extra + 'echo ok', '', extra + '~~~', extra + 'Actual: literal', extra + '~~~~~'
    ].join('\n'), 'Verify'], JSON.stringify(prefix));
    a.equal(data.actual, 'failed');
    a.equal(data.env, 'Chrome');
  }
});

test('unclosed list fences end at the first nonblank line outside the item', () => {
  const report = [
    '复现步骤：', '1. 打开', '   - ```sh', '    \techo ok', '', '     环境：日志',
    '   - 验证', '2. ~~~~text', '   Expected: literal', '  ', '实际：失败', '环境：Chrome'
  ].join('\n');
  const data = parse(report);
  a.deepEqual(data.steps, [
    '打开', '```sh\n   echo ok\n\n环境：日志', '验证', '~~~~text\nExpected: literal\n'
  ]);
  a.equal(data.expected, '');
  a.equal(data.actual, '失败');
  a.equal(data.env, 'Chrome');
  const answer = parse('Actual: - ~~~text\n  log\n### Environment\nLinux');
  a.equal(answer.actual, '- ~~~text\n  log');
  a.equal(answer.env, 'Linux');
});

test('bilingual exports keep tabbed and implicitly ended list blocks inside their items', async () => {
  const { elements, exports } = loadApp();
  elements.report.value = [
    'Title: Logs', 'Steps:', '10.\t~~~~sh', ' \techo ok', '\t~~~~~', '11. Verify',
    '12. ```log', '    Actual: literal', '13. Retry', 'Actual: failed', 'Environment: Chrome',
    '## Notes', '-\t~~~text', '\tlog', 'Next note'
  ].join('\n');
  elements.triage.onclick();
  for (const lang of ['en', 'zh']) {
    elements[lang + 'Tab'].onclick();
    await elements.copy.onclick();
    elements.download.onclick();
    const markdown = await exports.download.text();
    a.equal(markdown, exports.copied);
    a.ok(markdown.includes('1. ~~~~sh\n   echo ok\n   ~~~~~\n2. Verify\n3. ```log\n   Actual: literal\n4. Retry\n\n## '));
    a.ok(markdown.includes('- ~~~text\n  log\n- Next note\n\n## '));
    a.ok(markdown.includes(lang === 'en' ? '## Environment\nChrome' : '## 环境\nChrome'));
    a.ok(markdown.includes(lang === 'en' ? '## Actual behavior\nfailed' : '## 实际行为\nfailed'));
  }
});

test('a less-indented matching closer is not reinterpreted as a new opener', () => {
  const report = 'Steps:\n1. ~~~\n   code\n~~~\n2. Verify\nEnvironment: Chrome';
  a.deepEqual(parse(report).steps, ['~~~\ncode\n~~~', 'Verify']);
  a.equal(parse(report).env, 'Chrome');
});

test('nested markers and continuation fences use their enclosing item boundary', () => {
  for (const opening of ['1. - ~~~~sh', '1. Run\n   - ~~~~sh', '10. Run\n\n\t~~~~sh']) {
    const data = parse(['Steps:', opening, '     Actual: literal', '', '2. Verify', 'Actual: failed'].join('\n'));
    a.equal(data.actual, 'failed');
    a.equal(data.steps.at(-1), 'Verify');
    a.match(data.steps.at(-2), /^~~~~sh\n *Actual: literal\n$/);
  }
  const standalone = parse('Steps:\n1. Run\n~~~sh\n2. Verify\nActual: literal');
  a.equal(standalone.actual, '');
  a.equal(standalone.steps[1], '~~~sh\n2. Verify\nActual: literal');
});

test('list indentation removal preserves literal recipe tabs in bilingual exports', async () => {
  const { elements, exports } = loadApp();
  const report = [
    'Steps:', '10. ~~~make', '    all:', '    \techo ok', '\t\techo done', '\t~~~',
    '11. Verify', 'Actual: failed', '## Notes', '- ```make', '  \techo note', '  \t```', 'Environment: Chrome'
  ].join('\n');
  const data = parse(report);
  a.deepEqual(data.steps, ['~~~make\nall:\n\techo ok\n\techo done\n~~~', 'Verify']);
  a.equal(data.env, 'Chrome');
  elements.report.value = report;
  elements.triage.onclick();
  for (const lang of ['zh', 'en']) {
    elements[lang + 'Tab'].onclick();
    await elements.copy.onclick();
    elements.download.onclick();
    const markdown = await exports.download.text();
    a.equal(markdown, exports.copied);
    a.ok(markdown.includes('   \techo ok\n   \techo done\n   ~~~\n2. Verify'));
    a.ok(markdown.includes('- ```make\n  \techo note\n    ```'));
  }
});

test('indented log fields stay in actual behavior until the next form heading', () => {
  const log = '    Expected: example log\n    Environment: literal value';
  const report = ['### What happened?', '', log, '', '### Browser, version, and OS', 'Chrome 131 on Windows 11.'].join('\n');
  a.deepEqual(parse(report), {
    title: '', steps: [], expected: '', actual: log, env: 'Chrome 131 on Windows 11.', notes: []
  });
});

test('tab-indented code stays literal and lightly indented bilingual fields resume', () => {
  const log = '\t预期：日志\n \t### Environment\n\n   \t标题：原文';
  const report = ['### 发生了什么？', '', log, '   预期：成功', '  Environment: Chrome'].join('\n');
  a.deepEqual(parse(report), {
    title: '', steps: [], expected: '成功', actual: log, env: 'Chrome', notes: []
  });
});

test('both Markdown exports preserve indented logs without filling missing fields', async () => {
  const { elements, exports } = loadApp();
  const log = '    Expected: example log\n\t环境：日志';
  elements.report.value = '### What happened?\n\n' + log + '\n\n### Browser, version, and OS\nChrome';
  elements.triage.onclick();
  for (const lang of ['en', 'zh']) {
    elements[lang + 'Tab'].onclick();
    await elements.copy.onclick();
    elements.download.onclick();
    const markdown = await exports.download.text();
    a.equal(markdown, exports.copied);
    const expected = lang === 'en' ? 'Expected behavior\nNot provided' : '预期行为\n未提供';
    const actual = lang === 'en' ? 'Actual behavior' : '实际行为';
    const env = lang === 'en' ? 'Environment' : '环境';
    a.ok(markdown.includes('## ' + expected + '\n\n## ' + actual + '\n' + log + '\n\n## ' + env + '\nChrome\n'));
  }
});

test('a shared report margin preserves real labels and extra code indentation', async () => {
  const { elements, exports } = loadApp();
  for (const margin of ['    ', '\t']) {
    const raw = [
      '', margin + 'Actual: Error', '', margin + '    Environment: literal',
      margin + '预期：OK', margin + 'Environment: Linux'
    ].join('\r\n');
    const data = parse(raw);
    a.equal(data.actual, 'Error\n\n    Environment: literal');
    a.equal(data.expected, 'OK');
    a.equal(data.env, 'Linux');
    elements.report.value = raw;
    elements.triage.onclick();
    await elements.copy.onclick();
    a.ok(exports.copied.includes('## Expected behavior\nOK\n\n## Actual behavior\nError\n\n    Environment: literal\n\n## Environment\nLinux'));
  }
});

test('leading Unicode whitespace preserves the first title and shared margin', () => {
  const data = parse('\u3000\r\n\u00a0\r\n    导出失败\r\n    实际：空白\r\n    环境：Chrome');
  a.equal(data.title, '导出失败');
  a.deepEqual(data.notes, []);
  a.equal(data.actual, '空白');
  a.equal(data.env, 'Chrome');
});

test('a lightly indented leading fence aligns with the exported note body and closer', async () => {
  const { elements, exports } = loadApp();
  elements.report.value = '  ~~~sh\necho ok\n~~~\nActual: failed';
  elements.triage.onclick();
  await elements.copy.onclick();
  a.ok(exports.copied.includes('- ~~~sh\n  echo ok\n  ~~~\n\n## Follow-up questions'));
});

test('leading delimiters and list markers keep their original column boundaries', () => {
  for (const report of [
    '    ~~~py\n    log\n    ~~~\nActual: Failed',
    '  - ~~~sh\n    echo ok\n  Actual: Failed'
  ]) {
    a.equal(parse(report).actual, 'Failed');
  }
});

test('leading fenced notes remove only the indentation shared with the opener', async () => {
  const { elements, exports } = loadApp();
  elements.report.value = '  ~~~py\n  if ok:\n      run()\n  ~~~\nActual: Failed';
  elements.triage.onclick();
  await elements.copy.onclick();
  a.ok(exports.copied.includes('- ~~~py\n  if ok:\n      run()\n  ~~~\n\n## Follow-up questions'));
});
