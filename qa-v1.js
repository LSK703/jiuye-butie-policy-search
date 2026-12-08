(() => {
  const find = id => document.getElementById(id);
  const dialog = find('qa-dialog');
  const form = find('qa-form');
  const field = find('qa-question');
  const scopeButton = find('qa-scope');
  const thread = find('qa-thread');
  let scope = null;
  const api = (window.POLICY_API_URL || '').trim();

  function open(policy = null) {
    scope = policy;
    const region = find('region').value;
    const target = find('target').value;
    const ready = Boolean(region && target);
    find('qa-profile').textContent = ready ? region + ' · ' + target : '等待填写基本情况';
    find('qa-gate').hidden = ready;
    form.hidden = !ready;
    find('qa-service-note').hidden = Boolean(api);
    find('qa-send').disabled = !api;
    scopeButton.hidden = !scope;
    scopeButton.textContent = scope ? scope.title + '（点击取消限定）' : '';
    if (ready && !field.value) field.value = find('question').value.trim();
    dialog.showModal();
    if (ready) field.focus();
  }

  function message(text, user = false) {
    const item = document.createElement('div');
    item.className = 'qa-message' + (user ? ' qa-user' : '');
    item.textContent = text;
    thread.append(item);
    item.scrollIntoView({block:'nearest'});
    return item;
  }

  document.querySelectorAll('[data-open-qa]').forEach(button => button.onclick = () => open());
  find('qa-close').onclick = () => dialog.close();
  find('qa-profile-link').onclick = () => dialog.close();
  scopeButton.onclick = () => { scope = null; scopeButton.hidden = true; field.focus(); };
  const oldAsk = find('ask');
  oldAsk.textContent = '针对这条政策提问';
  oldAsk.onclick = () => open(selected);

  form.onsubmit = async event => {
    event.preventDefault();
    const question = field.value.trim();
    const send = find('qa-send');
    if (!api || !question || send.disabled) return;
    const region = find('region').value;
    const target = find('target').value;
    if (!region || !target) return;
    const policyId = scope?.id;
    send.disabled = true;
    message(question, true);
    field.value = '';
    const reply = message('正在查找政策并生成回答…');
    try {
      const response = await fetch(api.replace(/\/$/, '') + '/ask', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question, region, target, policyId, identities:identity()}),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || '问答暂不可用');
      reply.textContent = result.answer;
      if (result.sources?.length) {
        const caption = document.createElement('p');
        caption.textContent = result.cited ? '引用政策' : '检索到的政策';
        const list = document.createElement('ol');
        for (const source of result.sources) {
          const item = document.createElement('li');
          item.value = source.number;
          if (/^https?:\/\//i.test(source.url || '')) {
            const link = document.createElement('a');
            link.href = source.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = source.title;
            item.append(link);
          } else {
            item.textContent = source.title;
          }
          list.append(item);
        }
        reply.append(caption, list);
      }
    } catch (error) {
      reply.textContent = error.message;
      if (!field.value) field.value = question;
    } finally {
      send.disabled = false;
      if (dialog.open) reply.scrollIntoView({block:'nearest'});
    }
  };
})();
