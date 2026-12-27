(() => {
  const $=id=>document.getElementById(id), {samples,make}=window.IssueRelay;
  const locale={
    en:{badge:'LOCAL PROTOTYPE',eyebrow:'GITHUB ISSUE TRIAGE',headline:'Turn bug reports into clear next steps.',intro:'Paste a report, extract the details a maintainer needs, and review the draft before it goes anywhere.',inputTitle:'Issue report',inputHint:'Paste Markdown or plain text',sampleLabel:'Try a sample report',load:'Load sample',clear:'Clear',reportLabel:'Report text',privacy:'Text stays in this tab. Nothing is sent.',triage:'Generate draft',outputTitle:'Maintainer review',scopeTitle:'How this prototype works',scope:'The two built-in examples include curated translations. Pasted reports use local, rule-based extraction: headings and follow-up questions switch languages, but your source text is preserved. A Grok API integration would be a separate next step; this demo does not call Grok or post to GitHub.',foot:'Bilingual workflow demo',copy:'Copy Markdown',download:'Download',empty:'Load an example or paste a report to generate a review draft.',placeholder:'Title: … (or use the first line)\nSteps to reproduce: …\nExpected: …\nActual: …\nEnvironment: …',copied:'Markdown copied.',noClipboard:'Clipboard unavailable. Use Download instead.',saved:'Markdown downloaded.',missingInput:'Paste a report first.'},
    zh:{badge:'本地原型',eyebrow:'GITHUB ISSUE 整理',headline:'把问题报告变成清晰的下一步。',intro:'粘贴报告，提取维护者需要的信息，再人工审阅草稿。工具不会自动发送任何内容。',inputTitle:'问题报告',inputHint:'支持 Markdown 或纯文本',sampleLabel:'试用示例报告',load:'载入示例',clear:'清空',reportLabel:'报告正文',privacy:'内容只留在当前标签页，不会发送。',triage:'生成草稿',outputTitle:'维护者审阅',scopeTitle:'这个原型如何工作',scope:'两个内置示例带有预写译文。粘贴新报告时，工具按规则在本地提取内容：栏目和追问可切换语言，但正文保留原文。接入 Grok API 是后续方向；当前不会调用 Grok，也不会向 GitHub 发帖。',foot:'中英双语流程演示',copy:'复制 Markdown',download:'下载',empty:'载入示例或粘贴报告以生成审阅草稿。',placeholder:'标题：…（也可写在首行）\n复现步骤：…\n预期：…\n实际：…\n环境：…',copied:'已复制 Markdown。',noClipboard:'无法访问剪贴板，请使用下载。',saved:'已下载 Markdown。',missingInput:'请先粘贴报告。'}
  };
  const out={
    en:{sample:'BILINGUAL SAMPLE',local:'LOCAL EXTRACTION',ready:'Curated translation for this sample.',original:'Report details stay in their original language.',none:'Not provided',fields:['Issue summary','Steps to reproduce','Expected behavior','Actual behavior','Environment','Source notes','Follow-up questions'],questions:['What short title captures the problem?','What exact steps reproduce the issue?','What did you expect to happen?','What actually happened?','Which app, version, and device were used?'],done:'No missing core fields detected. Check the details before posting.'},
    zh:{sample:'双语示例',local:'本地提取',ready:'该示例使用预写译文。',original:'报告细节保留原文，未自动翻译。',none:'未提供',fields:['问题概述','复现步骤','预期行为','实际行为','环境','原文备注','建议追问'],questions:['能否用一句话概括问题？','可以提供具体复现步骤吗？','你预期发生什么？','实际发生了什么？','使用的应用版本和设备是什么？'],done:'未发现核心字段缺失；发布前请人工核对。'}
  };
  let ui='en',output='en',source='',markdown='';
  const ids=['badge','eyebrow','headline','intro','inputTitle','inputHint','sampleLabel','load','clear','reportLabel','privacy','triage','outputTitle','scopeTitle','scope','foot','copy','download'];
  function section(title,value,ordered=false){
    const h=document.createElement('h3');h.textContent=title;$('draft').append(h);
    if(Array.isArray(value)){const l=document.createElement(ordered?'ol':'ul');value.forEach(s=>{const li=document.createElement('li');li.textContent=s;l.append(li);});$('draft').append(l);}
    else{const p=document.createElement('p');p.textContent=value;$('draft').append(p);}
  }
  function render(){
    const t=out[output];$('draft').replaceChildren();$('draft').lang=output==='zh'?'zh-Hans':'en';
    ['en','zh'].forEach(k=>{const tab=$(k+'Tab');tab.setAttribute('aria-selected',String(output===k));tab.tabIndex=output===k?0:-1;});$('draft').setAttribute('aria-labelledby',output+'Tab');
    $('copy').disabled=$('download').disabled=!source;
    if(!source){$('mode').textContent=t.local;$('modeNote').textContent='';const p=document.createElement('p');p.textContent=locale[ui].empty;$('draft').append(p);markdown='';return;}
    const {sample,data:d}=make(source,output);$('mode').textContent=sample?t.sample:t.local;$('modeNote').textContent=sample?t.ready:t.original;
    const vals=[d.title,d.steps,d.expected,d.actual,d.env,d.notes];const missing=vals.slice(0,5).map((v,i)=>!v.length?t.questions[i]:null).filter(Boolean);
    const rows=vals.map((v,i)=>[t.fields[i],v.length?v:t.none,i===1]).filter((_,i)=>i!==5||d.notes.length);
    rows.push([t.fields[6],missing.length?missing:t.done]);
    rows.forEach(([name,val,ordered])=>section(name,val,ordered));
    markdown = rows.map(([name, value, ordered]) => {
      const body = Array.isArray(value) ? value.map((item, index) => {
        const prefix = ordered ? (index + 1) + '. ' : '- ';
        const indent = ' '.repeat(prefix.length);
        return prefix + item.replaceAll('\n', '\n' + indent);
      }).join('\n') : value;
      return '## ' + name + '\n' + body;
    }).join('\n\n') + '\n';
  }
  function sync(){document.documentElement.lang=ui==='zh'?'zh-Hans':'en';const t=locale[ui];ids.forEach(id=>$(id).textContent=t[id]);$('report').placeholder=t.placeholder;$('lang').textContent=ui==='en'?'中文':'English';$('lang').setAttribute('aria-label',ui==='en'?'Switch to Chinese':'切换为英文');$('status').textContent='';render();}
  function generate(){source=$('report').value.trimEnd();$('status').textContent=source?'':locale[ui].missingInput;render();}
  function loadExample(){ $('report').value=samples[$('sample').value].raw;generate();}
  $('lang').onclick=()=>{ui=ui==='en'?'zh':'en';output=ui;sync();};
  $('load').onclick=loadExample;$('triage').onclick=generate;
  $('clear').onclick=()=>{$('report').value='';source='';$('status').textContent='';render();$('report').focus();};
  $('report').addEventListener('input',()=>{if(source&&source!==$('report').value.trimEnd()){source='';$('status').textContent='';render();}});
  function setOutput(k,focus=false){output=k;$('status').textContent='';render();if(focus)$(k+'Tab').focus();}
  ['en','zh'].forEach(k=>{$(k+'Tab').onclick=()=>setOutput(k);$(k+'Tab').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setOutput(e.key==='Home'?'en':e.key==='End'?'zh':k==='en'?'zh':'en',true);}};});
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(markdown);$('status').textContent=locale[ui].copied;}catch{$('status').textContent=locale[ui].noClipboard;}};
  $('download').onclick=()=>{const url=URL.createObjectURL(new Blob([markdown],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='issue-relay-'+output+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('status').textContent=locale[ui].saved;};
  sync();loadExample();
})();
