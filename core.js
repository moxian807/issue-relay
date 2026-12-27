(() => {
  const samples={
    export:{raw:'Title: CSV export duplicates header rows\n\nSteps to reproduce:\n1. Open the Reports page.\n2. Apply the Last 7 days filter.\n3. Export CSV twice.\n\nExpected: Each CSV has one header row.\nActual: The second export contains two header rows.\nEnvironment: App 2.3.0, Chrome 131, macOS 15.',zh:{title:'CSV 导出出现重复表头',steps:['打开报表页面。','应用「最近 7 天」筛选条件。','连续导出两次 CSV。'],expected:'每份 CSV 只有一行表头。',actual:'第二次导出的 CSV 有两行表头。',env:'应用 2.3.0，Chrome 131，macOS 15。'}},
    theme:{raw:'标题：移动端切换主题后按钮消失\n\n复现步骤：\n1. 在手机上打开设置页。\n2. 将主题从浅色改为深色。\n3. 返回首页。\n\n预期：保存按钮仍然可见。\n实际：保存按钮不可见，刷新页面才恢复。\n环境：应用 1.8.2，Safari，iOS 18。',en:{title:'Save button disappears after switching theme on mobile',steps:['Open Settings on a phone.','Switch the theme from light to dark.','Return to the home page.'],expected:'The Save button remains visible.',actual:'The Save button disappears and returns only after a reload.',env:'App 1.8.2, Safari, iOS 18.'}}
  };
  const fields = {
    title: 'title|bug title|issue title|标题|问题标题',
    steps: 'steps to reproduce|reproduction steps|steps|how to reproduce|复现步骤|重现步骤',
    expected: 'expected behavior|expected result|expected|预期行为|预期结果|预期',
    actual: 'actual behavior|actual result|actual|observed behavior|what happened[?？]?|实际行为|实际结果|实际|(?:实际)?发生了什么[?？]?',
    env: 'environment|system information|environment details|browser, version, and OS|环境信息|环境|浏览器、版本和操作系统'
  };
  const headings=Object.entries(fields).map(([k,v])=>[k,new RegExp('^(?:#{1,6}\\s*)?(?:\\*\\*)?(?:'+v+')(?:\\*\\*)?\\s*(?:[:：]\\s*(?:\\*\\*)?(.*))?$','i')]);
  function nextColumn(column, char) {
    return column + (char === '\t' ? 4 - column % 4 : 1);
  }

  function columnWidth(prefix, start = 0) {
    let column = start;
    for (const char of prefix) column = nextColumn(column, char);
    return column - start;
  }

  // Consume only the list indentation. A tab crossing its edge leaves partial spaces.
  function relativeLine(line, indent) {
    if (!indent) return line;
    let column = 0;
    let index = 0;
    while (column < indent && index < line.length) {
      const char = line[index++];
      if (char !== ' ' && char !== '\t') return null;
      column = nextColumn(column, char);
    }
    if (column < indent) return '';
    return ' '.repeat(column - indent) + line.slice(index);
  }

  function readFence(lines, start, content, first, indent, listOutput) {
    const opening = first.match(/^([ \t]*)(`{3,}|~{3,})(.*)$/);
    if (!opening) return null;
    const openingIndent = columnWidth(opening[1], indent);
    if (openingIndent > 3) return null;
    const marker = opening[2];
    if (marker[0] === '`' && opening[3].includes('`')) return null;

    // Steps and notes get fresh list markers on export. Keep only code indentation.
    // Exported list markers provide their own indentation for the entire fence.
    const block = [listOutput ? first.trimStart() : content];
    let end = start;
    while (end + 1 < lines.length) {
      const original = lines[end + 1];
      const continuation = relativeLine(original, indent);
      const closing = (continuation ?? original).match(/^([ \t]*)(`{3,}|~{3,})[ \t]*$/);
      const closingIndent = closing && columnWidth(closing[1], continuation === null ? 0 : indent);
      const closed = closing && closing[2].startsWith(marker) && closingIndent <= 3;
      // Accept an explicit closer, but leave an outdented sibling or field for parse().
      if (continuation === null && !closed) break;
      end++;
      if (closed) {
        const padding = ' '.repeat(Math.max(0, closingIndent - openingIndent));
        const closer = padding + (continuation ?? original).slice(closing[1].length);
        block.push(listOutput ? closer : original);
        break;
      }
      if (listOutput && openingIndent) {
        // Markdown removes up to the opener's indentation from each code line.
        const spaces = continuation.match(/^ */)[0].length;
        block.push(continuation.slice(Math.min(spaces, openingIndent)));
      } else {
        block.push(listOutput ? continuation : original);
      }
    }
    return { text: block.join('\n'), end };
  }

  function parse(raw){
    const found={title:[],steps:[],expected:[],actual:[],env:[]},notes=[];
    const formFields = new Set();
    let field = '';
    let itemIndent = 0;
    let hasLeadingText = false;
    // Pasted reports can have a common margin. Remove it before testing code indentation.
    let lines = raw.trimEnd().replace(/^\s*\n/, '').split(/\r?\n/);
    let margin = Infinity;
    for (const line of lines) {
      if (/^[ \t]*$/.test(line)) continue;
      margin = Math.min(margin, columnWidth(line.match(/^[ \t]*/)[0]));
      if (margin === 0) break;
    }
    if (margin >= 4 && Number.isFinite(margin)) {
      lines = lines.map(line => relativeLine(line, margin));
    }
    for (let index = 0; index < lines.length; index++) {
      const original = lines[index];
      const line = original.trim();
      const multiline = field === 'actual' || field === 'expected' || field === 'env';
      if (!line) {
        if (multiline && found[field].length) found[field].push('');
        continue;
      }
      // Check indentation before matching trimmed labels or Markdown headings.
      if (multiline && columnWidth(original.match(/^[ \t]*/)[0]) >= itemIndent + 4) {
        found[field].push(original);
        continue;
      }
      const heading = headings.map(([key, re]) => [key, line.match(re)]).find(([, match]) => match);
      let content = original;
      if (heading) {
        field = heading[0];
        itemIndent = 0;
        content = heading[1][1]?.trim();
        if (!content) {
          if (/^###\s/.test(line)) formFields.add(field);
          continue;
        }
      }
      // A fence may follow nested markers or start on a continuation line.
      const prefix = content.match(/^[ \t]*(?:(?:[-*+•]|\d+[.)、])[ \t]+)+/)?.[0];
      let first = content;
      if (prefix) {
        itemIndent = columnWidth(prefix);
        first = content.slice(prefix.length);
      } else if (itemIndent) {
        const continuation = relativeLine(content, itemIndent);
        if (continuation === null) itemIndent = 0;
        else first = continuation;
      }
      const block = readFence(lines, index, content, first, itemIndent, !field || field === 'steps');
      if (block) {
        const target = field ? found[field] : notes;
        target.push(block.text);
        index = block.end;
        continue;
      }
      if (heading) {
        found[field].push(content);
        continue;
      }
      if(/^#{1,6}\s/.test(line))field='';
      if (field) found[field].push(multiline ? original : line);
      else {
        if (index === 0) hasLeadingText = true;
        notes.push(line);
      }
    }
    for (const [key, values] of Object.entries(found)) {
      while (values.at(-1) === '') values.pop();
      // Four leading spaces or a tab mark indented Markdown code.
      if (formFields.has(key) && values.length === 1 && /^ {0,3}_No response_\s*$/.test(values[0])) {
        values.pop();
      }
    }
    // Only a leading free-text line can supply an implicit title.
    let title = found.title.join(' ');
    if (!title && hasLeadingText) {
      title = notes.shift().replace(/^#+\s*/, '').slice(0, 140);
    }
    return {
      title,
      steps: found.steps.map(x=>x.replace(/^(?:[-*•]\s+|\d+[.)、]\s*)/,'')),
      expected: found.expected.join('\n'),
      actual: found.actual.join('\n'),
      env: found.env.join('\n'),
      notes
    };
  }
  function make(raw,lang){
    const normalized=raw.trim().replace(/\r\n/g,'\n');const data=parse(raw);
    const sample=Object.values(samples).find(x=>x.raw===normalized);
    return {data:sample?.[lang]?{...data,...sample[lang]}:data, sample:!!sample};
  }
  const api={samples,parse,make};if(typeof module!=='undefined')module.exports=api;else window.IssueRelay=api;
})();
